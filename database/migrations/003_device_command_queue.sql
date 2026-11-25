-- ============================================================
--  Migration 003 — Device command queue
--  Run once against the gym_app database after 002_device_heartbeat.sql.
--
--  Commands are queued here and served one-at-a-time to each device
--  via GET /iclock/getrequest?SN=xxx (ADMS polling endpoint).
--  The `id` AUTO_INCREMENT is used as the ADMS sequence number
--  in the C:{seq}:{command} response format.
-- ============================================================

CREATE TABLE IF NOT EXISTS device_command_queue (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT  COMMENT 'ADMS sequence number — used in C:{id}: response prefix',
  obj_id        VARCHAR(8)   NOT NULL,
  device_sn     VARCHAR(64)  NOT NULL                 COMMENT 'Target device serial number',
  membership_id VARCHAR(64)  NULL                     COMMENT 'Member this command relates to (for audit)',
  command       TEXT         NOT NULL                 COMMENT 'Raw ADMS command body (without C:{seq}: prefix)',
  status        VARCHAR(16)  NOT NULL DEFAULT 'pending' COMMENT 'pending | delivered',
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  delivered_at  DATETIME     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_obj_id (obj_id),
  INDEX idx_dcq_sn_status (device_sn, status)
);
