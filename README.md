# Cobrança Ideal Sales · online

Sistema de gestão de cobrança (Dashboard, Clientes, Cobranças, Tentativas, Acordos e Cancelamentos).

- **Front-end:** site estático (HTML + CSS + JavaScript), sem etapa de build. Publicado no **Cloudflare Pages**.
- **Banco e login:** **Supabase**, no projeto `cobranca-ideal-sales` (região São Paulo).

## Estrutura

```
wrangler.jsonc              configuração do Cloudflare Worker (serve a pasta public/)
public/index.html           telas e layout
public/assets/app.js        lógica do sistema
public/assets/styles.css    visual, com os temas claro e escuro (tokens --is-*)
public/assets/tema.js       aplica o tema salvo antes do CSS carregar (evita piscar)
public/assets/config.js     URL e chave pública do Supabase
public/assets/vendor-*.js   bibliotecas empacotadas (supabase-js, XLSX, html-to-image)
public/_headers             cabeçalhos de segurança
supabase/migrations/        SQL do banco (já aplicado)
```

## Publicação (Cloudflare Workers)

O repositório está conectado ao Worker `deploy-cobranca`. Cada push na `main` publica sozinho
(a Cloudflare roda `npx wrangler deploy`, que envia a pasta `public/`).
O endereço é `https://deploy-cobranca.<seu-subdominio>.workers.dev`, visível no painel do Worker.

## Modo atual: sem login (temporário)

O site abre direto, sem tela de login (`LOGIN_ATIVO = false` em `public/assets/config.js`), e o banco aceita leitura e escrita
sem conta (políticas `anon_all_temp`). Isso serve para a edição visual com dados fictícios. **Não coloque dados reais
neste modo:** qualquer pessoa com o link vê e altera tudo.

Para religar o login: troque `LOGIN_ATIVO` para `true`, remova as políticas `anon_all_temp` e revogue o acesso do papel
`anon` no Supabase. Depois configure em **Authentication → URL Configuration** a URL do site.

## Tema e atalhos

- **Temas Escuro, Claro e Roxo:** botão no canto superior direito abre o seletor. A escolha fica salva no navegador; sem escolha, segue o sistema operacional (claro ou escuro).
- **Dashboard:** `Ctrl+A` abre a exportação do relatório em texto, `Ctrl+C` copia o relatório, `Ctrl+P` abre a prévia da imagem
  (com a prévia aberta, `Ctrl+C` copia a imagem) e `Ctrl+S` baixa o PNG direto.
- **Menu lateral:** `Ctrl+→` abre e `Ctrl+←` fecha.

## Regras de negócio

- **Status da parcela:** *À vencer*, *Em aberto* e *Pago* são definidos manualmente. Uma parcela não paga com vencimento passado
  aparece automaticamente como **Vencido**.
- **Multa de cancelamento (botão "Calcular multa"):** 20% do saldo das parcelas futuras + parcelas vencidas + parcela do mês não paga.
- **Saúde da carteira:** % do valor já vencido que está em atraso. Até 5% é saudável, até 15% é moderada e acima disso é crítica.

## Rodar localmente

```bash
python3 -m http.server 8080 --directory public
```

Depois abra http://localhost:8080.
