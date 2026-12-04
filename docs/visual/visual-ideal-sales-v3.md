# Ideal Sales · Cobrança v3.0.0: especificação visual

Este documento descreve **como a versão de teste está hoje, tela por tela**, para a versão oficial ficar igual. Cada seção traz medidas, fontes, cores e comportamento. As capturas de tela ficam na pasta `imagens/`, nos dois temas (`escuro-…` e `claro-…`).

> **Regra de ouro:** se algo na versão oficial ficou diferente, compare primeiro com a captura correspondente e depois com as medidas da seção. O CSS de referência é o `public/assets/styles.css` do ZIP do projeto de teste (`docs/tema-ideal-sales-v3.md` tem a versão comentada).

**Índice**
1. Identidade visual
2. Estrutura da página
3. Componentes
4. Telas
5. Responsivo
6. Movimento e acessibilidade
7. Por que a versão oficial pode ter ficado diferente

---

## 1. Identidade visual

### 1.1 Fontes (todas locais, na pasta `fonts/`)

| Papel | Fonte | Peso | Onde |
|---|---|---|---|
| Títulos e números grandes | **Space Grotesk** | 600 / 700 | h1, h2, valores dos KPIs, totais, rosca |
| Texto | **Inter Variable** | 400–600 | parágrafos, nomes, menu, campos |
| Rótulos técnicos | **JetBrains Mono** | 500 | `KPI/01`, `MOD/02 · SAÚDE`, botões, filtros, cabeçalhos de tabela, datas e valores em tabela |

- **Botões, filtros e cabeçalhos de tabela** ficam em **JetBrains Mono, MAIÚSCULAS**, 11–12px, espaçamento entre letras `.04em` a `.06em`.
- **Números em tabela** usam `font-variant-numeric: tabular-nums`, para os dígitos alinharem.

### 1.2 Cores
São as mesmas variáveis nos dois temas; só o valor muda.

| Papel | Escuro | Claro |
|---|---|---|
| Fundo da página | `#0A1022` | `#F3F6FC` |
| Cartão | gradiente `#111A33 → #0D1530` | `#FFFFFF` + sombra suave |
| Campo / cartão interno | `#0F1730` | `#F7F9FE` |
| Borda | `#24305A` | `#D9E1F0` |
| Título / valor | `#FFFFFF` | `#0B1430` |
| Texto | `#DCE5F7` | `#24304D` |
| Texto secundário | `#8FA6D6` | `#5A6B8F` |
| Azul (ação) | `#6F9FFF` (texto escuro sobre ele) | `#2F5FD0` (texto branco sobre ele) |
| Ciano (ok, pago) | `#4ADEDE` | `#0B8A8A` |
| Vermelho (vencido) | `#FF6B7A` | `#D33445` |
| Amarelo (atenção) | `#F5C451` | `#A86B00` |
| Laranja (atraso 31–90) | `#FF9A5C` | `#C2570C` |
| Verde (WhatsApp, baixar, recebido no gráfico) | `#3DDC97` | `#148A5A` |
| Violeta (e-mail, previsão) | `#A28BFF` | `#6A4FD8` |

### 1.3 Fundo da página
- **Brilhos azuis**: dois radiais suaves, um no canto superior direito (700×420) e outro no inferior esquerdo (600×380).
  - Escuro: opacidade de 20% e 16%.
  - Claro: 10% e 6%.
- **Grade técnica** fixa por trás de tudo: linhas a cada 100px e subgrade a cada 20px, com máscara elíptica que some para a esquerda e para baixo.
  - Linhas no escuro: `#1E2A4D` e `#141D38`.
  - Linhas no claro: `#E6ECF7` e `#EEF2FA`.

### 1.4 Cartão padrão (`.is-card`)
- Raio **10px**, borda de 1px, padding **20px**.
- **Marcas "+" nos dois cantos de cima**: cantoneiras de 9px, a 6px da borda. Cor `#4F6FB8` no escuro e `#B8C6E6` no claro.
- No claro: sombra `0 1px 2px rgba(15,30,70,.05), 0 8px 24px rgba(15,30,70,.05)`.
- **Cabeçalho do cartão**, nesta ordem:
  1. rótulo mono `MOD/0X · NOME` (10.5px, cor secundária);
  2. h2 18px Space Grotesk 600;
  3. descrição 13.5px.

  Um selo (chip) fica à direita do cabeçalho.

---

## 2. Estrutura da página

![Dashboard escuro](imagens/escuro-01-dashboard-carteira.png)
![Dashboard claro](imagens/claro-01-dashboard-carteira.png)

### 2.1 Menu lateral (flutuante)
- **Posição**: fixo, afastado **14px** do topo, da esquerda e da base. Largura **290px** (recolhido: **76px**).
- **Caixa**: raio **22px**, borda de 1px, padding `22px 18px 18px`, desfoque de fundo 8px.
  - Escuro: fundo `#0A1022` a 82%.
  - Claro: branco a 88%.
- **Topo**: logo 170×38 à esquerda e botão de recolher (ícone de painel, 34×34) à direita. Recolhido, aparece o **ícone** do logo (32×32) e o botão vai para baixo dele.
- **Itens**:
  - **Medidas**: ícone 21px + texto Inter 15px/500, padding `11px 10px`, raio 12px, espaço de 14px entre ícone e texto.
  - **Hover**: fundo azul 6%.
  - **Ativo**: fundo azul 10%, **borda azul 35%** e ícone azul.
  - **Ordem**: Dashboard · Clientes · Cobranças · Acordos · Cancelamentos · Renovação (desligado, 45% de opacidade, selo "OFF").
- **Rodapé**:
  - "Configurações" fica separado por uma linha.
  - Abaixo vem o usuário: avatar redondo 44px azul com iniciais brancas, nome 14.5px/600 e papel ("Financeiro") 12.5px.
- **Atalhos**: `Ctrl+→` abre e `Ctrl+←` fecha. A escolha fica salva.
- **Celular (≤760px)**: o menu vira gaveta (largura até 86% da tela), com fundo escurecido atrás.

### 2.2 Área principal
- Margem esquerda = largura do menu + 28px.
- Padding `29px 34px 29px 20px`.

### 2.3 Topo
- **Esquerda**: caminho em JetBrains Mono **10px**, espaçamento 1.3px, cor secundária, MAIÚSCULAS. Ex.: `OPERAÇÕES / FINANCEIRO / DASHBOARD`.
- **Direita**, nesta ordem e com 8px entre eles:
  1. **Conectado**:
     - pílula de 36px de altura, raio total, Inter 12.5px/600, com bolinha de 8px que pulsa;
     - cor: verde (conectado), amarelo piscando (conectando) ou vermelho (desconectado);
     - fundo da pílula: a cor a 8%; borda: a cor a 40%.
  2. **Tema**: quadrado 38×38, raio 10px, borda de 1px. Mostra o sol no escuro e a lua no claro.
  3. **Notificações**: mesmo quadrado, ícone de sino e contador vermelho no canto (18px, Inter 10.5px/700, borda na cor do fundo).
- **Não existe** mais o "IS/XXX-0000 · AO VIVO" acima dos títulos.

### 2.4 Cabeçalho de cada tela
- **Esquerda**: **h1** em Space Grotesk 700, tamanho `clamp(26px, 2.8vw, 34px)`, espaçamento `-0.02em`. Abaixo, descrição 14px (Cobranças, Acordos, Cancelamentos).
- **Direita**: ações. Botões secundários primeiro e o **primário (azul) por último**.
- Espaço até o conteúdo: **22px**.

---

## 3. Componentes

### 3.1 Botões (`.vc-btn`)
- **Base**: altura **44px**, padding 0 14px, raio **9px**, borda de 1px, JetBrains Mono 12px/500, MAIÚSCULAS, espaçamento .04em, ícone 16px à esquerda.
  - Escuro: fundo `#0D1530` a 80%.
  - Claro: fundo branco.
- **Primário**: fundo azul, borda azul. Texto `#0A1022` no escuro e branco no claro.
- **Menores**:
  - nas linhas de tabela: 32px (ex.: BAIXAR · DETALHES);
  - nas janelas: 40px;
  - nas ações da ficha e do acordo: 38px.
- **Cores especiais**:
  - **"Baixar"**: verde (texto, borda 40% e fundo 6%).
  - **Excluir**: texto vermelho.
- **Desativado**: 50% de opacidade.
- **Botão-ícone** (fechar etc.): 30×30, raio 7px (na ficha: 38×38).

### 3.2 Segmentado (filtros de período, status e visão)
- **Caixa**: padding 4px, raio 9px, borda de 1px, 4px entre os botões.
  - Fundo escuro: `#0D1530` a 80%.
  - Fundo claro: `#EEF2FA`.
- **Botões**: altura 36px, JetBrains Mono 12px, cor secundária.
  - **Ativo**: fundo azul + texto escuro (no escuro) ou branco (no claro), raio 6px.
- **Contador** dentro do botão: pílula 10.5px, fundo azul 12%. No botão ativo, a pílula fica escura a 25%.
- **Bolinha de cor** do status antes do texto: 7px.

### 3.3 Selos de status (`.fin-chip`, `.cl-selo`)
- JetBrains Mono 11px/500, padding 3px 8px, raio **5px**.
- **Texto** na cor do status, **borda** na cor a 33% e **fundo** na cor a 8%.
- Os da lista de Cobranças têm **bolinha de 6px** antes do texto.
- **Chips dos KPIs** (`= 0,0%`, `6 BOLETOS`): mesmo padrão, 11px, padding 3px 7px.

| Status | Cor |
|---|---|
| Pago · Ativo · Adimplente · Acordo pago · Cancelado (concluído) | ciano |
| Em aberto · Renovação · Não iniciado (status) | azul |
| Vencido · Inadimplente · Churn · Rejeitado · Cancelamento · Não pago | vermelho |
| Acordo ofertado · Em andamento · Jurídico · Tem multa: Sim | amarelo |
| À vencer · Cancelado (cliente) · Em aberto (pagamento) · Tem multa: Não | cinza-azulado (texto secundário) |
| Não iniciado (tipo) · Ouvidoria | violeta |
| Incubadora | verde |

### 3.4 Campos

**Busca**
- Altura 40px, raio 8px, ícone de lupa à esquerda (padding esquerdo 36px).
- Texto 16px; o placeholder usa a cor terciária.

**Listas suspensas (select)**
- Altura 40px, raio 8px, JetBrains Mono 12px MAIÚSCULAS nos filtros. Nas janelas: Inter 15px, altura 42px.
- **Seta própria** (chevron 14px) a 11px da direita, padding direito 34px.
- **Hover**: borda azul 55%.
- **Foco**: borda azul + anel de 3px azul 20%.
- **Opções**: fundo do cartão; a selecionada fica com azul 16%.

**Lista do título do Dashboard**
- Largura mínima 280px, raio 12px, padding 6px, sombra de flutuação.
- Itens: altura 42px, Inter 14px/500.
- O item atual fica com fundo azul 12%, peso 600 e **✓ azul à direita**.

**Campos de janela**
- Altura 42px, raio 8px, Inter 15px, fundo de campo.
- Rótulo acima: JetBrains Mono 10px MAIÚSCULAS, espaçamento .06em, cor secundária.
- Foco: borda azul + anel de 3px.

### 3.5 Tabelas
- **Cabeçalho**: JetBrains Mono 10.5px/500, espaçamento .06em, cor secundária, MAIÚSCULAS, linha inferior de 1px.
- **Ordenação**: o cabeçalho é um botão com setinhas ▲▼ empilhadas (7px).
  - A seta ativa fica azul; a inativa usa `#3A4C80` (escuro) ou `#C3CEE3` (claro).
  - A coluna ativa fica com o título em cor de destaque.
  - Em colunas de valor (alinhadas à direita), a seta vem **depois** do título.
- **Linhas**:
  - **Medidas**: padding 12–13px, Inter 14px, divisória de 1px na cor da borda a 60%.
  - **Interação**: hover com azul 6%; linha selecionada com azul 10% e **barra azul de 3px à esquerda**.
- **Cliente**: nome 14px/500 em cor de destaque; CNPJ abaixo em JetBrains Mono 11px, cor terciária.
- **Datas e valores**: JetBrains Mono 12.5px, tabular.
- **Paginação**: botão "CARREGAR MAIS (N)" centralizado, 50 linhas por vez.

### 3.6 Janelas (`<dialog>`)
- **Medidas**: largura **760px** (larga: **1000px**), raio **12px**, borda de 1px.
  - Escuro: fundo em gradiente do cartão, sombra forte.
  - Claro: fundo branco.
- **Fundo atrás**: escurecido com desfoque de 4px. Escuro: `rgba(2,6,13,.72)`; claro: `rgba(15,25,50,.35)`.
- **Cabeçalho**: padding `18px 22px 14px`, linha inferior.
  - Rótulo mono acima (ex.: `PARCELA 09/12 · CONTRATO …`).
  - **h2 22px** Space Grotesk 700.
  - Selos abaixo do título.
  - Botão fechar 38×38 à direita.
- **Corpo**: padding `18px 22px 22px`, com rolagem própria.
- **Rodapé**: padding `14px 22px`, linha superior, botões à direita (ação destrutiva à esquerda). Primário por último.
- **Animação**: sobe 8px com fade, em .18s.
- **Celular**: tela cheia. No rodapé, o botão primário fica em cima, em largura total, e os outros lado a lado.

### 3.7 Avisos (toasts)
- Canto inferior direito, raio 10px, 12px de texto.
- **Escuros nos dois temas**: `#0B1430` no claro; verde-escuro para sucesso e vinho para erro.

### 3.8 Notificações (painel)
- **Painel**: abre abaixo do sino, alinhado à direita. Largura **370px**, raio 12px, sombra de flutuação.
- **Cabeçalho**: "Notificações" (Space Grotesk 15px/600) e o link "Marcar como lidas" (azul, 12.5px).
- **Itens**:
  - **Ícone**: quadrado 34×34, raio 9px, na cor do tipo (fundo 10%, borda 30%).
  - **Texto**: título 14px/600 e subtítulo 12.5px.
  - **Seta** "›" à direita.
  - **Hover**: azul 7%.
  - Ver as capturas `*-05-notificacoes.png`.

### 3.9 Estados
- **Carregando**: blocos "esqueleto" (altura 16px, raio 5px, pulsando).
- **Erro**: cartão com rótulo `ERRO DE CARGA`, título, mensagem e botão "Tentar de novo".
- **Vazio**: "—" grande + frase. Nas tabelas, a frase vai centralizada com padding de 28px.

---

## 4. Telas

### 4.1 Dashboard · Visão da carteira
Capturas: `*-01` (tela), `*-02` (lista do título), `*-03` (calendário personalizado).

**Cabeçalho**
- **Título** "Visão da carteira" + chevron. É um botão que abre a lista com "Visão da carteira" e "Tentativas de contato".
- **Período** (segmentado): `ESTE MÊS · MÊS PASSADO · PERSONALIZADO`.
- **Personalizado** abre um calendário flutuante:
  - **Caixa**: 600px, borda azul, dois meses lado a lado, setas ← →.
  - **Dias**: 34px, JetBrains Mono 12px.
  - **Seleção**: início e fim em azul cheio, intervalo em azul 14%.
  - **Rodapé**: dica à esquerda; "Cancelar" e "Aplicar" à direita.
- Botões `ATUALIZAR` e `EXPORTAR`.

**Linha 1 · 4 KPIs** (grade de 4 colunas, 14px de espaço). Cada cartão tem, de cima para baixo:
1. código mono + chip à direita;
2. título 14px/500;
3. **valor** em Space Grotesk 700, `clamp(24px, 2.2vw, 30px)`;
4. **minigráfico** de 38px de altura (linha de 1.6px + área com gradiente da cor até 0);
5. rodapé 12.5px.

| KPI | Título | Cor do minigráfico | Chip |
|---|---|---|---|
| KPI/01 | Carteira mensal ativa | azul | variação vs mês anterior |
| KPI/02 | Previsão de recebimento | violeta | "N BOLETOS" |
| KPI/03 | Total recebido | ciano | % recebido |
| KPI/04 | Vencido | vermelho | "N CLIENTES" |

Os KPIs 2, 3 e 4 são clicáveis: abrem Cobranças já filtrado. No hover, a borda fica azul 55%.

**Linha 2** (colunas de 1fr e 1.25fr)
- **MOD/02 · SAÚDE · "Saúde da carteira"**:
  - **Rosca** de 176px (150px entre 1181 e 1600px de largura), anel de 4.5 de espessura e brilho ciano suave. Centro: "80%" (Space Grotesk 32px) + "EM DIA" (mono).
  - **Legenda** à direita, com quadradinho de cor (8px), nome, quantidade e %:
    - Em dia (ciano);
    - Atraso até 30 dias (amarelo);
    - Atraso de 31 a 90 dias (laranja);
    - Inadimplentes +90 dias (vermelho).
  - Abaixo, linha tracejada com o total de clientes. Selo de saúde no canto (SAUDÁVEL, MODERADA ou CRÍTICA).
- **MOD/03 · RECEBIMENTO · "Recebimento do período"**:
  - **% grande**: Space Grotesk 700, `clamp(42px, 4.6vw, 56px)`, com "R$ X de R$ Y" ao lado.
  - **Barra** de 14px de altura, dividida em 3 partes:
    - recebido: gradiente azul;
    - a receber: `#2B3A66` no escuro, `#CBD6EE` no claro;
    - vencido: vermelho.
  - **Marca da meta**: linha vertical. Abaixo, as marcas 0% · ▲ META · 100%.
  - **Três mini-cartões**: RECEBIDO · A RECEBER · VENCIDO. Valor em Space Grotesk 18px e "% da previsão".
  - Chip "META 85%".

**Linha 3 · MOD/04 · CONSOLIDADO 2026 · "Evolução financeira"**
- **Legenda** no canto: PREVISTO (azul-acinzentado) · **RECEBIDO (verde)** · VENCIDO (vermelho).
- **4 totais**: PREVISTO/ANO · RECEBIDO/ANO · VENCIDO/ANO · TAXA DE RECEB. Cada um com barra de 2px à esquerda e valor em Space Grotesk 20px.
- **Gráfico** de **320px** de altura:
  - **barras lado a lado por mês**: previsto (`#2B3A66` no escuro, `#CBD6EE` no claro) e **recebido em verde** (gradiente `#5BE3AE → #22B07D` no escuro, `#3CC08C → #148A5A` no claro);
  - **linha vermelha** do vencido, com brilho, pontos de 3px e área vermelha suave;
  - grade tracejada horizontal;
  - eixo em JetBrains Mono 10.5px, com o mês atual em azul;
  - o mês atual tem a barra recebida tracejada e meio transparente, com a nota "DEZ = PARCIAL ATÉ HOJE";
  - dica ao passar o mouse: caixa com borda azul mostrando mês, previsto, recebido e % e vencido.

### 4.2 Dashboard · Tentativas de contato
Captura: `*-04`.

**Cabeçalho**: período `HOJE · 7 DIAS · MÊS`, botão `EXPORTAR` e o primário `REGISTRAR TENTATIVA`.

**4 KPIs**: TELEFONE (azul), WHATSAPP (verde), E-MAIL (violeta) e TOTAL (cor do texto). Cada cartão tem:
1. ícone num quadrado de 30px na cor do canal;
2. nome em 14px/600, MAIÚSCULAS;
3. chip da variação;
4. valor em Space Grotesk 32px + "tentativas";
5. minigráfico;
6. rodapé em 2 colunas: TAXA DE CONTATO e PROMESSAS (no Total: POR CLIENTE).

**MOD/02 · CANAIS**
- Rosca com o total no centro e legenda com barra de progresso de 6px por canal.
- Caixa tracejada: "Melhor taxa de contato…".

**MOD/03 · DESFECHOS**
- **4 cartões** com borda superior de 2px na cor do resultado: Sem resposta (vermelho), Falou com cliente (azul), Promessa de pagamento (ciano), Retornar depois (amarelo).
- **Barra empilhada** de 12px.
- **Matriz canal × resultado**: células com fundo na cor do resultado, intensidade pela quantidade, e o número em mono com a %.
- Chip "R$ X PROMETIDOS".

**MOD/04 · LOG**
- Filtros: busca, segmentado por canal e select de resultado.
- **Tabela**:
  - **Hora**: mono, azul.
  - **Cliente**: link.
  - **Canal**: bolinha + nome.
  - **Resultado**: selo.
  - **Operador e observação**: texto secundário.
  - **Valor prometido**: ciano, à direita.

### 4.3 Clientes
Capturas: `*-09` (lista), `*-10/11/12` (ficha), `*-13` (novo cliente).

**Cabeçalho**: `MODELO XLSX`, `IMPORTAR PLANILHA`, `SINCRONIZAR CRM` (desativado, "Em breve") e o primário `NOVO CLIENTE`.

**Cartão "MOD/01 · CARTEIRA · Lista de clientes"**
- Contador à direita.
- Filtros: busca + `TODOS OS STATUS` + `TODAS AS TAGS`.
- **Colunas**:
  - **Cliente**: nome + CNPJ mono.
  - **Contrato**: mono.
  - **Plano / mensalidade**: com o valor abaixo.
  - **Status**: selo.
  - **Tags**: selos de adimplência + especiais.
  - **Renovação**: data mono; fica azul se estiver na janela de 60 dias.
  - **"›"**: coluna final, que fica azul no hover.
- Rodapé em mono: "Clique no título da coluna para ordenar · no cliente para ver detalhes".

**Ficha (janela de 980×780)**
- **Topo**:
  - rótulo `CLI-0005 · CNPJ`;
  - nome em **24px** Space Grotesk 700;
  - selos de status e adimplência;
  - "R$ X EM ABERTO" em vermelho e negrito, se houver.
- **Abas** (altura 46px, ícone + texto 14px, sublinhado azul de 2px na aba ativa):
  - "Informações cadastrais";
  - "Contatos do cliente" + contador;
  - "Pagamentos".
- **Cadastro**:
  - blocos com título mono: EMPRESA · CONTRATO E VALORES · INTEGRAÇÕES;
  - cada dado é uma caixinha (fundo de campo, raio 8px, rótulo mono 10px acima e valor 14px/500);
  - IDs de CRM com botão "Copiar";
  - ações no fim, depois de uma linha tracejada: Editar cadastro · Ver parcelas · Gerar parcelas · Registrar tentativa · **Excluir cliente** (vermelho).
- **Contatos**:
  - botão "Adicionar contato" abre um formulário em caixa tracejada (4 colunas);
  - tabela com NOME (+ selo "Novo"), CARGO, TELEFONES · LIGAR (cada telefone com botão verde "Ligar") e E-MAILS (links azuis).
- **Pagamentos**:
  - **4 cartões**: EM ABERTO (vermelho se houver), PAGO EM 2026, ATRASO MÉDIO e PRÓXIMO VENCIMENTO;
  - tabela com FATURA · COMPETÊNCIA · VENCIMENTO · VALOR · PAGO EM · SITUAÇÃO (selo).

### 4.4 Cobranças
Capturas: `*-14` (lista), `*-15` (kanban), `*-16` (calendário), `*-17` (detalhe), `*-18` (registrar pagamento), `*-19` (nova parcela).

**Cabeçalho**: descrição "Parcelas atuais, vencidas e futuras provisionadas.", `ATUALIZAR`, `EXPORTAR RELATÓRIO` e o primário `NOVA PARCELA`.

**Filtros**
- **Status** (segmentado com contadores e bolinhas): TODOS · À VENCER · EM ABERTO · PAGO · VENCIDO.
- **Visão** (segmentado à direita): LISTA · KANBAN · CALENDÁRIO.
- **Selects**: `TODOS OS CLIENTES` e `TODOS OS MESES`.
- **Selo de dia**: aparece quando um dia do calendário é escolhido ("VENCIMENTO dd/mm ✕").

**Faixa de totais**: caixa tracejada em mono, 11px. Ex.: "72 PARCELAS · TOTAL R$ … · RECEBIDO R$ … · **VENCIDO R$ …**" (o vencido em vermelho).

**Lista**
- Colunas: CLIENTE · PARCELA (09/12) · COMPETÊNCIA (set/26) · VENCIMENTO · VALOR · STATUS · PAGO EM · ações (`BAIXAR` verde e `DETALHES`).
- 50 linhas por vez.

**Kanban**
- **Colunas**: uma por status, largura mínima 220px, fundo rebaixado e **borda superior de 3px na cor do status**.
- **Cabeçalho da coluna**: nome + quantidade e total.
- **Cartões**: fundo de campo, raio 8px, com nome, valor e vencimento.

**Calendário**
- **Grade**: 7 colunas, cabeçalho dos dias em mono 10px, células com altura mínima de **118px**.
- **Hoje**: fundo azul 7% e número azul.
- **Dias de fora do mês**: fundo rebaixado.
- **Eventos**: nome inteiro numa linha e valor abaixo (mono 10.5px), com **borda esquerda de 3px na cor do status**.
- **Rodapé da célula**: total do dia, mono, à direita.
- **Celular**: vira agenda, uma lista por dia.

**Detalhe da parcela** (janela)
- Rótulo `PARCELA nn/nn · CONTRATO`, nome do cliente e selos.
- Grade de dados no estilo da ficha.
- Rodapé: Excluir · Desfazer baixa · Copiar resumo · **Registrar pagamento**.

**Registrar pagamento**: pede data, valor pago e forma.

### 4.5 Acordos
Capturas: `*-20` (lista + painel), `*-21` (ofertar).

**Cabeçalho**: descrição "Negociações ofertadas e parcelas negociadas." e o primário `OFERTAR ACORDO`.

**Layout em 2 colunas** (`1.5fr / mínimo 345px`):
- **Esquerda: lista**
  - Segmentado: TODOS · ACORDO OFERTADO · ACORDO PAGO · REJEITADO.
  - Busca e contador "N ACORDO · R$ X".
  - **Colunas**:
    - **Cliente**: com `#AC-0000 · data` abaixo.
    - **Valor**: com "−X% de R$ Y" abaixo, se houver desconto.
    - **Parcelas**: "3×" + barra de progresso de 5px (110px de largura) + "1/3 pagas".
    - **Status**: selo.
- **Direita: painel fixo**, que acompanha a rolagem.
  - **Vazio**: ícone + "Selecione um acordo para ver as parcelas.".
  - **Com acordo selecionado**:
    - rótulo `MOD/02 · CONDIÇÕES · #AC-0000`, nome em 20px e selo;
    - condições;
    - **cronograma** com Nº · VENC. · VALOR (R$) · SITUAÇÃO, e um botão ✓ verde de 28px para baixar cada parcela;
    - ações: Copiar proposta · Marcar como pago · Rejeitar;
    - link "Excluir" sublinhado no fim.
- **Rejeitado**: mostra o motivo numa caixa com borda vermelha de 3px à esquerda.

**Ofertar acordo** (janela larga)
- **Esquerda: formulário**:
  - cliente inadimplente;
  - parcelas vencidas (lista com caixas de seleção);
  - desconto (%), até 50;
  - entrada (R$);
  - nº de parcelas, até 12×;
  - 1º vencimento;
  - proposta válida até;
  - ofertado por.
- **Direita: "PRÉVIA DA PROPOSTA"** em caixa tracejada, com dívida, desconto, **valor negociado em azul 16px** e o cronograma.

### 4.6 Cancelamentos
Capturas: `*-22` (lista), `*-23` (memória de cálculo), `*-24` (novo).

**Cabeçalho**: descrição "Solicitações, multas e situação de pagamento." e o primário `ADICIONAR CLIENTE`.

**Filtros**: dois segmentados, `TODOS · CANCELAMENTO · NÃO INICIADO` e `TODOS PAGAMENTOS · EM ABERTO · PAGO · NÃO PAGO`. Abaixo, a busca e o contador "N SOLICITAÇÃO · MULTAS R$ X".

**Colunas**: NOME DO CLIENTE · VALOR DA PARCELA · TEMPO DE CONTRATO (7/12 meses) · TIPO DE SOLICITAÇÃO · TEM MULTA · VALOR MULTA · STATUS · PAGAMENTO.

**Regra no rodapé**: caixa com **borda azul de 3px à esquerda** e fundo azul 5%: "Multa = 20% do saldo restante do contrato…".

**Memória de cálculo** (janela)
- Selos: tipo · status · pagamento.
- **6 caixinhas**: CNPJ · VALOR DA PARCELA · TEMPO DE CONTRATO · MESES RESTANTES · PARCELAS VENCIDAS · PARCELA DO MÊS.
- **Lista "MEMÓRIA DE CÁLCULO"**: linhas com título + explicação à esquerda e valor mono à direita. A linha final "Total da multa" fica em azul, com fundo azul 12%.
- Rodapé: Excluir · Editar · Copiar memória de cálculo · **Registrar pagamento**.

### 4.7 Configurações
Captura: `*-08`.
- Janela de **480px**: rótulo SISTEMA e título "Configurações".
- Caixa com 2 linhas:
  - avatar (44px) + "NOME DO USUÁRIO";
  - ícone de engrenagem em círculo azul 10% + "VERSÃO DO SISTEMA" e **v3.0.0** em mono 16px.
- Rodapé: **Sair** (vermelho, com ícone) à esquerda e **Fechar** (primário) à direita.

### 4.8 Exportações
- **Imagem** (`Ctrl+P`, captura `*-06`): janela larga.
  - A prévia fica numa caixa tracejada com rolagem, a imagem com sombra.
  - Dica dos atalhos em `kbd`.
  - Rodapé: Fechar · Copiar imagem · **Baixar PNG**.
- **Relatório em texto** (`Ctrl+A`, captura `*-07`): prévia em bloco mono 12px com rolagem, mais os botões Baixar planilha (XLSX) · Fechar · **Copiar relatório**.

### 4.9 Login
Captura: `*-25`.
- **Esquerda**: arte com o logo centralizado sobre um brilho azul. Fundo `#0D2A50` no escuro e `#E8EEFB` no claro (logo escuro).
- **Direita**: cartão de 440px com:
  - rótulo mono "GESTÃO DA CARTEIRA";
  - "Bem-vindo de volta" em 28px;
  - campos de 44px;
  - botão azul em largura total;
  - links azuis 12px.

---

## 5. Responsivo

| Largura | O que muda |
|---|---|
| ≤ 1600px (> 1180) | Rosca da saúde cai para 150px |
| ≤ 1180px | KPIs em 2 colunas; linha 2 do Dashboard e Acordos em 1 coluna (painel do acordo abaixo da lista) |
| ≤ 900px | Título do Dashboard quebra linha (24px) |
| ≤ 860px | Aparecem as **abas Cobranças · Acordos · Cancelamentos** no topo dessas telas; calendário personalizado com 1 mês; totais da Evolução em 2 colunas |
| ≤ 760px | Menu vira gaveta (☰ no topo); tabelas viram **cartões** (rótulo mono à esquerda, valor à direita); barra "ORDENAR:" com botões no lugar dos cabeçalhos; janelas em tela cheia; segmentados em grade |
| ≤ 600px | Calendário vira agenda; resultados de Tentativas em 2 colunas |
| ≤ 560px | O caminho do topo some (ficam ☰ + Conectado + tema + sino) |
| ≤ 520px | KPIs em 1 coluna; gráfico com 260px de altura |
| ≤ 360px | "Conectado" vira só a bolinha |

Capturas do celular: `*-26` a `*-29`.

---

## 6. Movimento e acessibilidade
- **Animações**:
  - janelas aparecem em .18s;
  - barras crescem em .9s;
  - a troca de tema faz transição de cor de .2s;
  - a bolinha do "Conectado" pulsa a cada 2.2s.
- Com "reduzir movimento" ligado no sistema, todas as animações desligam.
- **Foco por teclado**: contorno azul de 2px com 2px de afastamento (`:focus-visible`). Nas abas da ficha, anel interno.
- **Contraste**: no tema claro, as cores de status são versões mais escuras (ex.: ciano `#0B8A8A`), para o texto ser legível sobre o branco.

---

## 7. Por que a versão oficial pode ter ficado diferente
Confira nesta ordem:

1. **Fontes não carregaram**: o texto aparece em Arial ou Courier. A pasta `fonts/` precisa ficar ao lado do `styles.css`, e a CSP não pode bloquear `font-src 'self'`.
2. **`tema.js` ausente ou carregado depois do CSS**: o tema pisca, ou fica sempre escuro.
3. **CSS antigo carregado depois do novo**: regras antigas sobrescrevem as novas. O `styles.css` novo deve ser o último.
4. **Cores fixas no JS**: os selos e gráficos não mudam com o tema. Veja a seção 4 do guia `tema-ideal-sales-v3.md`.
5. **Gráficos SVG com `fill="#…"`**: não acompanham o tema. Use `style="fill:var(--…)"`.
6. **Nomes de classes diferentes na versão oficial**: o CSS não pega o elemento. Troque só o seletor.
7. **Logos**: o claro usa `logo-claro.png` e `logo-icone-claro.png` pelo próprio CSS (`content:url(...)`). Os arquivos precisam estar na mesma pasta do CSS.
8. **CSP sem `img-src data: blob:`**: a seta das listas, o ✓ e a prévia da imagem não aparecem.
9. **Janelas antigas em `<div>`** em vez de `<dialog>`: os avisos ou janelas ficam por trás. Use `<dialog>` com `showModal()`, como na versão de teste.
