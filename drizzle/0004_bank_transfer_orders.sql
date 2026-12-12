ALTER TABLE `orders` ADD `items_json` text DEFAULT '[]' NOT NULL;
ALTER TABLE `orders` ADD `tracking_token` text DEFAULT '' NOT NULL;
ALTER TABLE `orders` ADD `tracking_number` text;
ALTER TABLE `orders` ADD `idempotency_key` text;

CREATE TABLE `payment_proofs` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`file_name` text NOT NULL,
	`mime_type` text NOT NULL,
	`size` integer NOT NULL,
	`content_base64` text NOT NULL,
	`status` text DEFAULT 'submitted' NOT NULL,
	`rejection_reason` text,
	`submitted_at` text
);

CREATE TABLE `admin_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`order_id` text NOT NULL,
	`title` text NOT NULL,
	`message` text NOT NULL,
	`read_at` text,
	`created_at` text
);

CREATE TABLE `order_status_history` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`field` text NOT NULL,
	`from_value` text,
	`to_value` text NOT NULL,
	`created_at` text
);

CREATE UNIQUE INDEX `orders_idempotency_key_unique`
	ON `orders` (`idempotency_key`);
CREATE INDEX `payment_proofs_order_id`
	ON `payment_proofs` (`order_id`);
CREATE INDEX `admin_notifications_order_id`
	ON `admin_notifications` (`order_id`);
CREATE INDEX `order_status_history_order_id`
	ON `order_status_history` (`order_id`);

INSERT INTO `bank_transfer_settings`
	(`id`, `account_name`, `iban`, `bic`, `enabled`, `updated_at`)
SELECT 'default', 'FELICIEN SONGEONS', 'FR7617238000010048172561517', 'SCFYFRP2', 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM `bank_transfer_settings`);
