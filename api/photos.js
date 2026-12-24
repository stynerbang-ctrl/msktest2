// /api/photos  유치원 사진 (Cloudflare R2 저장 + AI 분류 대기열)
//
// GET  ?action=list&date=YYYY-MM-DD   그 날짜 사진 (선생님: 전부 / 보호자: 분류된 내 반려견 사진만)
// GET  ?action=gallery&dogId=&after=  보호자용: 내 반려견 사진 전체 (최신순, 30장씩)
// GET  ?action=dates&month=YYYY-MM    그 달에 사진이 있는 날짜
// GET  ?action=dogs                   선생님용: 우리 유치원 반려견 목록 (직접 분류할 때)
// GET  ?action=download&photoId=      사진 저장용 임시 주소 (5분)
// POST ?action=prepare                선생님: 업로드 준비 → R2 임시 업로드 주소 받기
// POST ?action=confirm                선생님: 업로드 끝난 사진을 DB에 "분류 대기"로 저장
// POST ?action=assign                 선생님: 사진의 반려견을 직접 지정 (AI 수정용)
// POST ?action=remove                 선생님: 사진 삭제 (DB + R2)
// POST ?action=classify               선생님: AI 분류 지금 실행 (Cloud Run)
// POST ?action=profilePrepare         선생님: 강아지 얼굴 등록용 사진 업로드 준비
// POST ?action=profileConfirm         선생님: 올린 사진으로 강아지 얼굴 등록
// POST ?action=profileReset           선생님: 등록한 얼굴 정보 모두 지우기
import crypto from 'node:crypto';
import { waitUntil } from '@vercel/functions';
import { getPool, readBody } from './_lib/db.js';
import { getUserFromRequest } from './_lib/auth.js';
import { createUploadUrl, createViewUrl, createDownloadUrl, getObjectInfo, deleteObject } from './_lib/r2.js';
import { dogServerConfigured } from './_lib/ai.js';
import { classifyPending, learnDog } from './_lib/classify.js';

// AI 분류를 기다릴 수 있게 함수 실행 시간을 넉넉히 (초)
export const config = { maxDuration: 300 };

const MAX_FILES = 30; // 한 번에 올릴 수 있는 사진 수
const GALLERY_SIZE = 30; // 갤러리에서 한 번에 보내는 사진 수
const MAX_PROFILE_FILES = 10; // 얼굴 등록 사진은 한 번에 10장까지
const MAX_SIZE = 15 * 1024 * 1024; // 사진 한 장 최대 15MB
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export default async function handler(req, res) {
  const me = getUserFromRequest(req);
  if (!me) return res.status(401).json({ message: '로그인이 필요합니다.' });

  const action = String(req.query.action || '');
  const routes = {
    GET: { list, gallery, dates, dogs, download },
    POST: { prepare, confirm, assign, remove, classify, profilePrepare, profileConfirm, profileReset }
  };
  const fn = routes[req.method]?.[action];
  if (!fn) return res.status(404).json({ message: '알 수 없는 요청입니다.' });

  try {
    const db = getPool();
    const kindergartenId = await getMyKindergartenId(db, me);
    if (!kindergartenId) {
      // 아직 승인된 유치원이 없는 보호자의 갤러리는 오류 대신 빈 목록
      if (action === 'gallery') return res.status(200).json({ items: [], next: null, dogs: [] });
      return res.status(403).json({ message: '등록(승인)된 유치원이 있어야 이용할 수 있습니다.' });
    }
    return await fn(req, res, me, db, kindergartenId);
  } catch (error) {
    console.error(`Photos ${action} error:`, error);
    return res.status(500).json({ message: '사진 처리 중 서버 오류가 발생했습니다.' });
  }
}

// ---------- 공통 함수 ----------
async function getMyKindergartenId(db, me) {
  if (me.role === 'teacher') {
    const [rows] = await db.query('SELECT id FROM kindergartens WHERE teacher_id = ?', [me.id]);
    return rows[0]?.id || null;
  }
  const [rows] = await db.query(
    "SELECT kindergarten_id FROM kindergarten_members WHERE user_id = ? AND status = 'approved' LIMIT 1",
    [me.id]
  );
  return rows[0]?.kindergarten_id || null;
}

function onlyTeacher(me, res) {
  if (me.role !== 'teacher') {
    res.status(403).json({ message: '유치원 선생님만 사용할 수 있습니다.' });
    return false;
  }
  return true;
}

// 우리 유치원에 다니는(승인된) 반려견인지 확인
async function isOurDog(db, kindergartenId, dogId) {
  const [rows] = await db.query(
    `SELECT d.id FROM kindergarten_dogs kd
       JOIN dogs d ON d.id = kd.dog_id
       JOIN kindergarten_members km
         ON km.kindergarten_id = kd.kindergarten_id AND km.user_id = d.owner_id AND km.status = 'approved'
      WHERE kd.kindergarten_id = ? AND d.id = ?`,
    [kindergartenId, dogId]
  );
  return rows.length > 0;
}

// 올릴 파일이 올바른지 확인. 문제가 있으면 안내 문구, 없으면 null
function checkFiles(files, max) {
  if (files.length === 0) return '사진을 선택해 주세요.';
  if (files.length > max) return `사진은 한 번에 ${max}장까지 올릴 수 있습니다.`;
  for (const f of files) {
    if (!TYPES[f?.type]) return `JPG, PNG, WEBP 사진만 올릴 수 있습니다. (${f?.name || '알 수 없는 파일'})`;
    if (!(Number(f.size) > 0) || Number(f.size) > MAX_SIZE) {
      return `사진은 한 장에 15MB까지 올릴 수 있습니다. (${f.name})`;
    }
  }
  return null;
}

const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));

// 보호자: 이 유치원에 등록된 내 반려견 id 목록
async function getMyDogIds(db, me, kindergartenId) {
  const [rows] = await db.query(
    `SELECT d.id FROM kindergarten_dogs kd JOIN dogs d ON d.id = kd.dog_id
      WHERE kd.kindergarten_id = ? AND d.owner_id = ?`,
    [kindergartenId, me.id]
  );
  return rows.map((r) => r.id);
}

// DB 행 → 화면에 보낼 모양 (임시 보기 주소 포함)
async function toPhotoItems(rows) {
  return Promise.all(
    rows.map(async (r) => ({
      id: r.id,
      date: r.photo_date,
      url: await createViewUrl(r.image_url),
      status: r.classify_status,
      dogId: r.dog_id,
      dogName: r.dog_name,
      suggestedDogId: r.suggested_dog_id,
      suggestedDogName: r.suggested_dog_name,
      confidence: r.confidence === null ? null : Number(r.confidence),
      classifiedBy: r.classified_by
    }))
  );
}

const PHOTO_SELECT = `
  SELECT p.id, DATE_FORMAT(p.photo_date, '%Y-%m-%d') AS photo_date, p.image_url,
         p.classify_status, p.dog_id, p.confidence, p.classified_by, d.name AS dog_name,
         p.suggested_dog_id, s.name AS suggested_dog_name
    FROM dog_photos p
    LEFT JOIN dogs d ON d.id = p.dog_id
    LEFT JOIN dogs s ON s.id = p.suggested_dog_id`;

// ---------- GET list ----------
async function list(req, res, me, db, kindergartenId) {
  const date = req.query.date;
  if (!isDate(date)) return res.status(400).json({ message: '날짜를 확인해 주세요.' });

  let rows;
  if (me.role === 'teacher') {
    [rows] = await db.query(
      `${PHOTO_SELECT} WHERE p.kindergarten_id = ? AND p.photo_date = ? ORDER BY p.id`,
      [kindergartenId, date]
    );
  } else {
    const dogIds = await getMyDogIds(db, me, kindergartenId);
    if (dogIds.length === 0) return res.status(200).json({ items: [] });
    [rows] = await db.query(
      `${PHOTO_SELECT}
        WHERE p.kindergarten_id = ? AND p.photo_date = ?
          AND p.classify_status = 'done' AND p.dog_id IN (?)
        ORDER BY p.id`,
      [kindergartenId, date, dogIds]
    );
  }
  return res.status(200).json({ items: await toPhotoItems(rows) });
}

// ---------- GET gallery: 보호자용 사진 모아보기 ----------
// after: 마지막으로 받은 사진의 '날짜_번호'. 그보다 오래된 사진부터 보냅니다.
async function gallery(req, res, me, db, kindergartenId) {
  if (me.role !== 'owner') return res.status(403).json({ message: '보호자만 이용할 수 있습니다.' });

  const myDogIds = await getMyDogIds(db, me, kindergartenId);
  if (myDogIds.length === 0) return res.status(200).json({ items: [], next: null, dogs: [] });

  let dogIds = myDogIds;
  if (req.query.dogId) {
    dogIds = myDogIds.filter((id) => id === Number(req.query.dogId));
    if (dogIds.length === 0) return res.status(403).json({ message: '내 반려견 사진만 볼 수 있습니다.' });
  }

  const where = ["p.kindergarten_id = ? AND p.classify_status = 'done' AND p.dog_id IN (?)"];
  const values = [kindergartenId, dogIds];
  if (req.query.after) {
    const [date, id] = String(req.query.after).split('_');
    if (!isDate(date) || !(Number(id) > 0)) return res.status(400).json({ message: '사진 위치를 확인해 주세요.' });
    where.push('(p.photo_date < ? OR (p.photo_date = ? AND p.id < ?))');
    values.push(date, date, Number(id));
  }

  // 다음 사진이 더 있는지 알기 위해 1장 더 읽습니다.
  const [rows] = await db.query(
    `${PHOTO_SELECT} WHERE ${where.join(' AND ')} ORDER BY p.photo_date DESC, p.id DESC LIMIT ${GALLERY_SIZE + 1}`,
    values
  );
  const page = rows.slice(0, GALLERY_SIZE);
  const last = page[page.length - 1];

  const items = await Promise.all(
    page.map(async (r) => ({ id: r.id, date: r.photo_date, dogName: r.dog_name, url: await createViewUrl(r.image_url) }))
  );
  const result = { items, next: rows.length > GALLERY_SIZE ? `${last.photo_date}_${last.id}` : null };

  // 첫 화면에서만: 반려견 이름 버튼과 사진 수
  if (!req.query.after) {
    const [counts] = await db.query(
      `SELECT d.id, d.name, COUNT(p.id) AS cnt
         FROM dogs d
         LEFT JOIN dog_photos p ON p.dog_id = d.id AND p.kindergarten_id = ? AND p.classify_status = 'done'
        WHERE d.id IN (?)
        GROUP BY d.id, d.name ORDER BY d.id`,
      [kindergartenId, myDogIds]
    );
    result.dogs = counts.map((d) => ({ id: d.id, name: d.name, count: Number(d.cnt) }));
  }
  return res.status(200).json(result);
}

// ---------- GET dates ----------
async function dates(req, res, me, db, kindergartenId) {
  const month = String(req.query.month || '');
  if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({ message: '월을 확인해 주세요.' });
  const from = `${month}-01`;

  let rows;
  if (me.role === 'teacher') {
    [rows] = await db.query(
      `SELECT DATE_FORMAT(photo_date, '%Y-%m-%d') AS d, COUNT(*) AS cnt,
              SUM(classify_status = 'pending') AS pending
         FROM dog_photos
        WHERE kindergarten_id = ? AND photo_date >= ? AND photo_date < DATE_ADD(?, INTERVAL 1 MONTH)
        GROUP BY photo_date ORDER BY photo_date`,
      [kindergartenId, from, from]
    );
  } else {
    const dogIds = await getMyDogIds(db, me, kindergartenId);
    if (dogIds.length === 0) return res.status(200).json({ items: [] });
    [rows] = await db.query(
      `SELECT DATE_FORMAT(photo_date, '%Y-%m-%d') AS d, COUNT(*) AS cnt, 0 AS pending
         FROM dog_photos
        WHERE kindergarten_id = ? AND classify_status = 'done' AND dog_id IN (?)
          AND photo_date >= ? AND photo_date < DATE_ADD(?, INTERVAL 1 MONTH)
        GROUP BY photo_date ORDER BY photo_date`,
      [kindergartenId, dogIds, from, from]
    );
  }
  return res.status(200).json({
    items: rows.map((r) => ({ date: r.d, count: Number(r.cnt), pending: Number(r.pending) }))
  });
}

// ---------- GET download: 사진 저장 ----------
async function download(req, res, me, db, kindergartenId) {
  const [rows] = await db.query(
    `${PHOTO_SELECT} WHERE p.id = ? AND p.kindergarten_id = ?`,
    [Number(req.query.photoId), kindergartenId]
  );
  const photo = rows[0];
  if (!photo) return res.status(404).json({ message: '사진을 찾을 수 없습니다.' });

  // 보호자는 분류가 끝난 내 반려견 사진만
  if (me.role !== 'teacher') {
    const dogIds = await getMyDogIds(db, me, kindergartenId);
    if (photo.classify_status !== 'done' || !dogIds.includes(photo.dog_id)) {
      return res.status(403).json({ message: '내 반려견 사진만 저장할 수 있습니다.' });
    }
  }

  const ext = photo.image_url.split('.').pop();
  const fileName = `멍세권_${photo.dog_name || '사진'}_${photo.photo_date}_${photo.id}.${ext}`;
  return res.status(200).json({ url: await createDownloadUrl(photo.image_url, fileName) });
}

// ---------- GET dogs ----------
async function dogs(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const [rows] = await db.query(
    `SELECT d.id, d.name, d.breed, u.nickname AS owner_nickname,
            (SELECT COUNT(*) FROM dog_embeddings e WHERE e.dog_id = d.id) AS face_count
       FROM kindergarten_dogs kd
       JOIN dogs d ON d.id = kd.dog_id
       JOIN users u ON u.id = d.owner_id
       JOIN kindergarten_members km
         ON km.kindergarten_id = kd.kindergarten_id AND km.user_id = d.owner_id AND km.status = 'approved'
      WHERE kd.kindergarten_id = ?
      ORDER BY d.name`,
    [kindergartenId]
  );
  return res.status(200).json({ items: rows });
}

// ---------- POST prepare: 업로드 주소 발급 ----------
async function prepare(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  const date = body.date;
  const files = Array.isArray(body.files) ? body.files : [];

  if (!isDate(date)) return res.status(400).json({ message: '날짜를 확인해 주세요.' });
  const problem = checkFiles(files, MAX_FILES);
  if (problem) return res.status(400).json({ message: problem });

  // 파일 이름은 추측할 수 없는 무작위 이름으로 저장합니다.
  const uploads = await Promise.all(
    files.map(async (f) => {
      const key = `photos/${kindergartenId}/${date}/${crypto.randomUUID()}.${TYPES[f.type]}`;
      return { key, contentType: f.type, uploadUrl: await createUploadUrl(key, f.type) };
    })
  );
  return res.status(200).json({ uploads });
}

// ---------- POST confirm: DB에 분류 대기로 저장 ----------
async function confirm(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  const date = body.date;
  const keys = [...new Set(Array.isArray(body.keys) ? body.keys : [])];

  if (!isDate(date)) return res.status(400).json({ message: '날짜를 확인해 주세요.' });
  if (keys.length === 0 || keys.length > MAX_FILES) {
    return res.status(400).json({ message: '저장할 사진이 없습니다.' });
  }

  // 내 유치원 폴더에 있는, 이 서버가 만든 이름인지 확인
  const pattern = new RegExp(
    `^photos/${kindergartenId}/${date}/[0-9a-f-]{36}\\.(jpg|png|webp)$`
  );
  if (keys.some((k) => !pattern.test(k))) {
    return res.status(400).json({ message: '잘못된 사진 정보입니다.' });
  }

  // 이미 저장된 사진은 건너뛰기 (같은 요청을 두 번 보냈을 때)
  const [existing] = await db.query('SELECT image_url FROM dog_photos WHERE image_url IN (?)', [keys]);
  const already = new Set(existing.map((r) => r.image_url));

  const saved = [];
  const missing = [];
  for (const key of keys) {
    if (already.has(key)) continue;
    const info = await getObjectInfo(key); // R2에 실제로 올라왔는지 확인
    if (!info) {
      missing.push(key);
      continue;
    }
    if (info.size > MAX_SIZE) {
      await deleteObject(key);
      missing.push(key);
      continue;
    }
    await db.query(
      `INSERT INTO dog_photos (kindergarten_id, photo_date, image_url, uploaded_by, classify_status)
       VALUES (?, ?, ?, ?, 'pending')`,
      [kindergartenId, date, key, me.id]
    );
    saved.push(key);
  }

  // 응답은 바로 보내고, 뒤에서 AI 분류 (화면은 기다리지 않음)
  if (saved.length > 0 && dogServerConfigured()) {
    waitUntil(
      classifyPending(db, kindergartenId, 240000).catch((error) => console.error('AI classify failed:', error))
    );
  }
  return res.status(201).json({
    message: `사진 ${saved.length}장을 올렸습니다.${missing.length ? ` (${missing.length}장 실패)` : ''} AI 분류를 기다리는 중이에요.`,
    saved: saved.length,
    failed: missing.length
  });
}

// ---------- POST assign: 선생님이 직접 분류 ----------
async function assign(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  const photoId = Number(body.photoId);
  const dogId = body.dogId === null || body.dogId === '' ? null : Number(body.dogId);

  const [photos] = await db.query(
    'SELECT id, image_url FROM dog_photos WHERE id = ? AND kindergarten_id = ?',
    [photoId, kindergartenId]
  );
  if (photos.length === 0) return res.status(404).json({ message: '사진을 찾을 수 없습니다.' });

  if (dogId !== null && !(await isOurDog(db, kindergartenId, dogId))) {
    return res.status(400).json({ message: '우리 유치원 반려견만 선택할 수 있습니다.' });
  }

  await db.query(
    `UPDATE dog_photos
        SET dog_id = ?, suggested_dog_id = NULL, classify_status = ?, confidence = NULL,
            classified_by = 'teacher', classified_at = NOW()
      WHERE id = ?`,
    [dogId, dogId === null ? 'unknown' : 'done', photoId]
  );

  // 선생님이 확인한 사진만 AI가 배웁니다. (잘못 배운 내용은 지우기)
  await db.query('DELETE FROM dog_embeddings WHERE photo_id = ?', [photoId]);
  if (dogId !== null && dogServerConfigured()) {
    waitUntil(
      learnDog(db, dogId, photos[0].image_url, photoId).catch((error) => console.error('AI learn failed:', error))
    );
  }
  return res.status(200).json({ message: dogId === null ? '미분류로 바꿨습니다.' : '반려견을 지정했습니다.' });
}

// ---------- POST classify: AI 분류 지금 실행 ----------
async function classify(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  if (!dogServerConfigured()) {
    return res.status(503).json({ message: 'AI 분류 서버가 아직 연결되지 않았습니다. (DOG_SERVER_URL, AI_API_KEY 설정 필요)' });
  }

  let result;
  try {
    result = await classifyPending(db, kindergartenId, 120000);
  } catch (error) {
    console.error('AI classify failed:', error);
    return res.status(502).json({ message: 'AI 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.' });
  }

  const { done, unknown, failed, left, needProfiles } = result;
  let message;
  if (needProfiles) {
    message = '먼저 "강아지 얼굴 등록"에서 강아지 사진을 등록해 주세요.';
  } else if (done + unknown + failed === 0) {
    message = left ? '잠시 후 다시 시도해 주세요.' : '분류할 사진이 없습니다.';
  } else {
    message = `AI 분류: 완료 ${done}장, 확인 필요 ${unknown}장`;
    if (failed) message += `, 오류 ${failed}장`;
    if (left) message += ` (${left}장 남음, 한 번 더 눌러 주세요)`;
  }
  return res.status(200).json({ message, result });
}

// ---------- POST profilePrepare: 얼굴 등록 사진 업로드 주소 ----------
async function profilePrepare(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  const dogId = Number(body.dogId);
  const files = Array.isArray(body.files) ? body.files : [];
  const problem = checkFiles(files, MAX_PROFILE_FILES);
  if (problem) return res.status(400).json({ message: problem });
  if (!(await isOurDog(db, kindergartenId, dogId))) {
    return res.status(400).json({ message: '우리 유치원 반려견만 등록할 수 있습니다.' });
  }
  const uploads = await Promise.all(
    files.map(async (f) => {
      const key = `profiles/${kindergartenId}/${dogId}/${crypto.randomUUID()}.${TYPES[f.type]}`;
      return { key, contentType: f.type, uploadUrl: await createUploadUrl(key, f.type) };
    })
  );
  return res.status(200).json({ uploads });
}

// ---------- POST profileConfirm: 강아지 얼굴 등록 ----------
async function profileConfirm(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  if (!dogServerConfigured()) {
    return res.status(503).json({ message: 'AI 분류 서버가 아직 연결되지 않았습니다. (DOG_SERVER_URL, AI_API_KEY 설정 필요)' });
  }
  const body = readBody(req);
  const dogId = Number(body.dogId);
  const keys = [...new Set(Array.isArray(body.keys) ? body.keys : [])];
  if (!(await isOurDog(db, kindergartenId, dogId))) {
    return res.status(400).json({ message: '우리 유치원 반려견만 등록할 수 있습니다.' });
  }
  const pattern = new RegExp(`^profiles/${kindergartenId}/${dogId}/[0-9a-f-]{36}\\.(jpg|png|webp)$`);
  if (keys.length === 0 || keys.length > MAX_PROFILE_FILES || keys.some((k) => !pattern.test(k))) {
    return res.status(400).json({ message: '잘못된 사진 정보입니다.' });
  }

  const count = { ok: 0, none: 0, many: 0, error: 0 };
  await Promise.all(
    keys.map(async (key) => {
      try {
        const info = await getObjectInfo(key);
        if (!info || info.size > MAX_SIZE) throw new Error('사진이 없거나 너무 큽니다.');
        count[await learnDog(db, dogId, key)] += 1;
      } catch (error) {
        console.error('Profile photo failed:', error);
        count.error += 1;
      }
      // 숫자로 바꾼 뒤에는 원본 사진이 필요 없어서 지웁니다.
      await deleteObject(key).catch(() => {});
    })
  );

  const notes = [];
  if (count.none) notes.push(`강아지를 못 찾음 ${count.none}장`);
  if (count.many) notes.push(`여러 마리가 나옴 ${count.many}장`);
  if (count.error) notes.push(`오류 ${count.error}장`);
  const tail = notes.length ? ` (제외: ${notes.join(', ')})` : '';
  if (count.ok === 0) return res.status(422).json({ message: `등록하지 못했습니다.${tail}` });
  return res.status(201).json({ message: `${count.ok}장을 등록했습니다.${tail}` });
}

// ---------- POST profileReset: 얼굴 정보 지우기 ----------
async function profileReset(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const dogId = Number(readBody(req).dogId);
  if (!(await isOurDog(db, kindergartenId, dogId))) {
    return res.status(400).json({ message: '우리 유치원 반려견만 바꿀 수 있습니다.' });
  }
  await db.query('DELETE FROM dog_embeddings WHERE dog_id = ?', [dogId]);
  return res.status(200).json({ message: '얼굴 정보를 지웠습니다. 사진을 다시 등록해 주세요.' });
}

// ---------- POST remove: 사진 삭제 ----------
async function remove(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  const [rows] = await db.query(
    'SELECT id, image_url FROM dog_photos WHERE id = ? AND kindergarten_id = ?',
    [Number(body.photoId), kindergartenId]
  );
  if (rows.length === 0) return res.status(404).json({ message: '사진을 찾을 수 없습니다.' });

  await db.query('DELETE FROM dog_photos WHERE id = ?', [rows[0].id]);
  try {
    await deleteObject(rows[0].image_url);
  } catch (error) {
    console.error('R2 delete failed:', error); // DB에서는 지웠으니 화면에는 안 보입니다.
  }
  return res.status(200).json({ message: '사진을 삭제했습니다.' });
}
