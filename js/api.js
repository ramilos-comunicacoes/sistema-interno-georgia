/* Camada de dados: Supabase quando configurado; senão, modo demonstração local. */
(function () {
  "use strict";

  const C = window.GA_CONFIG || {};
  // Link de convite ou de troca de senha: guardar antes de o Supabase limpar o endereço.
  const tipo = /type=(recovery|invite|signup)/.exec(location.hash);
  window.GA_LINK_SENHA = Boolean(tipo);
  const real = Boolean(C.supabaseUrl && C.supabaseAnonKey && window.supabase);
  const sb = real ? window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey) : null;

  const emailDe = (login) => {
    const l = String(login || "").trim().toLowerCase();
    return l.includes("@") ? l : `${l}@${C.dominioLogin || "acesso.georgiaandrade.com.br"}`;
  };

  const falha = (error) => { if (error) throw new Error(traduzir(error.message)); };
  function traduzir(m = "") {
    if (/invalid login credentials/i.test(m)) return "Login ou senha incorretos.";
    if (/banned/i.test(m)) return "Este acesso está bloqueado. Fale com a administração.";
    if (/email not confirmed/i.test(m)) return "Confirme o e-mail antes de entrar.";
    if (/row-level security|permission denied/i.test(m)) return "Seu usuário não tem permissão para isso.";
    if (/failed to fetch|network/i.test(m)) return "Sem conexão com o servidor. Tente de novo.";
    return m || "Algo deu errado. Tente de novo.";
  }

  /* ---------- Supabase ---------- */
  const supa = {
    modo: "real",
    async sessao() {
      const { data } = await sb.auth.getSession();
      const u = data.session && data.session.user;
      if (!u) return null;
      const { data: p } = await sb.from("perfis").select("*").eq("id", u.id).maybeSingle();
      return { id: u.id, email: u.email, login: (p && p.login) || u.email.split("@")[0], nome: (p && p.nome) || u.email, papel: (p && p.papel) || "equipe", semPerfil: !p };
    },
    async entrar(login, senha) {
      const { error } = await sb.auth.signInWithPassword({ email: emailDe(login), password: senha });
      falha(error);
    },
    async usuarios(acao, dados = {}) {
      const { data, error } = await sb.functions.invoke("gerenciar-usuarios", { body: { acao, ...dados } });
      if (error) {
        let msg = error.message;
        try { const j = await error.context.json(); if (j && j.erro) msg = j.erro; } catch (e) { /* sem corpo */ }
        if (/failed to send|fetch/i.test(msg)) msg = "A função de gerenciar usuários não respondeu. Confira se ela foi publicada no Supabase.";
        throw new Error(msg);
      }
      if (data && data.erro) throw new Error(data.erro);
      return data;
    },
    async sair() { await sb.auth.signOut(); },
    async recuperar(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + "#/nova-senha" });
      falha(error);
    },
    async novaSenha(senha) {
      const { error } = await sb.auth.updateUser({ password: senha });
      falha(error);
    },
    aoMudarSessao(fn) { sb.auth.onAuthStateChange((ev) => fn(ev)); },

    async clientes() {
      const { data, error } = await sb.from("clientes").select("*").order("criado_em", { ascending: false });
      falha(error); return data;
    },
    async salvarCliente(c) {
      const { error } = await sb.from("clientes").insert(c); falha(error);
    },
    async editarCliente(id, campos) {
      const { error } = await sb.from("clientes").update({ ...campos, atualizado_em: new Date().toISOString() }).eq("id", id); falha(error);
    },
    async contratos(de, ate) {
      let q = sb.from("contratos").select("*").order("data", { ascending: false }).order("id", { ascending: false });
      if (de) q = q.gte("data", de);
      if (ate) q = q.lte("data", ate);
      const { data, error } = await q; falha(error);
      return data.map((c) => ({ ...c, valor: Number(c.valor) }));
    },
    async salvarContrato(c) {
      const { error } = await sb.from("contratos").insert(c); falha(error);
    },
    async editarContrato(id, campos) {
      const { error } = await sb.from("contratos").update(campos).eq("id", id); falha(error);
    },
    async metas(de, ate) {
      const { data, error } = await sb.from("metas").select("*").gte("mes", de).lte("mes", ate).order("tipo").order("nome");
      falha(error); return data.map((m) => ({ ...m, alvo: Number(m.alvo) }));
    },
    async salvarMeta(m) {
      const { error } = await sb.from("metas").upsert(m, { onConflict: "mes,nome,tipo" }); falha(error);
    },
    async apagarMeta(id) {
      const { error } = await sb.from("metas").delete().eq("id", id); falha(error);
    }
  };

  /* ---------- Demonstração (localStorage) ---------- */
  const K = "ga-demo-v1";
  const hoje = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);
  function semente() {
    const vend = ["Ana", "Bruno", "Carla"], areas = ["Previdenciário", "Trabalhista", "Família", "Cível"];
    const origens = ["Indicação", "Tráfego pago", "Instagram", "Site"], pos = ["Feito", "Pendente", "Aguardando retorno"];
    const clientes = [], contratos = [], metas = [];
    let id = 1;
    for (let m = 0; m <= hoje.getMonth(); m++) {
      const n = 4 + ((m * 7) % 5);
      for (let i = 0; i < n; i++) {
        const dia = Math.min(1 + i * 5, m === hoje.getMonth() ? hoje.getDate() : 28);
        const nome = `Cliente exemplo ${String(id).padStart(2, "0")}`;
        const d = iso(new Date(Date.UTC(hoje.getFullYear(), m, dia)));
        clientes.push({ id, nome, telefone: `(88) 90000-${String(id).padStart(4, "0")}`, area: areas[id % 4], status: "Contrato fechado", criado_em: d + "T12:00:00Z" });
        contratos.push({ id, data: d, cliente_id: id, cliente_nome: nome, area: areas[id % 4], valor: [2000, 3500, 5000, 4200][id % 4], vendedor: vend[id % 3], origem: origens[id % 4], pos_venda: pos[id % 3], criado_em: d + "T12:00:00Z" });
        id++;
      }
      const mes = iso(new Date(Date.UTC(hoje.getFullYear(), m, 1)));
      metas.push({ id: metas.length + 1, mes, nome: "Equipe", tipo: "Coletiva", alvo: 25000 });
      vend.forEach((v) => metas.push({ id: metas.length + 1, mes, nome: v, tipo: "Individual", alvo: 9000 }));
    }
    clientes.unshift({ id, nome: "Cliente exemplo em negociação", telefone: "", area: "Cível", status: "Em negociação", criado_em: new Date().toISOString() });
    return { clientes, contratos, metas, seq: id + 1 };
  }
  const ler = () => { try { return JSON.parse(localStorage.getItem(K)) || semente(); } catch { return semente(); } };
  const gravar = (db) => localStorage.setItem(K, JSON.stringify(db));
  const SES = "ga-demo-sessao";

  const demo = {
    modo: "demo",
    async sessao() { return sessionStorage.getItem(SES) ? { id: "demo", email: "demo", login: "georgia", nome: "Modo demonstração", papel: "superadmin" } : null; },
    async entrar(login, senha) {
      if (!login || !senha) throw new Error("Preencha login e senha.");
      sessionStorage.setItem(SES, "1");
    },
    async usuarios(acao, d = {}) {
      const KU = "ga-demo-usuarios";
      let us = JSON.parse(localStorage.getItem(KU) || "null") || [
        { id: "demo", login: "georgia", nome: "Dra. Geórgia", papel: "superadmin", bloqueado: false, ultimo_acesso: new Date().toISOString(), eu: true },
        { id: "u2", login: "ana.lima", nome: "Ana Lima", papel: "equipe", bloqueado: false, ultimo_acesso: null }
      ];
      const salvar = () => localStorage.setItem(KU, JSON.stringify(us));
      const alvo = us.find((u) => u.id === d.id);
      if (acao === "listar") return { usuarios: us };
      if (acao === "criar") {
        if (us.some((u) => u.login === d.login)) throw new Error("Esse login já existe.");
        us.push({ id: "u" + Date.now(), login: d.login, nome: d.nome, papel: d.papel, bloqueado: false, ultimo_acesso: null });
      }
      if (acao === "editar" && alvo) { alvo.nome = d.nome; if (!alvo.eu) alvo.papel = d.papel; }
      if (acao === "bloquear" && alvo) alvo.bloqueado = true;
      if (acao === "desbloquear" && alvo) alvo.bloqueado = false;
      if (acao === "apagar") us = us.filter((u) => u.id !== d.id);
      salvar();
      return { ok: true };
    },
    async sair() { sessionStorage.removeItem(SES); },
    async recuperar() { throw new Error("Disponível quando o banco estiver ligado."); },
    async novaSenha() { throw new Error("Disponível quando o banco estiver ligado."); },
    aoMudarSessao() {},
    async clientes() { return ler().clientes; },
    async salvarCliente(c) { const db = ler(); db.clientes.unshift({ ...c, id: db.seq++, criado_em: new Date().toISOString() }); gravar(db); },
    async editarCliente(id, campos) { const db = ler(); Object.assign(db.clientes.find((c) => c.id === id) || {}, campos); gravar(db); },
    async contratos(de, ate) {
      return ler().contratos.filter((c) => (!de || c.data >= de) && (!ate || c.data <= ate))
        .sort((a, b) => (b.data > a.data ? 1 : b.data < a.data ? -1 : b.id - a.id));
    },
    async salvarContrato(c) { const db = ler(); db.contratos.push({ ...c, id: db.seq++, criado_em: new Date().toISOString() }); gravar(db); },
    async editarContrato(id, campos) { const db = ler(); Object.assign(db.contratos.find((c) => c.id === id) || {}, campos); gravar(db); },
    async metas(de, ate) { return ler().metas.filter((m) => m.mes >= de && m.mes <= ate); },
    async salvarMeta(m) {
      const db = ler();
      const ex = db.metas.find((x) => x.mes === m.mes && x.nome === m.nome && x.tipo === m.tipo);
      if (ex) ex.alvo = m.alvo; else db.metas.push({ ...m, id: db.seq++ });
      gravar(db);
    },
    async apagarMeta(id) { const db = ler(); db.metas = db.metas.filter((m) => m.id !== id); gravar(db); }
  };

  window.GA_API = real ? supa : demo;
})();
