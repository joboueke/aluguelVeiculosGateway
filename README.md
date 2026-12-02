# Aluguel de Veículos: API Gateway

Ponto de entrada único das APIs do **Aluguel de Veículos** (projeto integrador Senac RJ). O front chama só o gateway, e o gateway encaminha cada pedido para o microserviço certo, sem alterar status, corpo nem o token de login.

## Serviços

| Serviço | Repositório | Porta (privada) | Rotas que recebe pelo gateway |
|---|---|---|---|
| Frota | `aluguel_de_carro_FROTA` | 7542 | `/auth`, `/usuarios`, `/veiculos` |
| Reserva | `aluguel_de_carro_RESERVA` | 7543 | `/reservas` |
| Cobrança | `cobranca-service` | 7544 | `/charge`, `/charge-itens`, `/payment` |
| **Gateway** | **este repositório** | **7541** | encaminha tudo acima |

**Endereço público do gateway:** `http://academico3.rj.senac.br/aluguelveiculos/gateway`

O proxy da faculdade remove o prefixo `/aluguelveiculos/gateway` antes de entregar o pedido ao gateway. Por isso o gateway recebe `/veiculos`, `/reservas` e assim por diante.

## Como funciona

1. O pedido chega (por exemplo, `GET /veiculos/categorias`).
2. O gateway compara o começo do caminho com a tabela `src/config/rotas.ts`.
3. Ele lê o endereço do serviço na variável correspondente (`FROTA_URL`, `RESERVA_URL` ou `COBRANCA_URL`) e encaminha o pedido com o caminho completo, a query string, o método e o corpo.
4. A resposta volta do jeito que veio: mesmo status, mesmo corpo.

**Cabeçalhos repassados:** apenas `authorization` (token do usuário), `x-service-token` (comunicação entre serviços), `content-type`, `content-length` e `accept`. Qualquer outro cabeçalho é descartado.

**Quem valida o token:** cada serviço valida o token sozinho. O gateway não decide quem entra, para que nenhum serviço fique aberto caso alguém acesse seu endereço direto.

## Erros gerados pelo gateway

| Situação | Status |
|---|---|
| Serviço de destino fora do ar | 502 `{"erro":"Serviço de destino indisponível."}` |
| Mais de 20 cadastros de cliente em 15 minutos, pelo mesmo IP | 429 `{"erro":"Muitas tentativas de cadastro. Tente novamente mais tarde."}` |
| Caminho que não está na tabela | 404 (padrão do Nest) |

## Variáveis de ambiente

| Variável | Obrigatória | Padrão | Descrição |
|---|---|---|---|
| `PORT` | Não | `7541` | Porta em que o gateway escuta |
| `FROTA_URL` | Sim | | Endereço da Frota |
| `RESERVA_URL` | Sim | | Endereço da Reserva |
| `COBRANCA_URL` | Sim | | Endereço da Cobrança |
| `TRUST_PROXY` | Não | `1` | Quantos proxies existem na frente do gateway |
| `CORS_ORIGINS` | Não | `http://localhost:5173` | Origens do front liberadas para chamar pelo navegador (só desenvolvimento) |

O gateway não sobe se faltar `FROTA_URL`, `RESERVA_URL` ou `COBRANCA_URL`.

No servidor, os valores ficam no **Infisical** (projeto do gateway, pasta `/gateway`, ambiente `dev`). Veja `.env.example` para o modelo.

## Como rodar localmente

```bash
npm install
cp .env.example .env     # no Windows: copy .env.example .env
npm run start:dev
```

Confira em <http://localhost:7541/health>. Os serviços precisam estar rodando nas portas de `.env` para as rotas deles responderem (sem eles, a resposta é 502).

## Docker

```bash
docker compose up -d --build
docker compose logs -f
docker compose down
```

Dentro do container, `FROTA_URL`, `RESERVA_URL` e `COBRANCA_URL` **não podem ser `localhost`**. Use o IP do servidor.

## Deploy (Jenkins)

O `Jenkinsfile` baixa o `main`, exporta as variáveis do Infisical para `.env`, sobe o container e confere se ele está rodando.

Antes do primeiro deploy:

1. Criar no Jenkins a credencial `tokengatewayaluguelveiculo` com o token do Infisical do projeto do gateway.
2. Criar no Infisical as variáveis `PORT`, `FROTA_URL`, `RESERVA_URL`, `COBRANCA_URL`, `TRUST_PROXY` e `CORS_ORIGINS` na pasta `/gateway`.
3. Pedir ao responsável pela faculdade a regra do proxy: `/aluguelveiculos/gateway` vai para o gateway e remove o prefixo.

## Testes

```bash
npm test
```

Os testes cobrem a tabela de rotas (sem prefixo repetido, sem `/internal`, cada área no serviço certo) e a leitura do CORS. O resto foi testado à mão com serviços falsos: roteamento, repasse do `X-Service-Token`, 502 e limite de cadastro.

## Estrutura

```text
src/
├── main.ts                    # Inicialização: CORS, limite de cadastro e rotas
├── app.module.ts
├── config/
│   ├── rotas.ts               # Tabela de rotas (prefixo -> serviço)
│   └── cors.ts                # Leitura e regras do CORS
├── health/
│   └── health.controller.ts   # GET /health
└── proxy/
    ├── proxy.module.ts
    └── proxy.service.ts       # Encaminhamento dos pedidos
```

### Como adicionar uma rota nova

Uma linha em `src/config/rotas.ts`, usando a variável de endereço do serviço:

```ts
{ prefixo: '/nova-rota', destinoEnv: 'FROTA_URL' },
```
