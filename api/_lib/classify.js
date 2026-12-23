// 강아지 얼굴 정보 저장 + "분류 대기" 사진 분류
import { getObjectBytes } from './r2.js';
import { AiError, embedPhoto, classifyPhoto } from './ai.js';

const MAX_PER_DOG = 20; // 강아지마다 최근 특징값 20개까지만 사용

// 특징값 여러 개 → 대표 특징값 1개 (평균)
export function averageVector(vectors) {
  const sum = new Array(vectors[0].length).fill(0);
  for (const v of vectors) v.forEach((n, i) => { sum[i] += n; });
  return sum.map((n) => Number((n / vectors.length).toFixed(6)));
}

// 우리 유치원(승인된) 강아지들의 대표 특징값 { 강아지id: [512개] }
async function loadProfiles(db, kindergartenId) {
  const [rows] = await db.query(
    `SELECT e.dog_id, e.embedding
       FROM dog_embeddings e
       JOIN dogs d ON d.id = e.dog_id
       JOIN kindergarten_dogs kd ON kd.dog_id = d.id AND kd.kindergarten_id = ?
       JOIN kindergarten_members km
         ON km.kindergarten_id = kd.kindergarten_id AND km.user_id = d.owner_id AND km.status = 'approved'
      ORDER BY e.id DESC`,
    [kindergartenId]
  );
  const byDog = {};
  for (const r of rows) {
    const list = (byDog[r.dog_id] ??= []);
    if (list.length < MAX_PER_DOG) list.push(JSON.parse(r.embedding));
  }
  return Object.fromEntries(Object.entries(byDog).map(([id, list]) => [id, averageVector(list)]));
}

// 사진에서 강아지가 정확히 한 마리일 때만 얼굴 정보를 저장합니다.
// 돌려주는 값: 'ok' | 'none'(못 찾음) | 'many'(여러 마리)
export async function learnDog(db, dogId, key, photoId = null) {
  const result = await embedPhoto(await getObjectBytes(key));
  if (!result.detected) return 'none';
  if (result.animals.length !== 1) return 'many';
  await db.query(
    `INSERT INTO dog_embeddings (dog_id, photo_id, embedding) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE dog_id = VALUES(dog_id), embedding = VALUES(embedding)`,
    [dogId, photoId, JSON.stringify(result.animals[0].embedding)]
  );
  return 'ok';
}

// AI 답 → DB에 저장할 값
// 한 마리만 나왔고 "확정"일 때만 자동 분류합니다. 나머지는 선생님이 확인합니다.
export function decide(result) {
  const { animals } = result;
  const best = [...animals].sort((a, b) => b.first_score - a.first_score)[0];
  const confidence = Math.min(1, Math.max(0, best.first_score));
  const firstId = Number(best.first);
  if (animals.length === 1 && best.status === '확정') {
    return { status: 'done', dogId: firstId, suggested: null, confidence };
  }
  return {
    status: 'unknown',
    dogId: null,
    suggested: best.status === '미분류' ? null : firstId,
    confidence
  };
}

// 이 유치원의 분류 대기 사진을 분류합니다. limitMs가 지나면 남은 사진은 다음에 처리합니다.
export async function classifyPending(db, kindergartenId, limitMs) {
  const deadline = Date.now() + limitMs;
  const summary = { done: 0, unknown: 0, failed: 0, left: 0, needProfiles: false };

  const [photos] = await db.query(
    `SELECT id, image_url FROM dog_photos
      WHERE kindergarten_id = ? AND classify_status = 'pending' ORDER BY id LIMIT 200`,
    [kindergartenId]
  );
  if (photos.length === 0) return summary;

  const profiles = await loadProfiles(db, kindergartenId);
  if (Object.keys(profiles).length === 0) {
    return { ...summary, left: photos.length, needProfiles: true };
  }

  const queue = [...photos];
  let serverError = null;
  const worker = async () => {
    while (queue.length > 0 && !serverError && Date.now() < deadline) {
      const photo = queue.shift();
      let saved;
      try {
        const bytes = await getObjectBytes(photo.image_url);
        const timeout = Math.max(1000, Math.min(60000, deadline - Date.now()));
        saved = decide(await classifyPhoto(bytes, profiles, timeout));
      } catch (error) {
        const badPhoto = error.name === 'NoSuchKey' || (error instanceof AiError && [400, 413].includes(error.status));
        if (!badPhoto) {
          serverError = error; // 서버 문제면 사진은 "대기"로 남겨 두고 멈춤
          return;
        }
        saved = { status: 'failed', dogId: null, suggested: null, confidence: null };
      }
      // 그 사이 선생님이 직접 지정했으면(pending 이 아니면) 덮어쓰지 않습니다.
      const [r] = await db.query(
        `UPDATE dog_photos
            SET dog_id = ?, suggested_dog_id = ?, classify_status = ?, confidence = ?,
                classified_by = 'ai', classified_at = NOW()
          WHERE id = ? AND classify_status = 'pending'`,
        [saved.dogId, saved.suggested, saved.status, saved.confidence, photo.id]
      );
      if (r.affectedRows) summary[saved.status] += 1;
    }
  };
  await Promise.all([worker(), worker(), worker()]); // 3장씩 동시에

  const finished = summary.done + summary.unknown + summary.failed;
  if (serverError && finished === 0) throw serverError;
  summary.left = Math.max(0, photos.length - finished);
  return summary;
}
