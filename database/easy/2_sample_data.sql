-- ============================================================
-- 연습용 예시 데이터 (사람, 전화번호, 유치원 모두 지어낸 것입니다)
-- 1_tables_easy.sql 을 실행한 직후, 한 번만 실행하세요.
-- 비밀번호 칸은 진짜 암호화 값이 아니라서 이 회원으로 로그인할 수는 없습니다.
-- ============================================================
USE mungsekwon_practice;

-- 회원 (번호는 위에서부터 1, 2, 3 ... 으로 자동 저장)
INSERT INTO users (role, phone, password_hash, name, nickname, address) VALUES
('teacher', '01000000001', '연습용', '김햇살', '햇살쌤',   '전남 순천시'),   -- 1번
('owner',   '01000000002', '연습용', '이하나', '콩이엄마', '전남 순천시'),   -- 2번
('owner',   '01000000003', '연습용', '박두리', '보리아빠', '전남 순천시'),   -- 3번
('owner',   '01000000004', '연습용', '최세나', '두부누나', '전남 여수시'),   -- 4번
('teacher', '01000000005', '연습용', '정구름', '구름쌤',   '전남 광양시');   -- 5번

INSERT INTO dogs (owner_id, name, breed) VALUES
(2, '콩이', '말티즈'),     -- 1번
(2, '팥이', '푸들'),       -- 2번
(3, '보리', '진돗개'),     -- 3번
(4, '두부', '비숑');       -- 4번

INSERT INTO kindergartens (teacher_id, name, address, lat, lng) VALUES
(1, '햇살 강아지 유치원', '전남 순천시 예시로 1', 34.9500000, 127.5200000),   -- 1번
(5, '구름 강아지 유치원', '전남 광양시 예시로 2', 34.9400000, 127.6900000);   -- 2번

-- 콩이엄마, 보리아빠는 승인 완료 / 두부누나는 승인 대기
INSERT INTO kindergarten_members (kindergarten_id, user_id, status) VALUES
(1, 2, 'approved'),
(1, 3, 'approved'),
(1, 4, 'pending');

INSERT INTO kindergarten_dogs (kindergarten_id, dog_id) VALUES (1, 1), (1, 2), (1, 3), (1, 4);

INSERT INTO kindergarten_posts (kindergarten_id, author_id, post_type, title, content, is_pinned) VALUES
(1, 1, 'notice', '연말 휴무 안내', '12월 31일은 오후 3시까지 운영합니다.', 1),
(1, 1, 'notice', '겨울철 산책 안내', '추운 날에는 실내 놀이로 바꿔 진행합니다.', 0),
(1, 1, 'event',  '새해 단체 사진 찍는 날', '예쁜 옷을 입혀 보내 주세요.', 0);

INSERT INTO kindergarten_post_comments (post_id, author_id, content) VALUES
(3, 2, '콩이 한복 입혀 보낼게요.'),
(3, 3, '보리도 참여합니다.');

INSERT INTO kindergarten_reviews (kindergarten_id, user_id, rating, content) VALUES
(1, 2, 5, '사진을 매일 올려 주셔서 안심이 돼요.'),
(1, 3, 4, '선생님이 친절하고 시설이 깨끗해요.');

-- 사진: 분류 완료 4장, 확인 필요 1장(두부로 추천), 분류 대기 1장
INSERT INTO dog_photos
(kindergarten_id, dog_id, suggested_dog_id, classify_status, confidence, classified_by, photo_date, image_url, uploaded_by) VALUES
(1, 1,    NULL, 'done',    0.9300, 'ai',      '2026-12-27', 'photos/1/2026-12-27/a.png', 1),
(1, 1,    NULL, 'done',    0.9100, 'ai',      '2026-12-28', 'photos/1/2026-12-28/b.png', 1),
(1, 2,    NULL, 'done',    NULL,   'teacher', '2026-12-28', 'photos/1/2026-12-28/c.png', 1),
(1, 3,    NULL, 'done',    0.8800, 'ai',      '2026-12-28', 'photos/1/2026-12-28/d.png', 1),
(1, NULL, 4,    'unknown', 0.4100, 'ai',      '2026-12-28', 'photos/1/2026-12-28/e.png', 1),
(1, NULL, NULL, 'pending', NULL,   NULL,      '2026-12-28', 'photos/1/2026-12-28/f.png', 1);

INSERT INTO dog_embeddings (dog_id, photo_id, embedding) VALUES
(1, NULL, '[0.01, -0.02]'), (1, 2, '[0.02, -0.01]'), (2, 3, '[0.05, 0.03]');

INSERT INTO picture_diaries (dog_id, diary_date, source_photo_id, illustration_url, keywords, title, content, created_by) VALUES
(1, '2026-12-28', 2, 'diary/output/sample.png', '공놀이, 친구, 간식', '콩이의 하루', '오늘 유치원에서 친구랑 공놀이를 했어요. 간식도 먹어서 정말 신났어요!', 1);

INSERT INTO daily_notes (kindergarten_id, dog_id, note_date, content) VALUES
(1, 1, '2026-12-28', '점심을 다 먹었고 낮잠도 잘 잤어요.');

INSERT INTO diary_messages (kindergarten_id, dog_id, sender_id, message) VALUES
(1, 1, 1, '콩이 오늘 컨디션이 아주 좋아요.'),
(1, 1, 2, '감사합니다. 5시에 데리러 갈게요.');

INSERT INTO community_posts (board_type, author_id, title, content) VALUES
('qna',   2, '산책 줄은 어떤 걸 쓰시나요?', '콩이가 자꾸 앞으로 당겨요.'),
('qna',   4, '유치원 첫날 준비물이 궁금해요', '두부가 곧 유치원에 가요.'),
('items', 3, '겨울 산책용 옷 추천', '입히기 편한 조끼 모양이 좋았어요.');

INSERT INTO community_comments (post_id, author_id, content) VALUES
(1, 3, '저희는 몸줄로 바꾸고 나아졌어요.'),
(1, 1, '짧은 줄로 천천히 연습해 보세요.'),
(2, 2, '평소 먹는 간식을 챙겨 주세요.');

INSERT INTO community_post_images (post_id, image_url, sort_order) VALUES
(3, 'community/3/x.png', 0), (3, 'community/3/y.png', 1);
