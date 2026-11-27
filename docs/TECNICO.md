# Documentação técnica do Fluxo

Esta página descreve a arquitetura, o ambiente de desenvolvimento, o banco de dados, a API e o deploy do Fluxo. Para o uso da interface, veja o [Manual do usuário](MANUAL.md).

---

## 1. Visão geral

| Camada | Tecnologia | Função |
|---|---|---|
| Interface | React 18 + TypeScript + Vite | Telas, gráficos, temas e preferências locais |
| API | Node.js + Express 5 (JavaScript) | Autenticação, validação, cálculos e acesso ao banco |
| Banco | SQLite local (`better-sqlite3`) ou Turso/libSQL (`@libsql/client/web`) | Persistência dos dados por conta |
| IA | Gemini (via endpoint compatível com OpenAI) ou modo local determinístico | Insights e respostas do assistente |
| Deploy | Vercel (servidor + estáticos) | Publicação contínua, HTTPS e alta disponibilidade |

O servidor entrega os arquivos da interface e a API no mesmo endereço. Em desenvolvimento, o Vite faz proxy de `/api` para a API na porta 3001.

### Princípios

- Cada conta vê **apenas seus próprios** grupos, lançamentos e configurações.
- Senhas são armazenadas como hash `scrypt` com salt aleatório — nunca em texto puro.
- A sessão é um token aleatório no banco, enviado em cookie `HttpOnly` / `SameSite=Lax`, com `Secure` automático quando a requisição é HTTPS.
- O estado financeiro é trafegado como um documento JSON versionado (`AppState`).
- Tema e modo privacidade são preferências **locais** (`localStorage`), não fazem parte da conta.

---

## 2. Estrutura do repositório

```text
.
├── src/                    # Frontend React/TypeScript
│   ├── pages/              # Auth, Dashboard, Transactions, Groups, Forecast, Assistant, Settings
│   ├── components/         # Layout, formulários, gráficos, UI e feedback
│   ├── lib/                # api, analytics, forecast, money, date, seed
│   ├── store.tsx           # Contexto global: sessão, sincronização, privacidade e ações
│   └── types.ts            # AppState, Group, Transaction, Settings, Route
├── server/
│   ├── index.js            # Rotas Express e inicialização
│   ├── start.js            # Ponto de entrada: carrega .env e escuta a porta
│   ├── auth.js             # Hash de senha (scrypt) e sessões
│   ├── db.js               # Camada SQLite/libSQL, schema e migrações leves
│   ├── seed.js             # Estado inicial de contas novas
│   ├── validate.js         # Validação do AppState enviado pelo cliente
│   └── assistant.js        # Contexto agregado, insights e provedor de IA
├── data/                   # Banco local (gerado, ignorado pelo Git)
├── public/ ou dist/        # Build do frontend (gerado)
├── .env.example            # Modelo das variáveis de ambiente
├── vercel.json             # Configuração do deploy
└── README.md               # Guia rápido
```

Documentação:
- `docs/MANUAL.md` — como usar a plataforma.
- `docs/TECNICO.md` — este arquivo.

---

## 3. Rodando localmente

### Pré-requisitos

- Node.js 20 ou superior (testado com Node 22).
- npm.

### Passos

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm run dev
```

Abra `http://localhost:5173`.

Scripts disponíveis:

| Comando | O que faz |
|---|---|
| `npm run dev` | API (porta 3001) + Vite (porta 5173) com proxy de `/api` |
| `npm run dev:server` | Só a API, com `node --watch` |
| `npm run dev:web` | Só o Vite |
| `npm run build` | Roda `tsc --noEmit` e gera os estáticos no Vite |
| `npm start` | Sobe a API servindo o build (usa `dist/` local, `public/` no Vercel) |
| `npm run serve` | `build` + `start` (produção local, porta 3001) |
| `npm run share` | Cloudflare Tunnel temporário para `http://localhost:3001` |
| `npm run tunnel` | Cloudflare Tunnel nomeado (usa `TUNNEL_TOKEN`) |
| `npm run link` | localtunnel com subdomínio fixo (página de aviso ao visitante) |
| `npm run online` | Build + servidor + túnel temporário em um comando |

> O build local gera `dist/`; o build na Vercel gera `public/`, porque `vercel.json` define `buildCommand: "npm run build"` e o detector `@vercel/express` espera os estáticos em `public/`. O `server.js` escolhe a pasta correta conforme `process.env.VERCEL`.

### Banco local

Na primeira execução, `data/fluxo.db` é criado automaticamente com as tabelas:

| Tabela | Conteúdo |
|---|---|
| `users` | `id`, `name`, `email`, `password_hash`, `created_at` |
| `states` | `user_id` (chave primária), `state` (JSON), `updated_at` |
| `sessions` | `token`, `user_id`, `created_at`, `expires_at` |

O banco local começa vazio. Não há dados de demonstração no servidor — o botão **Ver exemplo** no Dashboard carrega dados de exemplo no navegador.

Para reiniciar do zero, apague `data/fluxo.db` e reinicie a API.

---

## 4. Variáveis de ambiente

Copie `.env.example` para `.env` e ajuste:

| Variável | Onde usar | Descrição |
|---|---|---|
| `PORT` | local/servidor | Porta da API (padrão `3001`; a Vercel define a dela) |
| `HOST` | local/servidor | Endereço de escuta (padrão `0.0.0.0`) |
| `DATA_DIR` | local/servidor | Pasta do arquivo `fluxo.db` (padrão `./data`) |
| `NODE_ENV` | servidor | Use `production` em publicação |
| `TURSO_DATABASE_URL` | Vercel | URL `libsql://...` do banco remoto |
| `TURSO_AUTH_TOKEN` | Vercel | Token de acesso do Turso |
| `AI_PROVIDER` | opcional | `gemini` (recomendado) ou `openai`; vazio = modo local |
| `AI_MODEL` | opcional | `gemini-3.5-flash-lite` (testado) ou outro modelo compatível |
| `AI_API_KEY` | opcional | Chave da API do provedor de IA |
| `AI_BASE_URL` | opcional | Sobrescreve a URL base do provedor (OpenAI-compatible) |

> **Segurança:** nunca coloque chaves no frontend. Todas as variáveis acima são lidas somente pelo servidor. Se uma chave foi exposta em conversa ou commit, revogue-a e gere outra.

---

## 5. API HTTP

Base: `/api`. Todas as respostas são JSON. Erros têm formato `{ "error": "mensagem", "code"?: "..." }`.

### Autenticação

| Método | Rota | Corpo | Resposta |
|---|---|---|---|
| `POST` | `/auth/register` | `{ name, email, password }` | `201` + usuário; cria sessão |
| `POST` | `/auth/login` | `{ email, password }` | `200` + usuário; cria sessão |
| `POST` | `/auth/logout` | — | `200`; remove sessão |
| `GET` | `/auth/me` | — | `{ user }` ou `{ user: null }` |

Validações: nome com pelo menos 2 caracteres, e-mail válido, senha com pelo menos 8 caracteres, e-mail único (não diferencia maiúsculas). Limite simples de tentativas para evitar abuso.

### Estado financeiro

| Método | Rota | Corpo | Resposta |
|---|---|---|---|
| `GET` | `/state` | — | `{ state: AppState, updatedAt }` (cria estado inicial se necessário) |
| `PUT` | `/state` | `{ state: AppState }` | `{ updatedAt }` — substitui o documento da conta |

O `AppState` é validado no servidor. Formato resumido:

```json
{
  "version": 1,
  "settings": { "name": "Ana", "initialBalance": 1500 },
  "groups": [
    { "id": "g-food", "name": "Alimentação", "type": "expense",
      "color": "#10b981", "emoji": "🛒", "budget": 1600 }
  ],
  "transactions": [
    { "id": "...", "description": "Supermercado", "amount": 230.5,
      "date": "2026-11-10", "type": "expense", "groupId": "g-food",
      "priority": "priority", "recurrence": "once", "notes": "",
      "createdAt": "2026-11-10T12:00:00.000Z" }
  ],
  "theme": "light"
}
```

> O campo `theme` é mantido por compatibilidade, mas a preferência efetiva fica no `localStorage` do dispositivo.

### Assistente

| Método | Rota | Corpo | Resposta |
|---|---|---|---|
| `GET` | `/assistant/overview` | — | `{ enabled, model, insights, suggestions, generatedAt }` |
| `POST` | `/assistant/chat` | `{ messages: [{ role, content }] }` | `{ reply, source: "ai" \| "local", model?, warning?, insights, suggestions }` |

O assistente monta um **contexto agregado** da conta: saldos, médias, grupos com orçamento/gasto, lançamentos fixos (descrição, valor, tipo e prioridade) e resumo dos últimos meses. Não inclui senha, e-mail nem id do usuário. Há limite de 60 mensagens por hora por conta/IP. Sem chave de IA, o próprio servidor gera respostas com regras determinísticas.

### Saúde

`GET /api/health` → `{ "ok": true, "uptime": 123 }` (segundos desde o início do processo; útil para confirmar que a API responde).

---

## 6. Frontend

### Fluxo de inicialização

1. `store.tsx` chama `GET /api/auth/me`.
2. Se não há sessão: mostra `AuthScreen`.
3. Se há sessão: carrega `GET /api/state`.
4. Se existir `fluxo.state.v1` no `localStorage` (versão antiga do app) e a conta estiver vazia, os dados são importados uma vez e salvos na API.
5. As alterações de estado são enviadas automaticamente via `PUT /api/state` (debounce). O rodapé do menu mostra *Salvando…*, *Tudo salvo* ou *Falha ao salvar — tentar novamente*.

### Módulos importantes

| Arquivo | Responsabilidade |
|---|---|
| `src/lib/analytics.ts` | Resumo mensal, ocorrências de fixos, saldo em conta, gastos por grupo, prioridades |
| `src/lib/forecast.ts` | Projeção com corte, inflação e crescimento da renda |
| `src/lib/date.ts` | Datas ISO, meses, rótulos pt-BR |
| `src/lib/money.ts` | Formatação BRL, máscara de privacidade e parsing tolerante |
| `src/components/charts.tsx` | Gráficos SVG (barras, rosca, saldo) sem dependência de biblioteca de gráficos |
| `src/store.tsx` | Ações (`addTransaction`, `updateGroup`, etc.) e sincronização com a API |

### Privacidade

`setMoneyHidden()` em `src/lib/money.ts` troca a formatação de valores por `••••••`. A interface também oculta nome/e-mail e máscara valores nas respostas do assistente. A preferência é gravada em `fluxo.privacy` no dispositivo.

---

## 7. Deploy na Vercel + Turso

### 7.1 Banco Turso

1. Crie conta em [turso.tech](https://turso.tech) (plano gratuito).
2. Crie um banco. **Escolha o motor libSQL** (não Postgres/MySQL).
3. Copie a URL `libsql://...`.
4. Na página do banco, gere o **token de acesso** (`turso db tokens create <nome>` ou pelo painel).
5. Guarde URL e token — o token só é exibido na criação.

> No Vercel é usado `@libsql/client/web` via HTTP. Isso evita módulos nativos e WebSockets, que não funcionam no ambiente serverless.

### 7.2 Variáveis no Vercel

No projeto → **Settings → Environment Variables**, adicione (Production e Preview):

| Nome | Valor |
|---|---|
| `TURSO_DATABASE_URL` | `libsql://seu-banco-org.turso.io` |
| `TURSO_AUTH_TOKEN` | token gerado no painel do Turso |
| `AI_PROVIDER` | `gemini` |
| `AI_MODEL` | `gemini-3.5-flash-lite` |
| `AI_API_KEY` | chave nova da API Gemini |

> Modelos como `gemini-2.5-flash-lite` retornaram 404 na chave testada. Use `gemini-3.5-flash-lite` ou confirme os modelos disponíveis para a sua chave.

### 7.3 Configuração do projeto

`vercel.json`:

```json
{
  "framework": "express",
  "buildCommand": "npm run build"
}
```

`server/index.js` importa `express` explicitamente para o detector `@vercel/express` reconhecer o app. O build gera `public/` na Vercel e `dist/` localmente.

### 7.4 Publicar

```bash
git push origin main
```

A Vercel publica automaticamente. O endereço final aparece no painel do projeto (por exemplo, `https://fluxo-financas.vercel.app`). Ele é gratuito, HTTPS, disponível 24/7 e não exige domínio próprio.

### 7.5 Verificação pós-deploy

1. Acesse a URL e crie uma conta de teste.
2. Faça um lançamento, recarregue a página e confirme que persistiu.
3. Abra em outro navegador/dispositivo e entre com a mesma conta.
4. Teste o assistente (insights e chat).
5. Acesse `/api/health` — deve responder `{ "ok": true, ... }`. Nos logs da Vercel, confirme que o banco remoto e o provedor de IA foram detectados.

---

## 8. Alternativas de exposição (histórico)

| Opção | Situação |
|---|---|
| **Vercel + Turso** | ✅ Usada no deploy definitivo. Gratuita, 24/7, sem domínio próprio. |
| Render free | ❌ Descartada: sem disco persistente; o app reinicia e perde o SQLite local. |
| Cloudflare Tunnel HTTP | ⚠️ Funciona para mostrar a interface, mas `localhost:3001` é o computador que está ligado — não é 24/7. |
| Cloudflare Tunnel TCP | ⚠️ Configuração manual do túnel nomeado com hostname TCP; continua dependendo do computador ligado. |
| localtunnel | ⚠️ Temporário; útil só para testes rápidos. |

---

## 9. Backup e recuperação

- **Exportar:** Configurações → **Exportar** gera `fluxo-backup-AAAA-MM-DD.json` com grupos, lançamentos e preferências.
- **Importar:** Configurações → **Importar** substitui o estado da conta após confirmação.
- **Servidor:** o SQLite local pode ser copiado diretamente (`data/fluxo.db`). No Turso, use as ferramentas do provedor para exportar/importar.
- Antes de qualquer restauração ou limpeza, exporte um backup.

---

## 10. Solução de problemas

| Sintoma | Causa provável | Ação |
|---|---|---|
| `Falha ao salvar` no rodapé | API fora do ar ou variáveis do banco ausentes | Verifique logs da Vercel e as variáveis `TURSO_*` |
| Login não funciona no deploy | Cookie bloqueado ou banco remoto inacessível | Use HTTPS, confira `TURSO_*` e os logs da Vercel |
| Assistente em modo local | `AI_API_KEY` vazia/inválida ou modelo inexistente | Confira as variáveis; teste `gemini-3.5-flash-lite` |
| Página em branco após deploy | Build não gerou `public/` | Confirme `buildCommand: "npm run build"` e `framework: "express"` |
| Dados diferentes por dispositivo | Tema/privacidade são locais; dados financeiros são da conta | Entre com a mesma conta; use Exportar/Importar se necessário |
| Erro `better-sqlite3` na Vercel | Dependência nativa tentou ser instalada | Ela está em `optionalDependencies`; falha de instalação é ignorada e o Vercel usa `@libsql/client/web` |

---

*Documentação técnica do Fluxo v1.0.0. Veja também o [Manual do usuário](MANUAL.md) e o [README](../README.md).*
