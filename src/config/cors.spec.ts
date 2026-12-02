import { lerOrigensPermitidas, opcoesCors } from './cors';

describe('CORS do gateway', () => {
  it('separa as origens, tira espaços e ignora pedaços vazios', () => {
    expect(lerOrigensPermitidas(' http://a.com , ,http://b.com ')).toEqual([
      'http://a.com',
      'http://b.com',
    ]);
  });

  it('nunca libera todas as origens', () => {
    const opcoes = opcoesCors(['http://localhost:5173']);
    expect(opcoes.origin).toEqual(['http://localhost:5173']);
    expect(opcoes.origin).not.toBe('*');
    expect(opcoes.credentials).toBe(false);
  });
});
