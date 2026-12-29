-- CreateEnum
CREATE TYPE "ProductApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "approvalStatus" "ProductApprovalStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "rejectionReason" TEXT;

-- Products that were already posted before approval existed stay in the store.
-- Drafts were never posted, so they go through review like any new product.
UPDATE "products" SET "approvalStatus" = 'APPROVED' WHERE "status" <> 'DRAFT';
