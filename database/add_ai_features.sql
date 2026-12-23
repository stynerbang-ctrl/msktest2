USE sc_25K_DA7_p2_2;

-- ==========================================
-- AI 기능(강아지 얼굴 등록 · 분류 · 그림일기)에 필요한 표와 칸 추가
-- 학원 DB에서 이 파일을 한 번만 실행하세요.
-- (add_photo_classify.sql 을 먼저 실행한 상태여야 합니다)
-- 그림일기는 기존 picture_diaries 테이블을 그대로 씁니다.
-- ==========================================

-- 17. 강아지 얼굴 정보 (사진 1장 = 숫자 512개)
CREATE TABLE IF NOT EXISTS dog_embeddings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dog_id INT NOT NULL,
    photo_id INT NULL UNIQUE,          -- 선생님이 직접 지정한 유치원 사진에서 배운 경우
    embedding TEXT NOT NULL,           -- [0.01, -0.02, ...] JSON 글자
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (dog_id)
        REFERENCES dogs(id) ON DELETE CASCADE,

    FOREIGN KEY (photo_id)
        REFERENCES dog_photos(id) ON DELETE CASCADE,

    INDEX idx_dog_embeddings_dog (dog_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI가 확신하지 못한 사진에 "혹시 이 강아지?"로 보여 줄 추천
ALTER TABLE dog_photos
    ADD COLUMN suggested_dog_id INT NULL AFTER dog_id,
    ADD CONSTRAINT fk_dog_photos_suggested
        FOREIGN KEY (suggested_dog_id) REFERENCES dogs(id) ON DELETE SET NULL;
