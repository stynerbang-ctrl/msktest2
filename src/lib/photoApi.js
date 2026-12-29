// 유치원 사진 서버(api/photos.js) 호출 함수 모음
import { request } from './authApi';
import { saveFile, saveMessage } from './saveFile';

const BASE = '/api/photos';
const post = (action, body) =>
  request(`${BASE}?action=${action}`, { method: 'POST', body: JSON.stringify(body) });

export const fetchPhotos = (date) => request(`${BASE}?action=list&date=${date}`);
export const fetchPhotoDates = (month) => request(`${BASE}?action=dates&month=${month}`);
// 보호자: 내 반려견 사진 모아보기 (dogId가 없으면 전체, after 다음 사진부터 30장)
export const fetchGallery = (dogId, after) =>
  request(`${BASE}?action=gallery${dogId ? `&dogId=${dogId}` : ''}${after ? `&after=${after}` : ''}`);
export const fetchKindergartenDogs = () => request(`${BASE}?action=dogs`);
export const assignPhotoDog = (photoId, dogId) => post('assign', { photoId, dogId });
export const deletePhoto = (photoId) => post('remove', { photoId });
export const runAiClassify = () => post('classify', {});

export const resetDogProfile = (dogId) => post('profileReset', { dogId });

const fileInfo = (files) => files.map((f) => ({ name: f.name, type: f.type, size: f.size }));

// 임시 업로드 주소로 브라우저가 R2에 직접 올리기 → 성공한 파일 경로 목록
async function putFiles(uploads, files, onProgress) {
  let done = 0;
  onProgress?.(done, files.length);

  const okKeys = [];
  // 한 번에 3장씩 올리기 (너무 많이 동시에 올리면 느려짐)
  for (let i = 0; i < uploads.length; i += 3) {
    await Promise.all(
      uploads.slice(i, i + 3).map(async (u, j) => {
        try {
          const res = await fetch(u.uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Type': u.contentType },
            body: files[i + j]
          });
          if (res.ok) okKeys.push(u.key);
        } catch {
          // 실패한 사진은 건너뜀 (confirm 에서 실패 수로 알려줌)
        }
        done += 1;
        onProgress?.(done, files.length);
      })
    );
  }

  if (okKeys.length === 0) {
    throw new Error('사진 업로드에 실패했습니다. R2 CORS 설정을 확인해 주세요.');
  }
  return okKeys;
}

// 선생님: 사진 여러 장 업로드
// 1) 서버에서 R2 임시 업로드 주소 받기 → 2) 브라우저가 R2로 직접 올리기 → 3) 서버에 완료 알리기
export async function uploadPhotos(date, files, onProgress) {
  const { uploads } = await post('prepare', { date, files: fileInfo(files) });
  return post('confirm', { date, keys: await putFiles(uploads, files, onProgress) });
}

// 선생님: 강아지 얼굴 등록 (한 마리만 나온 사진 여러 장)
export async function uploadDogProfile(dogId, files) {
  const { uploads } = await post('profilePrepare', { dogId, files: fileInfo(files) });
  return post('profileConfirm', { dogId, keys: await putFiles(uploads, files) });
}

// 사진 파일로 저장 ("사진 저장" 버튼)
// 누를 때마다 서버에서 새 내려받기 주소(5분)를 받아서 저장하므로,
// 페이지를 오래 열어 두었어도 저장이 됩니다.
// 결과로 화면에 띄울 안내 문구를 돌려줍니다. (저장을 취소하면 빈 글자)
export async function downloadPhoto(photo) {
  const getUrl = async () => (await request(`${BASE}?action=download&photoId=${photo.id}`)).url;
  const ext = photo.url.split('?')[0].split('.').pop();

  const result = await saveFile({
    fileName: `멍세권_${photo.dogName || '사진'}_${photo.date}_${photo.id}.${ext}`,
    getBlob: async () => {
      const res = await fetch(await getUrl(), { cache: 'no-store' });
      if (!res.ok) throw new Error('사진을 불러오지 못했습니다.');
      return res.blob();
    },
    download: async () => {
      const a = document.createElement('a');
      a.href = await getUrl();
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  });
  return saveMessage(result, '사진을 저장했습니다!');
}

// 오늘 날짜 YYYY-MM-DD (한국 시간 기준, 내 컴퓨터 시계)
export function todayString() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// 이번 주 월요일~일요일 (예: { date: '2026-12-28', label: '28(월)' })
export function thisWeekDays() {
  const [year, month, day] = todayString().split('-').map(Number);
  const fromMonday = (new Date(year, month - 1, day).getDay() + 6) % 7; // 월요일이면 0, 일요일이면 6
  return ['월', '화', '수', '목', '금', '토', '일'].map((name, i) => {
    const d = new Date(year, month - 1, day - fromMonday + i);
    const pad = (n) => String(n).padStart(2, '0');
    return {
      date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
      label: `${d.getDate()}(${name})`
    };
  });
}

// 이번 주에 사진 있는 날 (한 주가 두 달에 걸치면 두 달 모두 조회)
export async function fetchWeekPhotoDates() {
  const week = thisWeekDays().map((d) => d.date);
  const months = [...new Set(week.filter((d) => d <= todayString()).map((d) => d.slice(0, 7)))];
  const results = await Promise.all(months.map(fetchPhotoDates));
  return results.flatMap((r) => r.items).filter((d) => week.includes(d.date));
}
