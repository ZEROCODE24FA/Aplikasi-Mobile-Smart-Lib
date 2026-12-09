-- Account Lockout Policy: simpan jumlah gagal login & batas waktu kunci (UTC)
USE smartlib_uns;

ALTER TABLE users
  ADD COLUMN failed_login_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER password_hash,
  ADD COLUMN locked_until DATETIME NULL DEFAULT NULL AFTER failed_login_attempts;

ALTER TABLE admins
  ADD COLUMN failed_login_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER password_hash,
  ADD COLUMN locked_until DATETIME NULL DEFAULT NULL AFTER failed_login_attempts;