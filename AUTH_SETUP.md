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
