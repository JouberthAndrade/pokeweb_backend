import { Test } from '@nestjs/testing';
import { BattleController } from './battle.controller';
import { BattleService } from './battle.service';
import { BattleSessionService } from './battle-session.service';

describe('BattleController', () => {
  const sessionStub = {
    create: jest
      .fn()
      .mockResolvedValue({ sessionId: 's1', state: 'AWAITING_POSITION' }),
    position: jest
      .fn()
      .mockResolvedValue({ sessionId: 's1', result: 'PLAYER_WIN' }),
    getSession: jest.fn().mockResolvedValue({ id: 's1' }),
    getResult: jest
      .fn()
      .mockResolvedValue({ session: { id: 's1' }, events: [] }),
    replay: jest
      .fn()
      .mockResolvedValue({ sessionId: 's1', result: 'PLAYER_WIN' }),
  };

  let controller: BattleController;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [BattleController],
      providers: [
        { provide: BattleSessionService, useValue: sessionStub },
        { provide: BattleService, useValue: { resolve: jest.fn() } },
      ],
    }).compile();
    controller = module.get(BattleController);
  });

  it('POST /battle/session delega ao service', async () => {
    const dto = {
      userId: 'u1',
      leagueId: 1,
      stage: 1,
      draftPokemonIds: [1, 4, 7, 10, 13],
    };
    const r = await controller.createSession(dto);
    expect(r.sessionId).toBe('s1');
    expect(sessionStub.create).toHaveBeenCalledWith(dto);
  });

  it('POST /battle/position delega ao service', async () => {
    const dto = {
      sessionId: 's1',
      userId: 'u1',
      playerSlots: [1, 4, 7, 10, 13],
    };
    const r = await controller.setPosition(dto);
    expect(r.result).toBe('PLAYER_WIN');
  });

  it('GET /battle/replay/:id delega ao service', async () => {
    const r = await controller.replay('s1');
    expect(sessionStub.replay).toHaveBeenCalledWith('s1');
    expect(r.result).toBe('PLAYER_WIN');
  });
});
