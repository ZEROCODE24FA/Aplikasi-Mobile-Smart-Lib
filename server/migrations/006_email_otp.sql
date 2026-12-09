USE smartlib_uns;

CREATE TABLE IF NOT EXISTS email_otp_challenges (
  challenge_id CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  code_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (challenge_id),
  KEY email_otp_challenges_user_id (user_id),
  KEY email_otp_challenges_expires_at (expires_at),
  CONSTRAINT fk_email_otp_challenges_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
