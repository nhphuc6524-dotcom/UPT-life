/*
  Warnings:

  - A unique constraint covering the columns `[sourceUrl]` on the table `SchoolNews` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX `SchoolNews_sourceUrl_key` ON `SchoolNews`(`sourceUrl`);
