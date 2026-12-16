// Função segura do Supabase para o painel de superadmin.
// Roda no servidor do Supabase, onde a chave secreta já existe como variável de ambiente.
// Só atende quem estiver logado com papel "superadmin".
import { createClient } from "npm:@supabase/supabase-js@2";

const DOMINIO = "acesso.georgiaandrade.com.br";
const PAPEIS = ["admin", "equipe"];
const PERMISSOES = [
  "dashboard", "clientes_ver", "clientes_editar", "clientes_apagar",
  "contratos_ver", "contratos_editar", "contratos_apagar",
  "metas_ver", "metas_editar", "relatorios", "marketing",
  "protocolos_ver", "protocolos_editar", "protocolos_apagar", "documentos_ver", "documentos_editar",
];
const limparPermissoes = (v: unknown) =>
  Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === "string" && PERMISSOES.includes(x)))] : [];
const texto = (v: unknown, max = 80) => String(v ?? "").trim().slice(0, max);

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });
const erro = (mensagem: string, status = 400) => resposta({ erro: mensagem }, status);

const loginValido = (l: unknown) => typeof l === "string" && /^[a-z0-9][a-z0-9._-]{2,29}$/.test(l);
const senhaValida = (s: unknown) => typeof s === "string" && s.length >= 8 && s.length <= 72;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return erro("Método não permitido.", 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const chave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const sb = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });

  // Quem está chamando?
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: quem } = await sb.auth.getUser(token);
  if (!quem?.user) return erro("Faça login novamente.", 401);
  const { data: eu } = await sb.from("perfis").select("papel").eq("id", quem.user.id).maybeSingle();
  if (eu?.papel !== "superadmin") return erro("Acesso só para a superadmin.", 403);

  let corpo: Record<string, unknown>;
  try { corpo = await req.json(); } catch { return erro("Pedido inválido."); }
  const id = typeof corpo.id === "string" ? corpo.id : "";

  switch (corpo.acao) {
    case "listar": {
      const { data, error } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (error) return erro(error.message, 500);
      const { data: perfis } = await sb.from("perfis").select("id, nome, papel, login, cargo, permissoes");
      const porId = new Map((perfis || []).map((p) => [p.id, p]));
      const agora = Date.now();
      const usuarios = data.users.map((u) => {
        const p = porId.get(u.id);
        return {
          id: u.id,
          login: p?.login || (u.email || "").split("@")[0],
          email: u.email,
          nome: p?.nome || "",
          papel: p?.papel || "sem perfil",
          cargo: p?.cargo || "",
          permissoes: p?.papel === "superadmin" ? PERMISSOES : (p?.permissoes || []),
          bloqueado: Boolean(u.banned_until && new Date(u.banned_until).getTime() > agora),
          ultimo_acesso: u.last_sign_in_at,
          criado_em: u.created_at,
          eu: u.id === quem.user!.id,
        };
      }).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
      return resposta({ usuarios });
    }

    case "criar": {
      const login = String(corpo.login || "").trim().toLowerCase();
      const nome = texto(corpo.nome);
      const cargo = texto(corpo.cargo, 60) || null;
      const papel = String(corpo.papel || "equipe");
      const permissoes = limparPermissoes(corpo.permissoes);
      if (!nome) return erro("Digite o nome.");
      if (!loginValido(login)) return erro("Login: de 3 a 30 letras minúsculas, números, ponto, hífen ou sublinhado, sem espaço nem acento.");
      if (!senhaValida(corpo.senha)) return erro("A senha precisa ter pelo menos 8 caracteres.");
      if (!PAPEIS.includes(papel)) return erro("Tipo de acesso inválido.");
      const { data: existe } = await sb.from("perfis").select("id").ilike("login", login).maybeSingle();
      if (existe) return erro("Esse login já existe.");
      const { data, error } = await sb.auth.admin.createUser({
        email: `${login}@${DOMINIO}`,
        password: corpo.senha as string,
        email_confirm: true,
        user_metadata: { nome, login },
      });
      if (error) return erro(/already/i.test(error.message) ? "Esse login já existe." : error.message);
      const { error: e2 } = await sb.from("perfis").upsert({ id: data.user.id, nome, login, papel, cargo, permissoes });
      if (e2) return erro(e2.message, 500);
      return resposta({ ok: true });
    }

    case "senha": {
      if (!id) return erro("Usuário não informado.");
      if (!senhaValida(corpo.senha)) return erro("A senha precisa ter pelo menos 8 caracteres.");
      const { error } = await sb.auth.admin.updateUserById(id, { password: corpo.senha as string });
      return error ? erro(error.message) : resposta({ ok: true });
    }

    case "editar": {
      if (!id) return erro("Usuário não informado.");
      const nome = texto(corpo.nome);
      const cargo = texto(corpo.cargo, 60) || null;
      const papel = String(corpo.papel || "");
      if (!nome) return erro("Digite o nome.");
      if (id === quem.user.id) {
        const { error } = await sb.from("perfis").update({ nome, cargo }).eq("id", id);
        return error ? erro(error.message) : resposta({ ok: true });
      }
      if (!PAPEIS.includes(papel)) return erro("Tipo de acesso inválido.");
      const permissoes = limparPermissoes(corpo.permissoes);
      const { error } = await sb.from("perfis").update({ nome, cargo, papel, permissoes }).eq("id", id);
      return error ? erro(error.message) : resposta({ ok: true });
    }

    case "bloquear":
    case "desbloquear": {
      if (!id) return erro("Usuário não informado.");
      if (id === quem.user.id) return erro("Você não pode bloquear o próprio acesso.");
      const { error } = await sb.auth.admin.updateUserById(id, {
        ban_duration: corpo.acao === "bloquear" ? "876000h" : "none",
      });
      return error ? erro(error.message) : resposta({ ok: true });
    }

    case "apagar": {
      if (!id) return erro("Usuário não informado.");
      if (id === quem.user.id) return erro("Você não pode apagar o próprio acesso.");
      const { error } = await sb.auth.admin.deleteUser(id);
      return error ? erro(error.message) : resposta({ ok: true });
    }

    default:
      return erro("Ação desconhecida.");
  }
});
