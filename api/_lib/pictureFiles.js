// 그림일기 그림 한 장에 딸린 R2 파일들 (그림, 오류 기록, Colab용 원본 사진)
export const errorKey = (id) => `diary/error/${id}.txt`;
export const idOf = (key) => key.split('/').pop().replace(/\.png$/, '');

export function pictureFiles(key) {
  if (!key) return [];
  const id = idOf(key);
  return [key, errorKey(id), ...['jpg', 'png', 'webp'].map((ext) => `diary/input/${id}.${ext}`)];
}
