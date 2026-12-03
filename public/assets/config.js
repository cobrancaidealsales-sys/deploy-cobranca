// Configuração pública do Supabase (a chave publishable é feita para ficar no navegador;
// a proteção dos dados vem das políticas RLS no banco).
export const SUPABASE_URL = 'https://btbpqkqdussfsqzmlook.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_sAudFpXagfrgObY4FAENzQ_4Fr1U_u8';

// false = abre direto, sem tela de login (modo de edição visual).
// Para religar o login, troque para true e remova as políticas "anon_all_temp" no Supabase.
export const LOGIN_ATIVO = false;
