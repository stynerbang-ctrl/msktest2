// POST /api/auth/login  로그인 (아이디 = 휴대폰 번호)
import bcrypt from 'bcryptjs';
import { getPool, normalizePhone, readBody } from '../_lib/db.js';
import { createToken, loadUserProfile } from '../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'POST 요청만 사용할 수 있습니다.' });
  }

  const body = readBody(req);
  const phone = normalizePhone(body.phone);
  const password = String(body.password || '');

  if (!phone || !password) {
    return res.status(400).json({ message: '휴대폰 번호와 비밀번호를 입력해 주세요.' });
  }

  try {
    const db = getPool();
    const [rows] = await db.query('SELECT id, password_hash FROM users WHERE phone = ?', [phone]);

    // 번호가 없을 때와 비밀번호가 틀렸을 때 같은 메시지를 보여줍니다.
    // (어떤 번호가 가입돼 있는지 남이 알아낼 수 없게)
    const ok = rows.length > 0 && (await bcrypt.compare(password, rows[0].password_hash));
    if (!ok) {
      return res.status(401).json({ message: '휴대폰 번호 또는 비밀번호가 올바르지 않습니다.' });
    }

    const user = await loadUserProfile(db, rows[0].id);
    const token = createToken(user);
    return res.status(200).json({ message: '로그인되었습니다.', token, user });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: '로그인 중 서버 오류가 발생했습니다.' });
  }
}
