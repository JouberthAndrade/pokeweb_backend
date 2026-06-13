// scripts/warm-moves.ts — aquece o cache de moves para todos os Pokémon elegíveis das ligas.
// Uso: npm run warm:moves [-- --league=1]
// Nota: dentro de um Pokémon os detalhes de moves são buscados em paralelo (~25 fetches);
// o delay de 150ms entre Pokémon mantém a cortesia com a PokéAPI.
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { MovesService } from '../src/moves/moves.service';
import { TRAINER_BST_BY_LEAGUE } from '../src/battle/trainer-team';
import rawData from '../src/data/pokemon.json';

interface P {
  id: number;
  types: string[];
  bst: number;
}

async function main() {
  const leagueArg = process.argv.find((a) => a.startsWith('--league='));
  const leagues = leagueArg ? [Number(leagueArg.split('=')[1])] : [1, 2, 3, 4];

  // Validar ligas antes de criar a aplicação
  for (const league of leagues) {
    if (!(league in TRAINER_BST_BY_LEAGUE)) {
      console.error(`Liga inválida: ${league} (use 1-4)`);
      process.exit(1);
    }
  }

  const app = await NestFactory.createApplicationContext(AppModule);
  const moves = app.get(MovesService);

  const min = Math.min(...leagues.map((l) => TRAINER_BST_BY_LEAGUE[l].min));
  const max = Math.max(
    ...leagues.map((l) => TRAINER_BST_BY_LEAGUE[l].max + 100),
  ); // +100 cobre líderes

  const targets = (rawData as unknown as P[]).filter(
    (p) => p.bst >= min && p.bst <= max,
  );
  if (targets.length === 0) {
    console.warn('Nenhum Pokémon elegível para os filtros informados');
    await app.close();
    process.exit(1);
  }
  console.log(
    `Aquecendo moves de ${targets.length} Pokémon (BST ${min}–${max})...`,
  );

  let ok = 0;
  let fail = 0;
  for (const p of targets) {
    try {
      await moves.getBattleMoves(p.id, p.types);
      ok += 1;
    } catch (err) {
      fail += 1;
      console.error(
        `  falha pokemon ${p.id}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    await new Promise((r) => setTimeout(r, 150)); // rate limit cortês com a PokéAPI
    if ((ok + fail) % 50 === 0)
      console.log(`  progresso: ${ok + fail}/${targets.length}`);
  }

  console.log(`Concluído: ${ok} ok, ${fail} falhas.`);
  await app.close();
  if (fail > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
