-- AlterTable
ALTER TABLE "transactions" ALTER COLUMN "toAccountId" DROP NOT NULL,
ALTER COLUMN "categoryId" DROP NOT NULL;
