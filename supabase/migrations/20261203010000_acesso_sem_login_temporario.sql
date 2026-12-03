-- TEMPORÁRIO: libera acesso sem login (ambiente de edição visual, dados fictícios).
-- Para desfazer: drop policy "anon_all_temp" on cada tabela e revoke all ... from anon.
do $$ declare t text; begin
  foreach t in array array['clientes','parcelas','tentativas','acordos','acordo_parcelas','cancelamentos'] loop
    execute format('grant select, insert, update, delete on public.%I to anon', t);
    execute format('create policy "anon_all_temp" on public.%I for all to anon using (true) with check (true)', t);
  end loop;
end $$;
grant select on public.parcelas_v to anon;
