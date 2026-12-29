# MySQL 쿼리 설명과 쉬운 버전

멍세권에서 쓰는 쿼리가 무슨 뜻인지, 우리가 배운 문법으로는 어떻게 쓸 수 있는지 정리한 문서입니다.

**목차**: [1. 연습하는 방법](#1-연습하는-방법) / [2. 테이블 한눈에 보기](#2-테이블-한눈에-보기) / [3. 먼저 알아 둘 말](#3-먼저-알아-둘-말) / [4. 어려운 쿼리와 쉬운 버전](#4-어려운-쿼리와-쉬운-버전) / [5. 이미 쉬운 쿼리](#5-이미-쉬운-쿼리) / [6. 원래 쿼리를 어렵게 쓴 이유](#6-원래-쿼리를-어렵게-쓴-이유)

## 1. 연습하는 방법

MySQL Workbench에서 `database/easy` 폴더의 파일을 순서대로 실행합니다. 연습용 DB(`mungsekwon_practice`)를 따로 만들기 때문에 실제 DB는 바뀌지 않습니다. 테이블 모양은 실제 DB를 만드는 `database/schema.sql`과 같습니다.

| 순서 | 파일 | 하는 일 |
|---|---|---|
| 1 | `1_tables_easy.sql` | 테이블 18개 만들기 |
| 2 | `2_sample_data.sql` | 지어낸 예시 데이터 넣기 |
| 3 | `3_queries_easy.sql` | 쉬운 쿼리 11묶음 (아래 4장과 번호가 같음) |

새 DB를 만들 권한이 없는 계정이라면 내 컴퓨터에 설치한 MySQL에서 연습하세요.

**앱의 코드는 바꾸지 않아도 됩니다.** 쉬운 버전은 공부하고 설명하기 위한 것입니다.

## 2. 테이블 한눈에 보기

```mermaid
erDiagram
    users ||--o{ dogs : "보호자가 키움"
    users ||--o| kindergartens : "선생님이 운영"
    kindergartens ||--o{ kindergarten_members : "가입 신청"
    users ||--o{ kindergarten_members : "신청한 보호자"
    kindergartens ||--o{ kindergarten_dogs : "다니는 반려견"
    dogs ||--o{ kindergarten_dogs : "등록"
    kindergartens ||--o{ kindergarten_posts : "공지와 행사"
    kindergarten_posts ||--o{ kindergarten_post_comments : "댓글"
    kindergartens ||--o{ kindergarten_reviews : "이용 후기"
    kindergartens ||--o{ dog_photos : "사진"
    dogs ||--o{ dog_photos : "찍힌 반려견"
    dogs ||--o{ dog_embeddings : "얼굴 정보"
    dogs ||--o{ picture_diaries : "그림일기"
    dogs ||--o{ daily_notes : "특이사항"
    dogs ||--o{ diary_messages : "소통창"
    users ||--o{ community_posts : "커뮤니티 글"
    community_posts ||--o{ community_comments : "댓글"
    community_posts ||--o{ community_post_images : "사진"
```

선 끝이 여러 갈래면 '여러 개'라는 뜻입니다. 예를 들어 회원 한 명이 반려견 여러 마리를 키울 수 있습니다.
알아보기 쉽게 주요 관계만 그렸습니다.

| 묶음 | 테이블 | 저장하는 것 |
|---|---|---|
| 회원 | `users` | 보호자와 선생님 회원정보 |
| | `dogs` | 반려견 이름과 견종 |
| 유치원 | `kindergartens` | 유치원 이름, 주소, 위치 |
| | `kindergarten_members` | 가입 신청 상태 (대기, 승인, 거부) |
| | `kindergarten_dogs` | 유치원에 다니는 반려견 |
| | `kindergarten_posts`, `kindergarten_post_comments` | 공지와 행사 글, 행사 댓글 |
| | `kindergarten_reviews` | 보호자가 쓴 별점과 후기 |
| 반려견의 하루 | `dog_photos` | 사진 경로와 AI 분류 결과 |
| | `dog_embeddings` | AI가 강아지를 알아보는 데 쓰는 숫자 |
| | `picture_diaries` | 그림일기 |
| | `daily_notes`, `diary_messages` | 특이사항, 소통창 대화 |
| 커뮤니티 | `community_posts`, `community_comments`, `community_post_images` | 글, 댓글, 사진 경로 |
| 주변 시설 | `places`, `place_reviews` | 만들어 두었지만 **지금 코드에서는 쓰지 않음** |

주변 시설은 네이버에서 바로 검색하고, AI 후기 점수는 `src/data/kindergartenScores.js` 파일에 들어 있습니다.

## 3. 먼저 알아 둘 말

| 말 | 뜻 |
|---|---|
| `PRIMARY KEY` | 한 줄을 구별하는 번호. 겹치지 않음 |
| `FOREIGN KEY` | 다른 테이블의 번호를 가리키는 칸. 없는 번호는 넣을 수 없음 |
| `UNIQUE` | 같은 값을 두 번 넣지 못하게 함. `UNIQUE (dog_id, diary_date)`는 두 값의 짝이 겹치면 안 된다는 뜻 |
| `ON DELETE CASCADE` | 가리키던 줄이 지워지면 이 줄도 함께 삭제 |
| `ON DELETE SET NULL` | 가리키던 줄이 지워지면 이 칸만 비움 |
| `VARCHAR(10)` | 10글자까지 넣을 수 있는 칸 |
| `DEFAULT` | 값을 안 적었을 때 자동으로 들어가는 값 |
| 별명 | `dogs d`라고 쓰면 그 쿼리 안에서 `dogs`를 `d`로 줄여 부름. `d.name`은 `dogs.name`과 같음 |
| `JOIN` | 번호가 맞는 줄끼리 두 테이블을 옆으로 붙임. 짝이 없는 줄은 빠짐 |
| `LEFT JOIN` | 짝이 없어도 왼쪽 테이블의 줄은 남기고 빈칸을 `NULL`로 채움 |

### 쿼리에 있는 `?`는 무엇인가요

서버 코드에서는 값을 `?`로 비워 두고 따로 전달합니다.

```js
await db.query('SELECT id FROM users WHERE phone = ?', [phone]);
```

사용자가 입력한 글자가 SQL 명령으로 실행되지 않게 막는 방법입니다. 이런 공격을 **SQL 삽입(SQL Injection)** 이라고 합니다.
Workbench에서 연습할 때는 `?` 자리에 `1`이나 `'2026-12-28'` 같은 값을 직접 넣으면 됩니다.

## 4. 어려운 쿼리와 쉬운 버전

같은 예시 데이터로 두 버전을 실행해 결과를 비교했습니다. 결과가 다른 부분은 각 항목에 적었습니다.

| 번호 | 하는 일 | 원래 쿼리의 어려운 문법 | 쉬운 버전 |
|---|---|---|---|
| [1](#1-이-반려견을-볼-수-있는-사람인지-확인) | 권한 확인 | 테이블 4개 `JOIN` | `SELECT` 네 번 |
| [2](#2-있으면-수정-없으면-새로-저장) | 특이사항 저장 | `ON DUPLICATE KEY UPDATE` | 확인 후 `UPDATE` 또는 `INSERT` |
| [3](#3-글-목록과-댓글-수) | 글 목록 | `SELECT` 안의 `SELECT` | 목록과 댓글 수를 따로 |
| [4](#4-유치원별-후기-수와-별점-평균) | 별점 평균 | `LEFT JOIN`, `ROUND` | `JOIN`, `GROUP BY` |
| [5](#5-날짜별-사진-목록) | 사진 목록 | 같은 테이블 두 번 `LEFT JOIN` | 분류된 것과 안 된 것을 따로 |
| [6](#6-한-달-동안-날짜별-사진-수) | 날짜별 개수 | `DATE_FORMAT`, `SUM(조건)` | `COUNT` 두 번 |
| [7](#7-소통창-대화-읽기) | 대화 읽기 | `FROM` 안의 `SELECT` | `ORDER BY ... DESC LIMIT` |
| [8](#8-사진-모아보기-30장씩) | 나눠 읽기 | 마지막 사진 뒤부터 읽기 | `LIMIT`, `OFFSET` |
| [9](#9-대기-중인-회원을-먼저) | 회원 목록 | 조건으로 정렬 | 두 번 나눠 읽기 |
| [10](#10-신청-거부) | 신청 거부 | `DELETE`에 `JOIN` | 번호를 찾은 뒤 삭제 |
| [11](#11-남은-반려견이-없으면-등록-해제) | 등록 해제 | `NOT EXISTS` | 개수를 센 뒤 삭제 |

### 1. 이 반려견을 볼 수 있는 사람인지 확인

특이사항, 소통창, 그림일기를 열 때마다 실행합니다. (`api/notes.js`, `api/diary.js`)

**원래 쿼리** (선생님이 요청했을 때)

```sql
SELECT kd.kindergarten_id
  FROM kindergarten_dogs kd
  JOIN dogs d ON d.id = kd.dog_id
  JOIN kindergartens k ON k.id = kd.kindergarten_id
  JOIN kindergarten_members km
    ON km.kindergarten_id = kd.kindergarten_id
   AND km.user_id = d.owner_id
   AND km.status = 'approved'
 WHERE kd.dog_id = ? AND k.teacher_id = ?
 LIMIT 1
```

'유치원에 다니는 반려견'에서 출발해 반려견, 유치원, 가입 신청을 차례로 붙입니다. 네 테이블의 조건이 모두 맞을 때만 한 줄이 나옵니다. 한 줄도 안 나오면 볼 수 없는 사람입니다.

**쉬운 버전**: 질문을 하나씩 나눕니다. (1번 선생님이 1번 반려견을 보려는 상황)

```sql
-- 선생님의 유치원 번호는? → 1
SELECT id FROM kindergartens WHERE teacher_id = 1;

-- 그 유치원에 다니는 반려견인가? → 1줄이면 통과
SELECT id FROM kindergarten_dogs WHERE kindergarten_id = 1 AND dog_id = 1;

-- 반려견의 보호자 번호는? → 2
SELECT owner_id FROM dogs WHERE id = 1;

-- 그 보호자가 승인된 회원인가? → 1줄이면 최종 통과
SELECT id FROM kindergarten_members
WHERE kindergarten_id = 1 AND user_id = 2 AND status = 'approved';
```

### 2. 있으면 수정, 없으면 새로 저장

특이사항, 그림일기, 후기를 저장할 때 씁니다. (`api/notes.js`, `api/diary.js`, `api/kindergartens.js`)

**원래 쿼리**

```sql
INSERT INTO daily_notes (kindergarten_id, dog_id, note_date, content)
VALUES (?, ?, ?, ?)
ON DUPLICATE KEY UPDATE content = VALUES(content)
```

일단 새로 저장해 보고, `UNIQUE`로 정한 값이 이미 있으면 오류 대신 내용만 바꿉니다. `VALUES(content)`는 '방금 넣으려던 내용'입니다.

**쉬운 버전**

```sql
-- 이미 있는지 확인
SELECT id FROM daily_notes
WHERE kindergarten_id = 1 AND dog_id = 1 AND note_date = '2026-12-28';

-- 1줄 나오면 수정
UPDATE daily_notes SET content = '점심을 다 먹었고 산책도 했어요.'
WHERE kindergarten_id = 1 AND dog_id = 1 AND note_date = '2026-12-28';

-- 0줄이면 새로 저장 (3번 반려견)
INSERT INTO daily_notes (kindergarten_id, dog_id, note_date, content)
VALUES (1, 3, '2026-12-28', '친구들과 잘 놀았어요.');
```

**다른 점**: 확인과 저장 사이에 다른 사람이 먼저 저장하면 쉬운 버전은 중복 오류가 날 수 있습니다. 앱에는 원래 쿼리가 더 안전합니다.

### 3. 글 목록과 댓글 수

(`api/community.js`, `api/posts.js`)

**원래 쿼리** (사진 관련 칸은 생략)

```sql
SELECT p.id, p.title, u.nickname AS author_nickname,
       (SELECT COUNT(*) FROM community_comments c WHERE c.post_id = p.id) AS comment_count
  FROM community_posts p
  JOIN users u ON u.id = p.author_id
 WHERE p.board_type = ?
 ORDER BY p.created_at DESC, p.id DESC
 LIMIT ? OFFSET ?
```

괄호 안의 `SELECT`를 **서브쿼리**라고 합니다. 글 한 줄마다 그 글의 댓글 수를 세어 옆 칸에 붙입니다.

**쉬운 버전**

```sql
SELECT community_posts.id, community_posts.title, users.nickname
FROM community_posts
JOIN users ON users.id = community_posts.author_id
WHERE community_posts.board_type = 'qna'
ORDER BY community_posts.id DESC
LIMIT 20;

SELECT post_id, COUNT(*) AS comment_count
FROM community_comments
GROUP BY post_id;
```

**다른 점**: 두 결과를 글 번호로 맞춰 봐야 합니다. 댓글이 없는 글은 두 번째 결과에 나오지 않으므로 0개로 봅니다.

### 4. 유치원별 후기 수와 별점 평균

(`api/kindergartens.js`의 `reviewSummary`)

**원래 쿼리** (주소와 위치 칸은 생략)

```sql
SELECT k.id, k.name,
       COUNT(r.id) AS review_count, ROUND(AVG(r.rating), 1) AS average
  FROM kindergartens k
  LEFT JOIN kindergarten_reviews r ON r.kindergarten_id = k.id
 GROUP BY k.id, k.name
```

`LEFT JOIN`이라서 후기가 없는 유치원도 '0개'로 나옵니다. `ROUND(값, 1)`은 소수 첫째 자리까지 반올림합니다.

**쉬운 버전**

```sql
SELECT kindergartens.name,
       COUNT(*) AS review_count,
       AVG(kindergarten_reviews.rating) AS average
FROM kindergarten_reviews
JOIN kindergartens ON kindergartens.id = kindergarten_reviews.kindergarten_id
GROUP BY kindergartens.name;
```

**다른 점**: 후기가 없는 유치원은 빠집니다. 이름이 같은 유치원이 있으면 하나로 합쳐지므로 앱에서는 번호(`id`)로 묶습니다.

### 5. 날짜별 사진 목록

(`api/photos.js`의 `PHOTO_SELECT`)

**원래 쿼리** (일부 칸 생략)

```sql
SELECT p.id, p.image_url, p.classify_status,
       d.name AS dog_name, s.name AS suggested_dog_name
  FROM dog_photos p
  LEFT JOIN dogs d ON d.id = p.dog_id
  LEFT JOIN dogs s ON s.id = p.suggested_dog_id
 WHERE p.kindergarten_id = ? AND p.photo_date = ?
 ORDER BY p.id
```

`dogs`를 두 번 붙입니다. `d`는 확정된 반려견, `s`는 AI가 추천한 반려견입니다. 아직 분류되지 않은 사진도 보여야 해서 `LEFT JOIN`을 씁니다.

**쉬운 버전**

```sql
-- 반려견이 정해진 사진
SELECT dog_photos.id, dog_photos.image_url, dogs.name
FROM dog_photos
JOIN dogs ON dogs.id = dog_photos.dog_id
WHERE dog_photos.kindergarten_id = 1 AND dog_photos.photo_date = '2026-12-28';

-- 아직 정해지지 않은 사진
SELECT id, image_url, classify_status, suggested_dog_id
FROM dog_photos
WHERE kindergarten_id = 1 AND photo_date = '2026-12-28' AND dog_id IS NULL;
```

**다른 점**: 추천 반려견이 이름 대신 번호로 나옵니다. 비어 있는 값은 `= NULL`이 아니라 `IS NULL`로 찾습니다.

### 6. 한 달 동안 날짜별 사진 수

(`api/photos.js`의 `dates`)

**원래 쿼리**

```sql
SELECT DATE_FORMAT(photo_date, '%Y-%m-%d') AS d, COUNT(*) AS cnt,
       SUM(classify_status = 'pending') AS pending
  FROM dog_photos
 WHERE kindergarten_id = ? AND photo_date >= ? AND photo_date < DATE_ADD(?, INTERVAL 1 MONTH)
 GROUP BY photo_date ORDER BY photo_date
```

- `DATE_FORMAT`: 날짜를 `2026-12-28` 모양의 글자로 바꿈
- `SUM(classify_status = 'pending')`: 조건이 맞으면 1, 아니면 0이라서 더하면 '대기 중인 사진 수'가 됨
- `DATE_ADD(?, INTERVAL 1 MONTH)`: 그 날짜의 한 달 뒤

**쉬운 버전**

```sql
SELECT photo_date, COUNT(*) AS cnt
FROM dog_photos
WHERE kindergarten_id = 1 AND photo_date BETWEEN '2026-12-01' AND '2026-12-31'
GROUP BY photo_date;

SELECT photo_date, COUNT(*) AS pending
FROM dog_photos
WHERE kindergarten_id = 1 AND photo_date BETWEEN '2026-12-01' AND '2026-12-31'
  AND classify_status = 'pending'
GROUP BY photo_date;
```

**다른 점**: 그달의 마지막 날짜(30일, 31일)를 직접 적어야 합니다.

### 7. 소통창 대화 읽기

(`api/notes.js`의 `messages`)

**원래 쿼리** (일부 칸 생략)

```sql
SELECT * FROM (
    SELECT m.id, m.message, u.nickname AS sender_nickname
      FROM diary_messages m
      JOIN users u ON u.id = m.sender_id
     WHERE m.kindergarten_id = ? AND m.dog_id = ? AND m.id > ?
       AND m.created_at >= FROM_UNIXTIME(?) AND m.created_at < FROM_UNIXTIME(?)
     ORDER BY m.id DESC
     LIMIT 100
) recent
ORDER BY id
```

안쪽에서 최근 100개를 고르고, 바깥쪽에서 오래된 순서로 다시 정렬합니다. `FROM_UNIXTIME`은 초 단위 숫자를 시간으로 바꾸며, 한국 시간 0시부터 24시까지 정확히 자르려고 씁니다.

**쉬운 버전**

```sql
SELECT diary_messages.id, diary_messages.message, users.nickname
FROM diary_messages
JOIN users ON users.id = diary_messages.sender_id
WHERE diary_messages.kindergarten_id = 1 AND diary_messages.dog_id = 1
ORDER BY diary_messages.id DESC
LIMIT 100;
```

**다른 점**: 최신 대화가 먼저 나오므로 화면에서 순서를 뒤집어야 합니다. 날짜와 상관없이 최근 100개를 읽습니다.

### 8. 사진 모아보기 30장씩

(`api/photos.js`의 `gallery`)

**원래 쿼리** (핵심만)

```sql
SELECT id, photo_date, image_url
  FROM dog_photos
 WHERE dog_id = ? AND classify_status = 'done'
   AND (photo_date < ? OR (photo_date = ? AND id < ?))
 ORDER BY photo_date DESC, id DESC
 LIMIT 31
```

마지막으로 본 사진의 날짜와 번호를 기억했다가 '그보다 오래된 사진'부터 읽습니다. 30장이 아니라 31장을 읽는 이유는 다음 사진이 더 있는지 알기 위해서입니다.

**쉬운 버전**

```sql
SELECT id, photo_date, image_url FROM dog_photos
WHERE dog_id = 1 AND classify_status = 'done'
ORDER BY photo_date DESC, id DESC
LIMIT 30 OFFSET 0;   -- 두 번째 묶음은 OFFSET 30
```

**다른 점**: 보는 도중에 새 사진이 올라오면 한 장씩 밀려 같은 사진이 두 번 보일 수 있습니다.

### 9. 대기 중인 회원을 먼저

(`api/kindergartens.js`의 `requests`)

**원래 쿼리** (일부 칸 생략)

```sql
SELECT km.id AS member_id, km.status, u.name, u.nickname, u.phone
  FROM kindergarten_members km
  JOIN users u ON u.id = km.user_id
 WHERE km.kindergarten_id = ? AND km.status IN ('pending', 'approved')
 ORDER BY (km.status = 'pending') DESC, km.created_at, km.id
```

`(km.status = 'pending')`은 맞으면 1, 틀리면 0입니다. 큰 수부터 정렬하므로 대기 중인 회원이 위로 옵니다.

**쉬운 버전**: 대기 회원과 승인 회원을 따로 읽습니다.

```sql
SELECT users.name, users.nickname, users.phone
FROM kindergarten_members
JOIN users ON users.id = kindergarten_members.user_id
WHERE kindergarten_members.kindergarten_id = 1 AND kindergarten_members.status = 'pending';
-- 승인된 회원은 마지막 값만 'approved'로 바꿔 한 번 더 실행
```

### 10. 신청 거부

(`api/kindergartens.js`의 `review`)

**원래 쿼리** (유치원 명단에서 그 보호자의 반려견을 빼는 부분)

```sql
DELETE kd FROM kindergarten_dogs kd
  JOIN dogs d ON d.id = kd.dog_id
 WHERE kd.kindergarten_id = ? AND d.owner_id = ?
```

두 테이블을 붙여 '4번 회원의 반려견'을 찾되, `DELETE kd`라고 했으므로 유치원 명단에서만 지웁니다. 반려견 정보(`dogs`)는 남습니다.

**쉬운 버전**

```sql
START TRANSACTION;

UPDATE kindergarten_members SET status = 'rejected', reviewed_at = NOW()
WHERE kindergarten_id = 1 AND user_id = 4;

SELECT id FROM dogs WHERE owner_id = 4;   -- → 4

DELETE FROM kindergarten_dogs WHERE kindergarten_id = 1 AND dog_id IN (4);

COMMIT;
```

**트랜잭션**은 여러 작업을 한 묶음으로 처리하는 방법입니다. 은행 이체에서 출금만 되고 입금이 안 되면 곤란한 것처럼, 거부 처리와 명단 정리도 함께 끝나야 합니다. 중간에 문제가 생기면 `COMMIT` 대신 `ROLLBACK`으로 처음 상태로 돌아갑니다. 앱에서는 회원가입, 유치원 신청, 회원탈퇴 등에도 씁니다.

### 11. 남은 반려견이 없으면 등록 해제

(`api/auth/account.js`의 `removeDogs`)

**원래 쿼리**

```sql
DELETE FROM kindergarten_members
 WHERE user_id = ? AND status IN ('pending', 'approved')
   AND NOT EXISTS (
     SELECT 1 FROM kindergarten_dogs kd JOIN dogs d ON d.id = kd.dog_id
      WHERE kd.kindergarten_id = kindergarten_members.kindergarten_id AND d.owner_id = ?)
```

`NOT EXISTS ( ... )`는 '괄호 안의 결과가 한 줄도 없으면'이라는 뜻입니다. 즉 유치원에 남은 내 반려견이 없을 때만 등록을 지웁니다.

**쉬운 버전** (3번 회원)

```sql
SELECT COUNT(*) AS left_dogs
FROM kindergarten_dogs
JOIN dogs ON dogs.id = kindergarten_dogs.dog_id
WHERE kindergarten_dogs.kindergarten_id = 1 AND dogs.owner_id = 3;

-- 0마리일 때만 실행
DELETE FROM kindergarten_members WHERE kindergarten_id = 1 AND user_id = 3;
```

## 5. 이미 쉬운 쿼리

나머지는 대부분 한 테이블만 쓰는 기본 쿼리입니다. 자주 쓰는 것만 모았습니다.

| 기능 | 쿼리 |
|---|---|
| 가입된 번호인지 확인 | `SELECT id FROM users WHERE phone = ?` |
| 회원가입 | `INSERT INTO users (role, phone, password_hash, name, nickname, address) VALUES (?, ?, ?, ?, ?, ?)` |
| 반려견 등록 | `INSERT INTO dogs (owner_id, name, breed) VALUES (?, ?, ?)` |
| 로그인 | `SELECT id, password_hash FROM users WHERE phone = ?` |
| 비밀번호 변경 | `UPDATE users SET password_hash = ? WHERE id = ?` |
| 유치원 검색 | `... WHERE k.name LIKE ? OR k.address LIKE ?` (`%순천%`처럼 앞뒤에 `%`를 붙이면 '순천이 들어간 것') |
| 공지 쓰기 | `INSERT INTO kindergarten_posts (...) VALUES (...)` |
| 사진 저장 | `INSERT INTO dog_photos (...) VALUES (?, ?, ?, ?, 'pending')` (처음에는 '분류 대기') |
| AI 분류 결과 저장 | `UPDATE dog_photos SET dog_id = ?, classify_status = ?, ... WHERE id = ? AND classify_status = 'pending'` |
| 글 삭제 | `DELETE FROM community_posts WHERE id = ?` (댓글은 `CASCADE`로 함께 삭제) |

그 밖에 코드에서 한두 번 나오는 문법입니다.

- `SELECT ... FOR UPDATE`: 작업이 끝날 때까지 다른 요청이 그 줄을 고치지 못하게 잠급니다. (회원정보 수정, 회원탈퇴)
- `<=>`: 비어 있는 값(`NULL`)끼리도 비교할 수 있는 등호입니다. (그림 다시 그리기)

## 6. 원래 쿼리를 어렵게 쓴 이유

| 이유 | 설명 |
|---|---|
| DB에 덜 물어봄 | 쉬운 버전은 1번처럼 네 번 물어볼 일을 원래 쿼리는 한 번에 끝냅니다. 서버와 DB가 멀리 있으면 차이가 커집니다. |
| 동시에 써도 안전함 | 두 사람이 같은 순간에 저장해도 중복 오류가 나지 않습니다. (2번) |
| 빠지는 결과가 없음 | 후기 없는 유치원이나 분류 전 사진도 함께 나옵니다. (4번, 5번) |

발표할 때는 **쉬운 버전으로 뜻을 설명하고, 앱에서는 한 번에 처리하려고 원래 쿼리를 썼다**고 말하면 됩니다.
