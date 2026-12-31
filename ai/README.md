# 멍세권 AI 코드

멍세권에서 사용한 AI 모델의 코드입니다. 모두 공개된 모델을 추가 학습 없이 사용했습니다.

| 폴더 | 하는 일 | 모델 | 실행한 곳 |
|---|---|---|---|
| `dog-classifier` | 사진 속 강아지가 누구인지 구별 | YOLOX-s, [pet-recognition-small](https://huggingface.co/open-noodle/pet-recognition-small) | Google Cloud Run |
| `diary-writer` | 단어 2~5개로 일기 글 쓰기 | [kanana-1.5-8b-instruct-2505](https://huggingface.co/kakaocorp/kanana-1.5-8b-instruct-2505) (4비트 압축) | Google Cloud Run |
| `diary-picture` | 사진을 크레파스풍 그림으로 바꾸는 그림체 시험 | [FLUX.2 klein 4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) | Google Colab, Cloudflare Workers AI |
| `review-rating` | 온라인 후기로 업체별 평점 계산 | [Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B) | 내 PC(크롤링), Google Colab(분석) |

서비스에서 그림을 그리는 코드는 [`api/_lib/draw.js`](../api/_lib/draw.js)에 있습니다. `diary-picture`는 그 그림체(M2)를 고를 때 사용한 노트북입니다.

## review-rating

- `original/`: 처음 분석할 때 실행한 노트북입니다. 지금 서비스에 나오는 점수는 `후기_감성분석_세지역.ipynb`로 계산했습니다.
- `순천`, `여수`, `광양` 노트북: 크롤링부터 평점 계산까지 지역마다 한 파일로 다시 정리한 것입니다. 걱정과 안심이 함께 나온 문장의 점수 보정이 더해져 서비스 점수와 다를 수 있습니다.

수집한 블로그 후기 글은 올리지 않았고, 노트북의 실행 결과도 지웠습니다.

## API 키

API 키는 코드에 없습니다. 서버의 키는 배포할 때 `deploy.sh`가 만들고, 노트북의 키는 Colab의 보안 비밀에서 읽습니다.
