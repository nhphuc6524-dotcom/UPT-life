-- AlterTable
ALTER TABLE `notification` ADD COLUMN `targetId` INTEGER NULL;

-- CreateIndex
CREATE INDEX `Notification_targetId_idx` ON `Notification`(`targetId`);
