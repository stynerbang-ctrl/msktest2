// 파일 저장 공통 함수 (사진 저장 · 그림일기 저장)
//
// 컴퓨터 크롬·엣지: 저장 위치 선택창을 먼저 띄우고, 파일을 다 쓴 뒤에 끝났다고 알려 줍니다.
// 핸드폰, 사파리·파이어폭스: 기존 내려받기 방식을 씁니다.
//   (이 방식은 저장이 언제 끝났는지 브라우저가 알려 주지 않습니다.)

const isPhone = () =>
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); // 아이패드

// fileName: 추천 파일 이름
// getBlob:  저장할 파일 내용을 가져오는 함수
// download: 기존 내려받기를 시작하는 함수
// 결과: 'saved'(저장 끝) | 'started'(내려받기 시작) | 'canceled'(선택창에서 취소)
export async function saveFile({ fileName, getBlob, download }) {
  const canPick = typeof window.showSaveFilePicker === 'function' && !isPhone();

  if (canPick) {
    let handle = null;
    try {
      // 선택창은 버튼을 누른 직후에만 열 수 있어서 파일을 받기 전에 먼저 엽니다.
      handle = await window.showSaveFilePicker({ suggestedName: fileName });
    } catch (err) {
      // 취소했거나 선택창이 이미 열려 있음
      if (err.name === 'AbortError' || err.name === 'NotAllowedError') return 'canceled';
      // 그 밖의 이유로 선택창을 못 열면 아래의 기존 방식으로 저장
    }
    if (handle) {
      try {
        const blob = await getBlob();
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close(); // 여기까지 와야 실제로 저장이 끝난 것
        return 'saved';
      } catch (err) {
        console.error('파일 저장 실패:', err);
        await handle.remove?.().catch(() => {}); // 내용 없는 빈 파일이 남지 않게
        throw new Error('저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      }
    }
  }

  await download();
  return isPhone() ? 'saved' : 'started';
}

// 저장 결과에 맞는 안내 문구 (취소했으면 빈 글자 → 안내를 띄우지 않음)
export function saveMessage(result, savedText) {
  if (result === 'saved') return savedText;
  if (result === 'started') return '내려받기를 시작했습니다.';
  return '';
}
