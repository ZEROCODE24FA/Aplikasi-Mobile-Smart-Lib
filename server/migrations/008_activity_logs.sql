-- Logging and Monitoring: catatan aktivitas keamanan
-- Waktu disimpan dalam UTC (konsisten dengan UTC_TIMESTAMP() di email_otp_challenges).
CREATE TABLE IF NOT EXISTS activity_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  created_at DATETIME NOT NULL,
  level ENUM('info', 'warn', 'error') NOT NULL DEFAULT 'info',
  event_type VARCHAR(40) NOT NULL,
  message VARCHAR(255) NOT NULL,
  actor_type ENUM('admin', 'user', 'guest') NOT NULL DEFAULT 'guest',
  actor_id BIGINT UNSIGNED NULL,
  actor_email VARCHAR(190) NULL,
  ip_address VARCHAR(45) NULL,
  method VARCHAR(10) NULL,
  path VARCHAR(255) NULL,
  status_code SMALLINT UNSIGNED NULL,
  user_agent VARCHAR(255) NULL,
  details JSON NULL,
  PRIMARY KEY (id),
  INDEX idx_activity_created (created_at),
  INDEX idx_activity_type_created (event_type, created_at),
  INDEX idx_activity_level_created (level, created_at),
  INDEX idx_activity_actor (actor_type, actor_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;