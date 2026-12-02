import { montarUrl } from './montar-url';

describe('montarUrl', () => {
  it('usa o endereço com IP e porta, sem caminho extra', () => {
    expect(montarUrl('http://10.136.38.50:7542', '/veiculos', '').toString()).toBe(
      'http://10.136.38.50:7542/veiculos',
    );
  });

  it('mantém o caminho do endereço, com ou sem barra no fim', () => {
    expect(
      montarUrl('http://academico3.rj.senac.br/aluguelveiculos/frota', '/veiculos', '').toString(),
    ).toBe('http://academico3.rj.senac.br/aluguelveiculos/frota/veiculos');
    expect(
      montarUrl('http://academico3.rj.senac.br/aluguelveiculos/frota/', '/veiculos', '').toString(),
    ).toBe('http://academico3.rj.senac.br/aluguelveiculos/frota/veiculos');
  });

  it('preserva a query string', () => {
    expect(
      montarUrl('http://10.136.38.50:7543', '/reservas', '?page=2&limit=10').toString(),
    ).toBe('http://10.136.38.50:7543/reservas?page=2&limit=10');
  });
});
