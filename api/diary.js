// /api/diary  반려견 그림일기 (글: Cloud Run / 그림: Cloudflare Workers AI + R2)
//
// GET  ?action=get&dogId=&date=YYYY-MM-DD   그 날짜 그림일기 (그림이 완성됐는지도 함께)
// GET  ?action=week&dogId=&date=월요일날짜     그 주(7일)에 그림일기가 있는 날
// POST ?action=wake                         선생님: 쉬고 있는 일기 서버 깨우기
// POST ?action=write                        선생님: { dogId, keywords } → AI가 쓴 글 (저장 전)
// POST ?action=save                         선생님: { dogId, date, photoId, keywords, title, content }
// POST ?action=redraw                       선생님: { dogId, date } → 같은 사진으로 그림만 다시 그리기
// POST ?action=remove                       선생님: { dogId, date }
//
// 그림은 이렇게 만들어집니다.
//   CF_AI_TOKEN 있음: 저장하면 뒤에서 Workers AI가 그려 diary/output/ 에 저장 (몇 초)
//   CF_AI_TOKEN 없음: 사진을 diary/input/ 에 복사 → Colab 노트북이 diary/output/ 에 그림 저장
import crypto from 'node:crypto';
import { waitUntil } from '@vercel/functions';
import { getPool, readBody } from './_lib/db.js';
import { getUserFromRequest } from './_lib/auth.js';
import { copyObject, createViewUrl, deleteObject, getObjectBytes, getObjectInfo, putObject } from './_lib/r2.js';
import { AiError, diaryServerConfigured, wakeDiaryServer, writeDiary } from './_lib/ai.js';
import { errorKey, idOf, pictureFiles } from './_lib/pictureFiles.js';
import { DrawError, drawConfigured, drawPicture } from './_lib/draw.js';

// 쉬고 있던 일기 서버는 모델을 불러오는 데 시간이 걸려서 넉넉히 (초)
export const config = { maxDuration: 300 };

export default async function handler(req, res) {
  const me = getUserFromRequest(req);
  if (!me) return res.status(401).json({ message: '로그인이 필요합니다.' });

  const action = String(req.query.action || '');
  const routes = { GET: { get, week }, POST: { wake, write, save, redraw, remove } };
  const fn = routes[req.method]?.[action];
  if (!fn) return res.status(404).json({ message: '알 수 없는 요청입니다.' });
  if (req.method === 'POST' && me.role !== 'teacher') {
    return res.status(403).json({ message: '그림일기는 선생님만 만들 수 있습니다.' });
  }

  try {
    if (action === 'wake') return await wake(req, res);

    const db = getPool();
    const params = req.method === 'GET' ? req.query : readBody(req);
    const dog = await findDog(db, me, Number(params.dogId));
    if (!dog) return res.status(403).json({ message: '이 반려견의 그림일기를 볼 수 없습니다.' });
    if (action !== 'write' && !/^\d{4}-\d{2}-\d{2}$/.test(String(params.date || ''))) {
      return res.status(400).json({ message: '날짜를 확인해 주세요.' });
    }
    return await fn(req, res, me, db, dog, params);
  } catch (error) {
    console.error(`Diary ${action} error:`, error);
    if (error instanceof AiError) {
      const message = error.status === 400 ? error.message : '일기 서버가 준비 중이에요. 1분 뒤 다시 시도해 주세요.';
      return res.status(error.status === 400 ? 400 : 502).json({ message });
    }
    return res.status(500).json({ message: '그림일기 처리 중 서버 오류가 발생했습니다.' });
  }
}

// 선생님: 내 유치원의 승인된 반려견 / 보호자: 승인된 유치원에 다니는 내 반려견
async function findDog(db, me, dogId) {
  if (!Number.isInteger(dogId) || dogId <= 0) return null;
  const [rows] = await db.query(
    `SELECT d.id, d.name, kd.kindergarten_id AS kindergartenId
       FROM kindergarten_dogs kd
       JOIN dogs d ON d.id = kd.dog_id
       JOIN kindergartens k ON k.id = kd.kindergarten_id
       JOIN kindergarten_members km
         ON km.kindergarten_id = kd.kindergarten_id AND km.user_id = d.owner_id AND km.status = 'approved'
      WHERE d.id = ? AND ${me.role === 'teacher' ? 'k.teacher_id = ?' : 'd.owner_id = ?'}
      LIMIT 1`,
    [dogId, me.id]
  );
  return rows[0] || null;
}

const findDiary = async (db, dogId, date) => {
  const [rows] = await db.query('SELECT * FROM picture_diaries WHERE dog_id = ? AND diary_date = ?', [dogId, date]);
  return rows[0] || null;
};

// illustration_url 에는 완성될 그림의 R2 경로(diary/output/번호.png)를 저장합니다.
const outputKey = (id) => `diary/output/${id}.png`;

// 그림 상태: none(사진 없음) | drawing(그리는 중) | done(완성) | failed(실패)
async function pictureStatus(key) {
  if (!key) return 'none';
  if (await getObjectInfo(key)) return 'done';
  return (await getObjectInfo(errorKey(idOf(key)))) ? 'failed' : 'drawing';
}

// 실패한 이유: limit(오늘 무료 사용량을 다 씀) | error
async function failReason(key) {
  const bytes = await getObjectBytes(errorKey(idOf(key))).catch(() => null);
  return bytes && Buffer.from(bytes).toString() === 'limit' ? 'limit' : 'error';
}

// 그림을 그려 R2에 저장. 실패하면 이유를 남겨 화면에 "실패"로 보이게 합니다.
async function drawInBackground(source, key) {
  try {
    await putObject(key, await drawPicture(await getObjectBytes(source)), 'image/png');
  } catch (error) {
    console.error('Draw failed:', error);
    await putObject(errorKey(idOf(key)), error instanceof DrawError ? error.reason : 'error', 'text/plain');
  }
}

// 이 반려견으로 분류된 사진의 R2 경로 (없으면 null)
async function findPhoto(db, dog, photoId) {
  const [rows] = await db.query(
    `SELECT image_url FROM dog_photos
      WHERE id = ? AND kindergarten_id = ? AND dog_id = ? AND classify_status = 'done'`,
    [photoId, dog.kindergartenId, dog.id]
  );
  return rows[0]?.image_url || null;
}

async function deletePicture(key) {
  await Promise.all(pictureFiles(key).map((k) => deleteObject(k).catch((error) => console.error('R2 delete failed:', error))));
}

// ---------- GET week: 이번 주에 그림일기가 있는 날 (날짜 탭 표시용) ----------
async function week(req, res, me, db, dog, params) {
  const [rows] = await db.query(
    `SELECT DATE_FORMAT(diary_date, '%Y-%m-%d') AS d FROM picture_diaries
      WHERE dog_id = ? AND diary_date >= ? AND diary_date < DATE_ADD(?, INTERVAL 7 DAY)
      ORDER BY diary_date`,
    [dog.id, params.date, params.date]
  );
  return res.status(200).json({ dates: rows.map((row) => row.d) });
}

// ---------- GET get ----------
async function get(req, res, me, db, dog, params) {
  const row = await findDiary(db, dog.id, params.date);
  if (!row) return res.status(200).json({ diary: null });
  const picture = await pictureStatus(row.illustration_url);
  return res.status(200).json({
    diary: {
      title: row.title,
      content: row.content,
      keywords: row.keywords,
      photoId: row.source_photo_id,
      picture,
      failReason: picture === 'failed' && me.role === 'teacher' ? await failReason(row.illustration_url) : null,
      canRedraw: me.role === 'teacher' && drawConfigured() && Boolean(row.illustration_url && row.source_photo_id),
      pictureUrl: picture === 'done' ? await createViewUrl(row.illustration_url) : null
    }
  });
}

// ---------- POST wake ----------
async function wake(req, res) {
  if (!diaryServerConfigured()) return res.status(200).json({ ready: false });
  await wakeDiaryServer();
  return res.status(200).json({ ready: true });
}

// ---------- POST write: AI 글쓰기 (저장은 하지 않음) ----------
function cleanKeywords(value) {
  return (Array.isArray(value) ? value : []).map((w) => String(w).trim()).filter(Boolean);
}

async function write(req, res, me, db, dog, params) {
  if (!diaryServerConfigured()) {
    return res.status(503).json({ message: '일기 서버가 아직 연결되지 않았습니다. (DIARY_SERVER_URL, AI_API_KEY 설정 필요)' });
  }
  const words = cleanKeywords(params.keywords);
  if (words.length < 2 || words.length > 5) {
    return res.status(400).json({ message: '단어를 쉼표로 나눠 2~5개 입력해 주세요.' });
  }
  if (!words.every((w) => /^[가-힣0-9 ]{1,20}$/.test(w))) {
    return res.status(400).json({ message: '단어는 한글과 숫자로 20자까지 쓸 수 있습니다.' });
  }
  const result = await writeDiary(words);
  return res.status(200).json({ content: result.text, original: result.original });
}

// ---------- POST save ----------
async function save(req, res, me, db, dog, params) {
  const { date } = params;
  const content = String(params.content || '').trim();
  const title = String(params.title || '').trim() || `${dog.name}의 하루`;
  const keywords = cleanKeywords(params.keywords).join(', ').slice(0, 255);
  const photoId = Number(params.photoId);
  if (!content || content.length > 500) return res.status(400).json({ message: '일기 내용을 500자 이내로 입력해 주세요.' });
  if (title.length > 50) return res.status(400).json({ message: '제목은 50자 이내로 입력해 주세요.' });

  const old = await findDiary(db, dog.id, date);
  let picture = old?.illustration_url || null;
  let source = null; // 새로 그릴 사진
  const samePhoto = Boolean(old && old.source_photo_id === photoId && picture);

  // 사진이 바뀌었거나 지난번에 실패했으면 그림을 새로 그립니다.
  if (!samePhoto || (await pictureStatus(picture)) === 'failed') {
    source = await findPhoto(db, dog, photoId);
    if (!source) return res.status(400).json({ message: `${dog.name}의 사진을 한 장 골라 주세요.` });
    const id = crypto.randomUUID();
    if (!drawConfigured()) await copyObject(source, `diary/input/${id}.${source.split('.').pop()}`);
    picture = outputKey(id);
  }

  await db.query(
    `INSERT INTO picture_diaries
       (dog_id, diary_date, source_photo_id, illustration_url, keywords, title, content, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       source_photo_id = VALUES(source_photo_id), illustration_url = VALUES(illustration_url),
       keywords = VALUES(keywords), title = VALUES(title), content = VALUES(content)`,
    [dog.id, date, photoId, picture, keywords, title, content, me.id]
  );
  // 응답은 바로 보내고, 그림은 뒤에서 그립니다. (그림이 실패해도 글은 저장됨)
  if (source && drawConfigured()) waitUntil(drawInBackground(source, picture));
  if (old && old.illustration_url !== picture) await deletePicture(old.illustration_url);
  return res.status(200).json({ message: '그림일기를 저장했습니다.' });
}

// ---------- POST redraw: 그림만 다시 그리기 ----------
// 새 그림이 완성된 뒤에 바꾸므로, 실패해도 예전 그림은 그대로 남습니다.
async function redraw(req, res, me, db, dog, params) {
  if (!drawConfigured()) {
    return res.status(503).json({ message: '그림 AI가 아직 연결되지 않았습니다. (CF_AI_TOKEN 설정 필요)' });
  }
  const old = await findDiary(db, dog.id, params.date);
  if (!old) return res.status(404).json({ message: '그림일기를 찾을 수 없습니다.' });
  const source = old.source_photo_id && (await findPhoto(db, dog, old.source_photo_id));
  if (!source) return res.status(400).json({ message: '원본 사진이 없어요. 수정을 눌러 사진을 다시 골라 주세요.' });

  let image;
  try {
    // 숫자(seed)를 바꿔야 다른 그림이 나옵니다.
    image = await drawPicture(await getObjectBytes(source), crypto.randomInt(1, 1000000));
  } catch (error) {
    console.error('Redraw failed:', error);
    const message = error.reason === 'limit'
      ? '오늘 그릴 수 있는 그림을 모두 그렸어요. 내일 다시 시도해 주세요.'
      : '그림을 그리지 못했어요. 잠시 후 다시 시도해 주세요.';
    return res.status(502).json({ message });
  }
  const key = outputKey(crypto.randomUUID());
  await putObject(key, image, 'image/png');
  const [result] = await db.query(
    'UPDATE picture_diaries SET illustration_url = ? WHERE id = ? AND illustration_url <=> ?',
    [key, old.id, old.illustration_url]
  );
  if (result.affectedRows === 0) {
    await deletePicture(key);
    return res.status(409).json({ message: '그사이 일기가 바뀌었어요. 다시 확인해 주세요.' });
  }
  await deletePicture(old.illustration_url);
  return res.status(200).json({ message: '그림을 다시 그렸습니다.' });
}

// ---------- POST remove ----------
async function remove(req, res, me, db, dog, params) {
  const old = await findDiary(db, dog.id, params.date);
  if (!old) return res.status(404).json({ message: '그림일기를 찾을 수 없습니다.' });
  await db.query('DELETE FROM picture_diaries WHERE id = ?', [old.id]);
  await deletePicture(old.illustration_url);
  return res.status(200).json({ message: '그림일기를 삭제했습니다.' });
}
