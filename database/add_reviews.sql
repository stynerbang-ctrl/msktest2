USE sc_25K_DA7_p2_2;

-- ==========================================
-- 18. 유치원 이용 후기 (별점 + 글)
-- 승인된 보호자만 쓸 수 있고, 한 유치원에 후기는 1개 (수정 가능)
-- 학원 DB에서 이 파일을 한 번만 실행하세요.
-- ==========================================
CREATE TABLE IF NOT EXISTS kindergarten_reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    user_id INT NOT NULL,
    rating TINYINT NOT NULL,
    content VARCHAR(500) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY uq_review_user (kindergarten_id, user_id),

    FOREIGN KEY (kindergarten_id)
        REFERENCES kindergartens(id) ON DELETE CASCADE,

    FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE,

    INDEX idx_reviews_list (kindergarten_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
