import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AppModule } from './app.module';
import { lerOrigensPermitidas, opcoesCors } from './config/cors';
import { ROTAS } from './config/rotas';
import { ProxyService } from './proxy/proxy.service';

// Limite do cadastro público de cliente (POST /auth/cadastro), por IP.
const CADASTRO_JANELA_MS = 15 * 60 * 1000;
const CADASTRO_MAXIMO = 20;

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false, // o corpo passa em streaming, sem ser lido pelo gateway
  });
  const config = app.get(ConfigService);
  const proxy = app.get(ProxyService);

  // CORS vem antes de qualquer app.use, para o preflight (OPTIONS) ser respondido primeiro.
  // Só serve para desenvolvimento local (front em outra porta). Em produção
  // front e gateway ficam no mesmo host e o navegador nem pede CORS.
  app.enableCors(
    opcoesCors(
      lerOrigensPermitidas(
        config.get<string>('CORS_ORIGINS', 'http://localhost:5173'),
      ),
    ),
  );

  // Quantos proxies existem na frente do gateway (o da faculdade = 1).
  app.set('trust proxy', Number(config.get('TRUST_PROXY', '1')));

  // Limite de cadastros: vale só para POST /auth/cadastro.
  const limitarCadastro = rateLimit({
    windowMs: CADASTRO_JANELA_MS,
    limit: CADASTRO_MAXIMO,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { erro: 'Muitas tentativas de cadastro. Tente novamente mais tarde.' },
  });
  app.use('/auth/cadastro', (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'POST' && req.path === '/') {
      limitarCadastro(req, res, next);
      return;
    }
    next();
  });
// Restrição provisória: Manutenção disponível apenas para consultas.
app.use('/manutencao', (req: Request, res: Response, next: NextFunction) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');

    res.status(405).json({
      erro: 'Operações de escrita em manutenção temporariamente indisponíveis.',
    });
    return;
  }

  next();
});
  for (const rota of ROTAS) {
  const destino = config.getOrThrow<string>(rota.destinoEnv);

  app.use(
    rota.prefixo,
    proxy.criarEncaminhador(
      destino,
      rota.encaminharCredenciais ?? true,
    ),
  );

  Logger.log(`${rota.prefixo} -> ${destino}`, 'Rotas');
}

  const porta = config.get<number>('PORT', 7541);
  await app.listen(porta);
  Logger.log(`Gateway no ar em http://localhost:${porta}`, 'Bootstrap');
}
void bootstrap();
