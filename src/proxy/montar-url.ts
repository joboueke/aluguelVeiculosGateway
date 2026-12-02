// Junta o endereço do serviço com o caminho do pedido, sem perder o caminho
// que o endereço já tem. Exemplo:
//   montarUrl('http://host/aluguelveiculos/frota', '/veiculos', '?x=1')
//   -> http://host/aluguelveiculos/frota/veiculos?x=1
export function montarUrl(urlBase: string, caminho: string, query: string): URL {
  const url = new URL(urlBase);
  url.pathname = `${url.pathname.replace(/\/$/, '')}${caminho}`;
  url.search = query;
  return url;
}
