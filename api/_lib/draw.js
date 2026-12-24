// 강아지 사진 → 크레파스 그림 (Cloudflare Workers AI)
//   CF_AI_TOKEN   : Workers AI용 API 토큰
//   R2_ACCOUNT_ID : Cloudflare 계정 ID (R2에서 쓰던 값 그대로)
// 그림체는 테스트에서 고른 M2입니다. 견본 그림을 바꾸면 그림체도 달라집니다.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const MODEL = '@cf/black-forest-labs/flux-2-klein-4b';
const SAMPLE_FILE = path.join(process.cwd(), 'api/_lib/diary-sample.png');
const PROMPT = [
  'Turn image 0 into a cute wax crayon drawing for a child\'s picture diary.',
  'Keep the same dog with the same breed, fur color, markings, pose and position.',
  'Keep the same number of animals and objects and the same background layout.',
  'Draw every background object that is visible in image 0.',
  'Do not add a tail, ears, legs or objects that are not visible in image 0.',
  'Keep the fluffy or smooth silhouette of the dog, slightly simplified.',
  'Take all colors only from image 0, a little brighter.',
  'Fill every area with rich crayon strokes, with a little white paper grain showing.',
  'Medium-thick dark crayon outlines, slightly rough.',
  'Small black dot eyes, simple cute face.',
  'No paint, no smudges, no fur detail, not a photo.',
  'No text.',
  'Image 1 is only a loose hint for the crayon texture.',
  'Do not copy the dog, objects, colors or scene from image 1.'
].join(' ');

export const DEFAULT_SEED = 42;
export const drawConfigured = () => Boolean(process.env.CF_AI_TOKEN && process.env.R2_ACCOUNT_ID);

// reason: limit(오늘 무료 사용량을 다 씀) | error(그 밖의 오류)
export class DrawError extends Error {
  constructor(message, reason = 'error') {
    super(message);
    this.reason = reason;
  }
}

// 긴 쪽을 side에 맞추고 16의 배수로
function fit(width, height, side, min = 16) {
  const ratio = side / Math.max(width, height);
  return [width, height].map((v) => Math.max(min, Math.floor(Math.round(v * ratio) / 16) * 16));
}

// 휴대폰 사진의 회전 정보를 적용하고 작은 PNG로 바꿉니다.
async function toPng(bytes, side) {
  const { data, info } = await sharp(bytes).rotate().flatten({ background: '#ffffff' })
    .resize(1024, 1024, { fit: 'inside' })
    .png()
    .toBuffer({ resolveWithObject: true });
  const [w, h] = fit(info.width, info.height, side);
  const png = await sharp(data).resize(w, h, { fit: 'fill' }).png().toBuffer();
  return { png, width: info.width, height: info.height };
}

async function callModel(photo, sample, width, height, seed) {
  const form = new FormData();
  form.append('input_image_0', new Blob([photo], { type: 'image/png' }), '0.png');
  form.append('input_image_1', new Blob([sample], { type: 'image/png' }), '1.png');
  form.append('prompt', PROMPT);
  form.append('width', String(width));
  form.append('height', String(height));
  form.append('seed', String(seed));

  // WORKERS_AI_URL 은 테스트용(보통 비워 둠)
  const base = process.env.WORKERS_AI_URL || 'https://api.cloudflare.com/client/v4';
  const res = await fetch(`${base}/accounts/${process.env.R2_ACCOUNT_ID.trim()}/ai/run/${MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.CF_AI_TOKEN.trim()}` },
    body: form,
    signal: AbortSignal.timeout(60000)
  });
  const text = await res.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    // JSON이 아니면 아래에서 오류로 처리
  }
  if (res.ok && data.result?.image) return Buffer.from(data.result.image.split(',').pop(), 'base64');
  const limit = /daily free allocation/i.test(text);
  throw new DrawError(`Workers AI 응답 ${res.status}: ${text.slice(0, 300)}`, limit ? 'limit' : 'error');
}

// 사진 파일 내용 → 그림(PNG) 파일 내용
export async function drawPicture(photoBytes, seed = DEFAULT_SEED) {
  const photo = await toPng(photoBytes, 496); // 보내는 사진은 512x512보다 작아야 합니다
  const sample = await toPng(await readFile(SAMPLE_FILE), 256);
  const [width, height] = fit(photo.width, photo.height, 512, 256);
  const image = await callModel(photo.png, sample.png, width, height, seed);
  return sharp(image).png().toBuffer();
}
