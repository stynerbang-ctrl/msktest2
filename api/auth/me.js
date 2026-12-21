// GET /api/auth/me  저장된 토큰으로 내 정보 다시 불러오기
// 새로고침해도 로그인이 유지되게 할 때 사용합니다.
// 나중에 유치원·커뮤니티 API에서도 getUserFromRequest(req)로 권한(선생님/보호자)을 확인하면 됩니다.
import { getPool } from '../_lib/db.js';
import { getUserFromRequest, loadUserProfile } from '../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'GET 요청만 사용할 수 있습니다.' });
  }

  const tokenUser = getUserFromRequest(req);
  if (!tokenUser) {
    return res.status(401).json({ message: '로그인이 필요합니다.' });
  }

  try {
    const user = await loadUserProfile(getPool(), tokenUser.id);
    if (!user) {
      return res.status(401).json({ message: '회원 정보를 찾을 수 없습니다.' });
    }
    return res.status(200).json({ user });
  } catch (error) {
    console.error('Me error:', error);
    return res.status(500).json({ message: '회원 정보를 불러오는 중 오류가 발생했습니다.' });
  }
}
