/*
  Warnings:

  - A unique constraint covering the columns `[confessionNumber]` on the table `Post` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `post` ADD COLUMN `confessionNumber` INTEGER NULL;

-- CreateTable
CREATE TABLE `ConfessionCounter` (
    `id` INTEGER NOT NULL,
    `value` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `Post_confessionNumber_key` ON `Post`(`confessionNumber`);
