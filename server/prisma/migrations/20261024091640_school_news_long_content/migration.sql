/*
  Warnings:

  - You are about to alter the column `category` on the `schoolnews` table. The data in that column could be lost. The data in that column will be cast from `VarChar(191)` to `VarChar(100)`.
  - You are about to alter the column `tagColor` on the `schoolnews` table. The data in that column could be lost. The data in that column will be cast from `VarChar(191)` to `VarChar(20)`.

*/
-- DropIndex
DROP INDEX `SchoolNews_sourceUrl_key` ON `schoolnews`;

-- AlterTable
ALTER TABLE `schoolnews` MODIFY `title` TEXT NOT NULL,
    MODIFY `summary` TEXT NULL,
    MODIFY `content` LONGTEXT NOT NULL,
    MODIFY `category` VARCHAR(100) NOT NULL,
    MODIFY `tagColor` VARCHAR(20) NOT NULL DEFAULT '#2563EB',
    MODIFY `imageUrl` TEXT NULL,
    MODIFY `sourceUrl` VARCHAR(700) NULL;
