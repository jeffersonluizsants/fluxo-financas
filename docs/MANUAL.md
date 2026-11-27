# Manual do Fluxo

Guia prático para usar o **Fluxo**, seu controle financeiro pessoal. Tudo em português, com valores em Real (R$).

> Endereço de acesso: `https://fluxo-financas.vercel.app` (use o link que recebeu, se for diferente).

## Índice

1. [Primeiro acesso](#1-primeiro-acesso)
2. [Conhecendo a tela](#2-conhecendo-a-tela)
3. [Dashboard](#3-dashboard)
4. [Lançamentos](#4-lançamentos)
5. [Grupos de gastos](#5-grupos-de-gastos)
6. [Previsão financeira](#6-previsão-financeira)
7. [Assistente](#7-assistente)
8. [Configurações](#8-configurações)
9. [Modo privacidade](#9-modo-privacidade)
10. [Fluxo de uso recomendado](#10-fluxo-de-uso-recomendado)
11. [Perguntas frequentes](#11-perguntas-frequentes)
12. [Glossário](#12-glossário)

---

## 1. Primeiro acesso

Ao abrir o endereço, você vê a tela de entrada.

### Criar conta

1. Clique em **Criar agora** (no fim do formulário).
2. Preencha:

| Campo | Regra |
|---|---|
| Seu nome | pelo menos 2 caracteres |
| E-mail | válido, ex.: `voce@email.com` |
| Senha | pelo menos 8 caracteres |

3. Clique em **Criar conta**.

Sua conta já vem com **9 grupos prontos** (Renda, Moradia, Alimentação, Transporte, Saúde, Educação, Lazer, Assinaturas e Outros) e **nenhum lançamento**.

### Entrar

Se já tem conta, informe e-mail e senha e clique em **Entrar**. O botão **Mostrar** ao lado da senha permite conferir o que digitou.

> A sessão dura **30 dias**. Depois disso, entre novamente. Para sair antes, use o ícone de saída no rodapé do menu lateral.

### Tema

Na tela de entrada (ou em **Configurações**) há o botão **Tema claro / Tema escuro**. A escolha fica salva neste dispositivo.

---

## 2. Conhecendo a tela

Depois de entrar, a interface tem duas áreas:

### Menu lateral (esquerda)

- **Menu**: Dashboard, Lançamentos, Grupos de gastos, Previsão financeira, Assistente e Configurações.
- **Saldo em conta**: saldo acumulado até hoje, com atalho **Ver previsão**.
- **Rodapé**: nome/e-mail da conta, botão de sair, alternância de tema e status de salvamento:
  - *Tudo salvo na sua conta* — pronto;
  - *Salvando alterações…* — aguarde um instante;
  - *Falha ao salvar — tentar novamente* — clique para reenviar.
- No celular, o menu abre pelo botão ☰ no topo.

### Barra superior

| Elemento | Onde aparece | Para que serve |
|---|---|---|
| 👁 **Olho** | todas as telas | Liga/desliga o [modo privacidade](#9-modo-privacidade) |
| Troca de mês | Dashboard e Lançamentos | Navega para o mês anterior/seguinte |
| **+ Novo lançamento** | todas as telas | Abre o formulário de receita/despesa |

> Os dados são sincronizados automaticamente com a sua conta. Use o app em outro dispositivo, entre com o mesmo e-mail e tudo estará lá.

---

## 3. Dashboard

É a página inicial: um resumo do mês selecionado na barra superior.

| Bloco | O que mostra |
|---|---|
| Cartão de boas-vindas | Aparece quando ainda não há lançamentos. Permite **Adicionar lançamento** ou **Ver exemplo** (carrega dados de demonstração) |
| Resumo do mês | Frase com a sobra ou o excesso do mês e atalho para previsão/revisar gastos |
| 4 indicadores | Receitas, Despesas, Saldo do mês (com taxa de poupança) e Saldo em conta |
| Receitas x despesas | Gráfico dos últimos 6 meses, com variação vs. mês anterior |
| Prioritários x não prioritários | Divisão das despesas e estimativa do que 20% de corte nos não prioritários liberaria por mês |
| Gastos por grupo | Gráfico de rosca com os grupos que mais consumiram |
| Orçamentos | Até 5 grupos com limite mensal; barra fica âmbar perto do limite e vermelha quando estoura |
| Últimos lançamentos | 6 movimentações do mês; clique em uma para editar |

Dica: use a seta de mês no topo para comparar o mês atual com os anteriores.

---

## 4. Lançamentos

Aqui você registra e organiza tudo o que entra e sai.

### Criar ou editar

Clique em **+ Novo lançamento** (ou no ícone de lápis de uma linha da tabela). Preencha:

| Campo | Detalhe |
|---|---|
| Tipo | **Despesa** ou **Receita** (alternar muda os grupos disponíveis) |
| Descrição | Ex.: `Supermercado`, `Salário` (até 80 caracteres) |
| Valor | Ex.: `1234,56` — aceita ponto ou vírgula |
| Data | Dia da movimentação |
| Grupo | Categoria do tipo escolhido |
| Repetição | **Única** ou **Fixa mensal** |
| Prioridade | Só para despesas: **Prioritário** (essencial/difícil de cortar) ou **Não prioritário** (pode ser reduzido/adiado) |
| Observações | Opcional, até 240 caracteres (parcelas, local, forma de pagamento) |

Clique em **Salvar**. Para apagar, use **Excluir** no formulário ou o ícone de lixeira da tabela — aparece uma confirmação.

> **Atenção aos fixos mensais:** um lançamento marcado como *Fixa mensal* se repete a partir da data escolhida em todos os meses seguintes. Editar ou excluir altera **todas** as ocorrências. No Dashboard e na Previsão ele aparece em cada mês; na lista com *Todos os meses* ligado, aparece uma única vez.

### Filtrar

A barra de filtros combina:

- **Busca**: descrição, observação, nome ou emoji do grupo (sem diferenciar maiúsculas/acentos).
- **Tipo**: todos / despesas / receitas.
- **Grupo**: qualquer grupo cadastrado.
- **Prioridade**: prioritários / não prioritários.
- **Todos os meses**: desliga o filtro de mês e mostra os lançamentos-base.

A faixa abaixo dos filtros resume **quantidade, receitas, despesas e resultado** do que está visível. **Limpar filtros** restaura tudo.

---

## 5. Grupos de gastos

Use os grupos para organizar e controlar limites.

### Criar ou editar

Em **Grupos de gastos → Novo grupo**:

1. Escolha o tipo: **Despesas** ou **Receitas**.
2. Dê um nome (não pode repetir outro do mesmo tipo).
3. Escolha um ícone (emoji) e uma cor.
4. Para despesas, informe o **orçamento mensal** (opcional; `0` ou vazio = sem limite).

### Acompanhar

- O cartão no topo mostra quanto do orçamento total do mês já foi gasto.
- Cada grupo de despesa mostra **gasto / limite**, percentual usado e quanto ainda está livre (ou quanto passou do limite).
- A barra fica âmbar a partir de 80% e vermelha quando estoura.
- Grupos de receita mostram quanto entrou no mês por origem.

> Orçamentos consideram **apenas o mês atual**, mesmo que você esteja vendo outro mês no Dashboard.

### Excluir

Ao excluir um grupo que tem lançamentos, eles são movidos para **Outros** do mesmo tipo — nada é perdido. O app sempre mantém pelo menos um grupo de receita e um de despesa.

---

## 6. Previsão financeira

Simula o saldo futuro com base nos seus hábitos. A projeção começa no **mês seguinte** ao atual.

### Ajustar o cenário

No cartão **Cenário**:

| Controle | Opções | Padrão |
|---|---|---|
| Horizonte | 6 / 12 / 24 meses | 12 meses |
| Corte em não prioritários | 0% a 100% (de 5 em 5%) | 20% |
| Inflação mensal | 0% a 2% | 0,2% |
| Crescimento da renda | 0% a 3% | 0,3% |

**Restaurar** volta aos valores padrão. As mudanças aparecem na hora, sem salvar nada.

### Entender os resultados

- **Indicadores**: saldo ao fim do período, sobra média mensal, menor saldo (mês + valor) e economia total com o corte.
- **Gráfico**: saldo acumulado mês a mês; o ponto vermelho marca o menor saldo.
- **Premissas**: renda fixa, renda variável (média), despesas fixas, variáveis prioritárias/não prioritárias e saldo inicial.
- **Insights**: alertas de saldo negativo, crescimento/queda, efeito do corte e peso dos não prioritários.
- **Tabela**: receitas, despesas fixas, despesas variáveis, saldo do mês e saldo acumulado para cada mês.

> O corte incide sobre gastos não prioritários fixos e variáveis. A inflação incide sobre despesas e o crescimento sobre receitas, mês a mês. Lançamentos únicos já agendados entram sem esses ajustes. É uma simulação, não uma garantia de resultado.

---

## 7. Assistente

Um chat que analisa **os seus próprios dados** e responde em português.

### Como usar

1. Abra **Assistente**.
2. Na coluna da direita, veja **Análise do seu mês** (insights automáticos) e clique na seta para atualizar.
3. No chat, clique em uma das perguntas sugeridas ou escreva a sua. Exemplos:
   - “Onde posso economizar?”
   - “Como estão meus orçamentos?”
   - “Como será meu saldo em 6 meses?”
4. **Enter** envia; **Shift + Enter** quebra linha. Use **Limpar** para apagar a conversa.

### Modos de resposta

- **IA conectada · modelo ...** — quando o administrador configurou uma chave de IA; as respostas vêm do modelo.
- **Análise inteligente local** — sem chave: o servidor gera respostas a partir de regras e dos seus números.

Em ambos os casos, o assistente recebe apenas um resumo agregado da conta (saldos, grupos, orçamentos, médias e descrições dos lançamentos fixos). **Nunca recebe senha, e-mail ou dados de acesso.**

O modo privacidade também esconde valores e o primeiro nome nas respostas.

> O assistente é um apoio para organizar as ideias, não substitui um profissional financeiro certificado. Há um limite de 60 mensagens por hora para evitar uso indevido.

---

## 8. Configurações

### Seu perfil

- **Como você quer ser chamado?**: usado na saudação.
- **Saldo inicial**: valor disponível antes do primeiro lançamento. É a base do *saldo em conta* e da previsão.

Clique em **Salvar alterações**.

### Aparência

- **Tema claro** / **Tema escuro**.
- **Ocultar valores** — o [modo privacidade](#9-modo-privacidade).

### Seus dados

Mostra quantidade de lançamentos (e quantos são fixos), grupos e espaço usado. Ações:

| Ação | O que faz |
|---|---|
| **Sair** | Encerra a sessão neste dispositivo |
| **Exportar** | Baixa `fluxo-backup-AAAA-MM-DD.json` com grupos, lançamentos e preferências |
| **Importar** | Substitui os dados atuais pelo conteúdo de um backup JSON (pede confirmação) |
| **Dados deste navegador** | Importa lançamentos salvos pela versão anterior do app, se existirem |
| **Restaurar** | Volta aos dados de demonstração |
| **Limpar** | Apaga lançamentos, grupos e saldo inicial da conta (sem volta) |

> Faça um **Exportar** antes de importar, restaurar a demonstração ou limpar. Essas ações substituem os dados atuais.

---

## 9. Modo privacidade

Clique no ícone de **olho** no topo (ou em **Configurações → Ocultar valores**).

Ele esconde, neste dispositivo:

- todos os valores em R$ (viram `••••••`);
- números dos eixos de gráficos;
- nome e e-mail da conta;
- valores e o primeiro nome nas respostas do assistente;
- o nome na saudação.

**Não esconde** descrições de lançamentos, nomes de grupos nem observações — evite digitar informações sensíveis nesses campos se for usar o app em público.

A preferência fica salva **no dispositivo**, não na conta: ativar no celular não ativa no computador.

---

## 10. Fluxo de uso recomendado

1. **Configurações** → defina seu nome e saldo inicial.
2. **Grupos de gastos** → ajuste os orçamentos dos grupos prontos ou crie os seus.
3. **Lançamentos** → registre seu salário e suas despesas fixas como *Fixa mensal*; o resto como *Única*. Marque o que é prioritário.
4. **Dashboard** → acompanhe o mês, compare com o anterior e veja os orçamentos.
5. **Previsão financeira** → simule cortes e veja se o saldo aguenta 12 ou 24 meses.
6. **Assistente** → peça dicas específicas com base nesses números.
7. **Configurações → Exportar** → guarde um backup de tempos em tempos.

Para testar sem medo, use **Ver exemplo** no Dashboard: ele carrega dados de demonstração. Depois é só **Limpar** ou importar seu backup de volta.

---

## 11. Perguntas frequentes

**Os dados somem quando fecho a aba?**
Não. Eles ficam salvos na sua conta. O rodapé do menu mostra o status. Se aparecer falha ao salvar, clique em *tentar novamente*.

**Consigo usar em dois dispositivos?**
Sim. Entre com o mesmo e-mail e senha. Tema e modo privacidade são preferências do dispositivo; os dados financeiros são da conta.

**Esqueci minha senha.**
Não há recuperação automática por e-mail nesta versão. Se você definiu uma senha que não lembra, crie outra conta com um e-mail diferente e importe um backup exportado anteriormente.

**Por que não vejo os valores?**
O modo privacidade está ligado. Clique no olho no topo.

**O assistente está em "Análise inteligente local". Está com defeito?**
Não. É o modo sem chave de IA. As respostas são geradas por regras no servidor; continua funcional.

**Posso apagar só um mês dos lançamentos fixos?**
Não. Um fixo mensal é um único registro repetido; editar ou excluir afeta todos os meses. Para encerrar a partir de um mês, exclua o fixo e crie um novo com a data de início desejada (ou um único para o mês de transição).

**Como trago os dados da versão antiga do navegador?**
Em **Configurações → Dados deste navegador → Importar**, se esse dado existir no dispositivo.

---

## 12. Glossário

| Termo | Significado |
|---|---|
| **Receita** | Dinheiro que entra (salário, freelance, vendas) |
| **Despesa** | Dinheiro que sai |
| **Prioritário** | Gasto essencial ou difícil de cortar (aluguel, plano de saúde) |
| **Não prioritário** | Gasto que pode ser reduzido ou adiado (lazer, delivery) — é a base do simulador de corte |
| **Fixa mensal** | Lançamento que se repete todo mês a partir da data informada |
| **Saldo em conta** | Saldo inicial + todas as movimentações até hoje |
| **Saldo do mês** | Receitas − despesas daquele mês |
| **Taxa de poupança** | Saldo do mês dividido pelas receitas |
| **Orçamento** | Limite mensal definido para um grupo de despesas |
| **Previsão** | Projeção do saldo nos próximos meses com premissas ajustáveis |

---

*Documentação do Fluxo v1.0.0. Para informações de instalação, configuração e API, veja [docs/TECNICO.md](TECNICO.md).*
