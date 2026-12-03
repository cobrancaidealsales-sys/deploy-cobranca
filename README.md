# Cobrança Ideal Sales · online

Sistema de gestão de cobrança (Dashboard, Clientes, Cobranças, Tentativas, Acordos e Cancelamentos).

- **Front-end:** site estático (HTML + CSS + JavaScript), sem etapa de build. Publicado no **Cloudflare Pages**.
- **Banco e login:** **Supabase**, no projeto `cobranca-ideal-sales` (região São Paulo).

## Estrutura

```
index.html                  telas e layout
assets/app.js               lógica do sistema
assets/styles.css           visual (mesmo do protótipo offline)
assets/config.js            URL e chave pública do Supabase
assets/vendor-*.js          bibliotecas empacotadas (supabase-js, leitura/escrita de XLSX)
_headers                    cabeçalhos de segurança do Cloudflare Pages
supabase/migrations/        SQL do banco (já aplicado)
```

## Publicar no Cloudflare Pages (uma vez só)

1. No painel da Cloudflare, abra **Workers & Pages → Create → Pages → Connect to Git**.
2. Escolha este repositório.
3. Em *Build settings*: **Framework preset** = `None`, **Build command** = *(vazio)* e **Build output directory** = `/`.
4. Clique em **Save and Deploy**. Depois disso, cada push na branch principal publica o site sozinho.

## Modo atual: sem login (temporário)

O site abre direto, sem tela de login (`LOGIN_ATIVO = false` em `assets/config.js`), e o banco aceita leitura e escrita
sem conta (políticas `anon_all_temp`). Isso serve para a edição visual com dados fictícios. **Não coloque dados reais
neste modo:** qualquer pessoa com o link vê e altera tudo.

Para religar o login: troque `LOGIN_ATIVO` para `true`, remova as políticas `anon_all_temp` e revogue o acesso do papel
`anon` no Supabase. Depois configure em **Authentication → URL Configuration** a URL do site.

## Regras de negócio

- **Status da parcela:** *À vencer*, *Em aberto* e *Pago* são definidos manualmente. Uma parcela não paga com vencimento passado
  aparece automaticamente como **Vencido**.
- **Multa de cancelamento (botão "Calcular multa"):** 20% do saldo das parcelas futuras + parcelas vencidas + parcela do mês não paga.
- **Saúde da carteira:** % do valor já vencido que está em atraso. Até 5% é saudável, até 15% é moderada e acima disso é crítica.

## Rodar localmente

```bash
python3 -m http.server 8080
```

Depois abra http://localhost:8080.
