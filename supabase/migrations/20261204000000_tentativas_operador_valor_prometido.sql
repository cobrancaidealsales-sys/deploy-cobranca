-- Campos pedidos pelo dashboard "Tentativas de contato" (versão 03A).
alter table public.tentativas
  add column if not exists operador text,
  add column if not exists valor_prometido numeric(12,2) check (valor_prometido is null or valor_prometido >= 0);
comment on column public.tentativas.operador is 'Nome de quem registrou a tentativa (texto livre enquanto não há login)';
comment on column public.tentativas.valor_prometido is 'Valor prometido pelo cliente; usado só quando resultado = promessa_pagamento';
