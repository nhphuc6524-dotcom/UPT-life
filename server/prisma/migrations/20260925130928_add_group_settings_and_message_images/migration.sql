-- AlterTable
ALTER TABLE `conversation` ADD COLUMN `avatarUrl` VARCHAR(500) NULL;

-- AlterTable
ALTER TABLE `conversationmember` ADD COLUMN `isAdmin` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `isMuted` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `message` MODIFY `content` VARCHAR(2000) NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE `MessageImage` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `imageUrl` VARCHAR(500) NOT NULL,
    `messageId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `MessageImage_messageId_idx`(`messageId`),
    INDEX `MessageImage_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Conversation_isGroup_idx` ON `Conversation`(`isGroup`);

-- CreateIndex
CREATE INDEX `ConversationMember_conversationId_idx` ON `ConversationMember`(`conversationId`);

-- AddForeignKey
ALTER TABLE `MessageImage` ADD CONSTRAINT `MessageImage_messageId_fkey` FOREIGN KEY (`messageId`) REFERENCES `Message`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
