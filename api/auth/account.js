// /api/auth/account  회원정보 수정 · 비밀번호 변경 · 회원탈퇴 · 아이디/비밀번호 찾기
//
// 로그인 필요
// POST ?action=update           { name, nickname, address, dogs: [{ id?, name, breed }] }
// POST ?action=changePassword   { password, newPassword }
// GET  ?action=withdrawInfo     탈퇴하면 삭제되는 내용 개수
// POST ?action=withdraw         { password, agree: true }
//
// 로그인 전
// POST ?action=findId           { name, nickname } → 가운데를 가린 휴대폰 번호
// POST ?action=resetPassword    { phone, name, nickname, newPassword }
import bcrypt from 'bcryptjs';
import { waitUntil } from '@vercel/functions';
import { getPool, normalizePhone, readBody } from '../_lib/db.js';
import { getUserFromRequest, loadUserProfile } from '../_lib/auth.js';
import { deleteObject } from '../_lib/r2.js';
import { pictureFiles } from '../_lib/pictureFiles.js';

const PUBLIC = { POST: { findId, resetPassword } };
const PRIVATE = { GET: { withdrawInfo }, POST: { update, changePassword, withdraw } };

// 사용자에게 그대로 보여 줄 오류 (트랜잭션 안에서 던지면 모두 취소됩니다)
class UserError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export default async function handler(req, res) {
  const action = String(req.query.action || '');
  const pick = (routes) => (Object.hasOwn(routes[req.method] || {}, action) ? routes[req.method][action] : null);
  const open = pick(PUBLIC);
  const locked = pick(PRIVATE);
  if (!open && !locked) return res.status(404).json({ message: '알 수 없는 요청입니다.' });

  try {
    const db = getPool();
    const body = readBody(req);
    if (open) return await open(res, db, body);

    const token = getUserFromRequest(req);
    const [rows] = token ? await db.query('SELECT * FROM users WHERE id = ?', [token.id]) : [[]];
    if (rows.length === 0) return res.status(401).json({ message: '로그인이 필요합니다.' });
    return await locked(res, db, body, rows[0]);
  } catch (error) {
    if (error instanceof UserError) return res.status(error.status).json({ message: error.message });
    console.error(`Account ${action} error:`, error);
    return res.status(500).json({ message: '처리 중 서버 오류가 발생했습니다.' });
  }
}

// ---------- 공통 ----------
const text = (v) => String(v ?? '').trim();

function checkNewPassword(value) {
  const password = String(value || '');
  if (password.length < 8) throw new UserError(400, '새 비밀번호는 8자 이상으로 입력해 주세요.');
  return password;
}

async function checkPassword(me, password) {
  // 401이 아닌 400: 로그인은 되어 있고, 입력한 비밀번호만 틀린 경우
  if (!(await bcrypt.compare(String(password || ''), me.password_hash))) {
    throw new UserError(400, '비밀번호가 올바르지 않습니다.');
  }
}

// 여러 작업을 한 번에 저장하고, 중간에 실패하면 모두 취소합니다.
async function transaction(db, work) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback().catch(() => {});
    throw error;
  } finally {
    conn.release();
  }
}

// R2 파일 지우기 (DB 저장이 끝난 뒤, 응답을 보내고 나서 뒤에서 실행)
function deleteFiles(keys) {
  const list = [...new Set(keys.filter(Boolean))];
  const work = async () => {
    for (let i = 0; i < list.length; i += 20) {
      await Promise.all(
        list.slice(i, i + 20).map((key) =>
          deleteObject(key).catch((error) => console.error('R2 delete failed:', key, error))
        )
      );
    }
  };
  if (list.length > 0) waitUntil(work());
}

const count = async (db, sql, params) => Number((await db.query(sql, params))[0][0].n);

// ---------- POST update: 회원정보 수정 ----------
async function update(res, db, body, me) {
  const name = text(body.name);
  const nickname = text(body.nickname);
  const address = text(body.address);
  if (!name || name.length > 50) throw new UserError(400, '이름을 입력해 주세요.');
  if (!nickname || nickname.length > 50) throw new UserError(400, '닉네임을 입력해 주세요.');
  if (!address || address.length > 255) throw new UserError(400, '사는 지역을 입력해 주세요.');

  const dogs = (Array.isArray(body.dogs) ? body.dogs : []).map((d) => ({
    id: d?.id ? Number(d.id) : null,
    name: text(d?.name),
    breed: text(d?.breed)
  }));
  if (me.role === 'owner') {
    if (dogs.length === 0) throw new UserError(400, '반려견을 한 마리 이상 등록해 주세요.');
    if (dogs.length > 10) throw new UserError(400, '반려견은 10마리까지 등록할 수 있습니다.');
    if (dogs.some((d) => !d.name || d.name.length > 50 || !d.breed || d.breed.length > 50)) {
      throw new UserError(400, '반려견 이름과 견종을 확인해 주세요.');
    }
  }

  const { files, leftKindergarten } = await transaction(db, async (conn) => {
    await conn.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [me.id]);
    await conn.query('UPDATE users SET name = ?, nickname = ?, address = ? WHERE id = ?', [
      name, nickname, address, me.id
    ]);
    if (me.role !== 'owner') return { files: [], leftKindergarten: false };

    const [rows] = await conn.query('SELECT id FROM dogs WHERE owner_id = ?', [me.id]);
    const mine = rows.map((r) => r.id);
    const kept = dogs.filter((d) => d.id).map((d) => d.id);
    if (kept.some((id) => !mine.includes(id)) || new Set(kept).size !== kept.length) {
      throw new UserError(409, '반려견 정보가 바뀌었습니다. 창을 닫고 다시 시도해 주세요.');
    }

    const result = await removeDogs(conn, me.id, mine.filter((id) => !kept.includes(id)));
    for (const d of dogs) {
      if (d.id) await conn.query('UPDATE dogs SET name = ?, breed = ? WHERE id = ?', [d.name, d.breed, d.id]);
      else await conn.query('INSERT INTO dogs (owner_id, name, breed) VALUES (?, ?, ?)', [me.id, d.name, d.breed]);
    }
    return result;
  });

  deleteFiles(files);
  return res.status(200).json({
    message: leftKindergarten
      ? '회원정보를 수정했습니다. 유치원에 등록된 반려견이 없어 유치원 등록도 해제되었습니다.'
      : '회원정보가 수정되었습니다.',
    user: await loadUserProfile(db, me.id)
  });
}

// 반려견 삭제: 특이사항·소통창·그림일기·유치원 등록·얼굴 정보는 DB가 함께 지웁니다. (ON DELETE CASCADE)
// 유치원 사진은 남기고 "미분류"로 되돌립니다. (다른 강아지가 함께 찍혔을 수 있어서)
async function removeDogs(conn, ownerId, dogIds) {
  if (dogIds.length === 0) return { files: [], leftKindergarten: false };
  const [diaries] = await conn.query('SELECT illustration_url FROM picture_diaries WHERE dog_id IN (?)', [dogIds]);
  await conn.query(
    `UPDATE dog_photos
        SET classify_status = 'unknown', dog_id = NULL, confidence = NULL, classified_by = NULL
      WHERE dog_id IN (?)`,
    [dogIds]
  );
  await conn.query('DELETE FROM dogs WHERE id IN (?)', [dogIds]);

  // 유치원에 등록된 반려견이 하나도 안 남으면 등록도 해제 (그래야 다시 신청할 수 있음)
  const [left] = await conn.query(
    `DELETE FROM kindergarten_members
      WHERE user_id = ? AND status IN ('pending', 'approved')
        AND NOT EXISTS (
          SELECT 1 FROM kindergarten_dogs kd JOIN dogs d ON d.id = kd.dog_id
           WHERE kd.kindergarten_id = kindergarten_members.kindergarten_id AND d.owner_id = ?)`,
    [ownerId, ownerId]
  );
  return {
    files: diaries.flatMap((r) => pictureFiles(r.illustration_url)),
    leftKindergarten: left.affectedRows > 0
  };
}

// ---------- POST changePassword ----------
async function changePassword(res, db, body, me) {
  await checkPassword(me, body.password);
  const next = checkNewPassword(body.newPassword);
  if (next === body.password) throw new UserError(400, '지금과 다른 비밀번호를 입력해 주세요.');
  await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(next, 10), me.id]);
  return res.status(200).json({ message: '비밀번호가 변경되었습니다.' });
}

// ---------- 회원탈퇴 ----------
// 다른 보호자의 사진과 일기까지 지워지지 않게, 등록된 보호자가 있는 유치원의 선생님은 탈퇴할 수 없습니다.
const activeMembers = (db, teacherId) =>
  count(
    db,
    `SELECT COUNT(*) AS n FROM kindergarten_members km JOIN kindergartens k ON k.id = km.kindergarten_id
      WHERE k.teacher_id = ? AND km.status IN ('pending', 'approved')`,
    [teacherId]
  );

async function withdrawInfo(res, db, body, me) {
  const id = [me.id];
  const items = [];
  const add = (label, n, unit) => items.push({ label, count: n, unit });

  if (me.role === 'owner') {
    const mine = 'IN (SELECT id FROM dogs WHERE owner_id = ?)';
    add('반려견 정보', await count(db, 'SELECT COUNT(*) AS n FROM dogs WHERE owner_id = ?', id), '마리');
    add('우리 아이가 찍힌 유치원 사진', await count(db, `SELECT COUNT(*) AS n FROM dog_photos WHERE dog_id ${mine}`, id), '장');
    add('그림일기', await count(db, `SELECT COUNT(*) AS n FROM picture_diaries WHERE dog_id ${mine}`, id), '개');
    add('소통창 대화', await count(db, `SELECT COUNT(*) AS n FROM diary_messages WHERE dog_id ${mine}`, id), '개');
    add('작성한 유치원 후기', await count(db, 'SELECT COUNT(*) AS n FROM kindergarten_reviews WHERE user_id = ?', id), '개');
  } else {
    const mine = 'IN (SELECT id FROM kindergartens WHERE teacher_id = ?)';
    add('운영 중인 유치원', await count(db, 'SELECT COUNT(*) AS n FROM kindergartens WHERE teacher_id = ?', id), '곳');
    add('유치원 사진', await count(db, `SELECT COUNT(*) AS n FROM dog_photos WHERE kindergarten_id ${mine}`, id), '장');
    add('공지사항·행사 글', await count(db, `SELECT COUNT(*) AS n FROM kindergarten_posts WHERE kindergarten_id ${mine}`, id), '개');
    add('우리 유치원에 달린 후기', await count(db, `SELECT COUNT(*) AS n FROM kindergarten_reviews WHERE kindergarten_id ${mine}`, id), '개');
  }
  add('커뮤니티 글 (사진 포함)', await count(db, 'SELECT COUNT(*) AS n FROM community_posts WHERE author_id = ?', id), '개');
  add(
    '작성한 댓글',
    (await count(db, 'SELECT COUNT(*) AS n FROM community_comments WHERE author_id = ?', id)) +
      (await count(db, 'SELECT COUNT(*) AS n FROM kindergarten_post_comments WHERE author_id = ?', id)),
    '개'
  );
  return res.status(200).json({
    items,
    activeMembers: me.role === 'teacher' ? await activeMembers(db, me.id) : 0
  });
}

async function withdraw(res, db, body, me) {
  if (body.agree !== true) throw new UserError(400, '안내 내용을 확인하고 동의해 주세요.');
  await checkPassword(me, body.password);

  const files = await transaction(db, async (conn) => {
    await conn.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [me.id]);
    const keys = [];
    const collect = async (sql, params, toFiles = (key) => [key]) => {
      const [rows] = await conn.query(sql, params);
      keys.push(...rows.flatMap((r) => (r.file ? toFiles(r.file) : [])));
    };

    if (me.role === 'owner') {
      const [dogs] = await conn.query('SELECT id FROM dogs WHERE owner_id = ?', [me.id]);
      const dogIds = dogs.map((d) => d.id);
      if (dogIds.length > 0) {
        await collect('SELECT image_url AS file FROM dog_photos WHERE dog_id IN (?)', [dogIds]);
        await collect('SELECT illustration_url AS file FROM picture_diaries WHERE dog_id IN (?)', [dogIds], pictureFiles);
        await conn.query('DELETE FROM dog_photos WHERE dog_id IN (?)', [dogIds]);
        await conn.query('DELETE FROM dogs WHERE id IN (?)', [dogIds]); // 특이사항·소통창·그림일기 등도 함께 삭제
      }
    } else {
      // 확인하는 사이에 새 신청이 들어오지 않게 유치원을 잠급니다.
      await conn.query('SELECT id FROM kindergartens WHERE teacher_id = ? FOR UPDATE', [me.id]);
      const members = await activeMembers(conn, me.id);
      if (members > 0) {
        throw new UserError(409, `유치원에 등록했거나 신청한 보호자가 ${members}명 있어 탈퇴할 수 없습니다.`);
      }
      await collect(
        `SELECT p.image_url AS file FROM dog_photos p JOIN kindergartens k ON k.id = p.kindergarten_id
          WHERE k.teacher_id = ? OR p.uploaded_by = ?`,
        [me.id, me.id]
      );
      await collect('SELECT illustration_url AS file FROM picture_diaries WHERE created_by = ?', [me.id], pictureFiles);
      await conn.query('DELETE FROM picture_diaries WHERE created_by = ?', [me.id]);
      await conn.query('DELETE FROM dog_photos WHERE uploaded_by = ?', [me.id]);
      await conn.query('DELETE FROM kindergartens WHERE teacher_id = ?', [me.id]); // 유치원에 딸린 정보도 함께 삭제
      await conn.query('DELETE FROM kindergarten_posts WHERE author_id = ?', [me.id]);
    }

    // 공통: 소통창·커뮤니티 글과 댓글 (글을 지우면 다른 사람이 단 댓글과 사진 정보도 함께 삭제)
    await collect(
      `SELECT i.image_url AS file FROM community_post_images i JOIN community_posts p ON p.id = i.post_id
        WHERE p.author_id = ?`,
      [me.id]
    );
    await conn.query('DELETE FROM diary_messages WHERE sender_id = ?', [me.id]);
    await conn.query('DELETE FROM community_comments WHERE author_id = ?', [me.id]);
    await conn.query('DELETE FROM community_posts WHERE author_id = ?', [me.id]);
    await conn.query('DELETE FROM users WHERE id = ?', [me.id]); // 행사 댓글·유치원 등록도 함께 삭제
    return keys;
  });

  deleteFiles(files);
  return res.status(200).json({ message: '회원탈퇴가 완료되었습니다.' });
}

// ---------- POST findId: 아이디(휴대폰 번호) 찾기 ----------
// 남의 번호를 알아내는 데 쓰이지 않게 가운데 번호는 가립니다.
async function findId(res, db, body) {
  const name = text(body.name);
  const nickname = text(body.nickname);
  if (!name || !nickname) throw new UserError(400, '이름과 닉네임을 입력해 주세요.');
  const [rows] = await db.query(
    'SELECT phone, role FROM users WHERE name = ? AND nickname = ? ORDER BY id LIMIT 5',
    [name, nickname]
  );
  if (rows.length === 0) throw new UserError(404, '일치하는 회원이 없습니다.');
  return res.status(200).json({
    items: rows.map((r) => ({ phone: `${r.phone.slice(0, 3)}-****-${r.phone.slice(-4)}`, role: r.role }))
  });
}

// ---------- POST resetPassword: 비밀번호 재설정 ----------
// 주의: 문자 인증이 없어서, 세 가지 정보를 모두 아는 사람은 비밀번호를 바꿀 수 있습니다.
// 실제 서비스로 운영할 때는 휴대폰 문자 인증을 추가해야 합니다.
async function resetPassword(res, db, body) {
  const phone = normalizePhone(body.phone);
  const name = text(body.name);
  const nickname = text(body.nickname);
  if (!phone || !name || !nickname) throw new UserError(400, '휴대폰 번호, 이름, 닉네임을 모두 입력해 주세요.');
  const next = checkNewPassword(body.newPassword);

  const [rows] = await db.query('SELECT id FROM users WHERE phone = ? AND name = ? AND nickname = ?', [
    phone, name, nickname
  ]);
  // 어떤 정보가 틀렸는지는 알려 주지 않습니다.
  if (rows.length === 0) throw new UserError(404, '입력한 정보와 일치하는 회원이 없습니다.');
  await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(next, 10), rows[0].id]);
  return res.status(200).json({ message: '비밀번호를 새로 설정했습니다. 새 비밀번호로 로그인해 주세요.' });
}
