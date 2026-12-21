// 로그인 토큰(JWT) 공통 파일
import jwt from 'jsonwebtoken';

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET 환경 변수가 설정되지 않았습니다.');
  }
  return secret;
}

// 로그인 성공 시 발급하는 토큰 (7일 유지)
export function createToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, getSecret(), { expiresIn: '7d' });
}

// 요청 헤더 Authorization: Bearer <토큰> 에서 사용자 정보를 꺼냅니다.
// 토큰이 없거나 틀리면 null을 돌려줍니다.
export function getUserFromRequest(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return null;
  try {
    return jwt.verify(token, getSecret()); // { id, role }
  } catch {
    return null;
  }
}

// DB에서 회원 + 반려견 목록을 읽어 화면에 보낼 모양으로 만듭니다.
// password_hash 는 절대 내보내지 않습니다.
export async function loadUserProfile(db, userId) {
  const [users] = await db.query(
    'SELECT id, role, phone, name, nickname, address, created_at FROM users WHERE id = ?',
    [userId]
  );
  if (users.length === 0) return null;

  const user = users[0];
  let dogs = [];
  if (user.role === 'owner') {
    const [rows] = await db.query(
      'SELECT id, name, breed FROM dogs WHERE owner_id = ? ORDER BY id',
      [userId]
    );
    dogs = rows;
  }

  return {
    id: user.id,
    role: user.role,
    phone: user.phone,
    name: user.name,
    nickname: user.nickname,
    address: user.address,
    dogs
  };
}
