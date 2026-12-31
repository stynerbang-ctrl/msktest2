# 멍세권

**리뷰 분석으로 반려견 시설을 추천하고, 유치원과 보호자를 이어 주는 모바일 웹서비스**

내 주변 반려견 시설을 지도에서 찾고, 유치원에 간 우리 아이의 하루를 사진과 그림일기로 받아 볼 수 있습니다.
파이썬부터 React까지 모두 처음 배운 초보자 네 명이 함께 만든 **첫 팀 프로젝트**입니다.

- 서비스 주소: https://msktest2.vercel.app
- 팀: 러닝 크루(Learning Crew)
- 자세한 설명: [코드 설명](docs/CODE_GUIDE.md) / [MySQL 쿼리 설명과 쉬운 버전](docs/SQL_GUIDE.md)

> 실제로 운영하는 서비스가 아니라 학습용 프로젝트입니다. 실제 개인정보는 입력하지 말아 주세요.

## 목차

1. [주요 기능](#주요-기능)
2. [사용한 기술](#사용한-기술)
3. [실행 화면](#실행-화면)
4. [실행 방법](#실행-방법)
5. [만든 이유와 목표](#만든-이유와-목표)
6. [만든 사람](#만든-사람)
7. [감사 인사](#감사-인사)

## 주요 기능

| 메뉴 | 할 수 있는 일 |
|---|---|
| 내 유치원 | 유치원 등록과 승인, 공지사항과 행사, AI 그림일기, AI 사진 분류, 특이사항과 소통창 |
| 내 주변 | 지도에서 반려견 시설 찾기, 업종 고르기, 거리순과 추천순 정렬, 이용 후기 |
| 커뮤니티 | 육아QnA, 육아템 글과 댓글 (사진 최대 5장) |
| 내 정보 | 보호자와 선생님 회원가입, 회원정보 수정, 우리 아이 사진 모아보기 |

**AI가 하는 일**

- **사진 분류**: 선생님이 사진을 올리면 어느 강아지인지 구별해 해당 보호자에게만 보여 줍니다. 헷갈리는 사진은 선생님이 확인합니다.
- **그림일기**: 사진 1장과 단어 2~5개로 아이 말투의 일기를 쓰고, 사진을 크레파스풍 그림으로 바꿉니다.
- **후기 점수**: 순천, 여수, 광양 시설 30곳의 온라인 후기를 분석해 5점 만점 점수를 매깁니다. 후기가 3건보다 적으면 점수를 표시하지 않습니다.

## 사용한 기술

| 구분 | 사용한 것 | 어디에 썼나요 |
|---|---|---|
| 화면 | HTML, CSS, JavaScript, React, React Router, Vite, Tailwind CSS | 사용자가 보는 화면 |
| 서버 | Node.js, Vercel 서버리스 함수 | 화면의 요청을 받아 DB와 AI에 전달 |
| 로그인 | JWT, bcryptjs | 로그인 유지, 비밀번호 암호화 |
| 데이터베이스 | MySQL (mysql2) | 회원, 유치원, 사진 정보, 일기, 후기, 게시글 저장 |
| 사진 저장소 | Cloudflare R2 | 사진과 그림 파일 보관 |
| AI | Python, Google Cloud Run | 사진 분류 서버, 일기 글 서버 |
| AI 그림 | Cloudflare Workers AI (FLUX.2 klein), sharp | 사진을 크레파스풍 그림으로 변환 |
| 외부 API | 네이버 지도 API, 네이버 지역 검색 API | 지도 표시, 시설 검색 |
| 배포와 협업 | VS Code, Git/GitHub, Vercel, Notion, Figma | 개발, 배포, 회의록, 화면 설계 |

> AI 서버와 후기 분석 코드는 [ai 폴더](ai/README.md)에 있습니다.

```mermaid
flowchart LR
    U[보호자 / 선생님] --> R[React 화면]
    R --> N[Node.js 서버]
    N --> D[(MySQL)]
    N --> P[Python AI 서버<br/>사진 분류, 일기 글]
    N --> W[Workers AI<br/>크레파스 그림]
    N --> S[네이버 지역 검색]
    R --> M[네이버 지도]
    R --> F[(R2 사진 저장소)]
    N --> F
```

## 실행 화면

<!-- 직접 찍은 스크린샷으로 바꾸는 방법: docs/images 폴더의 그림을 같은 파일 이름으로 덮어쓰면 됩니다. 바꾼 뒤 아래 안내 문장은 지워 주세요. -->

> 지어낸 데이터로 찍은 예시 화면입니다. 강아지 사진과 지도는 예시 그림입니다.

| 로그인 | 공지사항 | 그림일기 |
|:---:|:---:|:---:|
| <img src="docs/images/01_login.png" width="240" alt="로그인 화면"> | <img src="docs/images/02_notice.png" width="240" alt="공지사항 화면"> | <img src="docs/images/03_diary.png" width="240" alt="그림일기 화면"> |

| 사진 분류 (선생님) | 우리 아이 사진 (보호자) | 내 주변 |
|:---:|:---:|:---:|
| <img src="docs/images/04_photo_teacher.png" width="240" alt="선생님 사진 분류 화면"> | <img src="docs/images/05_photo_owner.png" width="240" alt="보호자 사진 화면"> | <img src="docs/images/06_nearby.png" width="240" alt="내 주변 화면"> |

| 커뮤니티 |
|:---:|
| <img src="docs/images/07_community.png" width="240" alt="커뮤니티 화면"> |

## 실행 방법

### 웹에서 바로 써 보기

https://msktest2.vercel.app 에 접속합니다. 휴대폰 화면에 맞춰 만들었습니다.

- **보호자**: 회원가입 → 내 유치원에서 유치원 신청 → 선생님이 승인하면 사진과 그림일기 보기
- **선생님**: 회원가입 → 유치원 등록 → 보호자 승인 → 강아지 얼굴 등록 → 사진 올리기, 그림일기 쓰기
- **로그인 없이**: 내 주변 시설 찾기, 커뮤니티 글 읽기

### 내 컴퓨터에서 실행하기

**준비물**: Node.js 20.9 이상, MySQL 8, Git, Vercel 계정(무료)

**1. 코드 내려받기와 설치**

```bash
git clone https://github.com/stynerbang-ctrl/msktest2.git
cd msktest2
npm install
```

**2. 데이터베이스 만들기**

MySQL Workbench에서 `database/schema.sql`을 열어 전체 실행합니다. `mungsekwon`이라는 DB와 테이블 16개가 만들어집니다.
이미 있는 다른 DB를 쓰려면 `CREATE DATABASE` 문장을 지우고 `USE` 뒤의 이름을 바꿉니다.

**3. 환경 변수 채우기**

`.env.example`을 복사해 `.env.local`을 만들고 값을 채웁니다. `DB_NAME`에는 위에서 만든 `mungsekwon`을 적습니다.

| 값 | 없으면 안 되는 기능 |
|---|---|
| `DB_*`, `JWT_SECRET` | 로그인을 포함한 거의 모든 기능 (필수) |
| `VITE_NAVER_MAP_KEY_ID`, `NAVER_*` | 내 주변, 선생님의 유치원 검색 |
| `R2_*` | 사진, 그림일기 |
| `DOG_SERVER_URL`, `DIARY_SERVER_URL`, `AI_API_KEY`, `CF_AI_TOKEN` | AI 사진 분류, 일기 글, 그림 |

`.env.local`에는 비밀번호가 들어 있으므로 GitHub에 올리지 않습니다.

**4. 실행**

```bash
npx vercel login   # 처음 한 번만
npx vercel link    # 처음 한 번만
npx vercel dev
```

브라우저에서 http://localhost:3000 을 엽니다.
`npm run dev`는 화면만 켜고 서버(`api` 폴더)는 켜지 않아서 로그인이 되지 않습니다.

### 자주 만나는 문제

| 증상 | 확인할 것 |
|---|---|
| 로그인할 때 서버 요청 실패 | `npm run dev`가 아니라 `npx vercel dev`로 실행했는지 |
| `ETIMEDOUT`, `ECONNREFUSED` | DB 주소와 포트, 방화벽 |
| `ER_ACCESS_DENIED_ERROR` | DB 아이디와 비밀번호 |
| 지도가 나오지 않음 | 네이버 콘솔의 Web 서비스 URL에 지금 접속한 주소를 등록했는지 |
| 사진이 올라가지 않음 | R2 버킷의 CORS에 지금 접속한 주소(GET, PUT)를 허용했는지 |

### 폴더 구조

```text
msktest2
├─ src/                 화면 (React)
│  ├─ pages/            메뉴별 화면 4개
│  ├─ components/       여러 화면에서 쓰는 조각 (창, 아이콘 등)
│  ├─ lib/              서버에 요청을 보내는 함수
│  └─ data/             시설별 AI 후기 점수
├─ api/                 서버 (Node.js)
│  ├─ auth/             회원가입, 로그인, 회원정보
│  └─ _lib/             DB, 사진 저장소, AI 연결
├─ ai/                  AI 서버와 후기 분석 코드 (Python)
├─ database/            테이블 만드는 SQL
└─ docs/                설명 문서와 화면 그림
```

## 만든 이유와 목표

### 왜 만들었나요

- **반려견과 시설이 함께 늘었습니다.** 반려견을 키우는 가구는 2020년 약 428만에서 2024년 약 455만으로, 유치원과 호텔 같은 위탁관리업은 2022년 5,034곳에서 2025년 5,796곳으로 늘었습니다.
- **정보가 흩어져 있습니다.** 시설 위치와 후기가 지도, 블로그, SNS에 나뉘어 있어 비교하기 어렵습니다.
- **우리 아이 기록을 모아 보기 어렵습니다.** 유치원 사진과 소식이 개인 메신저에 섞이고, 선생님은 사진을 보호자별로 나눠 보내야 합니다.

그래서 시설 찾기부터 유치원 소통까지 한곳에서 할 수 있는 서비스를 만들었습니다.

### 목표

1. 공지, 사진, 그림일기, 소통창으로 유치원과 보호자 이어 주기
2. 현재 위치 주변의 시설을 지도에 보여 주고 업종별로 고르기
3. 온라인 후기를 AI로 분석해 추천 순위 만들기
4. 보호자끼리 정보를 나누는 커뮤니티 만들기

### 배운 점

<!-- 코드와 기획서를 바탕으로 쓴 초안입니다. 팀원들이 실제로 느낀 점으로 고쳐 주세요. -->

- **화면, 서버, DB가 이어지는 방식**: 따로 배운 React, Node.js, MySQL이 버튼 하나를 누를 때 어떻게 함께 움직이는지 알게 되었습니다.
- **비밀 정보를 지키는 방법**: 비밀번호는 암호화해 저장하고, API 키는 화면 코드가 아닌 서버의 환경 변수에 두어야 합니다.
- **권한은 서버에서 확인하기**: 화면에서 버튼을 숨기는 것만으로는 부족하고, 내 반려견의 사진인지 서버가 다시 확인해야 합니다.
- **AI가 틀릴 때를 준비하기**: AI가 확실하지 않은 사진은 선생님이 고치게 하고, 후기가 적은 시설은 점수를 숨겼습니다.
- **함께 만드는 방법**: 역할을 나누고 기록을 남겨야 네 명의 결과물이 하나로 합쳐집니다.

### 아쉬운 점과 다음 계획

- 비밀번호 찾기에 휴대폰 문자 인증이 없습니다. 실제로 운영하려면 꼭 추가해야 합니다.
- 네이버 지역 검색은 업종마다 최대 5곳만 알려 주어 주변 시설을 모두 보여 주지는 못합니다.
- AI 후기 점수는 순천, 여수, 광양에만 있어 다른 지역으로 넓히려 합니다.

## 만든 사람

**러닝 크루(Learning Crew)**

<!-- 이름과 GitHub 주소를 직접 적어 주세요. 역할은 기획서에서 가져왔습니다. -->

| 이름 | 역할 | GitHub |
|---|---|---|
| 방윤현 | 팀장, 데이터 분석, 머신러닝 | |
| 고성은 | Front-end, 데이터 수집 | |
| 김상조 | Back-end, 데이터 분석, 외부 API | |
| 최진철 | 데이터 수집, 텍스트마이닝 | |

문의: styner12@naver.com

## 감사 인사

### 도움을 주신 분들

- 고선아 : 프로젝트가 나아갈 방향 제시
- 김강민 : 강아지 사진 제공
- 왕태준 : 강아지 사진 제공
- 홍나겸 : 강아지 사진 제공, 실제 반려견 유치원 경험담

### 참고 자료

- KB금융그룹 경영연구소, 「2025 한국 반려동물 보고서」 ([보도자료](https://www.kbfg.com/kor/pr/press/view.htm?B=8&CONTENT=14756), [반려동물 현황](https://kbthink.com/investment/deepdive/research/250629-2.html))
- 농림축산식품부, 「2025년 반려동물 양육현황조사」, 2026. 2. 12. ([보도자료 파일](https://www.mafra.go.kr/bbs/home/792/594753/download.do))
- 농림축산식품부, 농림축산검역본부, 「반려동물(동물) 보호·복지 실태조사」 각 연도 ([2025년 결과](https://www.mafra.go.kr/bbs/home/792/578282/artclView.do))
- 실태조사 수치를 확인한 기사: 데일리벳 2025. 7., 2026. 7. ([2026년 기사](https://www.dailyvet.co.kr/?p=290269)), 세계일보 2025. 6.
- 참고한 논문: (논문을 참고했다면 저자, 제목, 연도를 적고 없으면 이 줄 지우기)
- 사진 분류 모델: YOLOX-s, [pet-recognition-small](https://huggingface.co/open-noodle/pet-recognition-small)
- 일기 글 모델: [kanana-1.5-8b-instruct-2505](https://huggingface.co/kakaocorp/kanana-1.5-8b-instruct-2505)
- 후기 분석 모델: [Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B)

### 사용한 서비스와 오픈소스

- 서비스: 네이버 지도와 지역 검색 API, Cloudflare R2와 Workers AI, Google Cloud Run, Vercel
- 그림 모델: Black Forest Labs FLUX.2 klein
- 오픈소스: React, React Router, Vite, Tailwind CSS, mysql2, bcryptjs, jsonwebtoken, sharp, AWS SDK for JavaScript
- 글꼴: Pretendard, Gaegu(개구)
