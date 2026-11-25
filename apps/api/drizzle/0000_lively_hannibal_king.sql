CREATE TABLE `courses` (
	`kode_mk` varchar(15) NOT NULL,
	`nama_mk` varchar(120),
	`sks` int,
	`tipe_mk` varchar(10),
	`semester_mk` int,
	`nama_kelas` varchar(20) NOT NULL,
	`nip_dosen` varchar(30),
	CONSTRAINT `courses_kode_mk_nama_kelas_pk` PRIMARY KEY(`kode_mk`,`nama_kelas`)
);
--> statement-breakpoint
CREATE TABLE `lecturers` (
	`nip` varchar(30) NOT NULL,
	`nama_dosen` varchar(120),
	`email` varchar(255),
	CONSTRAINT `lecturers_nip_pk` PRIMARY KEY(`nip`),
	CONSTRAINT `lecturers_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`kode_ruang` varchar(20) NOT NULL,
	`nama_ruang` varchar(100),
	`kapasitas` int,
	`tipe_ruang` varchar(10),
	`kategori` varchar(10),
	CONSTRAINT `rooms_kode_ruang_pk` PRIMARY KEY(`kode_ruang`)
);
--> statement-breakpoint
CREATE TABLE `students` (
	`nim` varchar(15) NOT NULL,
	`nama_mhs` varchar(120),
	`semester_mhs` int,
	CONSTRAINT `students_nim_pk` PRIMARY KEY(`nim`)
);
--> statement-breakpoint
CREATE TABLE `master_schedules` (
	`id` varchar(36) NOT NULL,
	`academic_year` varchar(9) NOT NULL,
	`semester` varchar(6) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'DRAFT',
	`random_seed` int NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `master_schedules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `schedule_slots` (
	`id` varchar(36) NOT NULL,
	`schedule_id` varchar(36) NOT NULL,
	`session_id` varchar(36) NOT NULL,
	`room_id` varchar(36) NOT NULL,
	`day_of_week` int NOT NULL,
	`start_minute` int NOT NULL,
	`duration_minutes` int NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	CONSTRAINT `schedule_slots_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `courses` ADD CONSTRAINT `courses_nip_dosen_lecturers_nip_fk` FOREIGN KEY (`nip_dosen`) REFERENCES `lecturers`(`nip`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `schedule_slots` ADD CONSTRAINT `schedule_slots_schedule_id_master_schedules_id_fk` FOREIGN KEY (`schedule_id`) REFERENCES `master_schedules`(`id`) ON DELETE restrict ON UPDATE no action;