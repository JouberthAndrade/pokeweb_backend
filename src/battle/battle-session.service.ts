import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { mulberry32 } from '../utils/rng';
import {
  BattleOutcome,
  BattleResolverService,
  seedToInt,
} from './battle-resolver.service';
import { generateTrainerTeam } from './trainer-team';

const SESSION_TTL_MS = 10 * 60 * 1000;

// Até esta liga (inclusive) o time do oponente é revelado no posicionamento.
const REVELAR_TIME_ATE_LIGA = 2;

export interface CreateSessionInput {
  userId: string;
  leagueId: number;
  stage: number; // 1..3 nesta fase (líder/fase 4 entra no Plano 2)
  draftPokemonIds: number[];
}

export interface PositionInput {
  sessionId: string;
  userId: string;
  playerSlots: number[];
}

@Injectable()
export class BattleSessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly resolver: BattleResolverService,
  ) {}

  async create(input: CreateSessionInput) {
    if (
      input.draftPokemonIds.length !== 5 ||
      new Set(input.draftPokemonIds).size !== 5
    ) {
      throw new BadRequestException('Draft deve conter 5 Pokémon distintos');
    }

    // Modo convidado: o userId é um UUID anônimo do dispositivo, sem registro
    // prévio. BattleSession.userId tem FK obrigatória para User, então garantimos
    // o User antes de criar a sessão. Forward-compatible com OAuth: se o usuário
    // já existir (login real), o update vazio é no-op.
    await this.prisma.user.upsert({
      where: { id: input.userId },
      update: {},
      create: { id: input.userId, guestId: input.userId },
    });

    const seed = randomUUID();
    const teamRng = mulberry32(seedToInt(seed) + 1);
    const trainerTeam = generateTrainerTeam(
      input.leagueId,
      input.stage,
      teamRng,
    );

    const session = await this.prisma.$transaction(async (tx) => {
      const created = await tx.battleSession.create({
        data: {
          userId: input.userId,
          leagueId: input.leagueId,
          stage: input.stage,
          seed,
          draftSnapshot: input.draftPokemonIds,
          trainerSlots: trainerTeam.map((p) => p.id),
          expiresAt: new Date(Date.now() + SESSION_TTL_MS),
        },
      });

      await tx.battleEvent.create({
        data: {
          sessionId: created.id,
          sequence: 0,
          type: 'SESSION_CREATED',
          payload: { leagueId: input.leagueId, stage: input.stage },
        },
      });

      return created;
    });

    // Ligas iniciantes (1–2): experiência guiada — o time do oponente é revelado
    // antes da luta (o front oculta apenas o último). Ligas 3+: anti-manipulação,
    // só tema/quantidade visíveis (PRD US-2.1). Como o placar do leaderboard deriva
    // de session.score (servidor), revelar o time não habilita manipulação.
    const revelarTime = input.leagueId <= REVELAR_TIME_ATE_LIGA;
    return {
      sessionId: session.id,
      state: session.state,
      expiresAt: session.expiresAt,
      trainerThemeTypes: [...new Set(trainerTeam.map((p) => p.types[0]))],
      trainerTeamIds: revelarTime ? trainerTeam.map((p) => p.id) : null,
    };
  }

  async position(
    input: PositionInput,
  ): Promise<BattleOutcome & { sessionId: string }> {
    const session = await this.prisma.battleSession.findUnique({
      where: { id: input.sessionId },
    });
    if (!session) throw new NotFoundException('Sessão não encontrada');
    if (session.userId !== input.userId)
      throw new ForbiddenException('Sessão de outro jogador');
    if (session.state !== 'AWAITING_POSITION')
      throw new ConflictException(`Sessão em estado ${session.state}`);
    if (session.expiresAt < new Date()) {
      await this.prisma.battleSession.update({
        where: { id: session.id },
        data: { state: 'EXPIRED' },
      });
      throw new GoneException('Sessão expirada');
    }

    const draft = session.draftSnapshot as number[];
    if (input.playerSlots.length !== 5)
      throw new BadRequestException('Posicionamento deve ter 5 slots');
    if (new Set(input.playerSlots).size !== 5)
      throw new BadRequestException('Posicionamento com Pokémon repetido');
    if (!input.playerSlots.every((id) => draft.includes(id))) {
      throw new BadRequestException('Pokémon fora do draft do jogador');
    }

    // Transição atômica AWAITING_POSITION → RESOLVING: garante 1 posicionamento por sessão
    const transition = await this.prisma.battleSession.updateMany({
      where: { id: session.id, state: 'AWAITING_POSITION' },
      data: { state: 'RESOLVING', playerSlots: input.playerSlots },
    });
    if (transition.count === 0)
      throw new ConflictException('Sessão já está sendo resolvida');

    try {
      const outcome = await this.resolver.resolveBattle({
        seed: session.seed,
        playerSlots: input.playerSlots,
        trainerSlots: session.trainerSlots as number[],
        signature: null, // assinatura de líder entra no Plano 2
      });

      await this.prisma.$transaction(async (tx) => {
        await tx.battleEvent.createMany({
          data: [
            {
              sessionId: session.id,
              sequence: 1,
              type: 'POSITION_SET',
              payload: { playerSlots: input.playerSlots },
            },
            {
              sessionId: session.id,
              sequence: 2,
              type: 'SYNERGY_ACTIVATED',
              payload: {
                synergies: outcome.synergyBundle.activeSynergies,
              },
            },
            ...outcome.slots.map((slot, i) => ({
              sessionId: session.id,
              sequence: 3 + i,
              type: 'SLOT_RESOLVED',
              payload: JSON.parse(JSON.stringify(slot)) as object,
            })),
            {
              sessionId: session.id,
              sequence: 3 + outcome.slots.length,
              type: 'BATTLE_ENDED',
              payload: {
                result: outcome.result,
                score: outcome.score,
              },
            },
          ],
        });
        await tx.battleSession.update({
          where: { id: session.id },
          data: {
            state: 'COMPLETED',
            result: outcome.result,
            score: outcome.score,
            synergyBundle: JSON.parse(
              JSON.stringify(outcome.synergyBundle),
            ) as object,
          },
        });
      });

      return { sessionId: session.id, ...outcome };
    } catch (err) {
      // Falha pós-transição: devolve a sessão para AWAITING_POSITION para permitir retry (a regra de 1 posicionamento vale para submissões aceitas, não para falhas do servidor)
      await this.prisma.battleSession.update({
        where: { id: session.id },
        data: { state: 'AWAITING_POSITION' },
      });
      throw err;
    }
  }

  async getSession(sessionId: string) {
    const session = await this.prisma.battleSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new NotFoundException('Sessão não encontrada');
    if (session.state === 'COMPLETED') return session;
    // antes de COMPLETED, time do treinador e seed ficam ocultos (anti-manipulação)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { trainerSlots: _trainerSlots, seed: _seed, ...safe } = session;
    return safe;
  }

  // Pós-COMPLETED é deliberado expor seed e trainerSlots: o front renderiza o time adversário no resultado e a seed permite verificação de replay.
  async getResult(sessionId: string) {
    const session = await this.prisma.battleSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new NotFoundException('Sessão não encontrada');
    if (session.state !== 'COMPLETED')
      throw new ConflictException('Batalha ainda não concluída');
    const events = await this.prisma.battleEvent.findMany({
      where: { sessionId },
      orderBy: { sequence: 'asc' },
    });
    return { session, events };
  }

  // Replay determinístico: re-executa a partir da seed persistida (RF-B2)
  async replay(
    sessionId: string,
  ): Promise<BattleOutcome & { sessionId: string }> {
    const session = await this.prisma.battleSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new NotFoundException('Sessão não encontrada');
    if (session.state !== 'COMPLETED')
      throw new ConflictException('Só é possível repetir batalhas concluídas');
    const outcome = await this.resolver.resolveBattle({
      seed: session.seed,
      playerSlots: session.playerSlots as number[],
      trainerSlots: session.trainerSlots as number[],
      signature: null,
    });
    return { sessionId, ...outcome };
  }
}
