-- CreateTable
CREATE TABLE `AdminAuditLog` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `actorAdminId` INTEGER NULL,
    `action` ENUM('REPORT_CLAIM', 'REPORT_RESOLVE', 'REPORT_DISMISS', 'POST_SOFT_DELETE', 'COMMENT_SOFT_DELETE', 'POST_RESTORE', 'COMMENT_RESTORE', 'USER_LOCK', 'USER_UNLOCK') NOT NULL,
    `entityType` ENUM('REPORT', 'POST', 'COMMENT', 'USER', 'SYSTEM') NOT NULL,
    `entityId` INTEGER NULL,
    `description` VARCHAR(1000) NULL,
    `metadata` JSON NULL,
    `ipAddress` VARCHAR(64) NULL,
    `userAgent` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AdminAuditLog_actorAdminId_createdAt_idx`(`actorAdminId`, `createdAt`),
    INDEX `AdminAuditLog_action_createdAt_idx`(`action`, `createdAt`),
    INDEX `AdminAuditLog_entityType_entityId_createdAt_idx`(`entityType`, `entityId`, `createdAt`),
    INDEX `AdminAuditLog_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `AdminAuditLog` ADD CONSTRAINT `AdminAuditLog_actorAdminId_fkey` FOREIGN KEY (`actorAdminId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
