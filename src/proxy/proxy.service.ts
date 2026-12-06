import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { firstValueFrom } from 'rxjs';
import { montarUrl } from './montar-url';

// Só esses cabeçalhos do cliente seguem para os serviços.
// - authorization: token do usuário (cada serviço confere o token sozinho)
// - x-service-token: segredo da comunicação entre serviços (Reserva <-> Frota,
//   Cobrança -> Reserva). Sem ele, as chamadas internas que passam pelo gateway falham.
const CABECALHOS_ENVIADOS = [
  'authorization',
  'x-service-token',
  'content-type',
  'content-length',
  'accept',
];

@Injectable()
export class ProxyService {
  private readonly logger = new Logger(ProxyService.name);

  constructor(private readonly http: HttpService) {}

  // Devolve a função que encaminha o pedido para urlBase, mantendo
  // o caminho completo (sem o prefixo do gateway), método, query e corpo.
  criarEncaminhador(
  urlBase: string,
  encaminharCredenciais: boolean = true,
) {
    return async (req: Request, res: Response): Promise<void> => {
      // req.originalUrl traz o caminho inteiro, porque o Express remove o prefixo em req.url.
      const origem = new URL(req.originalUrl, 'http://gateway.local');
      const url = montarUrl(urlBase, origem.pathname, origem.search);

      const headers: Record<string, string> = {};

for (const nome of CABECALHOS_ENVIADOS) {
  if (
    !encaminharCredenciais &&
    (nome === 'authorization' || nome === 'x-service-token')
  ) {
    continue;
  }

  const valor = req.headers[nome];

  if (typeof valor === 'string') {
    headers[nome] = valor;
  }
}

      // IP de quem chamou, para os serviços que limitam tentativas por pessoa.
      const ipCliente = req.socket.remoteAddress ?? '';
      const anterior = req.headers['x-forwarded-for'];
      headers['x-forwarded-for'] =
        typeof anterior === 'string' && anterior.length > 0
          ? `${anterior}, ${ipCliente}`
          : ipCliente;

      const temCorpo = req.method !== 'GET' && req.method !== 'HEAD';

      try {
        const resposta = await firstValueFrom(
          this.http.request({
            method: req.method,
            url: url.toString(),
            headers,
            data: temCorpo ? req : undefined,
            responseType: 'stream',
            validateStatus: () => true, // devolve 4xx/5xx do serviço sem transformar
            maxRedirects: 0,
          }),
        );

        res.status(resposta.status);
        const tipo = resposta.headers['content-type'];
        if (typeof tipo === 'string') {
          res.setHeader('content-type', tipo);
        }
        resposta.data.pipe(res);
      } catch (erro) {
        this.logger.error(
          `Falha ao acessar ${url.toString()}: ${(erro as Error).message}`,
        );
        if (!res.headersSent) {
          res.status(502).json({ erro: 'Serviço de destino indisponível.' });
        }
      }
    };
  }
}
