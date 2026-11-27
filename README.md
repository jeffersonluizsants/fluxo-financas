# Fluxo · Controle Financeiro

Aplicação web para organizar a vida financeira em um só lugar: lançamentos de receitas e despesas, separação entre gastos **prioritários** e **não prioritários**, grupos de gastos com orçamento, dashboard e **previsão financeira** com cenários.

Interface em português (pt-BR), moeda em Real (R$), tema claro e escuro, **contas de usuário com dados salvos no servidor** — cada pessoa acessa seus próprios dados de qualquer dispositivo. Inclui ainda **modo privacidade** (oculta valores e dados pessoais com um clique) e um **assistente financeiro** que analisa seus lançamentos e responde perguntas.

## Documentação

- **[Manual do usuário](docs/MANUAL.md)** — como criar conta, lançar movimentações, usar grupos, previsão, assistente, privacidade e backups.
- **[Documentação técnica](docs/TECNICO.md)** — arquitetura, API, variáveis de ambiente, banco de dados e deploy na Vercel + Turso.

---

## Funcionalidades

### Dashboard
- Resumo do mês com receitas, despesas, saldo do mês e saldo em conta.
- Comparação com o mês anterior (variação percentual).
- Gráfico de receitas x despesas dos últimos meses.
- Divisão visual entre gastos prioritários e não prioritários, com estimativa de economia.
- Gastos por grupo (gráfico de rosca) e acompanhamento de orçamento.
- Lançamentos recentes com acesso rápido à edição.

### Lançamentos
- Cadastro, edição e exclusão de receitas e despesas.
- Classificação em **Prioritário** (essencial ou difícil de cortar) e **Não prioritário** (pode ser reduzido ou adiado).
- Repetição **única** ou **fixa mensal** (recorrente a partir do mês de referência).
- Filtros por texto, tipo, grupo, prioridade e período.
- Resumo do período filtrado.

### Grupos de gastos
- Grupos de despesa e de receita com emoji e cor.
- Orçamento mensal por grupo com barra de consumo (atenção a partir de 80%, alerta de estouro).
- Visão geral do orçamento do mês.

### Previsão financeira
- Projeção do saldo mês a mês (horizonte de 6, 12 ou 24 meses).
- Cenário ajustável por controles deslizantes:
  - corte percentual nos gastos não prioritários;
  - inflação mensal aplicada às despesas;
  - crescimento mensal da renda.
- KPIs de saldo ao fim do período, sobra média, menor saldo e economia com corte.
- Insights automáticos e tabela detalhada da projeção.

### Conta e dados
- Cadastro e login com e-mail e senha (hash scrypt no servidor).
- Sessão em cookie `HttpOnly` + `SameSite=Lax` (marcado como `Secure` quando o site usa HTTPS).
- Dados de cada usuário isolados e persistidos em SQLite.
- Tema claro/escuro.
- **Modo privacidade**: um clique no ícone de olho oculta todos os valores monetários, gráficos, nomes e e-mails da tela — útil para usar em locais públicos ou compartilhar a tela.
- Exportação e importação de backup em JSON.
- Restauração dos dados de demonstração e limpeza completa.
- Importação dos dados que ficaram salvos no navegador pela versão anterior do app.

### Assistente de IA
- Conversa em português sobre a sua vida financeira, com base nos seus próprios lançamentos.
- Responde perguntas como “onde posso economizar?”, “como estão meus orçamentos?” e “como será meu saldo em 6 meses?”.
- Mostra uma **análise automática do mês** com alertas de orçamento estourado, gastos não prioritários e projeção de saldo.
- Funciona de duas formas:
  - **Com IA** (quando o administrador configura uma chave): respostas geradas pelo Google Gemini (camada compatível com a API da OpenAI).
  - **Sem chave**: respostas geradas por uma análise local determinística — o assistente continua útil e offline.
- O modo privacidade também mascara os valores nas respostas do assistente.

---

## Executando localmente

Pré-requisitos: **Node.js 20+** e npm.

```bash
npm install
npm run dev
```

- Interface: http://localhost:5173
- API: http://localhost:3001 (o Vite faz proxy de `/api`)

Para rodar como se fosse produção (build + servidor único, na porta 3001):

```bash
npm run serve
```

Acesse http://localhost:3001. O endereço da rede local também é exibido no terminal, permitindo que outras pessoas na mesma Wi-Fi abram o app.

---

## Compartilhando online rapidamente (sem servidor próprio)

Use um túnel HTTPS do Cloudflare. Se o servidor já estiver rodando na porta 3001:

```bash
npm run share
```

Ou, em um único comando (build + servidor + túnel):

```bash
npm run online
```

O terminal mostra uma URL pública (ex.: `https://xxxx.trycloudflare.com`) que você pode enviar para outras pessoas. É a forma mais rápida de testar com alguém em outra rede.

> O túnel **temporário** muda de endereço quando o processo é encerrado e depende do seu computador ligado.

### Sem domínio e sem custo: opções

| Opção | URL | depende do PC? | detalhe |
|---|---|---|---|
| `npm run share` (Cloudflare) | `https://xxxx.trycloudflare.com` | sim | Sem aviso aos visitantes, mas o endereço muda ao reiniciar |
| `npm run link` (localtunnel) | `https://fluxo-financas-app.loca.lt` | sim | Endereço fixo, mas mostra uma página de aviso antes de abrir |
| Túnel nomeado (`npm run tunnel`) | `https://nome.seudominio.com` | sim | Exige um domínio próprio |
| **Vercel + Turso (seção abaixo)** | `https://fluxo-financas.vercel.app` | **não** | **Fixo, 24/7 e gratuito** |
| Render (mais abaixo) | `https://fluxo-financas.onrender.com` | não | Endereço fixo 24/7, mas disco persistente é pago |

> O plano **gratuito do Render não serve para este app**: sem disco persistente, o banco SQLite é apagado a cada deploy. Para 24/7 sem pagar e sem domínio, use **Vercel + Turso**.

---

## Publicando 24/7 e grátis no Vercel

O Vercel tem suporte nativo a Express, então o servidor continua o mesmo. Como o filesystem do serverless é temporário, o banco vai para o **Turso** (SQLite remoto, plano gratuito).

1. Crie uma conta gratuita em [turso.tech](https://turso.tech), crie um banco (escolha o motor **libSQL**, usado pelo `@libsql/client`) e copie a **URL** e o **token**. Na tela de criação basta o nome (ex.: `fluxo-financas`) e a região mais próxima; o token é gerado depois, na página do banco.
2. Importe `https://github.com/jeffersonluizsants/fluxo-financas.git` no [Vercel](https://vercel.com/new). Ele detecta o Express automaticamente (`vercel.json` já configurado).
3. Em **Settings → Environment Variables**, adicione:

| Variável | Valor |
|---|---|
| `TURSO_DATABASE_URL` | `libsql://seu-banco.turso.io` |
| `TURSO_AUTH_TOKEN` | token gerado no Turso |
| `AI_PROVIDER` | `gemini` |
| `AI_API_KEY` | sua chave do Google AI Studio |
| `AI_MODEL` | `gemini-3.5-flash-lite` |

4. Faça o deploy. O endereço final aparece no painel do projeto (por exemplo, `https://fluxo-financas.vercel.app`) — ele é fixo, gratuito e não exige domínio próprio.

O mesmo código continua funcionando localmente: sem `TURSO_DATABASE_URL`, ele usa o SQLite em `data/fluxo.db`. O build no Vercel gera a interface em `public/` (o `dist/` é usado localmente). Detalhes e verificação pós-deploy em [docs/TECNICO.md](docs/TECNICO.md#7-deploy-na-vercel--turso).

> Se a chave da IA foi exposta, gere outra no Google AI Studio e use a nova no Vercel.

---

## Publicando 24/7 no Render (plano pago)

O arquivo `render.yaml` já traz build, start, disco persistente e variáveis de ambiente.

1. Crie um repositório no GitHub e envie este projeto (comandos abaixo).
2. No Render: **New → Blueprint** e selecione o repositório.
3. Quando solicitado, informe `AI_API_KEY` (chave do Google AI Studio). Ela fica apenas no painel do Render.
4. Após o deploy, o endereço fixo será `https://fluxo-financas.onrender.com`.

```bash
git init
git add .
git commit -m "Fluxo: contas, banco persistente e assistente IA"
git remote add origin https://github.com/SEU-USUARIO/fluxo-financas.git
git push -u origin main
```

> **Importante:** o disco persistente exige um plano pago (a partir de `0.5c-512mb`). Sem disco, o SQLite é apagado a cada deploy — não use o plano gratuito para guardar dados reais.

---

## Cloudflare: domínio próprio na frente do Render

Com o app no Render você **não precisa de túnel**: basta apontar o domínio.

1. Adicione seu domínio na conta Cloudflare (troque os nameservers conforme indicado).
2. **DNS → Add record**: `CNAME` de `fluxo` (ou `@`) para `fluxo-financas.onrender.com`, com proxy laranja ativado.
3. No Render: **Settings → Custom Domains → Add Custom Domain** e informe `fluxo.seudominio.com`.
4. Aguarde a emissão automática do certificado HTTPS.

### Túnel nomeado (alternativa para expor o seu computador)

Se quiser um endereço fixo apontando para o app na sua própria máquina:

1. Cloudflare Zero Trust → **Networks → Tunnels → Create a tunnel** (Cloudflared).
2. Copie o token e adicione `TUNNEL_TOKEN=...` ao `.env`.
3. Em **Public Hostname**, aponte seu domínio para `http://localhost:3001`.
4. Com o servidor rodando, execute:

```bash
npm run tunnel
```

> Esse túnel depende do seu computador ligado. Para funcionar 24/7, prefira Render + DNS do Cloudflare.

---

## Outras opções de publicação

O servidor já entrega a interface e a API no mesmo processo. Basta hospedá-lo em um local com endereço público e **armazenamento persistente** para o banco de dados.

### Opção 1: Docker (recomendado)

```bash
docker build -t fluxo-financas .
docker volume create fluxo-data
docker run -d --name fluxo -p 3001:3001 -v fluxo-data:/app/data --env-file .env --restart unless-stopped fluxo-financas
```

(`--env-file .env` repassa a chave da IA e outras configurações ao contêiner; o arquivo não entra na imagem.)

Acesse `http://ip-do-servidor:3001`. Para HTTPS, coloque um reverse proxy (Nginx, Caddy, Traefik) na frente; o app detecta `X-Forwarded-Proto: https` e marca o cookie como `Secure`.

### Opção 2: VPS / servidor próprio

```bash
npm ci
npm run build
NODE_ENV=production PORT=3001 HOST=0.0.0.0 DATA_DIR=/var/lib/fluxo node server/index.js
```

Use um gerenciador de processos (systemd, PM2) para manter o servidor ativo e um proxy reverso com HTTPS ( por exemplo Caddy ) para acesso público seguro.

### Outras plataformas (Railway, Fly.io etc.)

1. Conecte o repositório à plataforma.
2. Comando de build: `npm ci && npm run build`.
3. Comando de start: `npm start`.
4. Defina as variáveis de ambiente abaixo.
5. **Anexe um volume persistente** no caminho escolhido em `DATA_DIR`. Sem volume, os dados são perdidos quando o contêiner é recriado.

#### Variáveis de ambiente

| Variável | Padrão | Descrição |
|---|---|---|
| `PORT` | `3001` | Porta HTTP do servidor |
| `HOST` | `0.0.0.0` | Endereço de escuta |
| `DATA_DIR` | `./data` | Pasta do arquivo `fluxo.db` (deve ser persistente) |
| `NODE_ENV` | — | Use `production` em publicação |
| `API_PORT` | `3001` | Porta da API no proxy do Vite (desenvolvimento) |
| `AI_PROVIDER` | automático | `gemini`, `openai` ou detecção pela chave |
| `AI_API_KEY` | — | Chave do provedor de IA (opcional) |
| `GEMINI_API_KEY` | — | Alternativa para a chave do Google AI Studio |
| `AI_BASE_URL` | conforme provedor | Padrão Gemini: `https://generativelanguage.googleapis.com/v1beta/openai` |
| `AI_MODEL` | conforme provedor | Padrão Gemini: `gemini-3.5-flash-lite` |
| `TUNNEL_TOKEN` | — | Token do túnel nomeado do Cloudflare (`npm run tunnel`) |
| `TURSO_DATABASE_URL` | — | SQLite remoto no Vercel (ex.: `libsql://seu-banco.turso.io`) |
| `TURSO_AUTH_TOKEN` | — | Token do banco Turso |

> Copie `.env.example` para `.env`; o servidor carrega esse arquivo automaticamente (Node 20.12+). Variáveis definidas no ambiente têm prioridade sobre o `.env`.

### Configurando o assistente de IA

Sem nenhuma configuração, o assistente já funciona com a análise local. Para usar o **Google Gemini** (recomendado), pegue uma chave no [Google AI Studio](https://aistudio.google.com/apikey) e configure o `.env`:

```bash
AI_PROVIDER=gemini
AI_API_KEY=sua-chave-do-ai-studio
AI_MODEL=gemini-3.5-flash-lite
```

A detecção é automática: chaves do Google AI Studio (começam com `AQ.` ou `AIza`) já selecionam o Gemini, sem precisar de `AI_PROVIDER`. A URL base padrão usa a camada de compatibilidade OpenAI do Gemini.

Outros provedores compatíveis também funcionam:

```bash
# OpenAI
AI_PROVIDER=openai
AI_API_KEY=sk-...
AI_MODEL=gpt-4o-mini

# Groq (exemplo)
AI_API_KEY=gsk_...
AI_BASE_URL=https://api.groq.com/openai/v1
AI_MODEL=llama-3.3-70b-versatile
```

> Se o modelo configurado não existir mais, o servidor registra o erro no console e o assistente continua respondendo pela análise local.

A chave fica **somente no servidor**. O navegador nunca a recebe; ele apenas conversa com `/api/assistant/chat`. O assistente recebe apenas dados agregados da conta (nunca senha ou e-mail).

---

## Segurança e persistência

- Senhas são armazenadas como hash **scrypt com salt**; a API usa hash descartável para não revelar quais e-mails existem.
- Limite de tentativas de login/cadastro por IP e validação de todos os dados enviados ao servidor.
- Sessões expiram em 30 dias e são removidas do banco periodicamente.
- Cada usuário vê apenas seus próprios lançamentos, grupos e preferências.
- A chave de IA e as variáveis de ambiente ficam em `.env` (ignorado pelo Git) e nunca são enviadas ao navegador. Se a chave for compartilhada, revogue-a e gere outra no provedor.
- As alterações são enviadas ao servidor com agrupamento de edições e um envio extra ao fechar/hidden da aba.
- Faça backups pelo menu **Configurações → Exportar backup**.

---

## Como a previsão funciona

- A projeção começa no **mês seguinte** ao atual.
- O saldo inicial é o saldo acumulado até o fim do mês atual.
- Lançamentos **fixos mensais** se repetem indefinidamente; lançamentos **únicos** já agendados para meses futuros entram na projeção.
- Para os meses sem lançamentos únicos, usa-se a **média dos lançamentos únicos dos 3 meses anteriores** como base de gastos variáveis.
- Sobre essa base aplicam-se os ajustes do cenário (corte, inflação e crescimento da renda), acumulados mês a mês.

---

## Estrutura do projeto

```
src/
├── App.tsx                 # rotas, autenticação e shell da aplicação
├── main.tsx                # ponto de entrada
├── store.tsx               # estado global, API e operações de CRUD
├── types.ts                # tipos do domínio
├── lib/
│   ├── api.ts              # cliente HTTP da API
│   ├── analytics.ts        # agregações, saldos e orçamentos
│   ├── forecast.ts         # motor de previsão financeira
│   ├── date.ts             # utilitários de data/mês
│   ├── money.ts            # formatação e parsing de valores
│   └── seed.ts             # dados de demonstração
├── components/             # layout, UI, gráficos, formulários e feedback
├── pages/                  # Auth, Dashboard, Lançamentos, Grupos, Previsão, Assistente, Configurações
└── styles/                 # tema, layout, páginas, autenticação e assistente
server/
├── index.js                # API, autenticação e entrega do build
├── start.js                # ponto de entrada (carrega .env e escuta a porta)
├── auth.js                 # hash de senha e sessões
├── db.js                   # esquema SQLite
├── seed.js                 # estado inicial de contas novas
├── validate.js             # validação do estado recebido
└── assistant.js            # análise financeira, insights e integração com IA
docs/
├── MANUAL.md               # manual do usuário
└── TECNICO.md              # arquitetura, API e deploy
```

---

## Dados de demonstração

Contas novas começam com 9 grupos prontos e sem lançamentos. Para explorar o app com exemplos, use **Configurações → Restaurar demonstração**. Para trazer dados da versão anterior deste navegador, use a opção de importação exibida ao entrar ou em **Configurações → Dados deste navegador**.
