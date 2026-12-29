-- ============================================================
-- 멍세권 데이터베이스 만들기 (테이블 18개)
--
-- 실행 방법: MySQL Workbench에서 이 파일을 열고 전체 실행 (번개 모양 버튼)
--
-- * 이미 테이블이 만들어진 DB에는 다시 실행할 필요가 없습니다.
--   이 파일에는 데이터를 지우는 명령이 없습니다.
-- * 정해진 DB(예: 학원 DB)를 써야 하면 CREATE DATABASE 문장은 지우고,
--   USE 뒤의 이름을 그 DB 이름으로 바꾸세요.
-- * .env.local 의 DB_NAME 에는 USE 뒤의 이름을 똑같이 적습니다.
--
-- 테이블 순서가 중요합니다. 다른 테이블이 가리키는 테이블을 먼저 만들어야 합니다.
-- 예) users 를 먼저 만들어야 dogs 의 owner_id 가 users 를 가리킬 수 있음
-- ============================================================

CREATE DATABASE IF NOT EXISTS mungsekwon
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE mungsekwon;


-- ---------- 회원 ----------

-- 1. 회원
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,     -- 회원 번호 (자동으로 1씩 증가)
    role VARCHAR(10) NOT NULL,             -- owner(보호자) 또는 teacher(선생님)
    phone VARCHAR(20) NOT NULL UNIQUE,     -- 로그인 아이디. UNIQUE = 중복 금지
    password_hash VARCHAR(255) NOT NULL,   -- 암호화한 비밀번호
    name VARCHAR(50) NOT NULL,
    nickname VARCHAR(50) NOT NULL,
    address VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP   -- 안 적으면 지금 시간
);

-- 2. 반려견 (보호자 한 명이 여러 마리 등록 가능)
CREATE TABLE dogs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    owner_id INT NOT NULL,                 -- 보호자의 회원 번호
    name VARCHAR(50) NOT NULL,
    breed VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    -- 보호자가 탈퇴하면 반려견 정보도 함께 삭제
    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);


-- ---------- 유치원 ----------

-- 3. 유치원 (선생님 한 명당 한 곳이라서 teacher_id 가 UNIQUE)
CREATE TABLE kindergartens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    teacher_id INT NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    address VARCHAR(255) NOT NULL,
    dog_size_type VARCHAR(10) DEFAULT '전견종',
    lat DECIMAL(10, 7),                    -- 위도
    lng DECIMAL(10, 7),                    -- 경도
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
);

-- 4. 유치원 가입 신청
CREATE TABLE kindergarten_members (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    user_id INT NOT NULL,
    status VARCHAR(10) DEFAULT 'pending',  -- pending(대기), approved(승인), rejected(거부)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP NULL,            -- 승인하거나 거부한 시간
    UNIQUE (kindergarten_id, user_id),     -- 같은 유치원에 두 번 신청 금지
    FOREIGN KEY (kindergarten_id) REFERENCES kindergartens(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 5. 유치원에 다니는 반려견
CREATE TABLE kindergarten_dogs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    dog_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (kindergarten_id, dog_id),
    FOREIGN KEY (kindergarten_id) REFERENCES kindergartens(id) ON DELETE CASCADE,
    FOREIGN KEY (dog_id) REFERENCES dogs(id) ON DELETE CASCADE
);

-- 6. 공지사항과 행사 글
CREATE TABLE kindergarten_posts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    author_id INT NOT NULL,
    post_type VARCHAR(10) NOT NULL,        -- notice(공지) 또는 event(행사)
    title VARCHAR(150) NOT NULL,
    content TEXT NOT NULL,
    is_pinned INT DEFAULT 0,               -- 1이면 맨 위에 고정
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,  -- 수정하면 자동으로 바뀜
    FOREIGN KEY (kindergarten_id) REFERENCES kindergartens(id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES users(id)
);

-- 7. 행사 글의 댓글
CREATE TABLE kindergarten_post_comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    author_id INT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES kindergarten_posts(id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 8. 유치원 이용 후기 (한 유치원에 한 사람당 1개)
CREATE TABLE kindergarten_reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    user_id INT NOT NULL,
    rating INT NOT NULL,                   -- 별점 1~5
    content VARCHAR(500) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE (kindergarten_id, user_id),
    FOREIGN KEY (kindergarten_id) REFERENCES kindergartens(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);


-- ---------- 반려견의 하루 ----------

-- 9. 유치원 사진 (사진 파일은 R2에 있고, 여기에는 파일 경로만 저장)
CREATE TABLE dog_photos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    dog_id INT NULL,                       -- 분류 전에는 비어 있음(NULL)
    suggested_dog_id INT NULL,             -- AI가 헷갈릴 때 추천하는 반려견
    classify_status VARCHAR(10) NOT NULL DEFAULT 'pending',  -- pending, done, unknown, failed
    confidence DECIMAL(5, 4) NULL,         -- AI 확신도 0~1
    classified_by VARCHAR(10) NULL,        -- ai 또는 teacher
    classified_at TIMESTAMP NULL,
    photo_date DATE NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    caption VARCHAR(200),
    uploaded_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (kindergarten_id) REFERENCES kindergartens(id) ON DELETE CASCADE,
    -- 반려견이 지워져도 사진은 남기고 dog_id 만 비움
    FOREIGN KEY (dog_id) REFERENCES dogs(id) ON DELETE SET NULL,
    FOREIGN KEY (suggested_dog_id) REFERENCES dogs(id) ON DELETE SET NULL,
    FOREIGN KEY (uploaded_by) REFERENCES users(id)
);

-- 10. 강아지 얼굴 정보 (AI가 사진을 숫자 512개로 바꾼 값)
CREATE TABLE dog_embeddings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dog_id INT NOT NULL,
    photo_id INT NULL UNIQUE,
    embedding TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (dog_id) REFERENCES dogs(id) ON DELETE CASCADE,
    FOREIGN KEY (photo_id) REFERENCES dog_photos(id) ON DELETE CASCADE
);

-- 11. 그림일기 (반려견 한 마리에 하루 1개)
CREATE TABLE picture_diaries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dog_id INT NOT NULL,
    diary_date DATE NOT NULL,
    source_photo_id INT NULL,              -- 그림으로 바꾼 원본 사진
    illustration_url VARCHAR(500),         -- 완성된 그림의 경로
    keywords VARCHAR(255),
    title VARCHAR(100),
    content TEXT NOT NULL,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE (dog_id, diary_date),
    FOREIGN KEY (dog_id) REFERENCES dogs(id) ON DELETE CASCADE,
    FOREIGN KEY (source_photo_id) REFERENCES dog_photos(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- 12. 특이사항 (반려견 한 마리에 하루 1개)
CREATE TABLE daily_notes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    dog_id INT NOT NULL,
    note_date DATE NOT NULL,
    content TEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE (kindergarten_id, dog_id, note_date),
    FOREIGN KEY (kindergarten_id) REFERENCES kindergartens(id) ON DELETE CASCADE,
    FOREIGN KEY (dog_id) REFERENCES dogs(id) ON DELETE CASCADE
);

-- 13. 소통창 메시지
CREATE TABLE diary_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    dog_id INT NOT NULL,
    sender_id INT NOT NULL,                -- 보낸 사람
    message TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (kindergarten_id) REFERENCES kindergartens(id) ON DELETE CASCADE,
    FOREIGN KEY (dog_id) REFERENCES dogs(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id)
);


-- ---------- 커뮤니티 ----------

-- 14. 커뮤니티 글
CREATE TABLE community_posts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    board_type VARCHAR(10) NOT NULL,       -- qna(육아QnA) 또는 items(육아템)
    author_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (author_id) REFERENCES users(id)
);

-- 15. 커뮤니티 댓글
CREATE TABLE community_comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    author_id INT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES users(id)
);

-- 16. 커뮤니티 글에 붙인 사진 (글 하나에 여러 장)
CREATE TABLE community_post_images (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    sort_order INT DEFAULT 0,              -- 사진 순서
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE
);


-- ---------- 주변 시설 (만들어 두었지만 지금 코드에서는 쓰지 않는 테이블) ----------

-- 17. 시설
CREATE TABLE places (
    id INT AUTO_INCREMENT PRIMARY KEY,
    naver_place_id VARCHAR(100) UNIQUE,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    address VARCHAR(255) NOT NULL,
    lat DECIMAL(10, 7) NOT NULL,
    lng DECIMAL(10, 7) NOT NULL,
    sentiment_rating DECIMAL(3, 2) NULL,
    review_count INT DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 18. 시설 후기
CREATE TABLE place_reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    place_id INT NOT NULL,
    review_text TEXT NOT NULL,
    sentiment_score DECIMAL(3, 2) NULL,
    sentiment_label VARCHAR(10) NULL,
    source VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (place_id) REFERENCES places(id) ON DELETE CASCADE
);

SHOW TABLES;
