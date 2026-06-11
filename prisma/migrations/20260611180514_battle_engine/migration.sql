-- CreateEnum
CREATE TYPE "SessionState" AS ENUM ('AWAITING_POSITION', 'RESOLVING', 'COMPLETED', 'EXPIRED');

-- CreateTable
CREATE TABLE "BattleSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "leagueId" INTEGER NOT NULL,
    "stage" INTEGER NOT NULL,
    "seed" TEXT NOT NULL,
    "state" "SessionState" NOT NULL DEFAULT 'AWAITING_POSITION',
    "draftSnapshot" JSONB NOT NULL,
    "playerSlots" JSONB,
    "trainerSlots" JSONB NOT NULL,
    "result" TEXT,
    "score" JSONB,
    "synergyBundle" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BattleSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BattleEvent" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BattleEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PokemonBattleMoves" (
    "pokemonId" INTEGER NOT NULL,
    "moves" JSONB NOT NULL,
    "cachedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PokemonBattleMoves_pkey" PRIMARY KEY ("pokemonId")
);

-- CreateIndex
CREATE INDEX "BattleSession_userId_createdAt_idx" ON "BattleSession"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "BattleEvent_sessionId_sequence_key" ON "BattleEvent"("sessionId", "sequence");

-- AddForeignKey
ALTER TABLE "BattleEvent" ADD CONSTRAINT "BattleEvent_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "BattleSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
