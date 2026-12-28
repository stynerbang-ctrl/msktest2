// 유치원 등록·신청·승인 서버(api/kindergartens.js) 호출 함수 모음
import { request } from './authApi';

const BASE = '/api/kindergartens';

// 내 유치원 상태
export const fetchMyKindergarten = () => request(`${BASE}?action=mine`);

// 보호자: 선생님이 등록한 유치원 검색
export const searchKindergartens = (q) =>
  request(`${BASE}?action=search&q=${encodeURIComponent(q || '')}`);

// 선생님: 신청 대기 + 승인 회원 목록
export const fetchMembers = () => request(`${BASE}?action=requests`);

// 선생님: 유치원 등록
export const registerKindergarten = (k) =>
  request(`${BASE}?action=register`, {
    method: 'POST',
    body: JSON.stringify({ name: k.name, address: k.address, lat: k.lat, lng: k.lng })
  });

// 보호자: 등록 신청
export const joinKindergarten = (kindergartenId, dogIds, agreeShare) =>
  request(`${BASE}?action=join`, {
    method: 'POST',
    body: JSON.stringify({ kindergartenId, dogIds, agreeShare })
  });

// 보호자: 대기 중인 신청 취소
export const cancelJoin = () => request(`${BASE}?action=cancel`, { method: 'POST' });

// 선생님: 승인(approve) / 거부(reject)
export const reviewMember = (memberId, decision) =>
  request(`${BASE}?action=review`, {
    method: 'POST',
    body: JSON.stringify({ memberId, decision })
  });

// ---------- 이용 후기 ----------
// 등록된 유치원별 후기 수 · 별점 평균 (로그인 없이 가능)
export const fetchReviewSummary = () => request(`${BASE}?action=reviewSummary`);

// 한 유치원의 후기 목록 + 내가 쓸 수 있는지 (로그인 없이 가능)
export const fetchReviews = (kindergartenId) =>
  request(`${BASE}?action=reviewList&kindergartenId=${encodeURIComponent(kindergartenId)}`);

// 보호자: 후기 쓰기 · 수정
export const saveReview = (kindergartenId, rating, content) =>
  request(`${BASE}?action=reviewSave`, {
    method: 'POST',
    body: JSON.stringify({ kindergartenId, rating, content })
  });

// 보호자: 내 후기 삭제
export const removeReview = (kindergartenId) =>
  request(`${BASE}?action=reviewRemove`, {
    method: 'POST',
    body: JSON.stringify({ kindergartenId })
  });

// 내 주변 시설이 멍세권에 등록된 유치원인지 찾기 (이름이 같고, 주소가 같거나 위치가 150m 안)
const squash = (text) => String(text || '').replace(/[\s()]/g, '').toLowerCase();
export function findRegisteredKindergarten(place, registered = []) {
  return (
    registered.find((one) => {
      if (squash(one.name) !== squash(place.title)) return false;
      if (squash(one.address) === squash(place.address)) return true;
      if (one.lat === null || one.lng === null || !Number.isFinite(place.lat) || !Number.isFinite(place.lng)) return false;
      const meters = Math.hypot((one.lat - place.lat) * 111000, (one.lng - place.lng) * 91000);
      return meters <= 150;
    }) || null
  );
}
