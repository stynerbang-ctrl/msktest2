# 회원가입 / 로그인 (MySQL 연동) 안내

## 추가·수정된 파일

| 파일 | 하는 일 |
|---|---|
| `api/_lib/db.js` | MySQL 연결(커넥션 풀), 전화번호 정리 함수 |
| `api/_lib/auth.js` | 로그인 토큰(JWT) 만들기·확인, 회원+반려견 정보 읽기 |
| `api/auth/signup.js` | `POST /api/auth/signup` 회원가입 → `users`, `dogs` 테이블에 저장 |
| `api/auth/login.js` | `POST /api/auth/login` 로그인 (휴대폰 번호 + 비밀번호) |
| `api/auth/me.js` | `GET /api/auth/me` 새로고침해도 로그인 유지 |
| `src/lib/authApi.js` | 화면에서 위 API를 부르는 함수 |
| `src/pages/Login.jsx` | 반려견 여러 마리 추가/삭제, 비밀번호 확인, 오류 표시, 로그아웃 |
| `src/App.jsx` | 진짜 로그인 정보로 `userInfo`/`role` 설정 |
| `.env.example`, `.gitignore` | 환경 변수 예시, 비밀 파일 깃 업로드 방지 |

`database/schema.sql`은 **수정하지 않았습니다.** 기존 `users`, `dogs` 테이블을 그대로 씁니다.

## 저장 방식

- 전화번호는 숫자만 저장합니다. `010-1234-5678` → `01012345678`
- 비밀번호는 bcrypt로 암호화(해시)해서 `password_hash`에 저장합니다. DB를 열어도 원래 비밀번호는 보이지 않습니다.
- 보호자 가입 시 `users` 1줄 + `dogs` 여러 줄을 **트랜잭션**으로 저장합니다. 중간에 실패하면 전부 취소됩니다.
- 로그인에 성공하면 토큰을 브라우저 localStorage(`msk_token`)에 저장합니다.

## 1. 학원 DB에 테이블 만들기

`database/schema.sql`을 MySQL Workbench 등에서 학원 DB에 실행합니다. (이미 만들었다면 생략)

## 2. 환경 변수 설정

`.env.example`을 복사해서 `.env.local`을 만들고 값을 채웁니다.

```
DB_HOST=학원 DB 서버 주소
DB_PORT=포트 (기본 3306)
DB_USER=DB 아이디
DB_PASSWORD=DB 비밀번호
DB_NAME=sc_25K_DA7_p2_2
JWT_SECRET=긴 랜덤 문자열
```

Vercel에도 같은 6개를 **Settings > Environment Variables**에 넣고 **Redeploy** 하세요.
`VITE_`를 붙이면 브라우저에 노출되니 절대 붙이지 마세요.

## 3. 로컬에서 실행하기

`npm run dev`(vite)는 화면만 띄우고 `api/` 폴더는 실행하지 않습니다. API까지 함께 돌리려면:

```
npm install
npx vercel dev
```

처음 한 번 `npx vercel login`, `npx vercel link`가 필요합니다.

## 4. 꼭 확인할 것: Vercel → 학원 DB 접속

Vercel 서버는 학원 밖(해외 클라우드)에 있습니다. 학원 DB 서버가 **외부 접속을 허용해야** 연결됩니다.

- 학원 DB 주소가 외부에서 접속되는 주소인지 (집에서 Workbench로 접속되면 대부분 OK)
- 해당 DB 계정이 외부 접속(`'아이디'@'%'`)을 허용하는지
- 방화벽에서 DB 포트가 열려 있는지

Vercel에서 `회원가입 중 서버 오류`가 뜨면 Vercel 대시보드 **Logs**에서 `Signup error`를 확인하세요.
`ETIMEDOUT`, `ECONNREFUSED`이면 접속 차단, `ER_ACCESS_DENIED_ERROR`이면 아이디/비밀번호 문제입니다.

## 5. 다른 기능에서 로그인 정보 쓰기

유치원·커뮤니티 API를 만들 때 다음처럼 권한을 확인할 수 있습니다.

```js
import { getUserFromRequest } from '../_lib/auth.js';

const me = getUserFromRequest(req); // { id, role } 또는 null
if (!me) return res.status(401).json({ message: '로그인이 필요합니다.' });
if (me.role !== 'teacher') return res.status(403).json({ message: '선생님만 쓸 수 있습니다.' });
```

화면에서 호출할 때는 `Authorization: Bearer <토큰>` 헤더를 붙여야 합니다. (`src/lib/authApi.js`의 `request` 함수 참고)

---

# 유치원 등록 · 승인 (DB 연동)

## 추가·수정된 파일

| 파일 | 하는 일 |
|---|---|
| `api/kindergartens.js` | 유치원 등록·검색·신청·취소·승인/거부 (한 파일에 `?action=`으로 구분) |
| `src/lib/kindergartenApi.js` | 화면에서 위 API를 부르는 함수 |
| `src/lib/authApi.js` | `request` 함수를 다른 파일에서도 쓰도록 export |
| `src/pages/MyKindergarten.jsx` | 가짜 상태 대신 DB 상태로 동작, 회원 관리 모달 |

> Vercel 무료(Hobby) 요금제는 배포당 서버 함수 개수에 제한이 있어서, 기능마다 파일을 만들지 않고
> 한 파일에 모았습니다. 앞으로 공지사항·사진·커뮤니티도 `api/posts.js`처럼 묶어서 만드는 걸 추천합니다.

## 흐름과 저장되는 테이블

1. **선생님 유치원 등록**: 네이버 검색 결과에서 선택 → `kindergartens` (선생님 1명당 1곳)
2. **보호자 신청**: 선생님이 등록한 유치원만 검색 가능 → 보낼 반려견 선택
   → `kindergarten_members` (status = `pending`) + `kindergarten_dogs`
3. **선생님 승인/거부**: 상단 "회원 관리" → `approved` 또는 `rejected`
   - 거부하면 `kindergarten_dogs`에서 그 보호자의 반려견도 지워집니다.
   - 보호자는 거부된 뒤 다시 신청할 수 있고, 대기 중일 때는 신청을 취소할 수 있습니다.
4. 승인되면 보호자 화면에 공지사항·행사·그림일기·사진 탭이 열립니다.

## API 정리 (모두 로그인 토큰 필요)

| 요청 | 누가 | 설명 |
|---|---|---|
| `GET /api/kindergartens?action=mine` | 모두 | 내 유치원 / 신청 상태 |
| `GET /api/kindergartens?action=search&q=` | 보호자 | 등록된 유치원 검색 |
| `GET /api/kindergartens?action=requests` | 선생님 | 대기·승인 회원 목록 |
| `POST /api/kindergartens?action=register` | 선생님 | 유치원 등록 |
| `POST /api/kindergartens?action=join` | 보호자 | 등록 신청 `{ kindergartenId, dogIds }` |
| `POST /api/kindergartens?action=cancel` | 보호자 | 대기 중 신청 취소 |
| `POST /api/kindergartens?action=review` | 선생님 | `{ memberId, decision: 'approve' \| 'reject' }` |

## 참고

- 로컬(`localhost`)에서는 네이버 지도 키가 등록되지 않아 선생님 등록 목록에 **샘플 유치원 3곳**이 나올 수 있습니다.
  테스트로 샘플을 등록했다면 Workbench에서 `DELETE FROM kindergartens WHERE id = ?;`로 지우면 됩니다.
- 보호자는 한 번에 유치원 한 곳만 신청/등록할 수 있습니다.

---

# 유치원 공지사항 · 행사 게시판 (DB 연동)

## ⚠️ 먼저 할 일: 댓글 테이블 추가

학원 DB에서 `database/add_post_comments.sql`을 **한 번** 실행하세요.
행사 댓글을 저장할 `kindergarten_post_comments` 테이블이 새로 만들어집니다.
(글은 기존 `kindergarten_posts` 테이블을 그대로 씁니다.)

## 추가·수정된 파일

| 파일 | 하는 일 |
|---|---|
| `database/add_post_comments.sql` | 행사 댓글 테이블 생성 |
| `api/posts.js` | 목록·상세·작성·수정·삭제·댓글 작성/삭제 |
| `src/lib/postApi.js` | 화면에서 위 API를 부르는 함수 + 날짜 표시 함수 |
| `src/pages/MyKindergarten.jsx` | 제목만 보이는 목록, 상세 보기 모달, 수정/삭제, 댓글 |

## 권한 (화면뿐 아니라 서버에서도 막습니다)

| 기능 | 선생님 | 승인된 보호자 | 그 외 |
|---|---|---|---|
| 목록·내용 보기 | ✅ | ✅ | ❌ |
| 글 작성·수정·삭제 | ✅ | ❌ | ❌ |
| 행사 댓글 쓰기 | ✅ | ✅ | ❌ |
| 댓글 삭제 | 모든 댓글 | 내 댓글만 | ❌ |

- 공지사항에는 댓글을 달 수 없습니다.
- 글을 삭제하면 달린 댓글도 함께 지워집니다.
- 다른 유치원의 글은 보거나 고칠 수 없습니다.

## API 정리

| 요청 | 설명 |
|---|---|
| `GET /api/posts?action=list&type=notice` (또는 `event`) | 목록 (제목·작성자·날짜·댓글 수) |
| `GET /api/posts?action=detail&id=` | 내용 + 댓글 |
| `POST /api/posts?action=create` | `{ type, title, content, isPinned }` |
| `POST /api/posts?action=update` | `{ id, title, content, isPinned }` |
| `POST /api/posts?action=remove` | `{ id }` |
| `POST /api/posts?action=comment` | `{ postId, content }` |
| `POST /api/posts?action=removeComment` | `{ id }` |
