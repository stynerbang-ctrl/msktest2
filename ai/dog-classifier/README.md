# 멍세권 강아지 분류 서버

사진에서 강아지를 찾아 자른 뒤, 등록된 강아지 중 누구인지 판별합니다. 사진과 특징값은 서버에 저장하지 않습니다.

## 배포 (Google Cloud Shell)
1. `dog-classifier.zip`을 Cloud Shell에 업로드
2. `unzip dog-classifier.zip`
3. `bash dog-classifier/deploy.sh`
4. 끝나면 나오는 Service URL을 열어 테스트. API 키 보기: `cat dog-classifier/.api_key`

## API (`/`, `/health` 외에는 `X-API-Key` 헤더 필요)
| 주소 | 하는 일 | 보내는 것 |
|---|---|---|
| `GET /` | 테스트 화면 | 없음 |
| `GET /health` | 서버 확인 | 없음 |
| `POST /embed` | 등록용 특징값 만들기 | `file` |
| `POST /classify` | 누구인지 판별 | `file`, `gallery`(JSON: `{"강아지ID": [[512개 숫자], ...]}`) |

API 키는 Node 서버의 환경 변수에만 두고, React 코드나 GitHub에는 넣지 마세요.

## 기준 점수 바꾸기
`gcloud run services update dog-classifier --region asia-northeast3 --update-env-vars T_UNKNOWN=0.40`
다시 배포하면 기본값(0.50)으로 돌아갑니다. 확정된 값은 `ai.py`에서 바꾸세요.

## 삭제
`gcloud run services delete dog-classifier --region asia-northeast3`
