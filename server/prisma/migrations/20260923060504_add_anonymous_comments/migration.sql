-- AlterTable
ALTER TABLE `comment` ADD COLUMN `isAnonymous` BOOLEAN NOT NULL DEFAULT false,
    MODIFY `content` VARCHAR(1000) NOT NULL;
