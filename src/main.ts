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
import { montarUrl } from './proxy/montar-url';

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
// Consultas públicas e cadastro restrito a administradores.
app.use('/manutencao', async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (req.method === 'GET' || req.method === 'HEAD') {
    next();
    return;
  }

  const cadastroPermitido =
  req.method === 'POST' && req.path === '/';

const cancelamentoPermitido =
  req.method === 'DELETE' && /^\/[0-9]+\/?$/.test(req.path);

if (!cadastroPermitido && !cancelamentoPermitido) {
  res.setHeader('Allow', 'GET, HEAD, POST, DELETE');

    res.status(405).json({
      erro: 'Operação não permitida em manutenção.',
    });
    return;
  }

  const authorization = req.headers.authorization;

  if (!authorization?.startsWith('Bearer ')) {
    res.status(401).json({
      erro: 'Autenticação obrigatória.',
    });
    return;
  }

  try {
    const url = montarUrl(
      config.getOrThrow<string>('FROTA_URL'),
      '/auth/me',
      '',
    );

    const resposta = await fetch(url.toString(), {
      headers: { Authorization: authorization },
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });

    if (resposta.status === 401 || resposta.status === 403) {
      res.status(resposta.status).json({
        erro: 'Acesso não autorizado.',
      });
      return;
    }

    if (!resposta.ok) {
      res.status(502).json({
        erro: 'Não foi possível validar o usuário.',
      });
      return;
    }

    const usuario = await resposta.json();

    if (usuario.usuario_papel !== 1 || usuario.usuario_ativo !== true) {
      res.status(403).json({
        erro: 'Somente administradores ativos podem gerenciar manutenções.',
      });
      return;
    }

    next();
  } catch {
    res.status(502).json({
      erro: 'Serviço de autenticação indisponível.',
    });
  }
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
