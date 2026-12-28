// POST /api/auth/signup  회원가입
// 보호자(owner): users 1줄 + dogs 여러 줄을 한 번에(트랜잭션) 저장
// 선생님(teacher): users 1줄만 저장
import bcrypt from 'bcryptjs';
import { getPool, normalizePhone, isValidPhone, readBody } from '../_lib/db.js';
import { createToken, loadUserProfile } from '../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'POST 요청만 사용할 수 있습니다.' });
  }

  const body = readBody(req);
  const role = body.role;
  const phone = normalizePhone(body.phone);
  const password = String(body.password || '');
  const name = String(body.name || '').trim();
  const nickname = String(body.nickname || '').trim();
  const address = String(body.address || '').trim();
  const dogs = Array.isArray(body.dogs) ? body.dogs : [];

  // ---------- 1. 입력값 검사 ----------
  if (role !== 'owner' && role !== 'teacher') {
    return res.status(400).json({ message: '회원 유형을 선택해 주세요.' });
  }
  if (body.agreeTerms !== true || body.over14 !== true) {
    return res.status(400).json({ message: '이용약관 동의와 만 14세 이상 확인이 필요합니다.' });
  }
  if (!isValidPhone(phone)) {
    return res.status(400).json({ message: '휴대폰 번호를 정확히 입력해 주세요. (예: 010-1234-5678)' });
  }
  if (password.length < 8) {
    return res.status(400).json({ message: '비밀번호는 8자 이상으로 입력해 주세요.' });
  }
  if (!name || name.length > 50) {
    return res.status(400).json({ message: '이름을 입력해 주세요.' });
  }
  if (!nickname || nickname.length > 50) {
    return res.status(400).json({ message: '닉네임을 입력해 주세요.' });
  }
  if (!address || address.length > 255) {
    return res.status(400).json({ message: '사는 지역을 입력해 주세요.' });
  }

  // 보호자는 반려견을 1마리 이상 등록해야 합니다.
  const cleanDogs = dogs
    .map((d) => ({
      name: String(d?.name || '').trim(),
      breed: String(d?.breed || '').trim()
    }))
    .filter((d) => d.name);

  if (role === 'owner') {
    if (cleanDogs.length === 0) {
      return res.status(400).json({ message: '반려견을 한 마리 이상 등록해 주세요.' });
    }
    if (cleanDogs.length > 10) {
      return res.status(400).json({ message: '반려견은 한 번에 10마리까지 등록할 수 있습니다.' });
    }
    const bad = cleanDogs.find((d) => d.name.length > 50 || !d.breed || d.breed.length > 50);
    if (bad) {
      return res.status(400).json({ message: '반려견 이름과 견종을 확인해 주세요.' });
    }
  }

  // ---------- 2. DB 저장 ----------
  let conn;
  try {
    const db = getPool();

    // 같은 전화번호로 가입한 사람이 있는지 먼저 확인
    const [exists] = await db.query('SELECT id FROM users WHERE phone = ?', [phone]);
    if (exists.length > 0) {
      return res.status(409).json({ message: '이미 가입된 휴대폰 번호입니다.' });
    }

    // 비밀번호는 그대로 저장하지 않고 암호화(해시)해서 저장합니다.
    const passwordHash = await bcrypt.hash(password, 10);

    conn = await db.getConnection();
    await conn.beginTransaction();

    const [result] = await conn.query(
      `INSERT INTO users (role, phone, password_hash, name, nickname, address)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [role, phone, passwordHash, name, nickname, address]
    );
    const userId = result.insertId;

    if (role === 'owner') {
      for (const dog of cleanDogs) {
        await conn.query(
          'INSERT INTO dogs (owner_id, name, breed) VALUES (?, ?, ?)',
          [userId, dog.name, dog.breed]
        );
      }
    }

    await conn.commit();

    const user = await loadUserProfile(db, userId);
    const token = createToken(user);
    return res.status(201).json({ message: '회원가입이 완료되었습니다.', token, user });
  } catch (error) {
    if (conn) {
      try { await conn.rollback(); } catch { /* 무시 */ }
    }
    // 거의 동시에 같은 번호로 가입한 경우 (UNIQUE 제약 위반)
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: '이미 가입된 휴대폰 번호입니다.' });
    }
    console.error('Signup error:', error);
    return res.status(500).json({ message: '회원가입 중 서버 오류가 발생했습니다.' });
  } finally {
    if (conn) conn.release();
  }
}
