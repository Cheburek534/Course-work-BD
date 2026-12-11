-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('unverified', 'active', 'suspended', 'deleted');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "status" "UserStatus" NOT NULL DEFAULT 'active';
