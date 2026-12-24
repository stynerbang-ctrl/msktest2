// 회원가입 / 로그인 서버(api/auth/*) 호출 함수 모음
const TOKEN_KEY = 'msk_token';

export async function request(url, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    // 서버가 JSON이 아닌 응답을 준 경우 (예: vite만 켜고 api 서버를 안 켠 경우)
  }

  if (!response.ok) {
    throw new Error(data.message || `서버 요청에 실패했습니다. (${response.status})`);
  }
  return data;
}

export async function signup(form) {
  const data = await request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify(form)
  });
  localStorage.setItem(TOKEN_KEY, data.token);
  return data.user;
}

export async function login(phone, password) {
  const data = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ phone, password })
  });
  localStorage.setItem(TOKEN_KEY, data.token);
  return data.user;
}

// 새로고침 시 저장된 토큰으로 로그인 상태 복구
export async function fetchMe() {
  if (!localStorage.getItem(TOKEN_KEY)) return null;
  try {
    const data = await request('/api/auth/me');
    return data.user;
  } catch {
    localStorage.removeItem(TOKEN_KEY);
    return null;
  }
}

// ---------- 회원정보 수정 · 비밀번호 · 탈퇴 · 찾기 (api/auth/account.js) ----------
const account = (action, body) =>
  request(`/api/auth/account?action=${action}`, body && { method: 'POST', body: JSON.stringify(body) });

export const updateProfile = (form) => account('update', form); // { message, user }
export const changePassword = (password, newPassword) => account('changePassword', { password, newPassword });
export const fetchWithdrawInfo = () => account('withdrawInfo');
export const withdraw = (password) => account('withdraw', { password, agree: true });
export const findId = (name, nickname) => account('findId', { name, nickname });
export const resetPassword = (form) => account('resetPassword', form);

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
}

// 01012345678 → 010-1234-5678 (화면 표시용)
export function formatPhone(value) {
  const d = String(value || '').replace(/\D/g, '').slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}
