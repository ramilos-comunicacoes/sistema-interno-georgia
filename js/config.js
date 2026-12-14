/*
  Configuração do painel.
  Preencha com os dados do projeto Supabase (Project Settings > API).
  A chave "publishable" (ou "anon public") é feita para ficar no navegador: a proteção dos dados
  vem das regras de segurança (RLS) do arquivo supabase/schema.sql.
  NUNCA coloque aqui a chave secreta ("sb_secret_..." ou "service_role").

  Com os campos vazios, o painel roda em modo demonstração (dados de exemplo
  guardados só neste navegador).
*/
window.GA_CONFIG = {
  supabaseUrl: "https://eizwgzhpqjzdldojnsvo.supabase.co",
  supabaseAnonKey: "sb_publishable_erWKwNsk2YeN1kdpQngmfg_eA8YzJAB",
  whatsapp: "5588997166290",
  // Logins sem "@" viram e-mails internos neste domínio (nenhum e-mail é enviado para eles).
  dominioLogin: "acesso.georgiaandrade.com.br"
};
