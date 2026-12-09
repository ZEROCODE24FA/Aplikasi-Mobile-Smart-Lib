USE smartlib_uns;

ALTER TABLE email_otp_challenges
  MODIFY COLUMN user_id BIGINT UNSIGNED NULL,
  ADD COLUMN purpose VARCHAR(16) NOT NULL DEFAULT 'login' AFTER challenge_id,
  ADD COLUMN registration_full_name VARCHAR(120) NULL AFTER user_id,
  ADD COLUMN registration_email VARCHAR(254) NULL AFTER registration_full_name,
  ADD COLUMN registration_phone VARCHAR(24) NULL AFTER registration_email,
  ADD COLUMN registration_password_hash VARCHAR(255) NULL AFTER registration_phone,
  ADD KEY email_otp_challenges_registration_email (registration_email);
