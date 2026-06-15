import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  // Origens permitidas pelo CORS: lista separada por vírgula em FRONTEND_URL
  // (ex.: a URL do Vercel em produção). Sem a variável, libera o dev local.
  const origin = (process.env['FRONTEND_URL'] ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors({ origin });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  await app.listen(process.env['PORT'] ?? 3001);
}
bootstrap().catch(console.error);
