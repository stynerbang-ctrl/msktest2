-- ============================================================
-- 멍세권 주요 쿼리 (쉬운 버전)
-- 어려운 문법 대신 SELECT, INSERT, UPDATE, DELETE, WHERE, JOIN, GROUP BY 만 사용합니다.
-- 한 문장씩 블록으로 잡고 Ctrl + Enter 로 실행하며 결과를 확인해 보세요.
-- 원래 쿼리와의 비교는 docs/SQL_GUIDE.md 에 있습니다. (번호가 같습니다)
--
-- 2번은 데이터를 바꾸고 10번, 11번은 지우므로, 위에서 아래로 한 번씩만 실행하세요.
-- 처음부터 다시 하려면: DROP DATABASE mungsekwon_practice;  실행 후 1번 파일부터
-- ============================================================
USE mungsekwon_practice;


-- ---------- 1. 이 반려견을 볼 수 있는 사람인지 확인 ----------
-- 상황: 1번 회원(선생님)이 1번 반려견(콩이)을 보려고 합니다.

-- 1-1) 선생님의 유치원 번호 → 1
SELECT id FROM kindergartens WHERE teacher_id = 1;

-- 1-2) 그 유치원에 콩이가 다니나? → 1줄 나오면 통과
SELECT id FROM kindergarten_dogs WHERE kindergarten_id = 1 AND dog_id = 1;

-- 1-3) 콩이의 보호자 번호 → 2
SELECT owner_id FROM dogs WHERE id = 1;

-- 1-4) 그 보호자가 승인된 회원인가? → 1줄 나오면 최종 통과
SELECT id FROM kindergarten_members
WHERE kindergarten_id = 1 AND user_id = 2 AND status = 'approved';


-- ---------- 2. 있으면 수정, 없으면 새로 저장 (특이사항) ----------

-- 2-1) 콩이의 12월 28일 특이사항이 이미 있나? → 1줄 나옴 (있음)
SELECT id FROM daily_notes
WHERE kindergarten_id = 1 AND dog_id = 1 AND note_date = '2026-12-28';

-- 2-2) 있으니까 수정
UPDATE daily_notes SET content = '점심을 다 먹었고 산책도 했어요.'
WHERE kindergarten_id = 1 AND dog_id = 1 AND note_date = '2026-12-28';

-- 2-3) 보리(3번)는? → 0줄 (없음)
SELECT id FROM daily_notes
WHERE kindergarten_id = 1 AND dog_id = 3 AND note_date = '2026-12-28';

-- 2-4) 없으니까 새로 저장
INSERT INTO daily_notes (kindergarten_id, dog_id, note_date, content)
VALUES (1, 3, '2026-12-28', '친구들과 잘 놀았어요.');


-- ---------- 3. 커뮤니티 글 목록 + 댓글 수 ----------

-- 3-1) 글 목록 (최신 글부터 20개)
SELECT community_posts.id, community_posts.title, users.nickname
FROM community_posts
JOIN users ON users.id = community_posts.author_id
WHERE community_posts.board_type = 'qna'
ORDER BY community_posts.id DESC
LIMIT 20;

-- 3-2) 글마다 댓글이 몇 개인지
SELECT post_id, COUNT(*) AS comment_count
FROM community_comments
GROUP BY post_id;


-- ---------- 4. 유치원별 후기 수와 별점 평균 ----------
-- 후기가 하나도 없는 유치원(구름)은 결과에 나오지 않습니다.
SELECT kindergartens.name,
       COUNT(*) AS review_count,
       AVG(kindergarten_reviews.rating) AS average
FROM kindergarten_reviews
JOIN kindergartens ON kindergartens.id = kindergarten_reviews.kindergarten_id
GROUP BY kindergartens.name;


-- ---------- 5. 날짜별 사진 목록 ----------

-- 5-1) 분류가 끝난 사진 + 반려견 이름
SELECT dog_photos.id, dog_photos.image_url, dogs.name
FROM dog_photos
JOIN dogs ON dogs.id = dog_photos.dog_id
WHERE dog_photos.kindergarten_id = 1 AND dog_photos.photo_date = '2026-12-28';

-- 5-2) 아직 반려견이 정해지지 않은 사진 (NULL 은 = 이 아니라 IS NULL 로 찾기)
SELECT id, image_url, classify_status, suggested_dog_id
FROM dog_photos
WHERE kindergarten_id = 1 AND photo_date = '2026-12-28' AND dog_id IS NULL;


-- ---------- 6. 한 달 동안 날짜별 사진 수 ----------

-- 6-1) 날짜별 전체 사진 수
SELECT photo_date, COUNT(*) AS cnt
FROM dog_photos
WHERE kindergarten_id = 1 AND photo_date BETWEEN '2026-12-01' AND '2026-12-31'
GROUP BY photo_date;

-- 6-2) 날짜별 분류 대기 사진 수
SELECT photo_date, COUNT(*) AS pending
FROM dog_photos
WHERE kindergarten_id = 1 AND photo_date BETWEEN '2026-12-01' AND '2026-12-31'
  AND classify_status = 'pending'
GROUP BY photo_date;


-- ---------- 7. 소통창 대화 읽기 ----------
-- 최근 것부터 100개를 읽습니다. 화면에 보여 줄 때 순서만 뒤집으면 됩니다.
SELECT diary_messages.id, diary_messages.message, users.nickname
FROM diary_messages
JOIN users ON users.id = diary_messages.sender_id
WHERE diary_messages.kindergarten_id = 1 AND diary_messages.dog_id = 1
ORDER BY diary_messages.id DESC
LIMIT 100;


-- ---------- 8. 사진 모아보기 30장씩 ----------
SELECT id, photo_date, image_url FROM dog_photos
WHERE dog_id = 1 AND classify_status = 'done'
ORDER BY photo_date DESC, id DESC
LIMIT 30 OFFSET 0;      -- 첫 번째 묶음. 두 번째 묶음은 OFFSET 30


-- ---------- 9. 회원 목록: 대기 중인 사람 먼저 ----------
-- 9-1) 승인 대기
SELECT users.name, users.nickname, users.phone
FROM kindergarten_members
JOIN users ON users.id = kindergarten_members.user_id
WHERE kindergarten_members.kindergarten_id = 1 AND kindergarten_members.status = 'pending';

-- 9-2) 승인된 회원
SELECT users.name, users.nickname, users.phone
FROM kindergarten_members
JOIN users ON users.id = kindergarten_members.user_id
WHERE kindergarten_members.kindergarten_id = 1 AND kindergarten_members.status = 'approved';


-- ---------- 10. 신청 거부: 이 유치원에서 그 보호자의 반려견 빼기 ----------
-- 상황: 4번 회원(두부누나)의 신청을 거부합니다.

START TRANSACTION;      -- 여기부터 COMMIT 까지를 한 묶음으로 처리

-- 10-1) 신청 상태를 거부로 바꾸기
UPDATE kindergarten_members SET status = 'rejected', reviewed_at = NOW()
WHERE kindergarten_id = 1 AND user_id = 4;

-- 10-2) 4번 회원의 반려견 번호 찾기 → 4
SELECT id FROM dogs WHERE owner_id = 4;

-- 10-3) 그 반려견을 유치원 명단에서 빼기 (여러 마리면 IN (4, 5) 처럼)
DELETE FROM kindergarten_dogs WHERE kindergarten_id = 1 AND dog_id IN (4);

COMMIT;                 -- 모두 저장. 중간에 문제가 있으면 COMMIT 대신 ROLLBACK


-- ---------- 11. 남은 반려견이 없으면 유치원 등록 해제 ----------
-- 상황: 3번 회원(보리아빠)이 보리를 삭제했습니다.
DELETE FROM dogs WHERE id = 3;

-- 11-1) 유치원에 남은 3번 회원의 반려견 수 → 0
SELECT COUNT(*) AS left_dogs
FROM kindergarten_dogs
JOIN dogs ON dogs.id = kindergarten_dogs.dog_id
WHERE kindergarten_dogs.kindergarten_id = 1 AND dogs.owner_id = 3;

-- 11-2) 0마리일 때만 실행
DELETE FROM kindergarten_members WHERE kindergarten_id = 1 AND user_id = 3;
