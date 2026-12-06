// Tabela de roteamento do gateway: "se o caminho começa com X, entrega no serviço Y".
// O endereço de cada serviço fica no .env (variável indicada em destinoEnv).
export interface Rota {
  prefixo: string;
  destinoEnv: string;
  encaminharCredenciais?: boolean;
}

export const ROTAS: Rota[] = [
  { prefixo: '/auth', destinoEnv: 'FROTA_URL' }, // Frota: login, cadastro de cliente, /auth/me
  { prefixo: '/usuarios', destinoEnv: 'FROTA_URL' }, // Frota: cadastro de funcionário (ADMIN)
  { prefixo: '/veiculos', destinoEnv: 'FROTA_URL' }, // Frota: veículos e categorias
  { prefixo: '/reservas', destinoEnv: 'RESERVA_URL' }, // Reserva
  { prefixo: '/charge', destinoEnv: 'COBRANCA_URL' }, // Cobrança: cobranças
  { prefixo: '/charge-itens', destinoEnv: 'COBRANCA_URL' }, // Cobrança: itens
  { prefixo: '/payment', destinoEnv: 'COBRANCA_URL' }, // Cobrança: pagamentos
  {
  prefixo: '/manutencao',
  destinoEnv: 'MANUTENCAO_URL',
  encaminharCredenciais: false,
},
];
