-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "guestId" TEXT,
    "email" TEXT,
    "pokemoedas" INTEGER NOT NULL DEFAULT 100,
    "faiscas" INTEGER NOT NULL DEFAULT 0,
    "gemas" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DraftSeed" (
    "id" TEXT NOT NULL,
    "seed" TEXT NOT NULL,
    "userId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "used" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DraftSeed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BattleResult" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "seedId" TEXT NOT NULL,
    "winner" TEXT NOT NULL,
    "jornadaId" INTEGER NOT NULL,
    "score" TEXT NOT NULL,
    "eventLog" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BattleResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_guestId_key" ON "User"("guestId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "DraftSeed_seed_key" ON "DraftSeed"("seed");

-- CreateIndex
CREATE INDEX "BattleResult_userId_jornadaId_createdAt_idx" ON "BattleResult"("userId", "jornadaId", "createdAt");

-- AddForeignKey
ALTER TABLE "DraftSeed" ADD CONSTRAINT "DraftSeed_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BattleResult" ADD CONSTRAINT "BattleResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
