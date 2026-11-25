--> statement-breakpoint
CREATE TABLE `lecturer_preferences` (
	`id` varchar(36) NOT NULL,
	`nip` varchar(30) NOT NULL,
	`unavailable_mask` text NOT NULL DEFAULT '0',
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lecturer_preferences_id` PRIMARY KEY(`id`),
	CONSTRAINT `lecturer_preferences_nip_unique` UNIQUE(`nip`)
);
--> statement-breakpoint
ALTER TABLE `lecturer_preferences` ADD CONSTRAINT `lecturer_preferences_nip_lecturers_nip_fk` FOREIGN KEY (`nip`) REFERENCES `lecturers`(`nip`) ON DELETE restrict ON UPDATE no action;
