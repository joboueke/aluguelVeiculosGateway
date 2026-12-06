import { ROTAS } from './rotas';

describe('tabela de rotas do gateway', () => {
  it('não tem o mesmo prefixo duas vezes', () => {
    const prefixos = ROTAS.map((rota) => rota.prefixo);
    expect(new Set(prefixos).size).toBe(prefixos.length);
  });

  it('nunca expõe /internal', () => {
    expect(
      ROTAS.some((rota) => rota.prefixo.startsWith('/internal')),
    ).toBe(false);
  });

  it('manda cada área para o serviço certo', () => {
    const destino = (prefixo: string) =>
      ROTAS.find((rota) => rota.prefixo === prefixo)?.destinoEnv;

    expect(destino('/auth')).toBe('FROTA_URL');
    expect(destino('/usuarios')).toBe('FROTA_URL');
    expect(destino('/veiculos')).toBe('FROTA_URL');
    expect(destino('/reservas')).toBe('RESERVA_URL');
    expect(destino('/charge')).toBe('COBRANCA_URL');
    expect(destino('/charge-itens')).toBe('COBRANCA_URL');
    expect(destino('/payment')).toBe('COBRANCA_URL');
    expect(destino('/manutencao')).toBe('MANUTENCAO_URL');
  });

  it('desabilita o encaminhamento de credenciais na manutenção', () => {
    const rota = ROTAS.find(
      (rota) => rota.prefixo === '/manutencao',
    );

    expect(rota?.encaminharCredenciais).toBe(false);
  });

  it('preserva o encaminhamento de credenciais nas demais rotas', () => {
    const demaisRotas = ROTAS.filter(
      (rota) => rota.prefixo !== '/manutencao',
    );

    for (const rota of demaisRotas) {
      expect(rota.encaminharCredenciais ?? true).toBe(true);
    }
  });
});