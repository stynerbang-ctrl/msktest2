# MySQL 쿼리 설명

멍세권의 주요 기능을 우리가 배운 기본 문법(`SELECT`, `INSERT`, `UPDATE`, `DELETE`, `JOIN`, `GROUP BY`)으로 풀어 설명한 문서입니다.

> 이 문서의 쿼리는 공부하기 쉽게 나눠 쓴 것입니다. 실제 앱 코드(`api` 폴더)에서는 같은 일을 한 번에 처리하려고 여러 단계를 합쳐 쓴 곳이 있습니다.

**목차**: [1. 연습하는 방법](#1-연습하는-방법) / [2. 테이블 한눈에 보기](#2-테이블-한눈에-보기) / [3. 먼저 알아 둘 말](#3-먼저-알아-둘-말) / [4. 기능별 쿼리 설명](#4-기능별-쿼리-설명) / [5. 자주 쓰는 기본 쿼리](#5-자주-쓰는-기본-쿼리)

## 1. 연습하는 방법

MySQL Workbench에서 `database/easy` 폴더의 파일을 순서대로 실행합니다. 연습용 DB(`mungsekwon_practice`)를 따로 만들기 때문에 실제 DB는 바뀌지 않습니다.

| 순서 | 파일 | 하는 일 |
|---|---|---|
| 1 | `1_tables_easy.sql` | 테이블 18개 만들기 (`database/schema.sql`과 같은 모양) |
| 2 | `2_sample_data.sql` | 지어낸 예시 데이터 넣기 |
| 3 | `3_queries_easy.sql` | 쿼리 11묶음 (아래 4장과 번호가 같음) |

3번 파일은 위에서 아래로 한 문장씩 실행하세요. 한 문장을 선택하고 `Ctrl + Enter`를 누르면 됩니다.

예시 데이터에 나오는 회원과 반려견입니다.

| 회원 번호 | 닉네임 | 역할 | 반려견 (번호) | 햇살 강아지 유치원 가입 |
|---|---|---|---|---|
| 1 | 햇살쌤 | 선생님 | | 운영하는 선생님 |
| 2 | 콩이엄마 | 보호자 | 콩이(1), 팥이(2) | 승인 |
| 3 | 보리아빠 | 보호자 | 보리(3) | 승인 |
| 4 | 두부누나 | 보호자 | 두부(4) | 승인 대기 |
| 5 | 구름쌤 | 선생님 | | 구름 강아지 유치원 운영 |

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
| `dogs.name` | `dogs` 테이블의 `name` 칸. 두 테이블에 같은 이름의 칸이 있을 때 구별하려고 앞에 테이블 이름을 적음 |
| `JOIN` | 번호가 맞는 줄끼리 두 테이블을 옆으로 붙임. 짝이 없는 줄은 빠짐 |
| `AS` | 결과에 보일 칸 이름 정하기. `COUNT(*) AS cnt`는 센 값을 `cnt`라고 부름 |
| `COUNT(*)`, `AVG(칸)` | 줄 수 세기, 평균 내기 |
| `GROUP BY` | 같은 값끼리 묶기. 묶음마다 개수나 평균을 구할 때 씀 |
| `ORDER BY 칸 DESC` | 큰 값(최신)부터 정렬. `DESC`를 빼면 작은 값부터 |
| `LIMIT 20` | 20줄까지만 보기 |

### 쿼리에 있는 `?`는 무엇인가요

서버 코드에서는 값을 `?`로 비워 두고 따로 전달합니다.

```js
await db.query('SELECT id FROM users WHERE phone = ?', [phone]);
```

사용자가 입력한 글자가 SQL 명령으로 실행되지 않게 막는 방법입니다. 이런 공격을 **SQL 삽입(SQL Injection)** 이라고 합니다.
Workbench에서 연습할 때는 `?` 자리에 `1`이나 `'2026-12-28'` 같은 값을 직접 넣으면 됩니다.

## 4. 기능별 쿼리 설명

| 번호 | 기능 | 연습할 문법 |
|---|---|---|
| [1](#1-이-반려견을-볼-수-있는-사람인지-확인) | 볼 수 있는 사람인지 확인 | `WHERE`, `AND` |
| [2](#2-특이사항-저장) | 특이사항 저장 | `INSERT`, `UPDATE` |
| [3](#3-글-목록과-댓글-수) | 커뮤니티 글 목록 | `JOIN`, `ORDER BY`, `LIMIT` |
| [4](#4-유치원별-후기-수와-별점-평균) | 후기 수와 별점 평균 | `GROUP BY`, `AVG` |
| [5](#5-날짜별-사진-목록) | 날짜별 사진 | `IS NULL` |
| [6](#6-한-달-동안-날짜별-사진-수) | 날짜별 사진 수 | `BETWEEN`, `COUNT` |
| [7](#7-소통창-대화-읽기) | 소통창 대화 | `ORDER BY ... DESC` |
| [8](#8-사진-모아보기-30장씩) | 사진 30장씩 보기 | `LIMIT`, `OFFSET` |
| [9](#9-대기-회원과-승인-회원) | 회원 목록 | `JOIN`, `WHERE` |
| [10](#10-신청-거부) | 신청 거부 | `DELETE`, 트랜잭션 |
| [11](#11-남은-반려견이-없으면-등록-해제) | 등록 해제 | `COUNT` 확인 후 `DELETE` |

### 1. 이 반려견을 볼 수 있는 사람인지 확인

**상황**: 햇살쌤(1번)이 콩이(1번)의 특이사항을 열려고 합니다. 아무나 보면 안 되므로 질문 네 개를 차례로 확인합니다.

```sql
SELECT id FROM kindergartens WHERE teacher_id = 1;
```

햇살쌤이 운영하는 유치원 번호를 찾습니다. → `1`

```sql
SELECT id FROM kindergarten_dogs WHERE kindergarten_id = 1 AND dog_id = 1;
```

콩이가 그 유치원에 다니는지 봅니다. `AND`는 두 조건이 모두 맞아야 한다는 뜻입니다. → 1줄이 나오면 통과

```sql
SELECT owner_id FROM dogs WHERE id = 1;
```

콩이의 보호자 번호를 찾습니다. → `2` (콩이엄마)

```sql
SELECT id FROM kindergarten_members
WHERE kindergarten_id = 1 AND user_id = 2 AND status = 'approved';
```

콩이엄마가 가입이 승인된 회원인지 봅니다. → 1줄이 나오면 볼 수 있습니다. 중간에 한 번이라도 0줄이 나오면 볼 수 없습니다.

### 2. 특이사항 저장

**상황**: 특이사항은 반려견 한 마리에 하루 1개입니다. 이미 있으면 고치고, 없으면 새로 저장합니다.

**콩이(1번)의 특이사항이 있는지 확인합니다.**

```sql
SELECT id FROM daily_notes
WHERE kindergarten_id = 1 AND dog_id = 1 AND note_date = '2026-12-28';
```

1줄이 나옵니다. 이미 있으므로 `UPDATE`로 고칩니다.

```sql
UPDATE daily_notes SET content = '점심을 다 먹었고 산책도 했어요.'
WHERE kindergarten_id = 1 AND dog_id = 1 AND note_date = '2026-12-28';
```

`SET` 뒤에 바꿀 내용을 적습니다. **`WHERE`를 빠뜨리면 모든 줄이 바뀌므로** 꼭 확인하세요.

**보리(3번)도 확인합니다.**

```sql
SELECT id FROM daily_notes
WHERE kindergarten_id = 1 AND dog_id = 3 AND note_date = '2026-12-28';
```

0줄이 나옵니다. 아직 없으므로 `INSERT`로 새로 저장합니다.

```sql
INSERT INTO daily_notes (kindergarten_id, dog_id, note_date, content)
VALUES (1, 3, '2026-12-28', '친구들과 잘 놀았어요.');
```

앞 괄호의 칸 순서와 `VALUES` 괄호의 값 순서가 같아야 합니다. 그림일기와 유치원 후기도 같은 방법으로 저장합니다.

### 3. 글 목록과 댓글 수

**상황**: 커뮤니티 육아QnA의 글 목록을 최신순으로 보여 줍니다.

```sql
SELECT community_posts.id, community_posts.title, users.nickname
FROM community_posts
JOIN users ON users.id = community_posts.author_id
WHERE community_posts.board_type = 'qna'
ORDER BY community_posts.id DESC
LIMIT 20;
```

- `JOIN users`: 글에는 작성자의 번호만 있어서 회원 테이블을 붙여 닉네임을 가져옵니다.
- `ON ...`: 회원 번호와 글의 작성자 번호가 같은 줄끼리 붙입니다.
- `ORDER BY ... DESC LIMIT 20`: 최신 글부터 20개만 봅니다.

| id | title | nickname |
|---|---|---|
| 2 | 유치원 첫날 준비물이 궁금해요 | 두부누나 |
| 1 | 산책 줄은 어떤 걸 쓰시나요? | 콩이엄마 |

이어서 글마다 댓글이 몇 개인지 셉니다.

```sql
SELECT post_id, COUNT(*) AS comment_count
FROM community_comments
GROUP BY post_id;
```

| post_id | comment_count |
|---|---|
| 1 | 2 |
| 2 | 1 |

`GROUP BY post_id`가 같은 글의 댓글끼리 묶고, `COUNT(*)`가 묶음마다 줄 수를 셉니다. 댓글이 없는 글은 나오지 않으므로 0개로 봅니다.

### 4. 유치원별 후기 수와 별점 평균

**상황**: 보호자들이 쓴 후기로 유치원의 평균 별점을 구합니다.

```sql
SELECT kindergartens.name,
       COUNT(*) AS review_count,
       AVG(kindergarten_reviews.rating) AS average
FROM kindergarten_reviews
JOIN kindergartens ON kindergartens.id = kindergarten_reviews.kindergarten_id
GROUP BY kindergartens.name;
```

| name | review_count | average |
|---|---|---|
| 햇살 강아지 유치원 | 2 | 4.5000 |

별점 5점과 4점의 평균이라 4.5입니다. 후기가 하나도 없는 구름 강아지 유치원은 나오지 않습니다.

### 5. 날짜별 사진 목록

**상황**: 12월 28일에 올린 사진을 봅니다.

**반려견이 정해진 사진**

```sql
SELECT dog_photos.id, dog_photos.image_url, dogs.name
FROM dog_photos
JOIN dogs ON dogs.id = dog_photos.dog_id
WHERE dog_photos.kindergarten_id = 1 AND dog_photos.photo_date = '2026-12-28';
```

콩이, 팥이, 보리의 사진 3장이 나옵니다. `image_url`에는 사진 파일이 아니라 저장된 위치만 들어 있습니다.

**아직 반려견이 정해지지 않은 사진**

```sql
SELECT id, image_url, classify_status, suggested_dog_id
FROM dog_photos
WHERE kindergarten_id = 1 AND photo_date = '2026-12-28' AND dog_id IS NULL;
```

| id | classify_status | suggested_dog_id | 뜻 |
|---|---|---|---|
| 5 | unknown | 4 | AI가 헷갈려서 두부(4번)로 추천만 함 |
| 6 | pending | NULL | 아직 분류하지 않음 |

(결과에서 `image_url`은 빼고 '뜻'을 붙인 표입니다.)

`NULL`은 '비어 있음'입니다. `= NULL`로는 찾을 수 없고 `IS NULL`이라고 써야 합니다.

### 6. 한 달 동안 날짜별 사진 수

**상황**: 12월에 날짜마다 사진이 몇 장 있는지 셉니다.

```sql
SELECT photo_date, COUNT(*) AS cnt
FROM dog_photos
WHERE kindergarten_id = 1 AND photo_date BETWEEN '2026-12-01' AND '2026-12-31'
GROUP BY photo_date;
```

| photo_date | cnt |
|---|---|
| 2026-12-27 | 1 |
| 2026-12-28 | 5 |

`BETWEEN A AND B`는 A부터 B까지이며 두 날짜도 포함합니다.

그중 아직 분류하지 않은 사진만 세려면 조건을 하나 더합니다.

```sql
SELECT photo_date, COUNT(*) AS pending
FROM dog_photos
WHERE kindergarten_id = 1 AND photo_date BETWEEN '2026-12-01' AND '2026-12-31'
  AND classify_status = 'pending'
GROUP BY photo_date;
```

12월 28일에 1장이 나옵니다.

### 7. 소통창 대화 읽기

**상황**: 콩이에 대해 선생님과 보호자가 나눈 대화를 읽습니다.

```sql
SELECT diary_messages.id, diary_messages.message, users.nickname
FROM diary_messages
JOIN users ON users.id = diary_messages.sender_id
WHERE diary_messages.kindergarten_id = 1 AND diary_messages.dog_id = 1
ORDER BY diary_messages.id DESC
LIMIT 100;
```

| id | message | nickname |
|---|---|---|
| 2 | 감사합니다. 5시에 데리러 갈게요. | 콩이엄마 |
| 1 | 콩이 오늘 컨디션이 아주 좋아요. | 햇살쌤 |

최근 대화 100개를 최신순으로 읽습니다. 메신저처럼 오래된 대화를 위에 두려면 화면에서 순서를 뒤집습니다.

### 8. 사진 모아보기 30장씩

**상황**: 콩이 사진이 수백 장이면 한꺼번에 불러오기 느리므로 30장씩 나눠 봅니다.

```sql
SELECT id, photo_date, image_url FROM dog_photos
WHERE dog_id = 1 AND classify_status = 'done'
ORDER BY photo_date DESC, id DESC
LIMIT 30 OFFSET 0;
```

- `ORDER BY photo_date DESC, id DESC`: 최신 날짜부터, 같은 날짜면 나중에 올린 사진부터
- `OFFSET 0`: 앞에서 0장을 건너뜀. 다음 30장은 `OFFSET 30`, 그다음은 `OFFSET 60`

### 9. 대기 회원과 승인 회원

**상황**: 선생님이 회원 관리 창을 엽니다.

```sql
SELECT users.name, users.nickname, users.phone
FROM kindergarten_members
JOIN users ON users.id = kindergarten_members.user_id
WHERE kindergarten_members.kindergarten_id = 1 AND kindergarten_members.status = 'pending';
```

승인을 기다리는 두부누나가 나옵니다.

```sql
SELECT users.name, users.nickname, users.phone
FROM kindergarten_members
JOIN users ON users.id = kindergarten_members.user_id
WHERE kindergarten_members.kindergarten_id = 1 AND kindergarten_members.status = 'approved';
```

마지막 값만 `approved`로 바꾸면 승인된 콩이엄마와 보리아빠가 나옵니다.

### 10. 신청 거부

**상황**: 햇살쌤이 두부누나(4번)의 신청을 거부합니다. 신청 상태를 바꾸고, 유치원 명단에서 두부도 빼야 합니다.

```sql
START TRANSACTION;

UPDATE kindergarten_members SET status = 'rejected', reviewed_at = NOW()
WHERE kindergarten_id = 1 AND user_id = 4;

SELECT id FROM dogs WHERE owner_id = 4;

DELETE FROM kindergarten_dogs WHERE kindergarten_id = 1 AND dog_id IN (4);

COMMIT;
```

1. `START TRANSACTION`: 여기부터 한 묶음으로 처리합니다.
2. `UPDATE`: 상태를 거부로 바꿉니다. `NOW()`는 지금 시간입니다.
3. `SELECT`: 두부누나의 반려견 번호를 찾습니다. → `4`
4. `DELETE`: 유치원 명단에서 뺍니다. 여러 마리면 `IN (4, 5)`처럼 적습니다. 두부의 정보(`dogs`)는 그대로 남습니다.
5. `COMMIT`: 모두 저장합니다.

**트랜잭션**은 여러 작업을 한 묶음으로 처리하는 방법입니다. 은행 이체에서 출금만 되고 입금이 안 되면 곤란한 것과 같습니다. 중간에 문제가 생기면 `COMMIT` 대신 `ROLLBACK`을 실행해 처음 상태로 되돌립니다.

### 11. 남은 반려견이 없으면 등록 해제

**상황**: 보리아빠(3번)가 보리를 삭제했습니다. 유치원에 다니는 반려견이 더 없으면 유치원 등록도 지웁니다.

```sql
DELETE FROM dogs WHERE id = 3;
```

보리를 지우면 유치원 명단의 보리도 함께 지워집니다. 테이블을 만들 때 `ON DELETE CASCADE`를 적었기 때문입니다.

```sql
SELECT COUNT(*) AS left_dogs
FROM kindergarten_dogs
JOIN dogs ON dogs.id = kindergarten_dogs.dog_id
WHERE kindergarten_dogs.kindergarten_id = 1 AND dogs.owner_id = 3;
```

유치원에 남은 보리아빠의 반려견을 셉니다. → `0`

```sql
DELETE FROM kindergarten_members WHERE kindergarten_id = 1 AND user_id = 3;
```

0마리일 때만 실행합니다. 한 마리라도 남아 있으면 지우지 않습니다.

## 5. 자주 쓰는 기본 쿼리

`?`에는 사용자가 입력한 값이 들어갑니다.

| 기능 | 쿼리 |
|---|---|
| 가입된 번호인지 확인 | `SELECT id FROM users WHERE phone = ?` |
| 회원가입 | `INSERT INTO users (role, phone, password_hash, name, nickname, address) VALUES (?, ?, ?, ?, ?, ?)` |
| 반려견 등록 | `INSERT INTO dogs (owner_id, name, breed) VALUES (?, ?, ?)` |
| 비밀번호 변경 | `UPDATE users SET password_hash = ? WHERE id = ?` |
| 유치원 이름으로 검색 | `SELECT id, name FROM kindergartens WHERE name LIKE ?` |
| 커뮤니티 글쓰기 | `INSERT INTO community_posts (board_type, author_id, title, content) VALUES (?, ?, ?, ?)` |
| 커뮤니티 글 삭제 | `DELETE FROM community_posts WHERE id = ?` |

- `LIKE '%햇살%'`은 '햇살'이 들어간 이름을 모두 찾습니다. `%`는 '어떤 글자가 와도 됨'이라는 뜻입니다.
- 글을 지우면 댓글과 사진 정보도 `ON DELETE CASCADE`로 함께 지워집니다.
- `password_hash`에는 비밀번호를 그대로 넣지 않고 서버에서 암호화한 값을 넣습니다.
