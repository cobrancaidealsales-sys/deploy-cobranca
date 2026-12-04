# Ideal Sales · Cobrança: tema v3.0.0 (claro e escuro)

Guia para levar o tema novo à versão oficial do sistema. O CSS completo está na seção 6. A lista de telas e funções para revisitar está no fim.

> **Origem:** é o mesmo CSS que roda na versão de teste (`public/assets/styles.css`). Ele já inclui os temas claro e escuro, Dashboard, Clientes, Cobranças, Acordos, Cancelamentos, janelas, login, topo (Conectado · tema · notificações), Configurações e exportação de imagem.

---

## 1. Como aplicar

1. **Ordem no `<head>`**:
   ```html
   <meta name="color-scheme" content="dark light">
   <script src="assets/tema.js"></script>          <!-- antes do CSS: evita piscar o tema errado -->
   <link rel="stylesheet" href="assets/styles.css">
   ```
   O `tema.js` precisa ser um **arquivo**, não um script inline: a política de segurança (CSP) do sistema não aceita script inline.
2. **O tema vem do `<html>`**: `data-theme="light"` ou `data-theme="dark"`. O `tema.js` grava o atributo na carga com esta ordem:
   1. escolha salva em `localStorage['is-theme']`;
   2. preferência do sistema operacional;
   3. escuro.
3. **Botão de tema**: `#tbTema` alterna o atributo e salva a escolha (código na seção 7). O ícone troca só pelo CSS (`.t-sol` / `.t-lua`).
4. **Fontes locais** em `assets/fonts/`: Inter Variable, Space Grotesk 500/600/700 e JetBrains Mono 500. Os arquivos `.woff2` e as licenças OFL estão no repositório de teste. O Google Fonts fica bloqueado pela CSP, por isso as fontes são locais.
5. **Logos**: o tema claro troca as imagens pelo próprio CSS (`content:url(...)`). Copie estes 4 arquivos para a pasta do CSS:
   - `logo.png` e `logo-icone.png`, versões para o fundo escuro;
   - `logo-claro.png` e `logo-icone-claro.png`, versões para o fundo claro.
6. **CSP**: mantenha `img-src 'self' data: blob:`.
   - `data:` é usado pela seta das listas suspensas e pelo ✓ da lista do título.
   - `blob:` é usado pela prévia da imagem do Dashboard.

---

## 2. Regras da versão oficial (níveis de usuário, acesso e integrações)

O CSS só cuida do **visual**. Ele não decide quem vê o quê. Para manter as regras do sistema oficial:

- **Níveis de usuário e de acesso continuam no back-end e na lógica atual.** Nenhum seletor do CSS depende de perfil ou permissão. Se o sistema oficial usa classes de perfil no `<body>` (ex.: `body.perfil-financeiro`) ou atributos de permissão, elas continuam funcionando, porque o tema não as sobrescreve.
- **Para esconder algo por permissão, use o atributo `hidden`.** O CSS tem `[hidden]{display:none!important}`, então nenhuma regra do tema faz um item escondido reaparecer.
- **Itens bloqueados ou desligados** usam o estilo de `:disabled`, já previsto:
  - menu lateral: `.navitem:disabled`, com opacidade reduzida e o selo "OFF" (`<em>`);
  - botões: `.vc-btn:disabled` e `.md-f .vc-btn:disabled`;
  - listas suspensas: `#app select:disabled`.

  Para um item sem permissão, basta `disabled` no botão; o selo `<em>OFF</em>` é opcional.
- **Não renomeie ids e classes usados pelo JavaScript oficial.** Se a versão oficial usar outros nomes, troque só os seletores deste CSS. Os valores (tokens) continuam valendo.
- **Integrações**:
  - "Conectado" (`#tbConn`) tem 3 estados visuais pelo atributo `data-st`:
    - `on`: verde, "Conectado";
    - `sync`: amarelo, "Conectando…";
    - `off`: vermelho, "Desconectado".

    O JS oficial só precisa trocar `data-st` e o texto conforme o status real da integração com o Ideal Sales. O CSS não verifica nada.
  - "Sincronizar CRM" e os campos de CRM (Contact ID / Opportunity ID) só mudam de cor. A lógica de integração não foi tocada.
- **Notificações** (`#tbNotif` / `#ntPop`): o visual está pronto. Na versão de teste os itens são calculados a partir dos dados da carteira. Na oficial, alimente a lista com as notificações reais, respeitando o nível de acesso de cada usuário (cada item é um `<button data-tone="...">`).
- **Configurações**: a janela mostra nome do usuário, versão (v3.0.0) e Sair. Na oficial, o "Sair" deve chamar o encerramento de sessão já existente. Se houver opções por nível de acesso, use o mesmo bloco `.cfg-l`.

---

## 3. Tokens

Todas as cores do sistema saem destas variáveis. Para ajustar uma cor, mude só o token, nunca a regra.

| Token | Uso | Escuro | Claro |
|---|---|---|---|
| `--is-bg` | fundo da página | `#0A1022` | `#F3F6FC` |
| `--is-pan` / `--is-pan2` | cartões (topo / base) | `#111A33` / `#0D1530` | `#FFFFFF` / `#FFFFFF` |
| `--is-field` | campos, células, cartões internos | `#0F1730` | `#F7F9FE` |
| `--is-line` | bordas | `#24305A` | `#D9E1F0` |
| `--is-grid` / `--is-grid2` | grade decorativa do fundo | `#1E2A4D` / `#141D38` | `#E6ECF7` / `#EEF2FA` |
| `--is-ink` | títulos e valores em destaque | `#FFFFFF` | `#0B1430` |
| `--is-ink2` | texto principal | `#DCE5F7` | `#24304D` |
| `--is-mut` / `--is-mut2` | texto secundário / terciário | `#8FA6D6` / `#6A7FAE` | `#5A6B8F` / `#7F8DAA` |
| `--is-acc` | destaque e ação primária | `#6F9FFF` | `#2F5FD0` |
| `--on-acc` | texto sobre o azul | `#0A1022` | `#FFFFFF` |
| `--is-cy` | ok · pago · ativo | `#4ADEDE` | `#0B8A8A` |
| `--is-bad` | vencido · erro | `#FF6B7A` | `#D33445` |
| `--is-warn` | atenção · ofertado | `#F5C451` | `#A86B00` |
| `--is-org` | atraso de 31 a 90 dias | `#FF9A5C` | `#C2570C` |
| `--is-wa` | WhatsApp · ligar · baixar | `#3DDC97` | `#148A5A` |
| `--is-violet` | e-mail · previsão · não iniciado | `#A28BFF` | `#6A4FD8` |
| `--is-rec` / `--is-rec-hi` | "Recebido" no gráfico Evolução financeira | `#22B07D` / `#5BE3AE` | `#148A5A` / `#3CC08C` |
| `--is-prev` | "Previsto" no gráfico | `#2B3A66` | `#CBD6EE` |
| `--is-backdrop` | fundo atrás das janelas | `rgba(2,6,13,.72)` | `rgba(15,25,50,.35)` |

**Selos de status**: use `data-tone` ou os tokens `--st-*` em vez de cor fixa.

| Tom | Usado em |
|---|---|
| `ok` | Pago · Ativo · Adimplente · Acordo pago · Cancelado (concluído) |
| `info` | Em aberto · Renovação · Não iniciado (cancelamento) |
| `bad` | Vencido · Inadimplente · Churn financeiro · Rejeitado · Cancelamento · Não pago |
| `warn` | Acordo ofertado · Em andamento · Jurídico · Tem multa |
| `neutral` | À vencer · Cancelado (cliente) · Em aberto (pagamento) |
| `violet` | Não iniciado (tipo) · Ouvidoria |
| `green` | Incubadora · Ligar |

---

## 4. O que precisa mudar no JavaScript oficial

O CSS sozinho não troca as cores que o JS escreve direto no HTML. São 4 ajustes:

1. **Cores fixas no JS viram tokens.** Troque cada hexadecimal pelo token correspondente:

   | Hex | Token |
   |---|---|
   | `#4ADEDE` | `var(--is-cy)` |
   | `#6F9FFF` | `var(--is-acc)` |
   | `#FF6B7A` | `var(--is-bad)` |
   | `#8FA6D6` | `var(--is-mut)` |
   | `#F5C451` | `var(--is-warn)` |
   | `#A28BFF` | `var(--is-violet)` |
   | `#3DDC97` | `var(--is-wa)` |
   | `#FF9A5C` | `var(--is-org)` |
   | `#2B3A66` | `var(--is-prev)` |
   | `#DCE5F7` | `var(--is-ink2)` |
   | `#24305A` | `var(--is-line)` |
   | `#0A1229` | `var(--is-track)` |
   | `#1E2A4D` | `var(--is-grid)` |

2. **Transparência**: a função que somava um alfa ao hex (`#FF6B7A` + `14`) passa a usar `color-mix`, que funciona com `var()`:
   ```js
   const alfa = (cor, a) => `color-mix(in srgb,${cor} ${Math.round(Math.min(1, a) * 100)}%,transparent)`;
   ```
3. **Gráficos SVG**: `var()` não funciona nos atributos `fill`, `stroke` e `stop-color`. Passe a cor por `style`:
   ```html
   <!-- antes -->  <rect fill="#2B3A66"/>
   <!-- depois --> <rect style="fill:var(--is-prev)"/>
   ```
4. **Evolução financeira**: as barras de "Recebido" usam o gradiente `var(--is-rec-hi)` → `var(--is-rec)`, e a legenda usa `var(--is-rec)`.

Com isso, a troca de tema atualiza tudo na hora, sem redesenhar nenhuma tela nem gráfico.

---

## 5. Componentes novos (HTML de referência)

**Topo, à direita:**
```html
<div class="tb-acts">
  <button type="button" class="tb-conn" id="tbConn" data-st="sync"><i aria-hidden="true"></i><span>Conectando…</span></button>
  <button type="button" class="tb-ic" id="tbTema" aria-label="Mudar para o tema claro">
    <svg class="ico t-sol"><use href="#i-sol"/></svg><svg class="ico t-lua"><use href="#i-lua"/></svg>
  </button>
  <div class="tb-nt">
    <button type="button" class="tb-ic" id="tbNotif" aria-label="Notificações" aria-haspopup="dialog" aria-expanded="false" aria-controls="ntPop">
      <svg class="ico"><use href="#i-notificacoes"/></svg><b class="tb-badge" id="tbBadge" hidden></b>
    </button>
    <div class="nt-pop" id="ntPop" role="dialog" aria-label="Notificações" hidden></div>
  </div>
</div>
```

**Configurações**, no fim do menu lateral:
```html
<nav class="nav nav--fim" aria-label="Sistema">
  <button type="button" class="navitem" id="abrirConfig" aria-haspopup="dialog"><svg class="ico"><use href="#i-configuracoes"/></svg><span>Configurações</span></button>
</nav>
```

**Atalhos do Dashboard:**
- `Ctrl+A`: exportação do relatório em texto.
- `Ctrl+C`: copia o relatório em texto. Com a prévia da imagem aberta, copia a imagem.
- `Ctrl+P`: prévia da imagem, com "Copiar imagem" e "Baixar PNG".
- `Ctrl+S`: baixa o PNG direto.

A imagem usa a biblioteca `html-to-image` (empacotada em `vendor-imagem.js`).

---

## 6. CSS completo (`styles.css`)

```css
@font-face{font-family:"Space Grotesk";font-style:normal;font-display:swap;font-weight:500;src:url(fonts/space-grotesk-latin-500-normal.woff2) format("woff2")}
@font-face{font-family:"Space Grotesk";font-style:normal;font-display:swap;font-weight:600;src:url(fonts/space-grotesk-latin-600-normal.woff2) format("woff2")}
@font-face{font-family:"Space Grotesk";font-style:normal;font-display:swap;font-weight:700;src:url(fonts/space-grotesk-latin-700-normal.woff2) format("woff2")}
@font-face{font-family:"JetBrains Mono";font-style:normal;font-display:swap;font-weight:500;src:url(fonts/jetbrains-mono-latin-500-normal.woff2) format("woff2")}
@font-face{font-family:"Inter Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(fonts/inter-latin-wght-normal.woff2) format("woff2-variations");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"Inter Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(fonts/inter-latin-ext-wght-normal.woff2) format("woff2-variations");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
:root{--bg:#080f1c;--sidebar:#0a1526;--panel:#0c1b30;--panel2:#101e32;--line:#203047;--muted:#92a3ba;--text:#edf3fa;--blue:#6aafff;--green:#52ce9a;--red:#fa7b84;--amber:#efc16e;--purple:#b3a1ed;--scale:.9}
*{box-sizing:border-box}html{background:var(--bg)}body{margin:0;background:var(--bg);color:var(--text);font:14px "Inter Variable",Inter,"Segoe UI",system-ui,Arial,sans-serif}button,input,select,textarea{font:inherit}button{cursor:pointer}.ico{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:0 0 auto}

.shell{min-height:100vh}
main{margin-left:calc(var(--sb-w) + 28px);padding:29px 34px 29px 20px;min-height:100vh;transition:margin-left .22s ease}.topbar,.row,.header,.toolbar,.panelhead{display:flex;align-items:center;justify-content:space-between;gap:14px}.topbar{color:var(--is-mut);font-size:10px;letter-spacing:1.3px;margin-bottom:23px}.top-actions{display:flex;align-items:center;gap:8px}.iconbtn{width:35px;height:35px;border:1px solid var(--line);border-radius:10px;background:var(--panel2);color:var(--is-mut);display:grid;place-items:center}.screen{display:none}.screen.active{display:block}.header{margin-bottom:22px}h1{font-size:25px;margin:0 0 6px;letter-spacing:-.7px}h2{font-size:15px;margin:0 0 7px}h3{font-size:13px;margin:0}p{color:var(--muted);line-height:1.5;margin:0}button,.input,select,input,textarea{border:1px solid var(--line);border-radius:9px;background:var(--panel2);color:var(--text);padding:9px 11px}button:hover{border-color:var(--blue)}.primary{background:var(--is-acc2);border-color:var(--is-acc2);color:var(--is-ink)}.danger{color:var(--red)}.quiet{background:transparent}.btnrow{display:flex;gap:8px;flex-wrap:wrap}.btnrow button{display:flex;gap:8px;align-items:center}.panel{background:var(--panel);border:1px solid color-mix(in srgb,var(--is-ink) 4%,transparent);border-radius:15px;padding:20px;margin-bottom:17px}.cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:17px}.card small{color:var(--muted);font-size:11px}.card strong{font-size:23px;display:block;margin:12px 0 5px}.accent{width:29px;height:3px;border-radius:9px;background:var(--blue);margin-bottom:13px}.grid2{display:grid;grid-template-columns:.85fr 1.65fr;gap:17px}.meter{height:180px;position:relative;display:grid;place-items:center}.meter svg{width:90%;height:170px}.meter .num{position:absolute;bottom:28px;font-size:38px;font-weight:750}.chart{height:220px;display:flex;align-items:flex-end;gap:8px;padding:18px 8px 0;border-bottom:1px solid var(--line)}.month{height:100%;flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:8px}.barstack{height:160px;width:72%;display:flex;align-items:end;justify-content:center;gap:2px}.barstack i,.barstack b,.barstack u{display:block;width:30%;background:var(--blue);border-radius:3px 3px 0 0;text-decoration:none}.barstack b{background:var(--green)}.barstack u{background:var(--red)}.month span{font-size:9px;color:var(--is-mut)}.legend{display:flex;gap:14px;font-size:10px;color:var(--muted)}.legend i{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:5px}.toolbar{justify-content:flex-start;flex-wrap:wrap;margin-bottom:14px}.search{flex:1;min-width:220px;display:flex;align-items:center;gap:8px;background:var(--panel2);border:1px solid var(--line);border-radius:9px;padding:0 11px}.search input{border:0;background:transparent;padding:10px 0;width:100%;outline:0}.filter{display:grid;gap:5px;color:var(--muted);font-size:9px}.filter select{min-width:125px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:13px 10px;border-bottom:1px solid color-mix(in srgb,var(--is-ink) 4%,transparent);font-size:11px}th{color:var(--muted);font-weight:500;font-size:9px;letter-spacing:.3px}td strong{font-size:12px}.sub{display:block;color:var(--muted);font-size:9px;margin-top:4px}.badge{display:inline-flex;align-items:center;gap:5px;border-radius:7px;padding:5px 8px;background:color-mix(in srgb,var(--is-acc) 9%,transparent);color:var(--is-acc);font-size:9px}.badge.green{background:color-mix(in srgb,var(--is-cy) 9%,transparent);color:var(--is-cy)}.badge.red{background:color-mix(in srgb,var(--is-bad) 9%,transparent);color:var(--is-bad)}.badge.amber{background:color-mix(in srgb,var(--is-warn) 9%,transparent);color:var(--is-warn)}.badge.gray{background:color-mix(in srgb,var(--is-mut) 9%,transparent);color:var(--is-mut)}.action{padding:6px 8px}.notice{padding:12px 14px;background:color-mix(in srgb,var(--is-acc) 5%,transparent);border:1px solid color-mix(in srgb,var(--is-acc) 15%,transparent);border-radius:9px;color:var(--is-ink2);font-size:10px;line-height:1.5}.tabs{display:flex;gap:6px;margin-bottom:14px}.tabs button.active{background:var(--is-acc);color:var(--is-ink);border-color:var(--is-acc)}.kanban{display:grid;grid-template-columns:repeat(4,minmax(180px,1fr));gap:12px;overflow:auto}.column{background:var(--is-field);border:1px solid var(--line);border-radius:13px;padding:12px;min-height:335px}.colhead{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.colhead span{font-size:9px;background:var(--is-line);padding:3px 6px;border-radius:8px}.ticket{background:var(--panel2);border:1px solid color-mix(in srgb,var(--is-ink) 5%,transparent);border-radius:10px;padding:12px;margin-bottom:9px}.ticket strong{font-size:11px}.ticket p{font-size:9px;margin:7px 0}.ticket footer{display:flex;justify-content:space-between;color:var(--is-mut);font-size:9px}.calendar{display:grid;grid-template-columns:repeat(7,1fr);border:1px solid var(--line);border-radius:12px;overflow:hidden}.day{min-height:104px;padding:8px;border-right:1px solid var(--line);border-bottom:1px solid var(--line);font-size:9px;color:var(--muted)}.event{display:block;background:var(--is-acc2);color:#fff;padding:4px 5px;border-radius:5px;margin-top:6px;font-size:8px}.event.red{background:var(--is-bad)}.event.green{background:var(--is-wa)}.statrow{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.mini-stat{background:var(--is-pan2);border:1px solid var(--line);border-radius:11px;padding:14px}.mini-stat strong{display:block;font-size:19px;margin-top:8px}.contact-layout{display:grid;grid-template-columns:1fr 1fr;gap:17px}.donut{width:180px;height:180px;border-radius:50%;background:conic-gradient(var(--green) 0 48%,var(--blue) 48% 78%,var(--amber) 78%);position:relative;margin:15px auto}.donut:after{content:"";position:absolute;inset:42px;border-radius:50%;background:var(--panel)}.bars{display:grid;gap:12px;margin-top:22px}.hbar{display:grid;grid-template-columns:120px 1fr 25px;align-items:center;gap:9px;font-size:10px;color:var(--muted)}.hbar i{height:13px;background:var(--blue);border-radius:4px}.agreement-grid{display:grid;grid-template-columns:1.2fr .8fr;gap:17px}.installments{display:grid;gap:8px}.installment{display:grid;grid-template-columns:1fr 1fr 1fr auto;align-items:center;gap:10px;background:var(--is-pan2);padding:10px;border-radius:9px}.detailstrip{display:grid;grid-template-columns:repeat(5,1fr);gap:12px}.detailstrip div{padding:12px;background:var(--is-pan2);border-radius:9px}.detailstrip small{color:var(--muted);font-size:9px;display:block;margin-bottom:6px}.formgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}.field{display:grid;gap:6px;color:var(--muted);font-size:9px}.field.full{grid-column:1/-1}textarea{min-height:75px}.login-screen{min-height:640px;display:grid;grid-template-columns:1fr 420px;background:var(--is-login-bg);border:1px solid var(--is-line);border-radius:18px;overflow:hidden}.login-art{position:relative;display:grid;place-items:center;overflow:hidden;background:var(--is-login-art)}.login-art:before{content:"";position:absolute;width:360px;height:360px;border-radius:50%;background:var(--is-acc);filter:blur(95px);opacity:.22;transition:.3s}.login-art:hover:before{opacity:.68;transform:scale(1.3)}.login-brand{font-size:35px;font-weight:800;z-index:1}.login-brand span{color:var(--is-acc)}.login-card{padding:80px 48px;background:var(--is-pan);display:flex;flex-direction:column;justify-content:center}.login-card h2{font-size:28px}.login-card .field{margin-top:14px}.login-card button{margin-top:18px}.spinner{width:42px;height:42px;border:3px solid color-mix(in srgb,var(--is-ink) 13%,transparent);border-top-color:var(--is-acc);border-radius:50%;animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
@media(max-width:1100px){.cards{grid-template-columns:repeat(2,1fr)}.grid2,.agreement-grid,.contact-layout{grid-template-columns:1fr}.detailstrip{grid-template-columns:repeat(3,1fr)}}
@media(max-width:760px){main{margin-left:0;padding:16px 13px}.cards,.statrow{grid-template-columns:1fr 1fr}.formgrid{grid-template-columns:1fr}.field.full{grid-column:auto}.detailstrip{grid-template-columns:1fr 1fr}.header{align-items:flex-start;flex-direction:column}.login-screen{grid-template-columns:1fr}.login-art{min-height:180px}.login-card{padding:36px 24px}}

/* ===== Online ===== */
[hidden]{display:none!important}




.btnrow button svg,.tabs button svg{width:16px;height:16px}
.tabs button{display:inline-flex;gap:7px;align-items:center}
.action{display:inline-flex;align-items:center;gap:6px}
.action svg{width:15px;height:15px}
.acts{display:flex;gap:6px;justify-content:flex-start}
tbody tr.clickable{cursor:pointer}tbody tr.clickable:hover td{background:color-mix(in srgb,var(--is-ink) 2%,transparent)}tbody tr.selected td{background:color-mix(in srgb,var(--is-acc) 5%,transparent)}
.empty{padding:28px;text-align:center;color:var(--muted);font-size:12px}
.meter .num{bottom:40px}
.meter small{position:absolute;bottom:16px;color:var(--muted);font-size:10px}
.chart .month{position:relative}
.barstack{position:relative}
.barstack i,.barstack b,.barstack u{min-height:1px}
.month[title]{cursor:help}
.month.current span{color:var(--blue);font-weight:700}
.ticket{cursor:pointer}.ticket:hover{border-color:color-mix(in srgb,var(--is-acc) 33%,transparent)}
.kanban .column{max-height:560px;overflow:auto}
.calhead{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}
.calhead b{font-size:14px;text-transform:capitalize}
.calendar .dow{padding:8px;font-size:9px;color:var(--muted);border-right:1px solid var(--line);border-bottom:1px solid var(--line);background:var(--is-field);letter-spacing:.5px}
.day.out{opacity:.35}.day.today b{color:var(--blue)}
.event{cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.event.amber{background:var(--is-warn)}
.detailstrip{margin-top:6px}
.donut{background:var(--panel2)}
.hbar i{min-width:2px}
.installment small{color:var(--muted)}
.installment .acts button{padding:5px 8px;font-size:10px}
.loading{display:grid;place-items:center;min-height:100vh}
.loading p{margin-top:12px;text-align:center}
/* Login */
.login-page{min-height:100vh;display:grid;grid-template-columns:1fr 440px;background:var(--is-login-bg)}
.login-page .login-art{min-height:100vh}
.login-page .login-art img{width:min(420px,70%);z-index:1;position:relative}
.login-card{padding:60px 48px}
.login-card form{display:grid}
.login-card .muted-link{background:none;border:0;color:var(--blue);padding:0;margin-top:16px;font-size:12px;text-align:left}
.login-card .msg{margin-top:14px;font-size:12px;line-height:1.5}
.msg.err{color:var(--red)}.msg.ok{color:var(--green)}
/* Modal */
.modal-bg{position:fixed;inset:0;background:#02060dcc;display:grid;place-items:center;z-index:200;padding:20px;overflow:auto}
.modal{width:min(640px,100%);border:1px solid var(--is-line);background:var(--is-pan2);border-radius:14px;box-shadow:0 15px 50px var(--is-shadow);max-height:calc(100vh - 40px);display:flex;flex-direction:column}
.modal.wide{width:min(860px,100%)}
.modal>header{padding:15px 18px;border-bottom:1px solid var(--line)}
.modal>header b{font-size:15px}
.modal>section{padding:18px;overflow:auto}
.modal>footer{padding:14px 18px;border-top:1px solid var(--line);display:flex;justify-content:flex-end;gap:8px}
.field{font-size:10px;letter-spacing:.3px}
.field input,.field select,.field textarea{width:100%;font-size:13px}
.field.check{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text)}
.field.check input{width:auto}
.hint{color:var(--muted);font-size:11px;margin-top:8px;line-height:1.5}
.rowlist{display:grid;gap:8px;margin-top:10px}
.rowlist .installment{grid-template-columns:70px 1fr 1fr 1fr auto}
.kv{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}
.kv div{padding:10px;background:var(--is-pan2);border-radius:9px}.kv small{display:block;color:var(--muted);font-size:9px;margin-bottom:5px}
/* Toast */
.toasts{position:fixed;right:18px;bottom:18px;z-index:300;display:grid;gap:8px}
.toast{background:#142944;border:1px solid #38608e;padding:11px 14px;border-radius:10px;color:#cfe3f9;font-size:12px;box-shadow:0 8px 30px var(--is-shadow);max-width:360px}
.toast.err{border-color:#8a3a44;background:#2b1219;color:#ffc4c9}
.toast.ok{border-color:#2d7656;background:#0f2a20;color:#b8f0d6}


@media(max-width:900px){.login-page{grid-template-columns:1fr}.login-page .login-art{min-height:200px}}
@media(max-width:760px){.kv{grid-template-columns:1fr 1fr}.rowlist .installment{grid-template-columns:1fr 1fr}}

input[type=month],input[type=date]{color-scheme:var(--is-scheme)}
.field button{font-size:13px;display:flex;gap:8px;align-items:center;justify-content:center}
.badge{white-space:nowrap}

/* ===== Menu lateral (modelo IdealPro, nas cores do sistema) ===== */
:root{--sb-w:290px;--sb-w-collapsed:76px;--sb-bg:#0c1b30;--sb-soft:#101e32;--sb-border:#203047;--sb-text:#c3cfdd;--sb-strong:#edf3fa;--sb-muted:#7d8ea6;--sb-hover:#ffffff0a;--sb-active:#6aafff1f;--sb-accent:#6aafff}
body.sb-collapsed{--sb-w:var(--sb-w-collapsed)}
.sidebar{position:fixed;top:14px;left:14px;bottom:14px;width:var(--sb-w);display:flex;flex-direction:column;background:var(--sb-bg);border:1px solid var(--sb-border);border-radius:22px;padding:22px 18px 18px;z-index:40;transition:width .22s ease,transform .22s ease}
.sidebar button{font-family:inherit}
.sidebar__head{display:flex;align-items:center;justify-content:space-between;padding:0 8px;gap:8px}
.brand{display:flex;align-items:center;min-width:0;overflow:hidden;border-radius:8px}
.brand__logo{display:block;height:38px;width:170px;object-fit:contain;object-position:left center}
.icon-btn{display:grid;place-items:center;width:34px;height:34px;border:0;border-radius:10px;background:transparent;color:var(--sb-text);cursor:pointer;flex-shrink:0;padding:0}
.icon-btn:hover{background:var(--sb-hover);color:var(--sb-strong)}
.icon-btn svg{width:22px;height:22px}
.nav{margin-top:26px;display:flex;flex-direction:column;gap:2px}
.navitem{display:flex;align-items:center;gap:14px;padding:11px 10px;border:0;border-radius:12px;background:transparent;color:var(--sb-text);font-size:15px;font-weight:600;white-space:nowrap;text-align:left;cursor:pointer;width:100%}
.navitem:hover{background:var(--sb-hover);color:var(--sb-strong);border-color:transparent}
.navitem.active{background:var(--sb-active);color:var(--sb-strong)}
.navitem.active svg{color:var(--sb-accent)}
.navitem svg{width:21px;height:21px;flex-shrink:0}
.navitem span{overflow:hidden;text-overflow:ellipsis}
.navitem em{margin-left:auto;font-size:9px;font-style:normal;font-weight:600;background:var(--is-line);color:var(--sb-muted);padding:3px 6px;border-radius:5px}
.navitem:disabled{opacity:.45;cursor:not-allowed}
.navitem:disabled:hover{background:transparent;color:var(--sb-text)}
.user{margin-top:auto;display:flex;align-items:center;gap:14px;padding:10px;border-radius:14px;color:var(--sb-strong)}
.user__avatar{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--is-acc2);color:var(--is-ink);font-size:15px;font-weight:700;flex-shrink:0}
.user__info{display:flex;flex-direction:column;min-width:0;flex:1}
.user__name{font-size:14.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.user__role{font-size:12.5px;color:var(--sb-muted);margin-top:1px}
.user__logout svg{width:19px;height:19px}
/* recolhido */
body.sb-collapsed .sidebar{padding-inline:12px}
body.sb-collapsed .navitem span,body.sb-collapsed .navitem em,body.sb-collapsed .user__info,body.sb-collapsed .user__logout{display:none}
body.sb-collapsed .sidebar__head{flex-direction:column;gap:14px;padding:0}
.brand__icon{display:none;width:32px;height:32px}
body.sb-collapsed .brand__logo{display:none}body.sb-collapsed .brand__icon{display:block}
body.sb-collapsed .nav{margin-top:22px}
body.sb-collapsed .navitem{justify-content:center;padding-inline:0}
body.sb-collapsed .user{justify-content:center;padding-inline:0;margin-top:auto}
.sidebar :is(a,button):focus-visible{outline:2px solid var(--sb-accent);outline-offset:2px}
.crumbs{display:flex;align-items:center;gap:10px}
.menu-btn{display:none;color:var(--is-mut)}
.sidebar-overlay{position:fixed;inset:0;background:#02060dbb;z-index:35}
@media(max-width:760px){
  .sidebar{top:0;left:0;bottom:0;width:min(86vw,290px);border-radius:0 22px 22px 0;transform:translateX(-105%)}
  body.sb-open .sidebar{transform:none}
  body.sb-collapsed .sidebar{width:min(86vw,290px);padding-inline:18px}
  body.sb-collapsed .user__info{display:flex}body.sb-collapsed .user__logout{display:grid}body.sb-collapsed .navitem span{display:inline}body.sb-collapsed .navitem em{display:inline}
  body.sb-collapsed .sidebar__head{flex-direction:row;padding:0 8px}
  body.sb-collapsed .brand__logo{display:block}body.sb-collapsed .brand__icon{display:none}
  body.sb-collapsed .navitem{justify-content:flex-start;padding-inline:10px}
  #toggleSidebar,  .menu-btn{display:grid}
}
@media(prefers-reduced-motion:reduce){.sidebar,main{transition:none}}
@media(max-width:480px){.cards,.statrow{grid-template-columns:1fr}}

/* ===== Dashboard: título com lista suspensa + exportação ===== */
.dash-switch{position:relative;display:inline-block}
.dash-title{display:flex;align-items:center;gap:10px;background:none;border:0;padding:4px 8px 4px 0;margin:-4px 0 0;color:inherit;cursor:pointer;border-radius:10px;text-align:left}
.dash-title:hover{border-color:transparent}
.dash-title h1{margin:0 0 2px}
.dash-chevron{width:20px;height:20px;color:var(--muted);transition:transform .2s;flex-shrink:0}
.dash-title:hover .dash-chevron{color:var(--text)}
.dash-title[aria-expanded="true"] .dash-chevron{transform:rotate(180deg)}
.dash-title:focus-visible{outline:2px solid var(--blue);outline-offset:3px}
.dash-switch+p{margin-top:4px}
.dash-menu{position:absolute;left:0;top:calc(100% + 6px);z-index:60;min-width:300px;margin:0;padding:6px;list-style:none;background:var(--is-pan);border:1px solid var(--is-line);border-radius:14px;box-shadow:0 12px 28px var(--is-shadow)}
.dash-menu button{width:100%;display:block;text-align:left;border:0;border-radius:9px;background:transparent;padding:10px 12px;font-size:14px;color:var(--is-ink2)}
.dash-menu button:hover,.dash-menu button:focus-visible{background:color-mix(in srgb,var(--is-ink) 4%,transparent);color:var(--is-ink);outline:0}
.dash-menu button[aria-selected="true"]{background:color-mix(in srgb,var(--is-acc) 12%,transparent);color:var(--is-ink);font-weight:600}
.export-pre{margin:0;background:var(--is-field);border:1px solid var(--line);border-radius:10px;padding:16px;max-height:52vh;overflow:auto;font:12px/1.65 ui-monospace,"Cascadia Mono",Consolas,monospace;white-space:pre;color:var(--is-ink2)}
kbd{display:inline-block;padding:1px 6px;border:1px solid var(--is-line);border-bottom-width:2px;border-radius:5px;background:var(--is-field);color:var(--is-ink2);font:11px ui-monospace,Consolas,monospace}
@media(prefers-reduced-motion:reduce){.dash-chevron{transition:none}}

/* =====================================================================
   TEMA 03A · Grid escuro (tokens is-*) — aplicado ao sistema inteiro
   ===================================================================== */
:root{
  --is-bg:#0A1022;--is-pan:#111A33;--is-pan2:#0D1530;--is-line:#24305A;--is-grid:#1E2A4D;--is-grid2:#141D38;--is-mark:#4F6FB8;
  --is-ink:#FFFFFF;--is-ink2:#DCE5F7;--is-mut:#8FA6D6;--is-acc:#6F9FFF;--is-cy:#4ADEDE;--is-warn:#F5C451;--is-org:#FF9A5C;--is-bad:#FF6B7A;--is-prev:#2B3A66;
  --is-disp:'Space Grotesk',"Inter Variable",Inter,sans-serif;--is-text:"Inter Variable",Inter,system-ui,sans-serif;--is-mono:'JetBrains Mono','Courier New',monospace;
  /* tokens antigos do sistema apontando para o tema novo */
  --bg:var(--is-bg);--panel:var(--is-pan);--panel2:var(--is-pan2);--line:var(--is-line);--muted:var(--is-mut);--text:var(--is-ink2);
  --blue:var(--is-acc);--green:var(--is-cy);--red:var(--is-bad);--amber:var(--is-warn);--purple:#A28BFF;
  /* menu lateral: mesmas medidas, cores do tema */
  --sb-bg:color-mix(in srgb,var(--is-bg) 82%,transparent);--sb-soft:var(--is-pan2);--sb-border:var(--is-line);--sb-text:var(--is-mut);--sb-strong:var(--is-ink);--sb-muted:#6F86B8;--sb-hover:color-mix(in srgb,var(--is-acc) 6%,transparent);--sb-active:color-mix(in srgb,var(--is-acc) 10%,transparent);--sb-accent:var(--is-acc);
}
html{background:var(--is-bg);color-scheme:var(--is-scheme)}
.is-bg{background:var(--is-bg);color:var(--is-ink2);font-family:var(--is-text);position:relative}
.is-bg::before,.is-bg::after{content:"";position:fixed;inset:0;pointer-events:none;z-index:0}
.is-bg::before{background:radial-gradient(700px 420px at 100% 0%,color-mix(in srgb,var(--is-acc) 20%,transparent),transparent 70%),radial-gradient(600px 380px at 15% 100%,color-mix(in srgb,var(--is-acc2) 16%,transparent),transparent 70%)}
.is-bg::after{background-image:linear-gradient(var(--is-grid) 1px,transparent 1px),linear-gradient(90deg,var(--is-grid) 1px,transparent 1px),linear-gradient(var(--is-grid2) 1px,transparent 1px),linear-gradient(90deg,var(--is-grid2) 1px,transparent 1px);background-size:100px 100px,100px 100px,20px 20px,20px 20px;-webkit-mask-image:radial-gradient(ellipse 80% 80% at 80% 10%,#000 20%,transparent 85%);mask-image:radial-gradient(ellipse 80% 80% at 80% 10%,#000 20%,transparent 85%);opacity:.75}
.is-bg>#app,.is-bg>#login,.is-bg>#boot{position:relative;z-index:1}
h1{font:700 clamp(26px,2.8vw,34px)/1.05 var(--is-disp);letter-spacing:-.02em;color:var(--is-ink)}
h2{font-family:var(--is-disp);font-weight:600;color:var(--is-ink)}
.topbar{font-family:var(--is-mono);color:var(--is-mut)}
/* cards: raio 10px, borda do tema e marcas "+" nos cantos de cima */
.is-card,.panel{position:relative;background:linear-gradient(180deg,color-mix(in srgb,var(--is-pan) 95%,transparent),color-mix(in srgb,var(--is-pan2) 95%,transparent));border:1px solid var(--is-line);border-radius:10px;padding:20px}
.is-card::before,.panel::before{content:"";position:absolute;inset:6px;pointer-events:none;opacity:.8;background:linear-gradient(var(--is-mark),var(--is-mark)) 0 4px/9px 1px no-repeat,linear-gradient(var(--is-mark),var(--is-mark)) 4px 0/1px 9px no-repeat,linear-gradient(var(--is-mark),var(--is-mark)) 100% 4px/9px 1px no-repeat,linear-gradient(var(--is-mark),var(--is-mark)) calc(100% - 4px) 0/1px 9px no-repeat}
.mini-stat,.column,.ticket,.installment,.detailstrip div,.kv div{border-color:var(--is-line)}
.modal{background:var(--is-pan2);border-color:var(--is-line);border-radius:12px}
.primary{background:var(--is-acc2);border-color:var(--is-acc2)}
.is-mono{font-family:var(--is-mono);font-size:10.5px;letter-spacing:.06em;color:var(--is-mut)}
.is-chip{font:500 11px var(--is-mono);border-radius:5px;padding:3px 7px;white-space:nowrap;border:1px solid}
.is-chip--up{color:var(--is-cy);background:color-mix(in srgb,var(--is-cy) 8%,transparent);border-color:color-mix(in srgb,var(--is-cy) 30%,transparent)}
.is-chip--dn{color:var(--is-bad);background:color-mix(in srgb,var(--is-bad) 8%,transparent);border-color:color-mix(in srgb,var(--is-bad) 35%,transparent)}
.is-chip--nt{color:var(--is-acc);background:color-mix(in srgb,var(--is-acc) 8%,transparent);border-color:color-mix(in srgb,var(--is-acc) 35%,transparent)}
.is-chip--warn{color:var(--is-warn);background:color-mix(in srgb,var(--is-warn) 8%,transparent);border-color:color-mix(in srgb,var(--is-warn) 35%,transparent)}
/* menu lateral: só cores */
.sidebar{backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.navitem{font-weight:500;border:1px solid transparent}
.navitem.active{border-color:color-mix(in srgb,var(--is-acc) 35%,transparent)}
:is(button,a,[tabindex]):focus-visible{outline:2px solid var(--is-acc);outline-offset:2px}

/* =====================================================================
   DASHBOARD · Visão da carteira
   ===================================================================== */
.vc{font-size:15px}
.vc-top{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:22px}
.vc-crumb{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.vc-live{display:inline-flex;align-items:center;gap:7px;color:var(--is-cy)}
.vc-live i{width:7px;height:7px;border-radius:50%;background:var(--is-cy);box-shadow:0 0 0 0 color-mix(in srgb,var(--is-cy) 60%,transparent);animation:vcPulse 2s infinite}
@keyframes vcPulse{70%{box-shadow:0 0 0 8px color-mix(in srgb,var(--is-cy) 0%,transparent)}100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--is-cy) 0%,transparent)}}
.vc .dash-title h1{margin:0}
.vc-actions{position:relative;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.vc-per{display:flex;gap:4px;padding:4px;border-radius:9px;background:color-mix(in srgb,var(--is-pan2) 80%,transparent);border:1px solid var(--is-line)}
.vc-per button{border:0;background:transparent;color:var(--is-mut);font:500 12px var(--is-mono);letter-spacing:.04em;height:36px;padding:0 14px;border-radius:6px;cursor:pointer;white-space:nowrap}
.vc-per button:hover{color:var(--is-ink)}
.vc-per button.on{background:var(--is-acc);color:var(--on-acc)}
.vc-btn{display:inline-flex;align-items:center;gap:8px;height:44px;padding:0 14px;border-radius:9px;background:color-mix(in srgb,var(--is-pan2) 80%,transparent);border:1px solid var(--is-line);color:var(--is-ink2);font:500 12px var(--is-mono);letter-spacing:.04em;text-transform:uppercase}
.vc-btn svg{width:16px;height:16px}
.vc-btn.primary{background:var(--is-acc);border-color:var(--is-acc);color:var(--on-acc)}
.vc-icon{display:grid;place-items:center;width:30px;height:30px;padding:0;border-radius:7px;background:transparent;border:1px solid var(--is-line);color:var(--is-ink2)}
.vc-icon svg{width:16px;height:16px}
/* calendário do período personalizado */
.vc-cal{position:absolute;right:0;top:calc(100% + 8px);z-index:70;background:color-mix(in srgb,var(--is-bg) 98%,transparent);border:1px solid var(--is-acc);border-radius:10px;padding:14px;box-shadow:0 0 30px color-mix(in srgb,var(--is-acc) 22%,transparent),0 18px 40px var(--is-shadow);width:min(600px,92vw)}
.cal-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.cal-ms{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.cal-t{font:600 14px var(--is-disp);color:var(--is-ink);text-align:center;margin-bottom:8px}
.cal-g{display:grid;grid-template-columns:repeat(7,1fr);gap:2px}
.cal-dow{font:500 10px var(--is-mono);color:var(--is-mut2);text-align:center;padding:4px 0}
.cal-d{height:34px;padding:0;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--is-ink2);font:500 12px var(--is-mono);cursor:pointer}
.cal-d:hover{border-color:var(--is-acc)}
.cal-d.hoje{color:var(--is-cy)}
.cal-d.in{background:color-mix(in srgb,var(--is-acc) 14%,transparent);border-radius:0}
.cal-d.ini,.cal-d.fim{background:var(--is-acc);color:var(--on-acc);border-radius:6px}
.cal-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;padding-top:12px;border-top:1px dashed var(--is-line);flex-wrap:wrap}
.cal-foot button:disabled{opacity:.45;cursor:not-allowed}
/* KPIs */
.vc-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:14px}
.vc-k{display:flex;flex-direction:column;gap:8px;overflow:hidden}
.vc-k[data-go]{cursor:pointer;transition:border-color .15s}
.vc-k[data-go]:hover{border-color:color-mix(in srgb,var(--is-acc) 55%,transparent)}
.vc-k .h{display:flex;align-items:center;justify-content:space-between;gap:8px}
.vc-k .t{font-weight:500;color:var(--is-ink2);font-size:14px}
.vc-k .v{font:700 clamp(24px,2.2vw,30px)/1.1 var(--is-disp);color:var(--is-ink);letter-spacing:-.02em;white-space:nowrap;font-variant-numeric:tabular-nums}
.vc-k .f{font-size:12.5px;color:var(--is-mut)}
.vc-sp{width:100%;height:38px;display:block;margin-top:2px}
/* linha do meio */
.vc-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:14px;margin-bottom:14px}
.vc .ch{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:18px}
.vc .ch h2{margin:4px 0 0;font:600 18px/1.2 var(--is-disp)}
.vc .ch p{margin:3px 0 0;color:var(--is-mut);font-size:13.5px}
.vc-health{display:flex;align-items:center;gap:26px;flex-wrap:wrap}
.vc-donut{position:relative;width:176px;height:176px;flex:none}
.vc-donut svg{width:100%;height:100%;transform:rotate(-90deg);filter:drop-shadow(0 0 10px color-mix(in srgb,var(--is-cy) 25%,transparent))}
.vc-donut .c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.vc-donut b{font:700 32px var(--is-disp);color:var(--is-ink);letter-spacing:-.02em}
.vc-leg{flex:1 1 210px;display:flex;flex-direction:column;gap:10px}
.vc-leg div{display:grid;grid-template-columns:12px minmax(0,1fr) auto auto;gap:8px;align-items:center;font-size:14px}
.vc-leg i{width:8px;height:8px;border-radius:2px}
.vc-leg .n,.vc-leg .p{font-family:var(--is-mono);font-size:12.5px;text-align:right;font-variant-numeric:tabular-nums}
.vc-leg .n{color:var(--is-mut)}.vc-leg .p{color:var(--is-ink);width:40px}
.vc-leg .tot-line{border-top:1px dashed var(--is-line);padding-top:10px}.vc-leg .tot-line span:nth-child(2){color:var(--is-mut)}
.vc-rec{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}
.vc-rec b{font:700 clamp(42px,4.6vw,56px)/1 var(--is-disp);color:var(--is-ink);letter-spacing:-.03em;white-space:nowrap;font-variant-numeric:tabular-nums}
.vc-rec span{color:var(--is-mut);white-space:nowrap}
.vc-bar{position:relative;display:flex;height:14px;border-radius:3px;overflow:hidden;background:var(--is-track);margin:22px 0 6px;gap:2px;border:1px solid var(--is-line)}
.vc-bar i{display:block;height:100%;transition:width .9s ease}
.vc-bar .meta{position:absolute;top:-4px;bottom:-4px;width:1px;background:var(--is-ink);opacity:.7}
.vc-ticks{position:relative;height:18px}
.vc-ticks span{position:absolute;transform:translateX(-50%);white-space:nowrap}
.vc-ticks .g{color:var(--is-acc)}
.vc-parts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:12px}
.vc-parts div{background:color-mix(in srgb,var(--is-bg) 60%,transparent);border:1px solid var(--is-line);border-radius:8px;padding:11px 13px}
.vc-parts small{display:flex;align-items:center;gap:7px}
.vc-parts small i{width:8px;height:8px;border-radius:2px}
.vc-parts strong{display:block;font:600 18px var(--is-disp);color:var(--is-ink);margin-top:5px;white-space:nowrap;font-variant-numeric:tabular-nums}
.vc-parts em{font-style:normal;font-size:12px;color:var(--is-mut)}
.vc-empty{display:flex;flex-direction:column;gap:6px;padding:20px 0}.vc-empty b{font:700 44px var(--is-disp);color:var(--is-ink)}.vc-empty span{color:var(--is-mut)}
/* evolução anual */
.vc-tot{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:8px}
.vc-tot div{border-left:2px solid var(--is-line);padding-left:12px}
.vc-tot strong{display:block;font:600 20px var(--is-disp);color:var(--is-ink);white-space:nowrap;font-variant-numeric:tabular-nums;margin-top:2px}
.vc-lg{display:flex;gap:16px;flex-wrap:wrap}.vc-lg span{display:flex;align-items:center;gap:7px}.vc-lg i{width:10px;height:10px;border-radius:2px}
.vc-fig{position:relative;height:320px;margin-top:12px}
.vc-fig svg{position:absolute;inset:0;width:100%;height:100%}
.vc-tip{position:absolute;pointer-events:none;background:color-mix(in srgb,var(--is-bg) 96%,transparent);border:1px solid var(--is-acc);border-radius:6px;padding:9px 12px;font-size:12.5px;line-height:1.6;white-space:nowrap;opacity:0;transition:opacity .12s;box-shadow:0 0 24px color-mix(in srgb,var(--is-acc) 25%,transparent);color:var(--is-ink2)}
.vc-tip b{font-family:var(--is-mono);font-weight:500;font-size:11px;color:var(--is-acc);letter-spacing:.06em;text-transform:uppercase}
.vc-note{margin:14px 0 0;text-transform:uppercase}
/* estados */
.vc-sk{height:16px;border-radius:5px;background:var(--is-grid);animation:vcSk 1.4s ease-in-out infinite}
.vc-sk.big{height:32px;width:75%}
@keyframes vcSk{50%{opacity:.45}}
.vc-state{display:flex;flex-direction:column;align-items:flex-start;gap:10px;padding:28px}
.vc-state p{color:var(--is-mut)}
/* responsivo */
@media(max-width:1180px){.vc-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.vc-row{grid-template-columns:minmax(0,1fr)}}
@media(max-width:860px){.vc-tot{grid-template-columns:repeat(2,minmax(0,1fr))}.cal-ms{grid-template-columns:1fr}.cal-ms .cal-m+.cal-m{display:none}.vc-cal{right:auto;left:0;width:min(340px,92vw)}}
@media(max-width:520px){.vc-kpis,.vc-parts{grid-template-columns:minmax(0,1fr)}.vc-donut{width:150px;height:150px}.vc-fig{height:260px}.vc-per button{padding:0 9px;font-size:11px}.vc-ticks span:last-child{display:none}}
@media(prefers-reduced-motion:reduce){.vc-bar i{transition:none}.vc-live i,.vc-sk{animation:none}}

/* correções: título com lista suspensa e legenda da saúde */
.dash-switch{max-width:100%}
.dash-title{display:inline-flex;max-width:100%}
.dash-title h1{white-space:nowrap}
.vc-leg div{font-size:13.5px;gap:8px}
.vc-leg div>span:nth-child(2){white-space:nowrap}
.vc-leg .p{width:36px}
.vc-health{gap:22px}
@media(max-width:900px){.dash-title{display:inline;text-align:left}.dash-title h1{display:inline;white-space:normal;font-size:24px}.dash-title .dash-chevron{display:inline-block;vertical-align:middle;margin-left:6px}}
/* quando a saúde divide a linha com o recebimento, a rosca encolhe para a legenda caber */
@media(min-width:1181px) and (max-width:1600px){.vc-donut{width:150px;height:150px}.vc-donut b{font-size:28px}.vc-health{gap:20px}}
@media(max-width:520px){.vc .ch{flex-direction:column}.vc-leg div>span:nth-child(2){white-space:normal}}

/* =====================================================================
   DASHBOARD · Tentativas de contato (03A)
   ===================================================================== */
.tc-live-wrap{display:inline-flex;align-items:center;gap:10px}
.tc-k .t{display:flex;align-items:center;gap:9px;font-weight:600;color:var(--is-ink);font-size:14px;letter-spacing:.04em}
.tc-ic{width:30px;height:30px;border-radius:7px;display:grid;place-items:center;border:1px solid;flex:none}
.tc-vrow{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.tc-vrow .v{font:700 clamp(26px,2.4vw,32px)/1.1 var(--is-disp);color:var(--is-ink);letter-spacing:-.02em;white-space:nowrap;font-variant-numeric:tabular-nums}
.tc-vrow span:not(.v){color:var(--is-mut);font-size:13px}
.tc-k .vc-sp{height:36px}
.tc-kf{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;border-top:1px dashed var(--is-line);padding-top:10px}
.tc-kf b{display:block;font:600 15px var(--is-disp);color:var(--is-ink);font-variant-numeric:tabular-nums;white-space:nowrap}
.tc-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:14px;margin-bottom:14px}
.tc-mix{display:flex;align-items:center;gap:26px;flex-wrap:wrap}
.tc-donut svg{filter:drop-shadow(0 0 10px color-mix(in srgb,var(--is-acc) 25%,transparent))}
.tc-leg{flex:1 1 200px;display:flex;flex-direction:column;gap:14px}
.tc-leg .li{display:flex;flex-direction:column;gap:6px}
.tc-leg .a{display:flex;align-items:center;gap:9px;font-size:14px}
.tc-leg .a i{width:8px;height:8px;border-radius:2px;flex:none}
.tc-leg .a b{margin-left:auto;font:600 16px var(--is-disp);color:var(--is-ink);font-variant-numeric:tabular-nums;white-space:nowrap}
.tc-leg .a .n{font-family:var(--is-mono);font-size:12px;color:var(--is-mut);width:38px;text-align:right;font-variant-numeric:tabular-nums}
.track{height:6px;background:var(--is-track);border:1px solid var(--is-line);border-radius:3px;overflow:hidden}
.track i{display:block;height:100%;width:0;transition:width .9s ease}
.tc-best{margin-top:18px;border:1px dashed var(--is-line);border-radius:8px;padding:10px 12px;font-size:13.5px;color:var(--is-mut);line-height:1.5}
.tc-best b{color:var(--is-ink);font-weight:600}
.tc-res{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:16px}
.tc-r{background:color-mix(in srgb,var(--is-bg) 60%,transparent);border:1px solid var(--is-line);border-top:2px solid var(--c);border-radius:8px;padding:12px 13px;display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;color:inherit;cursor:pointer;font:inherit}
.tc-r:hover,.tc-r.on{border-color:var(--c);background:color-mix(in srgb,var(--is-bg) 85%,transparent)}
.tc-r strong{font:700 24px var(--is-disp);color:var(--is-ink);font-variant-numeric:tabular-nums}
.tc-r em{font-style:normal;font-size:12.5px;color:var(--is-mut)}
.tc-r .tl{font-size:13px;color:var(--is-ink2);font-weight:500}
.tc-stack{display:flex;height:12px;border-radius:3px;overflow:hidden;gap:2px;border:1px solid var(--is-line);margin-bottom:18px;background:var(--is-track)}
.tc-stack i{display:block;height:100%;transition:width .9s ease}
.tc-tbl{overflow-x:auto}
.tc-mx{width:100%;border-collapse:separate;border-spacing:4px;font-size:13px}
.tc-mx th{font:500 10.5px var(--is-mono);letter-spacing:.06em;color:var(--is-mut);text-align:right;padding:4px 8px;white-space:nowrap;border:0}
.tc-mx th:first-child{text-align:left;padding-left:0}
.tc-mx td{padding:0;border:0}
.tc-mx td:first-child{text-align:left;font-size:13.5px;color:var(--is-ink2);padding-right:6px;white-space:nowrap}
.tc-mx td button{width:100%;text-align:right;padding:7px 9px;border:1px solid transparent;border-radius:5px;font:500 12.5px var(--is-mono);color:var(--is-ink);white-space:nowrap;cursor:pointer;font-variant-numeric:tabular-nums}
.tc-mx td button:hover,.tc-mx td button.on{border-color:color-mix(in srgb,var(--is-ink) 55%,transparent)}
.tc-mx td small{color:var(--is-mut);margin-left:6px;font-size:11px}
.tc-logh{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.tc-logh h2{margin:4px 0 0;font:600 18px/1.2 var(--is-disp)}
.tc-filters{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
.tc-search{flex:1 1 220px;max-width:320px;position:relative;display:block}
.tc-search input{width:100%;min-height:40px;font:16px var(--is-text);color:var(--is-ink);background:color-mix(in srgb,var(--is-bg) 70%,transparent);border:1px solid var(--is-line);border-radius:8px;padding:8px 12px 8px 36px}
.tc-search input::placeholder{color:var(--is-mut2,var(--is-mut2))}
.tc-search svg{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--is-mut)}
.tc-seg{flex-wrap:wrap}
.tc-seg button{display:flex;align-items:center;gap:7px}
.tc-seg button i{width:7px;height:7px;border-radius:2px}
#tcRes{min-height:40px;font:500 12px var(--is-mono);letter-spacing:.04em;color:var(--is-ink2);background:color-mix(in srgb,var(--is-bg) 70%,transparent);border:1px solid var(--is-line);border-radius:8px;padding:0 12px}
.tc-filters .vc-btn{height:40px}
table.tc-log{width:100%;border-collapse:collapse;font-size:14px}
.tc-log th{font:500 10.5px var(--is-mono);letter-spacing:.06em;color:var(--is-mut);text-align:left;padding:10px 12px;border-bottom:1px solid var(--is-line);white-space:nowrap}
.tc-log td{padding:12px;border-bottom:1px solid color-mix(in srgb,var(--is-line) 60%,transparent);vertical-align:middle;font-size:14px}
.tc-log tbody tr[data-tid]{cursor:pointer}
.tc-log tbody tr[data-tid]:hover td{background:color-mix(in srgb,var(--is-acc) 4%,transparent)}
.tc-log .hr{font-family:var(--is-mono);font-size:12.5px;color:var(--is-acc);white-space:nowrap;font-variant-numeric:tabular-nums}
.tc-log .cli a{color:var(--is-ink);font-weight:500;text-decoration:none}
.tc-log .cli a:hover{text-decoration:underline;text-underline-offset:3px}
.tc-log .op{color:var(--is-mut);white-space:nowrap}
.tc-log .nt2{color:var(--is-mut);font-size:13.5px}
.tc-log .val{font-family:var(--is-mono);font-size:12.5px;color:var(--is-cy);white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums}
.tc-log .empty{padding:28px;text-align:center;color:var(--is-mut)}
.tc-cn{display:inline-flex;align-items:center;gap:7px;font:500 11px var(--is-mono);letter-spacing:.04em;white-space:nowrap}
.tc-cn i{width:7px;height:7px;border-radius:50%}
.tc-rs{font:500 11px var(--is-mono);letter-spacing:.03em;border-radius:5px;padding:3px 8px;white-space:nowrap;border:1px solid}
.tc-more{display:flex;justify-content:center;margin-top:14px}
@media(max-width:1180px){.tc-row{grid-template-columns:minmax(0,1fr)}}
@media(max-width:600px){
  .tc-res{grid-template-columns:repeat(2,minmax(0,1fr))}
  .tc-donut{width:150px;height:150px}
  .tc-search{max-width:none}
  .tc-log thead{display:none}
  .tc-log tr{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 10px;padding:12px 0;border-bottom:1px solid color-mix(in srgb,var(--is-line) 60%,transparent)}
  .tc-log td{border:0;padding:0}
  .tc-log td.hr{grid-row:1}.tc-log td.cli{grid-column:2}.tc-log td.cnl{grid-column:3;justify-self:end}
  .tc-log td.op,.tc-log td.nt2{grid-column:1/-1}.tc-log td.rsl{grid-column:1/3}.tc-log td.val{grid-column:3}
  .tc-log td:empty{display:none}
  .tc-log td.empty{grid-column:1/-1}
}
@media(max-width:420px){.tc .vc-kpis{grid-template-columns:minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){.track i,.tc-stack i{transition:none}}
.tc-mx abbr{text-decoration:none;cursor:help}

/* =====================================================================
   BARRA DE ROLAGEM · padrão do sistema
   ===================================================================== */
:root{--sb-thumb:#2A3A6A;--sb-thumb-hover:#6F9FFF;--sb-track:transparent;--sb-track-panel:color-mix(in srgb,var(--is-bg) 50%,transparent);--sb-size:10px}
*{scrollbar-width:thin;scrollbar-color:var(--sb-thumb) var(--sb-track)}
*:hover{scrollbar-color:var(--sb-thumb-h2) var(--sb-track)}
::-webkit-scrollbar{width:var(--sb-size);height:var(--sb-size)}
::-webkit-scrollbar-track{background:var(--sb-track)}
::-webkit-scrollbar-thumb{background:var(--sb-thumb);border-radius:8px;border:2px solid transparent;background-clip:padding-box}
::-webkit-scrollbar-thumb:hover{background:var(--sb-thumb-hover);border:2px solid transparent;background-clip:padding-box}
::-webkit-scrollbar-corner{background:transparent}
::-webkit-scrollbar-button{display:none;width:0;height:0}
.modal-body::-webkit-scrollbar-track,.modal>section::-webkit-scrollbar-track{background:var(--sb-track-panel);border-left:1px solid var(--is-line)}
aside::-webkit-scrollbar{width:6px}
body.dlg-aberto{overflow:hidden}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* =====================================================================
   CLIENTES · lista
   ===================================================================== */
.cl-live i{animation:none}
.cl-selo{display:inline-flex;align-items:center;font:500 11px var(--is-mono);letter-spacing:.03em;border-radius:5px;padding:3px 8px;white-space:nowrap;border:1px solid}
.cl-tags{display:flex;flex-wrap:wrap;gap:6px}
.cl-sel{min-height:40px;font:500 12px var(--is-mono);letter-spacing:.04em;color:var(--is-ink2);background:color-mix(in srgb,var(--is-bg) 70%,transparent);border:1px solid var(--is-line);border-radius:8px;padding:0 12px}
.cl-filters .tc-search{max-width:420px}
.cl-sortbar{display:none}
table.cl-tbl{width:100%;border-collapse:collapse;font-size:14px}
.cl-tbl th{padding:0;border-bottom:1px solid var(--is-line);text-align:left;white-space:nowrap}
.cl-tbl th button{display:inline-flex;align-items:center;gap:7px;background:none;border:0;padding:10px 12px;font:500 10.5px var(--is-mono);letter-spacing:.06em;color:var(--is-mut);cursor:pointer;min-height:38px}
.cl-tbl th button:hover{color:var(--is-ink);border-color:transparent}
.cl-tbl th.on button{color:var(--is-ink)}
.cl-arr{display:inline-flex;flex-direction:column;line-height:.7;font-size:7px;gap:1px}
.cl-arr i{font-style:normal;color:var(--is-arr)}
.cl-arr i.on{color:var(--is-acc)}
.cl-tbl td{padding:13px 12px;border-bottom:1px solid color-mix(in srgb,var(--is-line) 60%,transparent);vertical-align:middle}
.cl-tbl tbody tr[data-id]{cursor:pointer;outline:none}
.cl-tbl tbody tr[data-id]:hover td,.cl-tbl tbody tr[data-id]:focus-visible td{background:color-mix(in srgb,var(--is-acc) 6%,transparent)}
.cl-tbl tbody tr[data-id]:focus-visible{box-shadow:inset 0 0 0 2px var(--is-acc)}
.cl-tbl .c-cli b{display:block;color:var(--is-ink);font-weight:500;white-space:nowrap}
.cl-sub{display:block;font:500 12px var(--is-mono);color:var(--is-mut);margin-top:3px;white-space:nowrap;font-variant-numeric:tabular-nums}
.cl-tbl .c-ct{font:500 12.5px var(--is-mono);color:var(--is-ink2);white-space:nowrap;font-variant-numeric:tabular-nums}
.cl-tbl .c-pl>span:first-child{white-space:nowrap}
.cl-tbl .c-rn{font:500 12.5px var(--is-mono);color:var(--is-ink2);white-space:nowrap}
.cl-tbl .c-rn.azul{color:var(--is-acc)}
.cl-tbl .c-go{width:28px;font-size:20px;color:var(--is-mut);text-align:right}
.cl-tbl tr:hover .c-go,.cl-tbl tr:focus-visible .c-go{color:var(--is-acc)}
.cl-tbl .empty{padding:28px;text-align:center;color:var(--is-mut)}
.cl-foot{margin:14px 0 0;color:var(--is-mut)}

/* =====================================================================
   CLIENTES · ficha (dialog)
   ===================================================================== */
.cl-dlg{padding:0;border:0;background:transparent;color:var(--is-ink2);width:min(980px,calc(100vw - 48px));max-width:none;height:min(780px,calc(100vh - 48px));max-height:none;overflow:visible}
.cl-dlg::backdrop{background:color-mix(in srgb,var(--is-scrim) 72%,transparent);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.cl-dlg[open]{animation:clIn .18s ease-out}
@keyframes clIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.cl-card{position:relative;height:100%;display:flex;flex-direction:column;background:linear-gradient(180deg,var(--is-pan),var(--is-pan2));border:1px solid var(--is-line);border-radius:12px;box-shadow:0 30px 80px var(--is-shadow);overflow:hidden}
.cl-dh{flex:none;display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:20px 22px 16px}
.cl-dh h2{margin:6px 0 10px;font:700 24px/1.15 var(--is-disp);color:var(--is-ink);letter-spacing:-.01em}
.cl-dh-txt{min-width:0}
.cl-x{width:38px;height:38px;flex:none}
.cl-tabs{flex:none;display:flex;height:46px;overflow:hidden;box-shadow:inset 0 -1px 0 var(--is-line);padding:0 12px}
.cl-tab{position:relative;flex:1 1 0;min-width:0;display:flex;align-items:center;justify-content:center;gap:8px;height:46px;padding:0 10px;border:0;border-radius:0;background:transparent;color:var(--is-mut);font:500 14px var(--is-text);white-space:nowrap;cursor:pointer}
.cl-tab:hover{color:var(--is-ink);border-color:transparent}
.cl-tab[aria-selected="true"]{color:var(--is-ink)}
.cl-tab[aria-selected="true"]::after{content:"";position:absolute;left:10px;right:10px;bottom:0;height:2px;background:var(--is-acc);border-radius:2px 2px 0 0}
.cl-tab:focus-visible{outline:2px solid var(--is-acc);outline-offset:-4px}
.cl-tab-ic svg{width:16px;height:16px;display:block}
.cl-l-short{display:none}
.cl-cnt{font:500 10.5px var(--is-mono);padding:2px 6px;border-radius:9px;background:color-mix(in srgb,var(--is-acc) 14%,transparent);color:var(--is-acc)}
.cl-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:20px 22px 24px;outline:none}
.cl-bloco{margin:4px 0 10px;font-size:10.5px}
.cl-bloco:not(:first-child){margin-top:22px}
.cl-grid{display:grid;gap:8px}
.cl-grid.g-emp{grid-template-columns:2fr 1fr}
.cl-grid.g-3{grid-template-columns:repeat(3,minmax(0,1fr))}
.cl-grid.g-2{grid-template-columns:repeat(2,minmax(0,1fr))}
.cl-f{background:var(--is-field);border:1px solid var(--is-line);border-radius:8px;padding:10px 12px;min-width:0}
.cl-f small{display:block;font:500 10px var(--is-mono);letter-spacing:.06em;color:var(--is-mut);margin-bottom:5px}
.cl-f b{display:block;font-weight:500;color:var(--is-ink);font-size:14px;overflow-wrap:anywhere}
.cl-f .mono,.cl-body .mono{font-family:var(--is-mono);font-size:13px;font-variant-numeric:tabular-nums}
.cl-id{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cl-id code{font:500 13px var(--is-mono);color:var(--is-ink);overflow-wrap:anywhere}
.cl-copy{padding:4px 9px;font:500 11px var(--is-mono);border-radius:6px;background:transparent;border:1px solid var(--is-line);color:var(--is-acc);min-height:28px}
.cl-copy.ok{color:var(--is-cy);border-color:color-mix(in srgb,var(--is-cy) 40%,transparent)}
.cl-acoes{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px;padding-top:16px;border-top:1px dashed var(--is-line)}
.cl-acoes .vc-btn{height:38px;font-size:11px}
.cl-del{color:var(--is-bad)}
.cl-chead{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;min-height:40px}
.cl-cform{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;padding:14px;border:1px dashed var(--is-line);border-radius:8px;margin-bottom:16px;background:color-mix(in srgb,var(--is-bg) 40%,transparent)}
.cl-cform input{width:100%;font-size:14px}
.cl-cerr{grid-column:1/-1;color:var(--is-bad);font-size:13px;line-height:1.5}
.cl-cerr:empty{display:none}
.cl-cbtn{grid-column:1/-1;display:flex;justify-content:flex-end;gap:8px}
.cl-cbtn .vc-btn{height:38px}
table.cl-ctbl,table.cl-ftbl{width:100%;border-collapse:collapse;font-size:14px}
.cl-ctbl th,.cl-ftbl th{font:500 10.5px var(--is-mono);letter-spacing:.06em;color:var(--is-mut);text-align:left;padding:9px 10px;border-bottom:1px solid var(--is-line);white-space:nowrap}
.cl-ctbl td,.cl-ftbl td{padding:11px 10px;border-bottom:1px solid color-mix(in srgb,var(--is-line) 60%,transparent);vertical-align:top}
.cl-ctbl .k-n b{color:var(--is-ink);font-weight:500;white-space:nowrap;margin-right:8px}
.cl-ctbl .k-c{color:var(--is-mut)}
.cl-ctbl .k-e a{color:var(--is-acc);overflow-wrap:anywhere;text-decoration:none}
.cl-ctbl .k-e a:hover{text-decoration:underline}
.cl-tel{display:flex;align-items:center;gap:10px;margin-bottom:6px;white-space:nowrap}
.cl-tel:last-child{margin-bottom:0}
.cl-ligar{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:6px;font:500 11px var(--is-mono);color:var(--is-wa);background:color-mix(in srgb,var(--is-wa) 8%,transparent);border:1px solid color-mix(in srgb,var(--is-wa) 35%,transparent);text-decoration:none;min-height:30px}
.cl-ligar svg{width:13px;height:13px}
.cl-ligar:hover{background:color-mix(in srgb,var(--is-wa) 16%,transparent)}
.cl-mut{color:var(--is-mut)}
.cl-pcards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:16px}
.cl-pc{background:var(--is-field);border:1px solid var(--is-line);border-radius:8px;padding:12px 13px;display:flex;flex-direction:column;gap:4px}
.cl-pc b{font:700 20px var(--is-disp);color:var(--is-ink);white-space:nowrap;font-variant-numeric:tabular-nums}
.cl-pc.bad b{color:var(--is-bad)}
.cl-pc span{font-size:12.5px;color:var(--is-mut)}
.cl-ftbl td.r,.cl-ftbl th[style]{text-align:right}
.cl-ftbl td{white-space:nowrap}
.cl-nota{margin:16px 0 0;padding:10px 12px;border:1px dashed var(--is-line);border-radius:8px;color:var(--is-mut);font-size:13.5px}
.cl-nota b{color:var(--is-ink)}
.cl-tagsel{border:1px solid var(--line);border-radius:9px;padding:10px 12px;display:flex;flex-wrap:wrap;gap:16px}
.cl-tagsel legend{padding:0 6px;font-size:10px;color:var(--muted)}
.cl-dlg .modal-bg{z-index:5}
.cl-dlg .toasts{position:fixed;right:18px;bottom:18px;z-index:10;display:grid;gap:8px}

/* responsivo */
@media(max-width:760px){
  .cl-sortbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:10px}
  .cl-sortbar button{min-height:38px;padding:0 10px;border-radius:7px;background:color-mix(in srgb,var(--is-pan2) 80%,transparent);border:1px solid var(--is-line);color:var(--is-mut);font:500 11px var(--is-mono)}
  .cl-sortbar button.on{color:var(--on-acc);background:var(--is-acc);border-color:var(--is-acc)}
  .cl-tbl thead{display:none}
  .cl-tbl tbody tr[data-id]{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 12px;padding:14px 4px;border-bottom:1px solid color-mix(in srgb,var(--is-line) 60%,transparent)}
  .cl-tbl td{border:0;padding:0}
  .cl-tbl .c-ct,.cl-tbl .c-go{display:none}
  .cl-tbl .c-cli{grid-column:1}.cl-tbl .c-st{grid-column:2;justify-self:end}
  .cl-tbl .c-pl{grid-column:1}.cl-tbl .c-rn{grid-column:2;justify-self:end;align-self:center}
  .cl-tbl .c-tg{grid-column:1/-1}
  .cl-dlg{width:100vw;height:100dvh;max-height:100dvh}
  .cl-card{border-radius:0;border:0}
  .cl-tab-ic,.cl-l-full{display:none}.cl-l-short{display:inline}
  .cl-tabs{padding:0 4px}
  .cl-grid.g-emp,.cl-grid.g-3,.cl-grid.g-2{grid-template-columns:repeat(2,minmax(0,1fr))}
  .cl-grid.g-3>.cl-f:last-child:nth-child(odd),.cl-grid.g-emp>.cl-f:last-child:nth-child(odd){grid-column:1/-1}
  .cl-cform{grid-template-columns:1fr}
  .cl-pcards{grid-template-columns:repeat(2,minmax(0,1fr))}
  .cl-ctbl thead{display:none}
  .cl-ctbl tr{display:block;padding:12px 0;border-bottom:1px solid color-mix(in srgb,var(--is-line) 60%,transparent)}
  .cl-ctbl td{display:block;border:0;padding:3px 0}
  .cl-dh{padding:16px 16px 12px}.cl-body{padding:16px}
}
@media(max-width:420px){.cl-grid.g-emp,.cl-grid.g-3,.cl-grid.g-2{grid-template-columns:1fr}.cl-grid>.cl-f{grid-column:auto!important}}
@media(prefers-reduced-motion:reduce){.cl-dlg[open]{animation:none}}
.tc-tbl{position:relative}

/* correções da tela de Clientes */
.cl-tab:focus-visible{outline:0;box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--is-acc) 55%,transparent);border-radius:8px 8px 0 0}
@media(max-width:760px){
  .cl-filters .tc-search{flex:1 1 100%;max-width:none}
  .cl-filters .cl-sel{flex:1 1 0;min-width:0}
}
@media(max-width:760px){.cl-filters .cl-sel{font-size:11px;padding:0 6px;letter-spacing:.02em}}

/* =====================================================================
   COBRANÇAS · ACORDOS · CANCELAMENTOS
   ===================================================================== */
.fin-tabs{display:none}
.fin-desc{margin:6px 0 0;color:var(--is-mut);font-size:14px}
.fin-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:12px}
.fin-bar2{justify-content:flex-start}
.fin-seg{flex-wrap:wrap}
.fin-seg button{display:inline-flex;align-items:center;gap:7px;min-height:36px;height:auto}
.fin-seg button i{width:7px;height:7px;border-radius:50%;flex:none}
.fin-n{font-size:10.5px;padding:1px 6px;border-radius:8px;background:color-mix(in srgb,var(--is-acc) 12%,transparent);color:var(--is-ink2)}
.fin-seg button.on .fin-n{background:color-mix(in srgb,var(--is-bg) 25%,transparent);color:var(--on-acc)}
.fin-search{flex:1 1 240px;max-width:360px}
.fin-count{margin-left:auto}
.fin-dia{display:inline-flex;align-items:center;gap:8px;min-height:36px;padding:0 10px;border-radius:7px;font:500 11px var(--is-mono);color:var(--is-acc);background:color-mix(in srgb,var(--is-acc) 8%,transparent);border:1px solid color-mix(in srgb,var(--is-acc) 35%,transparent)}
.fin-tot{border:1px dashed var(--is-line);border-radius:8px;padding:9px 12px;margin-bottom:14px;font-size:11px;color:var(--is-ink2);line-height:1.6}
.fin-tot .bad{color:var(--is-bad)}
.fin-chip{display:inline-flex;align-items:center;gap:6px;font:500 11px var(--is-mono);letter-spacing:.02em;border-radius:5px;padding:3px 8px;white-space:nowrap;border:1px solid}
.fin-chip i{width:6px;height:6px;border-radius:50%;background:currentColor;flex:none}
.fin-money{font-family:var(--is-mono);font-variant-numeric:tabular-nums;white-space:nowrap}
.fin-sub{display:block;font-size:12px;color:var(--is-mut);margin-top:3px}
.fin-nome{display:block;color:var(--is-ink);font-weight:500}
.fin-cnpj{display:block;font:500 11px var(--is-mono);color:var(--is-mut2);margin-top:3px;white-space:nowrap}
table.fin-tbl{width:100%;border-collapse:collapse;font-size:14px}
.fin-tbl th{padding:0;border-bottom:1px solid var(--is-line);text-align:left;white-space:nowrap;font:500 10.5px var(--is-mono);letter-spacing:.06em;color:var(--is-mut)}
.fin-tbl th:not(:has(button)){padding:10px 12px}
.fin-tbl th button{display:inline-flex;align-items:center;gap:7px;background:none;border:0;padding:10px 12px;font:inherit;letter-spacing:inherit;color:inherit;cursor:pointer;min-height:38px}
.fin-tbl th button:hover,.fin-tbl th.on button{color:var(--is-ink);border-color:transparent}
.fin-tbl th.r button{flex-direction:row-reverse}
.fin-tbl td{padding:12px;border-bottom:1px solid color-mix(in srgb,var(--is-line) 60%,transparent);vertical-align:middle}
.fin-tbl td.c-cli,.fin-tbl th.c-cli{min-width:165px}
.fin-tbl td.r,.fin-tbl th.r{text-align:right}
.fin-tbl td.mono{font:500 12.5px var(--is-mono);white-space:nowrap;font-variant-numeric:tabular-nums}
.fin-tbl tbody tr[tabindex]{cursor:pointer;outline:none}
.fin-tbl tbody tr[tabindex]:hover td,.fin-tbl tbody tr[tabindex]:focus-visible td{background:color-mix(in srgb,var(--is-acc) 6%,transparent)}
.fin-tbl tbody tr[tabindex]:focus-visible{box-shadow:inset 0 0 0 2px var(--is-acc)}
.fin-tbl tbody tr.sel td{background:color-mix(in srgb,var(--is-acc) 10%,transparent)}
.fin-tbl tbody tr.sel td:first-child{box-shadow:inset 3px 0 0 var(--is-acc)}
.fin-tbl .empty{padding:28px;text-align:center;color:var(--is-mut)}
.fin-acts{text-align:right;white-space:nowrap}
.fin-acts .vc-btn{height:32px;padding:0 10px;font-size:11px;margin-left:6px}
.vc-btn.fin-ok{color:var(--is-wa);border-color:color-mix(in srgb,var(--is-wa) 40%,transparent);background:color-mix(in srgb,var(--is-wa) 6%,transparent)}
.vc-btn.fin-del,.fin-del{color:var(--is-bad)}
.fin-prog{display:block;height:5px;width:110px;max-width:100%;border-radius:3px;background:var(--is-track);border:1px solid var(--is-line);overflow:hidden;margin-top:6px}
.fin-prog i{display:block;height:100%;background:var(--is-cy)}
.fin-regra{margin:16px 0 0;padding:10px 14px;border-left:3px solid var(--is-acc);background:color-mix(in srgb,var(--is-acc) 5%,transparent);border-radius:0 8px 8px 0;color:var(--is-mut);font-size:13.5px;line-height:1.55}
/* kanban */
.fin-kanban{display:grid;grid-template-columns:repeat(var(--cols,4),minmax(220px,1fr));grid-auto-flow:column;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px}
.fin-col{scroll-snap-align:start;background:color-mix(in srgb,var(--is-bg) 55%,transparent);border:1px solid var(--is-line);border-top:3px solid var(--c);border-radius:9px;display:flex;flex-direction:column;min-width:0}
.fin-col header{display:flex;flex-direction:column;gap:3px;padding:11px 12px;border-bottom:1px solid var(--is-line)}
.fin-col header b{color:var(--is-ink);font-weight:600}
.fin-col-b{padding:10px;display:flex;flex-direction:column;gap:8px;max-height:560px;overflow-y:auto}
.fin-card{display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;width:100%;padding:11px 12px;border-radius:8px;background:var(--is-field);border:1px solid var(--is-line);color:inherit;cursor:pointer}
.fin-card:hover{border-color:color-mix(in srgb,var(--is-acc) 55%,transparent)}
.fin-card b{color:var(--is-ink);font-weight:500}
.fin-col .empty{color:var(--is-mut);text-align:center;margin:8px 0}
/* calendário */
.fin-calh{display:flex;align-items:center;gap:12px;margin-bottom:10px;flex-wrap:wrap}
.fin-calh b{font:600 16px var(--is-disp);color:var(--is-ink)}
.fin-aviso{color:var(--is-mut)}
.fin-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border:1px solid var(--is-line);border-radius:9px;overflow:hidden}
.fin-dow{padding:8px;font:500 10px var(--is-mono);color:var(--is-mut);background:color-mix(in srgb,var(--is-bg) 60%,transparent);border-right:1px solid var(--is-line);border-bottom:1px solid var(--is-line)}
.fin-day{min-height:118px;padding:7px;border-right:1px solid var(--is-line);border-bottom:1px solid var(--is-line);display:flex;flex-direction:column;gap:4px;min-width:0}
.fin-day>b{font:500 12px var(--is-mono);color:var(--is-mut)}
.fin-day.hoje{background:color-mix(in srgb,var(--is-acc) 7%,transparent)}.fin-day.hoje>b{color:var(--is-acc)}
.fin-day.out{background:color-mix(in srgb,var(--is-bg) 35%,transparent)}
.fin-ev{display:flex;justify-content:space-between;gap:6px;width:100%;padding:3px 6px;border:0;border-left:3px solid;border-radius:4px;background:var(--is-field);color:var(--is-ink2);font-size:11px;text-align:left;cursor:pointer;min-width:0}
.fin-ev span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fin-ev:hover{background:var(--is-field-h)}
.fin-mais{align-self:flex-start;background:none;border:0;padding:0;color:var(--is-acc);font:500 11px var(--is-mono);cursor:pointer}
.fin-dtot{margin-top:auto;font:500 10.5px var(--is-mono);color:var(--is-mut);text-align:right}
.fin-agenda{display:none}
.fin-ag{border:1px solid var(--is-line);border-radius:9px;padding:10px;margin-bottom:10px;display:flex;flex-direction:column;gap:6px}
.fin-ag.hoje{border-color:color-mix(in srgb,var(--is-acc) 55%,transparent)}
.fin-ag-h{display:flex;justify-content:space-between;align-items:center;text-transform:capitalize}
.fin-ag .fin-ev{padding:8px 10px;font-size:13px}
/* acordos */
.ac-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(320px,1fr);gap:14px;align-items:start}
.ac-panel{position:sticky;top:14px;max-height:calc(100vh - 28px);overflow-y:auto}
.ac-vazio{display:flex;flex-direction:column;align-items:center;gap:10px;padding:48px 10px;color:var(--is-mut);text-align:center}
.ac-vazio svg{width:30px;height:30px;color:var(--is-acc)}
.ac-h{margin-bottom:14px}.ac-h h2{margin:6px 0 8px;font:600 20px/1.2 var(--is-disp);color:var(--is-ink)}
.ac-recusa{margin-top:12px;padding:10px 12px;border-left:3px solid var(--is-bad);background:color-mix(in srgb,var(--is-bad) 6%,transparent);border-radius:0 8px 8px 0}
.ac-recusa p{margin:4px 0 0;color:var(--is-ink2)}
table.ac-mini{width:100%;border-collapse:collapse;font-size:13px}
.ac-mini th{font:500 10px var(--is-mono);letter-spacing:.06em;color:var(--is-mut);text-align:left;padding:7px 8px;border-bottom:1px solid var(--is-line)}
.ac-mini td{padding:8px;border-bottom:1px solid color-mix(in srgb,var(--is-line) 50%,transparent);vertical-align:middle}
.ac-mini .r{text-align:right}.ac-mini td.mono{font:500 12px var(--is-mono);white-space:nowrap}
.ac-bx{margin-left:6px;padding:2px 8px;min-height:26px;font:500 10.5px var(--is-mono);border-radius:5px;color:var(--is-wa);border:1px solid color-mix(in srgb,var(--is-wa) 40%,transparent);background:transparent}
.ac-rod{margin-top:12px}
.ac-acoes{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;padding-top:14px;border-top:1px dashed var(--is-line)}
.ac-acoes .vc-btn{height:38px;font-size:11px}
.ac-excluir{margin-top:12px;background:none;border:0;padding:4px 0;color:var(--is-mut);font-size:12px;text-decoration:underline;cursor:pointer}
.ac-excluir:hover{color:var(--is-bad)}
.ac-venc{border:1px solid var(--is-line);border-radius:9px;padding:8px 12px}
.ac-venc legend{padding:0 6px;font:500 10px var(--is-mono);color:var(--is-mut)}
.ac-chk{display:grid!important;grid-template-columns:auto 1fr 1fr auto;gap:10px;align-items:center;padding:6px 0;font-size:13px;color:var(--is-ink2)}
/* janela padrão (<dialog>) */
.md{padding:0;border:0;background:transparent;color:var(--is-ink2);width:min(760px,calc(100vw - 48px));max-width:none;max-height:calc(100vh - 48px);overflow:visible}
.md.md-largo{width:min(1000px,calc(100vw - 48px))}
.md::backdrop{background:color-mix(in srgb,var(--is-scrim) 72%,transparent);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.md[open]{animation:clIn .18s ease-out}
.md-card{display:flex;flex-direction:column;max-height:calc(100vh - 48px);background:linear-gradient(180deg,var(--is-pan),var(--is-pan2));border:1px solid var(--is-line);border-radius:12px;box-shadow:0 30px 80px var(--is-shadow);overflow:hidden}
.md-h{flex:none;display:flex;justify-content:space-between;align-items:flex-start;gap:14px;padding:18px 22px 14px;border-bottom:1px solid var(--is-line)}
.md-h h2{margin:6px 0 8px;font:700 22px/1.2 var(--is-disp);color:var(--is-ink)}
.md-b{flex:1 1 auto;min-height:0;overflow-y:auto;padding:18px 22px 22px}
.md-f{flex:none;display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;padding:14px 22px;border-top:1px solid var(--is-line)}
.md-f .vc-btn{height:40px;font-size:11.5px}
.md-form{display:grid;gap:12px}
.md-form.g2{grid-template-columns:repeat(2,minmax(0,1fr))}
.md-form .full{grid-column:1/-1}
.md-form .field{font:500 10px var(--is-mono);letter-spacing:.06em;color:var(--is-mut);text-transform:uppercase}
.md-form .field input:not([type=checkbox]),.md-form .field select,.md-form .field textarea{height:42px;font:15px var(--is-text);letter-spacing:0;text-transform:none;color:var(--is-ink);background:var(--is-field);border:1px solid var(--is-line);border-radius:8px;padding:0 12px;color-scheme:var(--is-scheme)}
.md-form .field textarea{height:auto;min-height:90px;padding:10px 12px}
.md-form .field input:focus,.md-form .field select:focus,.md-form .field textarea:focus{outline:0;border-color:var(--is-acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--is-acc) 22%,transparent)}
.md-form .field.check{text-transform:none;font:14px var(--is-text);color:var(--is-ink2)}
.md-hint{margin:0;font-size:12.5px;color:var(--is-mut)}
.md-err{color:var(--is-bad);font-size:13px;line-height:1.55}
.md-err:empty{display:none}
.md-split{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:18px;align-items:start}
.md-prev{position:sticky;top:0;border:1px dashed var(--is-line);border-radius:10px;padding:14px;background:color-mix(in srgb,var(--is-bg) 45%,transparent)}
.prev-l{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid color-mix(in srgb,var(--is-line) 50%,transparent);font-size:13.5px}
.prev-l b{font:500 13px var(--is-mono);color:var(--is-ink);white-space:nowrap}
.prev-l.tot{border-bottom:0;padding-top:10px}.prev-l.tot b{color:var(--is-acc);font-size:16px}
.mem{display:flex;flex-direction:column;border:1px solid var(--is-line);border-radius:9px;overflow:hidden;margin-top:6px}
.mem-l{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 12px;border-bottom:1px solid color-mix(in srgb,var(--is-line) 50%,transparent)}
.mem-l:last-child{border-bottom:0}
.mem-l b{display:block;color:var(--is-ink);font-weight:500;font-size:13.5px}
.mem-l span:not(.fin-money){display:block;font-size:12px;color:var(--is-mut)}
.mem-l.info{background:color-mix(in srgb,var(--is-acc) 5%,transparent)}
.mem-l.tot{background:color-mix(in srgb,var(--is-acc) 12%,transparent)}.mem-l.tot b,.mem-l.tot .fin-money{color:var(--is-acc);font-weight:600;font-size:15px}
.md .modal-bg{z-index:5}
.md .toasts{position:fixed;right:18px;bottom:18px;z-index:10;display:grid;gap:8px}
/* responsivo */
@media(max-width:1180px){.ac-grid{grid-template-columns:minmax(0,1fr)}.ac-panel{position:static;max-height:none}}
@media(max-width:860px){
  .fin-tabs{display:flex;gap:4px;padding:4px;margin-bottom:16px;border-radius:9px;background:color-mix(in srgb,var(--is-pan2) 80%,transparent);border:1px solid var(--is-line)}
  .fin-tabs button{flex:1 1 0;min-height:40px;border:0;border-radius:6px;background:transparent;color:var(--is-mut);font:500 12px var(--is-mono);letter-spacing:.03em}
  .fin-tabs button.on{background:var(--is-acc);color:var(--on-acc)}
  .md-split{grid-template-columns:1fr}.md-prev{position:static}
}
@media(max-width:760px){
  .fin-seg{width:100%}.fin-seg button{flex:1 1 auto;justify-content:center}
  .fin-search{max-width:none}.fin-count{margin-left:0;width:100%}
  .fin-bar2 .cl-sel{flex:1 1 0;min-width:0;font-size:11px;padding:0 6px}
  .fin-sortbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:10px}
  .fin-sortbar button{min-height:38px;padding:0 10px;border-radius:7px;background:color-mix(in srgb,var(--is-pan2) 80%,transparent);border:1px solid var(--is-line);color:var(--is-mut);font:500 11px var(--is-mono)}
  .fin-sortbar button.on{color:var(--on-acc);background:var(--is-acc);border-color:var(--is-acc)}
  .fin-tbl thead{display:none}
  .fin-tbl tbody tr{display:block;padding:12px 4px;border-bottom:1px solid color-mix(in srgb,var(--is-line) 60%,transparent)}
  .fin-tbl td{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:4px 0;border:0;text-align:right!important}
  .fin-tbl td[data-l]::before{content:attr(data-l);font:500 10px var(--is-mono);letter-spacing:.06em;color:var(--is-mut);text-align:left}
  .fin-tbl td.c-cli{display:block;text-align:left!important;padding-bottom:8px}
  .fin-tbl td.fin-acts{justify-content:flex-end;padding-top:8px}
  .fin-tbl td.empty{display:block;text-align:center!important}
  .fin-tbl td .fin-prog{margin-left:auto}
  .md,.md.md-largo{width:100vw;max-height:100dvh;height:100dvh}
  .md-card{max-height:100dvh;height:100%;border-radius:0;border:0}
  .md-form.g2{grid-template-columns:1fr}
  .md-h{padding:16px}.md-b{padding:16px}.md-f{padding:12px 16px}
  .ac-chk{grid-template-columns:auto 1fr auto}.ac-chk span:nth-child(3){display:none}
}
@media(max-width:600px){.fin-cal{display:none}.fin-agenda{display:block}}
@media(prefers-reduced-motion:reduce){.md[open]{animation:none}}
.ac-mini td:last-child{white-space:nowrap}
.ac-mini .ac-bx{vertical-align:middle}
.ac-panel .ac-mini td{padding:8px 6px}
.ac-bx{display:inline-grid;place-items:center;width:28px;height:28px;padding:0!important;margin-left:4px!important}
.ac-bx svg{width:15px;height:15px}
.ac-panel .ac-mini td,.ac-panel .ac-mini th{padding:7px 5px}
.ac-panel{overflow-x:hidden}
.ac-panel .ac-mini{font-size:12.5px}.ac-panel .ac-mini td.mono,.ac-panel .ac-mini .fin-money{font-size:11.5px}.ac-panel .ac-mini .fin-chip{font-size:10.5px;padding:2px 6px;gap:5px}
.ac-grid{grid-template-columns:minmax(0,1.5fr) minmax(345px,1fr)}
@media(max-width:1180px){.ac-grid{grid-template-columns:minmax(0,1fr)}}

/* correções: calendário, cabeçalhos à direita, células agrupadas, celular */
.fin-ev{flex-direction:column;align-items:flex-start;gap:1px;padding:4px 6px}
.fin-ev .ev-n{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fin-ev .ev-v{font-size:10.5px;color:var(--is-mut)}
.fin-ag .fin-ev{flex-direction:row;justify-content:space-between;align-items:center}
.fin-ag .fin-ev .ev-v{font-size:12.5px;color:var(--is-ink)}
.fin-tbl th.r button{flex-direction:row;margin-left:auto}
.fin-tbl th.r{text-align:right}
.fin-cel{display:inline-flex;flex-direction:column;align-items:flex-start}
.fin-tbl td.r .fin-cel{align-items:flex-end}
@media(max-width:760px){
  .fin-cel{align-items:flex-end}
  .fin-seg{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr))}
  .fin-seg button{width:100%}
  .md-f{display:grid;grid-template-columns:1fr 1fr}
  .md-f .vc-btn{width:100%;margin:0!important}
  .md-f .vc-btn.primary{grid-column:1/-1;order:-1}
  .md-f .vc-btn:only-child{grid-column:1/-1}
}
@media(max-width:760px){.md-f .vc-btn{justify-content:center}}

/* =====================================================================
   TEMA CLARO / ESCURO
   O tema fica no <html data-theme="light|dark"> (assets/tema.js aplica
   antes do CSS carregar). Todas as cores do sistema saem destes tokens.
   ===================================================================== */
:root{
  --is-scheme:dark;--on-acc:#0A1022;
  --is-field:#0F1730;--is-field-h:#16224A;--is-track:#0A1229;--is-mut2:#6A7FAE;--is-arr:#3A4C80;
  --is-acc2:#3E74E8;--is-acc-hi:#8DB3FF;--is-wa:#3DDC97;--is-violet:#A28BFF;--is-prev-dot:#4A5C94;
  --is-rec:#22B07D;--is-rec-hi:#5BE3AE;
  --is-shadow:rgba(0,0,0,.66);--is-scrim:#02060D;--is-backdrop:rgba(2,6,13,.72);
  --is-pop-shadow:0 18px 44px rgba(0,0,0,.55);
  --is-chev:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238FA6D6' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  --sb-thumb-h2:#34467E;
  /* selos (mesmos nomes do guia do tema) */
  --st-ok:var(--is-cy);--st-info:var(--is-acc);--st-bad:var(--is-bad);--st-warn:var(--is-warn);--st-neutral:var(--is-mut);--st-violet:var(--is-violet);--st-green:var(--is-wa);
}
:root[data-theme="light"]{
  --is-scheme:light;--on-acc:#FFFFFF;
  --is-bg:#F3F6FC;--is-pan:#FFFFFF;--is-pan2:#FFFFFF;--is-line:#D9E1F0;--is-grid:#E6ECF7;--is-grid2:#EEF2FA;--is-mark:#B8C6E6;
  --is-ink:#0B1430;--is-ink2:#24304D;--is-mut:#5A6B8F;--is-mut2:#7F8DAA;
  --is-acc:#2F5FD0;--is-acc2:#2450B8;--is-acc-hi:#6A8FE4;
  --is-cy:#0B8A8A;--is-warn:#A86B00;--is-org:#C2570C;--is-bad:#D33445;--is-wa:#148A5A;--is-violet:#6A4FD8;
  --is-prev:#CBD6EE;--is-prev-dot:#9DAccB;
  --is-rec:#148A5A;--is-rec-hi:#3CC08C;
  --is-field:#F7F9FE;--is-field-h:#EAF0FB;--is-track:#E6ECF7;--is-arr:#C3CEE3;
  --is-shadow:rgba(15,30,70,.22);--is-scrim:#0F1932;--is-backdrop:rgba(15,25,50,.35);
  --is-pop-shadow:0 18px 44px rgba(15,30,70,.16),0 2px 6px rgba(15,30,70,.06);
  --is-chev:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%235A6B8F' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  --sb-bg:rgba(255,255,255,.88);--sb-muted:#7F8DAA;
  --sb-thumb:#C3CEE3;--sb-thumb-hover:#2F5FD0;--sb-thumb-h2:#A9B8D6;--sb-track-panel:#EEF2FA;
  --is-card-shadow:0 1px 2px rgba(15,30,70,.05),0 8px 24px rgba(15,30,70,.05);
}
html{color-scheme:var(--is-scheme)}
:root[data-theme="light"] .is-bg::before{background:radial-gradient(700px 420px at 100% 0%,rgba(47,95,208,.10),transparent 70%),radial-gradient(600px 380px at 15% 100%,rgba(47,95,208,.06),transparent 70%)}
:root[data-theme="light"] .is-bg::after{opacity:.9}
:root[data-theme="light"] :is(.is-card,.panel){box-shadow:var(--is-card-shadow)}
:root[data-theme="light"] :is(.vc-donut svg,.tc-donut svg){filter:none}
:root[data-theme="light"] .vc-live i{box-shadow:none}
:root[data-theme="light"] .brand__logo{content:url(logo-claro.png)}
:root[data-theme="light"] .brand__icon{content:url(logo-icone-claro.png)}
:root[data-theme="light"] .vc-tip{box-shadow:var(--is-pop-shadow)}
:root[data-theme="light"] .vc-cal{box-shadow:var(--is-pop-shadow)}
:root[data-theme="light"] .tc-mx td button:hover,:root[data-theme="light"] .tc-mx td button.on{border-color:color-mix(in srgb,var(--is-ink) 45%,transparent)}
.cl-dlg::backdrop,.md::backdrop{background:var(--is-backdrop)}
.modal-bg{background:var(--is-backdrop);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.sidebar-overlay{background:var(--is-backdrop)}
.modal{box-shadow:0 30px 80px var(--is-shadow)}
.primary{color:#fff}
.user__avatar{color:#fff}
/* toast: escuro nos dois temas (destaca sobre o fundo claro) */
:root[data-theme="light"] .toast{background:#0B1430;border-color:#0B1430;color:#fff}
:root[data-theme="light"] .toast.err{background:#5A1620;border-color:#5A1620}
:root[data-theme="light"] .toast.ok{background:#0B3D2C;border-color:#0B3D2C}
@media(prefers-reduced-motion:no-preference){:root.theme-anim *,:root.theme-anim *::before,:root.theme-anim *::after{transition:background-color .2s,border-color .2s,color .2s,fill .2s,stroke .2s!important}}

/* ---------- listas suspensas (select nativo e lista do título) ---------- */
#app select,dialog select,.modal select{-webkit-appearance:none;appearance:none;background-image:var(--is-chev)!important;background-repeat:no-repeat!important;background-position:right 11px center!important;background-size:14px 14px!important;padding-right:34px!important;cursor:pointer;color-scheme:var(--is-scheme);text-overflow:ellipsis;transition:border-color .15s,box-shadow .15s}
#app select:hover,dialog select:hover,.modal select:hover{border-color:color-mix(in srgb,var(--is-acc) 55%,transparent)}
#app select:focus,dialog select:focus,.modal select:focus{outline:0;border-color:var(--is-acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--is-acc) 20%,transparent)}
#app select:disabled{opacity:.5;cursor:not-allowed}
select option,select optgroup{background:var(--is-pan);color:var(--is-ink2);font:14px var(--is-text);letter-spacing:0}
select option:checked{background:color-mix(in srgb,var(--is-acc) 16%,var(--is-pan));color:var(--is-ink)}
select option:disabled{color:var(--is-mut2)}
.modal select,.modal input,.modal textarea{background-color:var(--is-field);color:var(--is-ink);border-color:var(--is-line)}
.cl-sel,#tcRes{background-color:var(--is-pan2)}
:root[data-theme="light"] :where(.cl-sel,#tcRes,.tc-search input,.vc-per,.vc-btn:not(.primary),.cl-sortbar button:not(.on),.fin-sortbar button:not(.on),.fin-tabs){background-color:#FFFFFF}
:root[data-theme="light"] .vc-per,:root[data-theme="light"] .fin-tabs{background-color:#EEF2FA}
@media(max-width:760px){#app .cl-sel{padding-right:28px!important;background-position:right 8px center!important}}
/* lista do título do Dashboard */
.dash-menu{background:var(--is-pan);border-color:var(--is-line);border-radius:12px;box-shadow:var(--is-pop-shadow);min-width:280px;padding:6px}
.dash-menu button{display:flex;align-items:center;justify-content:space-between;gap:12px;color:var(--is-ink2);font:500 14px var(--is-text);min-height:42px}
.dash-menu button:hover,.dash-menu button:focus-visible{background:color-mix(in srgb,var(--is-acc) 8%,transparent);color:var(--is-ink)}
.dash-menu button[aria-selected="true"]{background:color-mix(in srgb,var(--is-acc) 12%,transparent);color:var(--is-ink);font-weight:600}
.dash-menu button[aria-selected="true"]::after{content:"";width:16px;height:16px;flex:none;background:var(--is-acc);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") center/contain no-repeat}

/* ---------- topo: Conectado · tema · notificações ---------- */
.topbar{position:relative;z-index:30;min-height:40px}
.crumbs{min-width:0}.crumb-txt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tb-acts{display:flex;align-items:center;gap:8px;flex:none}
.tb-conn{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 13px;border-radius:999px;border:1px solid color-mix(in srgb,var(--is-wa) 40%,transparent);background:color-mix(in srgb,var(--is-wa) 8%,var(--is-pan2));color:var(--is-wa);font:600 12.5px var(--is-text);letter-spacing:0;white-space:nowrap}
.tb-conn i{width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 0 0 color-mix(in srgb,currentColor 55%,transparent);animation:tbPulse 2.2s infinite}
.tb-conn:hover{border-color:currentColor}
.tb-conn[data-st="sync"]{color:var(--is-warn);border-color:color-mix(in srgb,var(--is-warn) 40%,transparent);background:color-mix(in srgb,var(--is-warn) 8%,var(--is-pan2));cursor:progress}
.tb-conn[data-st="sync"] i{animation:tbBlink 1s infinite}
.tb-conn[data-st="off"]{color:var(--is-bad);border-color:color-mix(in srgb,var(--is-bad) 40%,transparent);background:color-mix(in srgb,var(--is-bad) 8%,var(--is-pan2))}
.tb-conn[data-st="off"] i{animation:none}
@keyframes tbPulse{70%{box-shadow:0 0 0 6px transparent}100%{box-shadow:0 0 0 0 transparent}}
@keyframes tbBlink{50%{opacity:.3}}
.tb-ic{position:relative;display:grid;place-items:center;width:38px;height:38px;padding:0;border-radius:10px;border:1px solid var(--is-line);background:var(--is-pan2);color:var(--is-ink2)}
.tb-ic:hover{border-color:var(--is-acc);color:var(--is-ink)}
.tb-ic .ico{width:18px;height:18px}
.tb-ic[aria-expanded="true"]{border-color:var(--is-acc);color:var(--is-acc)}
.t-lua{display:none}
:root[data-theme="light"] .t-sol{display:none}
:root[data-theme="light"] .t-lua{display:block}
.tb-badge{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--is-bad);color:#fff;font:700 10.5px/18px var(--is-text);text-align:center;box-shadow:0 0 0 2px var(--is-bg)}
.tb-nt{position:relative}
.nt-pop{position:absolute;right:0;top:calc(100% + 8px);width:min(370px,calc(100vw - 26px));background:var(--is-pan);border:1px solid var(--is-line);border-radius:12px;box-shadow:var(--is-pop-shadow);overflow:hidden;font-family:var(--is-text);letter-spacing:0;z-index:80}
.nt-pop header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 14px;border-bottom:1px solid var(--is-line)}
.nt-pop header b{font:600 15px var(--is-disp);color:var(--is-ink)}
.nt-lidas{background:none;border:0;padding:4px 2px;color:var(--is-acc);font:500 12.5px var(--is-text)}
.nt-lidas:disabled{color:var(--is-mut2);cursor:default}
.nt-pop ul{list-style:none;margin:0;padding:6px;max-height:min(420px,70vh);overflow-y:auto}
.nt-pop li button{display:flex;align-items:center;gap:12px;width:100%;padding:10px;border:0;border-radius:9px;background:transparent;text-align:left;color:var(--is-ink2)}
.nt-pop li button:hover,.nt-pop li button:focus-visible{background:color-mix(in srgb,var(--is-acc) 7%,transparent);outline:0}
.nt-ic{display:grid;place-items:center;width:34px;height:34px;flex:none;border-radius:9px;color:var(--c);background:color-mix(in srgb,var(--c) 10%,transparent);border:1px solid color-mix(in srgb,var(--c) 30%,transparent)}
.nt-ic .ico{width:16px;height:16px}
.nt-tx{flex:1;min-width:0}.nt-tx b{display:block;font-weight:600;font-size:14px;color:var(--is-ink)}.nt-tx small{display:block;font-size:12.5px;color:var(--is-mut);margin-top:2px}
.nt-go{color:var(--is-mut);font-size:20px}
.nt-vazio{padding:22px 14px;text-align:center;color:var(--is-mut);font-size:13.5px}
[data-tone="ok"]{--c:var(--st-ok)}[data-tone="info"]{--c:var(--st-info)}[data-tone="bad"]{--c:var(--st-bad)}[data-tone="warn"]{--c:var(--st-warn)}[data-tone="neutral"]{--c:var(--st-neutral)}[data-tone="violet"]{--c:var(--st-violet)}[data-tone="green"]{--c:var(--st-green)}
@media(max-width:760px){
  .topbar{margin-bottom:18px}
  .tb-acts{gap:6px}
}
@media(max-width:560px){
  .crumb-txt{display:none}
  .tb-conn{padding:0 11px}
}
@media(max-width:360px){.tb-conn span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.tb-conn{width:38px;justify-content:center;padding:0}}
@media(prefers-reduced-motion:reduce){.tb-conn i{animation:none!important}}

/* ---------- Configurações ---------- */
.nav--fim{margin-top:auto;padding-top:10px;border-top:1px solid var(--is-line)}
.nav--fim+.user{margin-top:8px}
.cfg{display:flex;flex-direction:column;border:1px solid var(--is-line);border-radius:10px;overflow:hidden}
.cfg-l{display:flex;align-items:center;gap:14px;padding:14px 16px}
.cfg-l+.cfg-l{border-top:1px solid var(--is-line)}
.cfg-l small{display:block;font-size:10.5px;margin-bottom:4px}
.cfg-l b{display:block;font-size:16px;font-weight:600;color:var(--is-ink)}
.cfg-l b.mono{font:600 16px var(--is-mono)}
.cfg-l span:not(.user__avatar):not(.cfg-ic){display:block;font-size:13px;color:var(--is-mut);margin-top:2px}
.cfg-ic{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;flex:none;color:var(--is-acc);background:color-mix(in srgb,var(--is-acc) 10%,transparent);border:1px solid color-mix(in srgb,var(--is-acc) 30%,transparent)}
.cfg-ic .ico{width:20px;height:20px}
.md:has(.cfg){width:min(480px,calc(100vw - 48px))}
@media(max-width:760px){.md:has(.cfg){width:100vw}}

/* ---------- exportar imagem ---------- */
.img-prev{display:grid;place-items:center;min-height:260px;border:1px dashed var(--is-line);border-radius:10px;background:var(--is-field);padding:12px;overflow:auto;max-height:62vh}
.img-prev img{display:block;max-width:100%;height:auto;border-radius:6px;box-shadow:0 6px 24px var(--is-shadow)}
.img-load{display:flex;flex-direction:column;align-items:center;gap:12px;color:var(--is-mut);text-align:center}
.img-load .spinner{border-color:color-mix(in srgb,var(--is-acc) 20%,transparent);border-top-color:var(--is-acc)}
.img-dica{margin-top:12px}
.md-f .vc-btn:disabled{opacity:.5;cursor:progress}
body.sb-collapsed .nav--fim{margin-top:auto}
body.sb-collapsed .nav--fim+.user{margin-top:8px}

/* login, carregamento e janelas antigas no tema */
:root{--is-login-bg:#07182E;--is-login-art:#0D2A50}
:root[data-theme="light"]{--is-login-bg:#F3F6FC;--is-login-art:#E8EEFB}
.login-page{background:var(--is-login-bg)}
.login-card{border-left:1px solid var(--is-line)}
.login-card .kicker{color:var(--is-mut);font:500 11px var(--is-mono);letter-spacing:.08em}
.login-card input{background:var(--is-field);color:var(--is-ink);border-color:var(--is-line);min-height:44px}
.login-card input:focus,.modal input:focus,.modal textarea:focus,.field input:focus,.field textarea:focus{outline:0;border-color:var(--is-acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--is-acc) 20%,transparent)}
:root[data-theme="light"] .login-art img{content:url(logo-claro.png)}
:root[data-theme="light"] .login-art:before{opacity:.18}
.loading p{color:var(--is-mut)}
.spinner{border-color:color-mix(in srgb,var(--is-acc) 18%,transparent);border-top-color:var(--is-acc)}
.badge{background:color-mix(in srgb,var(--is-acc) 9%,transparent);color:var(--is-acc)}
:root[data-theme="light"] :is(.vc-cal,.vc-tip){background:#FFFFFF}
@media(min-width:761px){.fin-tbl:has(#canHead) th button{padding:10px 7px}.fin-tbl:has(#canHead) th:not(:has(button)){padding:10px 7px}.fin-tbl:has(#canHead) td{padding:12px 7px}.fin-tbl:has(#canHead) td.c-cli,.fin-tbl:has(#canHead) th.c-cli{min-width:140px}}
```

---

## 7. `tema.js` e botão de tema

**`assets/tema.js`** (no `<head>`, antes do CSS):
```js
// Aplica o tema antes do CSS carregar, para não piscar o tema errado.
// Ordem: escolha salva > preferência do sistema operacional > escuro.
(function () {
  var t = null;
  try { t = localStorage.getItem('is-theme'); } catch (e) { }
  if (t !== 'light' && t !== 'dark') t = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
})();
```

**Botão de tema** (no JS principal):
```js
const temaAtual = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
function syncTema() {
  const claro = temaAtual() === 'light', b = document.querySelector('#tbTema');
  b.setAttribute('aria-label', claro ? 'Mudar para o tema escuro' : 'Mudar para o tema claro');
  b.title = claro ? 'Tema escuro' : 'Tema claro';
}
document.querySelector('#tbTema').onclick = () => {
  const root = document.documentElement, novo = temaAtual() === 'light' ? 'dark' : 'light';
  root.classList.add('theme-anim'); root.dataset.theme = novo;          // transição suave só durante a troca
  try { localStorage.setItem('is-theme', novo); } catch (e) { }
  syncTema(); setTimeout(() => root.classList.remove('theme-anim'), 260);
};
syncTema();
```

---

## 8. Telas e funções para revisitar na versão oficial

O CSS acima já leva o tema novo a todas as telas. Os itens abaixo **não fizeram parte desta alteração**: ou ficaram fora do escopo, ou existem só na versão oficial. Revise cada um para possíveis ajustes.

**Acesso e conta**
- Login (Entrar)
- Criar conta
- Esqueci minha senha
- Definir nova senha
- Tela de carregamento ("Validando sistema…")
- Sair (rodapé do menu e janela de Configurações)
- Perfil do usuário (rodapé do menu lateral)

**Níveis e permissões**
- Níveis de usuário (perfis)
- Níveis de acesso por tela e por ação
- Itens do menu bloqueados ou desligados (ex.: Renovação OFF)
- Botões de ação restritos (excluir, baixar, editar, gerar parcelas)

**Integrações**
- Integração Ideal Sales (status real do "Conectado")
- Sincronizar CRM
- Contact ID / Opportunity ID (CRM) na ficha do cliente
- Atualização automática "ao vivo" das Tentativas de contato

**Telas e módulos**
- Renovação
- Notificações (fonte real dos avisos)
- Configurações (opções além de nome, versão e Sair)

**Janelas e formulários antigos**
- Novo cliente / Editar cadastro
- Gerar parcelas
- Registrar tentativa de contato
- Importar clientes (planilha)
- Modelo de importação (XLSX)
- Exportar relatório (Ctrl+A)
- Exportar planilhas XLSX (Dashboard, Tentativas, Cobranças)

**Comportamentos do navegador**
- Confirmações de exclusão (janela nativa `confirm`)
- Calendário nativo dos campos de data
- Impressão (no Dashboard, `Ctrl+P` agora exporta imagem)
- Avisos flutuantes (toasts)
