// 그림일기 서버(api/diary.js) 호출 함수 모음
import { request } from './authApi';
import { saveFile, saveMessage } from './saveFile';

const BASE = '/api/diary';
const post = (action, body) =>
  request(`${BASE}?action=${action}`, { method: 'POST', body: JSON.stringify(body) });

export const fetchDiary = (dogId, date) => request(`${BASE}?action=get&dogId=${dogId}&date=${date}`);
// 이번 주(월요일 날짜부터 7일)에 그림일기가 있는 날
export const fetchDiaryWeek = (dogId, monday) => request(`${BASE}?action=week&dogId=${dogId}&date=${monday}`);
export const wakeDiaryServer = () => post('wake', {});
export const writeDiaryText = (dogId, keywords) => post('write', { dogId, keywords });
export const saveDiary = (diary) => post('save', diary);
export const redrawDiary = (dogId, date) => post('redraw', { dogId, date });
export const deleteDiary = (dogId, date) => post('remove', { dogId, date });

// 그림일기 저장. 결과로 화면에 띄울 안내 문구를 돌려줍니다. (저장을 취소하면 빈 글자)
export async function downloadDiaryImage(diary) {
  const fileName = `멍세권_그림일기_${diary.dogName}_${diary.date}.png`;
  const result = await saveFile({
    fileName,
    getBlob: () => makeDiaryImage(diary),
    download: async () => {
      const url = URL.createObjectURL(await makeDiaryImage(diary));
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  });
  return saveMessage(result, '그림일기를 저장했습니다!');
}

// 그림 + 글을 그림일기 한 장(PNG)으로 만들기
async function makeDiaryImage({ date, title, content, pictureUrl }) {
  // 화면에 보이던 사진 캐시를 쓰면 브라우저가 막을 수 있어서 새로 받습니다.
  const res = await fetch(pictureUrl, { cache: 'no-store' });
  if (!res.ok) throw new Error('그림을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.');
  const picture = await createImageBitmap(await res.blob());

  const W = 1000;
  const PAD = 60;
  const inner = W - PAD * 2;
  const imgH = Math.round((picture.height / picture.width) * inner);
  const font = "44px Gaegu, 'Malgun Gothic', sans-serif";
  await document.fonts.load("44px Gaegu", content).catch(() => {});

  const canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d');
  ctx.font = font;
  const lines = [];
  let line = '';
  for (const ch of content) {
    if (ch === '\n' || ctx.measureText(line + ch).width > inner - 40) {
      lines.push(line.trim());
      line = ch === '\n' ? '' : ch;
    } else {
      line += ch;
    }
  }
  if (line.trim()) lines.push(line.trim());

  canvas.width = W;
  canvas.height = 130 + imgH + 50 + lines.length * 64 + 50;
  ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#78350f';
  ctx.font = "bold 40px Gaegu, 'Malgun Gothic', sans-serif";
  ctx.fillText(date, PAD, 80);
  ctx.textAlign = 'right';
  ctx.fillText(title, W - PAD, 80, inner - 260);
  ctx.textAlign = 'left';
  ctx.drawImage(picture, PAD, 120, inner, imgH);
  ctx.fillStyle = '#1f2937';
  ctx.font = font;
  lines.forEach((t, i) => ctx.fillText(t, PAD + 20, 120 + imgH + 75 + i * 64));

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
