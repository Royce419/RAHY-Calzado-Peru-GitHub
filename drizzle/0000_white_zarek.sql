CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`full_name` text NOT NULL,
	`dni` text NOT NULL,
	`phone` text NOT NULL,
	`shalom_agency` text NOT NULL,
	`proof_key` text NOT NULL,
	`proof_name` text NOT NULL,
	`proof_type` text NOT NULL,
	`items_json` text NOT NULL,
	`total_cents` integer NOT NULL,
	`status` text DEFAULT 'Pendiente' NOT NULL
);
