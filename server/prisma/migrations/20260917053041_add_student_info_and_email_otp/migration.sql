-- AlterTable
ALTER TABLE `user` ADD COLUMN `address` VARCHAR(255) NULL,
    ADD COLUMN `birthDate` DATETIME(3) NULL,
    ADD COLUMN `cohort` VARCHAR(50) NULL,
    ADD COLUMN `educationType` VARCHAR(100) NULL,
    ADD COLUMN `placeOfBirth` VARCHAR(100) NULL;

-- CreateTable
CREATE TABLE `EmailOtp` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(150) NOT NULL,
    `code` VARCHAR(10) NOT NULL,
    `purpose` VARCHAR(30) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `verified` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `EmailOtp_email_idx`(`email`),
    INDEX `EmailOtp_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
