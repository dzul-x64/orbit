-- @impl:DB-01
CREATE TABLE IF NOT EXISTS `users` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `email` varchar(255) NOT NULL UNIQUE,
  `password_hash` varchar(255) NOT NULL,
  `role` varchar(20) NOT NULL DEFAULT 'lecturer',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `auth_version` int NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `ticket_id` varchar(36) NOT NULL,
  `ticket_type` varchar(15) NOT NULL,
  `action` varchar(50) NOT NULL,
  `reason` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sse_events` (
  `id` int NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `event` varchar(64) NOT NULL,
  `payload` json NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `krs_entries` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `nim` varchar(15) NOT NULL,
  `kode_mk` varchar(15) NOT NULL,
  `nama_kelas` varchar(20) NOT NULL,
  `mengulang` int NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `krs_entries_nim_students_nim_fk` FOREIGN KEY (`nim`) REFERENCES `students` (`nim`) ON DELETE RESTRICT,
  CONSTRAINT `krs_entries_course_fk` FOREIGN KEY (`kode_mk`,`nama_kelas`) REFERENCES `courses` (`kode_mk`,`nama_kelas`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `soft_locks` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `room_id` varchar(36) NOT NULL,
  `day_of_week` int NOT NULL,
  `start_tick` int NOT NULL,
  `ticket_id` varchar(36) NULL,
  `expires_at` timestamp NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `soft_locks_room_day_start_unique` (`room_id`,`day_of_week`,`start_tick`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `recipient_user_id` varchar(36) NOT NULL,
  `kind` varchar(40) NOT NULL,
  `resource_type` varchar(40) NOT NULL,
  `resource_id` varchar(36) NOT NULL,
  `event_id` varchar(64) NOT NULL,
  `payload` json NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `read_at` timestamp NULL,
  UNIQUE KEY `notifications_recipient_event_unique` (`recipient_user_id`,`event_id`),
  KEY `notifications_recipient_created_idx` (`recipient_user_id`,`created_at`),
  CONSTRAINT `notifications_recipient_users_id_fk` FOREIGN KEY (`recipient_user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_preferences` (
  `user_id` varchar(36) NOT NULL PRIMARY KEY,
  `calendar_mode` varchar(20) NULL,
  `density` varchar(20) NOT NULL DEFAULT 'comfortable',
  `motion` int NOT NULL DEFAULT 1,
  `ambience` int NOT NULL DEFAULT 1,
  `version` int NOT NULL DEFAULT 0,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `user_preferences_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `auth_version` int NOT NULL DEFAULT 0;
