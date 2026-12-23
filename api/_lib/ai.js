// 파이썬 AI 서버 2개(Google Cloud Run) 부르기
//   DOG_SERVER_URL   : 강아지 분류 서버 (dog-classifier)
//   DIARY_SERVER_URL : 일기 글 서버 (diary-writer)
//   AI_API_KEY       : 두 서버가 함께 쓰는 API 키
// API 키는 여기(서버)에서만 씁니다. 화면 코드(src)에는 절대 넣지 않습니다.

export const dogServerConfigured = () => Boolean(process.env.DOG_SERVER_URL && process.env.AI_API_KEY);
export const diaryServerConfigured = () => Boolean(process.env.DIARY_SERVER_URL && process.env.AI_API_KEY);

// AI 서버가 돌려준 오류. status 0 = 연결 실패 또는 시간 초과
export class AiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status;
  }
}

async function callAi(baseUrl, path, options, timeoutMs) {
  let res;
  let data;
  try {
    res = await fetch(baseUrl.trim().replace(/\/+$/, '') + path, {
      ...options,
      headers: { ...options.headers, 'X-API-Key': process.env.AI_API_KEY.trim() },
      signal: AbortSignal.timeout(timeoutMs)
    });
    data = await res.json().catch(() => ({}));
  } catch (error) {
    throw new AiError(`AI 서버 연결 실패: ${error.message}`);
  }
  if (!res.ok) {
    throw new AiError(typeof data.detail === 'string' ? data.detail : `AI 서버 응답 ${res.status}`, res.status);
  }
  return data;
}

function photoForm(bytes, fields = {}) {
  const form = new FormData();
  form.append('file', new Blob([bytes]), 'photo');
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  return form;
}

// 사진 → 찾은 강아지마다 특징값 { detected, animals: [{ box, embedding }] }
export function embedPhoto(bytes, timeoutMs = 60000) {
  return callAi(process.env.DOG_SERVER_URL, '/embed', { method: 'POST', body: photoForm(bytes) }, timeoutMs);
}

// 사진 + { 강아지id: 대표 특징값 } → 누구인지 { detected, animals: [{ status, first, first_score }] }
export function classifyPhoto(bytes, profiles, timeoutMs = 60000) {
  const gallery = Object.fromEntries(Object.entries(profiles).map(([id, vector]) => [id, [vector]]));
  const body = photoForm(bytes, { gallery: JSON.stringify(gallery) });
  return callAi(process.env.DOG_SERVER_URL, '/classify', { method: 'POST', body }, timeoutMs);
}

// 단어 → 일기 { text: 아이 말투, original: 바른 문장 }
export function writeDiary(keywords, timeoutMs = 280000) {
  return callAi(
    process.env.DIARY_SERVER_URL,
    '/diary',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keywords }) },
    timeoutMs
  );
}

// 쉬고 있는 일기 서버 깨우기 (모델이 준비될 때까지 기다림)
export function wakeDiaryServer(timeoutMs = 280000) {
  return callAi(process.env.DIARY_SERVER_URL, '/ready', { method: 'GET' }, timeoutMs);
}
