import { HttpService } from '@nestjs/axios';
import type { Request, Response } from 'express';
import { of } from 'rxjs';
import { ProxyService } from './proxy.service';

describe('ProxyService', () => {
  const criarCenario = () => {
    const request = jest.fn().mockReturnValue(
      of({
        status: 200,
        headers: {
          'content-type': 'application/json',
        },
        data: {
          pipe: jest.fn(),
        },
      }),
    );

    const http = {
      request,
    } as unknown as HttpService;

    const proxy = new ProxyService(http);

    const req = {
      originalUrl: '/manutencao',
      method: 'GET',
      headers: {
        authorization: 'Bearer token-ficticio',
        'x-service-token': 'segredo-ficticio',
        'content-type': 'application/json',
        accept: 'application/json',
      },
      socket: {
        remoteAddress: '127.0.0.1',
      },
    } as unknown as Request;

    const res = {
      status: jest.fn().mockReturnThis(),
      setHeader: jest.fn().mockReturnThis(),
      headersSent: false,
      json: jest.fn(),
    } as unknown as Response;

    return { proxy, request, req, res };
  };

  it('encaminha o JWT por padrão', async () => {
    const { proxy, request, req, res } = criarCenario();

    await proxy.criarEncaminhador(
      'http://localhost:7542',
    )(req, res);

    const headers = request.mock.calls[0][0].headers;

    expect(headers.authorization).toBe(
      'Bearer token-ficticio',
    );
  });

  it('encaminha o Service Token por padrão', async () => {
    const { proxy, request, req, res } = criarCenario();

    await proxy.criarEncaminhador(
      'http://localhost:7542',
    )(req, res);

    const headers = request.mock.calls[0][0].headers;

    expect(headers['x-service-token']).toBe(
      'segredo-ficticio',
    );
  });

  it('remove o JWT quando o encaminhamento é desabilitado', async () => {
    const { proxy, request, req, res } = criarCenario();

    await proxy.criarEncaminhador(
      'http://localhost:7545',
      false,
    )(req, res);

    const headers = request.mock.calls[0][0].headers;

    expect(headers.authorization).toBeUndefined();
  });

  it('remove o Service Token quando o encaminhamento é desabilitado', async () => {
    const { proxy, request, req, res } = criarCenario();

    await proxy.criarEncaminhador(
      'http://localhost:7545',
      false,
    )(req, res);

    const headers = request.mock.calls[0][0].headers;

    expect(headers['x-service-token']).toBeUndefined();
  });

  it('preserva os demais cabeçalhos permitidos', async () => {
    const { proxy, request, req, res } = criarCenario();

    await proxy.criarEncaminhador(
      'http://localhost:7545',
      false,
    )(req, res);

    const headers = request.mock.calls[0][0].headers;

    expect(headers['content-type']).toBe(
      'application/json',
    );

    expect(headers.accept).toBe('application/json');

    expect(headers['x-forwarded-for']).toBe(
      '127.0.0.1',
    );
  });
});