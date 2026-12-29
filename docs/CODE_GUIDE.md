# 코드 설명

멍세권 코드가 어떻게 이어져 있는지 처음 보는 사람도 따라올 수 있게 정리했습니다. 쿼리 설명은 [SQL_GUIDE.md](SQL_GUIDE.md)에 있습니다.

**목차**: [1. 전체 흐름](#1-전체-흐름) / [2. 어떤 파일이 무슨 일을 하나요](#2-어떤-파일이-무슨-일을-하나요) / [3. 먼저 알아 둘 문법](#3-먼저-알아-둘-문법) / [4. 핵심 기능 따라가기](#4-핵심-기능-따라가기) / [5. 고치고 싶을 때 볼 곳](#5-고치고-싶을-때-볼-곳)

## 1. 전체 흐름

식당에 비유하면 **화면은 손님 자리, 서버는 주방, DB는 냉장고**입니다. 손님은 냉장고를 직접 열 수 없고 주방에 주문해야 합니다.

```mermaid
sequenceDiagram
    participant A as 화면 (src/pages)
    participant B as 요청 함수 (src/lib)
    participant C as 서버 (api)
    participant D as MySQL
    A->>B: 버튼을 누름
    B->>C: 주소로 요청 + 로그인 토큰
    C->>C: 로그인했는지, 볼 수 있는 사람인지 확인
    C->>D: 쿼리 실행
    D-->>C: 결과
    C-->>B: JSON으로 답
    B-->>A: 화면에 표시
```

공지사항 목록을 예로 들면 `MyKindergarten.jsx` → `postApi.js`의 `fetchPosts('notice')` → `api/posts.js`의 `list` → MySQL 순서로 이어집니다. 다른 기능도 거의 같은 순서입니다.

## 2. 어떤 파일이 무슨 일을 하나요

### 화면 (`src`)

| 파일 | 하는 일 |
|---|---|
| `main.jsx` | React를 시작하는 파일 |
| `App.jsx` | 주소와 화면을 연결하고, 로그인한 회원 정보를 보관 |
| `pages/MyKindergarten.jsx` | 내 유치원 (공지, 행사, 그림일기, 사진, 특이사항, 소통창) |
| `pages/MyNearby.jsx` | 내 주변 (지도, 업종, 거리순과 추천순) |
| `pages/Community.jsx` | 커뮤니티 |
| `pages/Login.jsx` | 로그인, 회원가입, 내 정보 |
| `components/Layout.jsx` | 위쪽 로고와 아래쪽 메뉴 |
| `components/DiaryTab.jsx` | 그림일기 탭 |
| `components/ReviewModal.jsx` | 이용 후기 창 |
| `components/PhotoGallery.jsx` | 우리 아이 사진 모아보기 |
| `lib/authApi.js` | 서버에 요청하는 공통 함수 `request` |
| `lib/naverPlaces.js` | 네이버 지도, 현재 위치, 거리 계산 |
| `data/kindergartenScores.js` | 시설 30곳의 AI 후기 점수와 추천 점수 계산 |

### 서버 (`api`)

| 파일 | 하는 일 |
|---|---|
| `auth/signup.js`, `login.js`, `me.js` | 회원가입, 로그인, 새로고침해도 로그인 유지 |
| `auth/account.js` | 회원정보 수정, 비밀번호 변경, 회원탈퇴, 아이디와 비밀번호 찾기 |
| `kindergartens.js` | 유치원 등록, 신청, 승인, 이용 후기 |
| `posts.js` | 공지사항과 행사, 행사 댓글 |
| `photos.js` | 사진 올리기, 분류, 강아지 얼굴 등록 |
| `diary.js` | 그림일기 |
| `notes.js` | 특이사항, 소통창 |
| `community.js` | 커뮤니티 글, 댓글 |
| `local.js` | 네이버 지역 검색을 대신 호출 |
| `_lib/db.js` | MySQL 연결 |
| `_lib/auth.js` | 로그인 토큰 만들기와 확인 |
| `_lib/r2.js` | 사진 저장소 연결 |
| `_lib/ai.js`, `classify.js`, `draw.js` | AI 서버 호출, 사진 분류, 그림 그리기 |

한 파일이 여러 일을 하는 이유는 Vercel 무료 요금제에 서버 함수 개수 제한이 있기 때문입니다. 그래서 주소 뒤의 `?action=`으로 할 일을 구분합니다. 예: `/api/posts?action=list`

## 3. 먼저 알아 둘 문법

| 문법 | 뜻 | 예 |
|---|---|---|
| `useState` | 화면이 기억하는 값. 바뀌면 화면을 다시 그림 | `const [posts, setPosts] = useState([])` |
| `useEffect` | 화면이 열리거나 값이 바뀔 때 실행 | 탭을 바꾸면 글 목록 다시 불러오기 |
| `props` | 부모 화면이 자식 화면에 넘겨주는 값 | `<MyNearby showToast={showToast} />` |
| `async / await` | 시간이 걸리는 일이 끝날 때까지 기다림 | `await db.query(...)` |
| `try / catch` | 오류가 나도 멈추지 않고 안내 | DB 연결 실패 안내 |
| `map` | 목록을 하나씩 바꿔 새 목록 만들기 | 글 목록을 화면 카드로 |
| `process.env.이름` | 코드 밖에 숨겨 둔 비밀 값 | DB 비밀번호 |

서버가 보내는 숫자는 결과를 나타냅니다.

| 번호 | 뜻 | 번호 | 뜻 |
|---|---|---|---|
| 200, 201 | 성공, 새로 저장함 | 403 | 권한이 없음 |
| 400 | 입력이 잘못됨 | 404 | 찾을 수 없음 |
| 401 | 로그인이 필요함 | 409, 500 | 이미 있거나 겹침, 서버 오류 |

## 4. 핵심 기능 따라가기

### 4-1. 로그인

`Login.jsx` → `authApi.js` → `api/auth/login.js`

```js
const [rows] = await db.query('SELECT id, password_hash FROM users WHERE phone = ?', [phone]);

const ok = rows.length > 0 && (await bcrypt.compare(password, rows[0].password_hash));
if (!ok) {
  return res.status(401).json({ message: '휴대폰 번호 또는 비밀번호가 올바르지 않습니다.' });
}
```

1. 휴대폰 번호로 회원을 찾습니다.
2. DB에는 원래 비밀번호가 아니라 암호화한 값만 있습니다. `bcrypt.compare`가 입력한 비밀번호와 맞는지 확인합니다.
3. 번호가 없을 때와 비밀번호가 틀렸을 때 같은 안내를 보여 줍니다. 남이 가입 여부를 알아낼 수 없게 하기 위해서입니다.
4. 맞으면 **토큰**을 줍니다. 놀이공원 손목띠처럼 7일 동안 '이 사람은 로그인했음'을 증명합니다.

토큰은 브라우저의 `localStorage`에 저장하고, `request` 함수가 요청할 때마다 함께 보냅니다.

```js
headers: {
  'Content-Type': 'application/json',
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
```

### 4-2. 사진 올리기

`MyKindergarten.jsx` → `photoApi.js`의 `uploadPhotos` → `api/photos.js`

```js
export async function uploadPhotos(date, files, onProgress) {
  const { uploads } = await post('prepare', { date, files: fileInfo(files) });
  return post('confirm', { date, keys: await putFiles(uploads, files, onProgress) });
}
```

1. `prepare`: 서버가 10분 동안만 쓸 수 있는 업로드 주소를 만들어 줍니다.
2. `putFiles`: 브라우저가 사진을 R2 저장소에 **직접** 올립니다. Vercel은 큰 파일을 받기 어려워서 서버를 거치지 않습니다.
3. `confirm`: 서버가 사진이 실제로 올라왔는지 확인하고 DB에 '분류 대기(`pending`)'로 저장합니다.

DB에는 사진 파일이 아니라 파일 경로만 저장합니다. 저장소는 비공개이고, 볼 때마다 1시간짜리 임시 주소를 만듭니다.

### 4-3. AI 사진 분류

`api/_lib/classify.js`

먼저 선생님이 **강아지 얼굴 등록**을 합니다. AI는 사진을 숫자 512개로 바꾸는데, 닮은 강아지일수록 숫자도 비슷합니다. 강아지마다 이 숫자의 평균을 내어 '대표 얼굴'로 씁니다. 새 사진은 대표 얼굴들과 비교합니다.

```js
if (animals.length === 1 && best.status === '확정') {
  return { status: 'done', dogId: firstId, suggested: null, confidence };
}
return {
  status: 'unknown',
  dogId: null,
  suggested: best.status === '미분류' ? null : firstId,
  confidence
};
```

- **한 마리만 나왔고 AI가 확정했을 때만** 자동으로 분류합니다.
- 나머지는 `unknown`으로 두고 추천 이름만 보여 줍니다. 선생님이 직접 정합니다.
- 선생님이 정한 사진은 AI가 다시 배워 다음 분류에 씁니다.

잘못 분류하면 다른 보호자에게 사진이 보이기 때문에, 애매할 때는 사람이 확인하게 했습니다.

### 4-4. 그림일기

`DiaryTab.jsx` → `diaryApi.js` → `api/diary.js`

1. 선생님이 사진 1장과 단어 2~5개를 고릅니다.
2. `write`: 일기 글 서버가 아이 말투로 글을 씁니다. 선생님이 고칠 수 있습니다.
3. `save`: 글을 DB에 먼저 저장하고 바로 답합니다.
4. 그림은 뒤에서 따로 그립니다.

```js
if (source && drawConfigured()) waitUntil(drawInBackground(source, picture));
```

`waitUntil`은 답을 보낸 뒤에도 남은 일을 계속하게 합니다. 그래서 선생님은 그림이 끝날 때까지 기다리지 않아도 되고, 그림이 실패해도 글은 남습니다. 화면은 3초마다 그림이 완성됐는지 확인합니다.

### 4-5. 내 주변과 추천순

`MyNearby.jsx`, `naverPlaces.js`, `kindergartenScores.js`

1. 브라우저에서 현재 위치를 받습니다. 거부하면 가입할 때 적은 지역이나 순천시청을 보여 줍니다.
2. 네이버 지도가 위치를 '전남 순천시' 같은 이름으로 바꿉니다.
3. 업종마다 `순천시 + 애견 유치원`처럼 검색합니다. 네이버 비밀 키를 숨기려고 서버(`api/local.js`)가 대신 검색합니다.
4. 거리순은 두 지점의 직선거리로 정렬합니다. 지구가 둥글기 때문에 삼각함수가 들어간 공식을 씁니다.

**AI 후기 점수**는 후기가 적은 곳이 지나치게 높거나 낮게 나오지 않게 보정합니다.

```js
const BASE_SCORE = 4.24; // 전체 후기 글의 평균 점수
const BASE_COUNT = 3;    // 보정하는 힘 (후기 3개만큼)

(one.posts * one.average + BASE_COUNT * BASE_SCORE) / (one.posts + BASE_COUNT)
```

모든 시설에 '평균 점수(4.24점) 후기 3개'를 미리 넣어 준다고 생각하면 됩니다.

| 시설 | 실제 후기 | 보정한 점수 |
|---|---|---|
| 가 | 3개, 평균 5.0 | (3 × 5.0 + 3 × 4.24) ÷ 6 = **4.62** |
| 나 | 27개, 평균 4.8 | (27 × 4.8 + 3 × 4.24) ÷ 30 = **4.74** |

평균은 '가'가 높지만, 후기가 많은 '나'가 더 믿을 만하므로 앞에 옵니다. 후기가 3개보다 적으면 점수를 표시하지 않습니다.

**추천순**은 여기에 멍세권 보호자가 직접 준 별점을 합쳐 정렬합니다(`recommendScore`). 온라인 후기는 많아도 10명분까지만 반영해서, 우리 서비스의 별점이 쌓일수록 실제 이용자 의견이 더 중요해집니다. 화면에는 두 점수를 따로 보여 줍니다.

### 4-6. 권한 확인

보호자는 자기 반려견의 사진만 볼 수 있어야 합니다. 화면에서 버튼을 숨겨도 주소를 직접 입력하면 요청할 수 있으므로, 서버가 매번 확인합니다.

```js
const me = getUserFromRequest(req);
if (!me) return res.status(401).json({ message: '로그인이 필요합니다.' });

const kindergartenId = await checkDogAccess(db, me, dogId);
if (!kindergartenId) {
  return res.status(403).json({ message: '이 반려견의 정보를 볼 수 없습니다.' });
}
```

(`api/notes.js`에서 확인하는 부분만 모은 코드입니다. `checkDogAccess`의 쿼리는 [SQL_GUIDE 1번](SQL_GUIDE.md#1-이-반려견을-볼-수-있는-사람인지-확인)에서 설명합니다.)

## 5. 고치고 싶을 때 볼 곳

| 바꾸고 싶은 것 | 파일 |
|---|---|
| 아래쪽 메뉴 이름 | `src/components/Layout.jsx` |
| 업종 종류와 검색어 | `src/pages/MyNearby.jsx`의 `CATEGORIES` |
| 시설 AI 점수, 보정 방법 | `src/data/kindergartenScores.js` |
| 한 번에 올리는 사진 수와 크기 | `api/photos.js`의 `MAX_FILES`, `MAX_SIZE` |
| 그림일기 그림체 | `api/_lib/draw.js`의 `PROMPT`, 견본 그림 `diary-sample.png` |
| 이용약관, 개인정보 처리방침 | `src/components/PolicyModal.jsx` |
| 테이블 | `database/schema.sql` (이미 만든 DB는 `ALTER TABLE`로 따로 수정) |
