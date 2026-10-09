-- AlterTable
ALTER TABLE `comment` ADD COLUMN `deletedAt` DATETIME(3) NULL,
    ADD COLUMN `deletedById` INTEGER NULL,
    ADD COLUMN `deletionReason` VARCHAR(500) NULL,
    ADD COLUMN `isDeleted` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `post` ADD COLUMN `deletedAt` DATETIME(3) NULL,
    ADD COLUMN `deletedById` INTEGER NULL,
    ADD COLUMN `deletionReason` VARCHAR(500) NULL,
    ADD COLUMN `isDeleted` BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX `Comment_isDeleted_createdAt_idx` ON `Comment`(`isDeleted`, `createdAt`);

-- CreateIndex
CREATE INDEX `Post_isDeleted_createdAt_idx` ON `Post`(`isDeleted`, `createdAt`);
