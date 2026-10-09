-- AlterTable
ALTER TABLE `user` ADD COLUMN `isLocked` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `lockReason` VARCHAR(500) NULL,
    ADD COLUMN `lockedAt` DATETIME(3) NULL,
    ADD COLUMN `lockedById` INTEGER NULL;

-- CreateIndex
CREATE INDEX `User_isLocked_idx` ON `User`(`isLocked`);

-- CreateIndex
CREATE INDEX `User_lockedById_idx` ON `User`(`lockedById`);

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_lockedById_fkey` FOREIGN KEY (`lockedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
