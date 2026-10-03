-- AlterTable
ALTER TABLE `user` ADD COLUMN `allowConnectionRequests` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `allowMessages` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `showOnlineStatus` BOOLEAN NOT NULL DEFAULT true;
