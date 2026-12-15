/* Camada de dados: Supabase quando configurado; senão, modo demonstração local. */
(function () {
  "use strict";

  const C = window.GA_CONFIG || {};
  // Link de convite ou de troca de senha: guardar antes de o Supabase limpar o endereço.
  window.GA_LINK_SENHA = /type=(recovery|invite|signup)/.test(location.hash);
  const real = Boolean(C.supabaseUrl && C.supabaseAnonKey && window.supabase);
  const sb = real ? window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey) : null;
  const TODAS = ["dashboard", "clientes_ver", "clientes_editar", "clientes_apagar", "contratos_ver", "contratos_editar", "contratos_apagar", "metas_ver", "metas_editar", "relatorios", "marketing"];

  const emailDe = (login) => {
    const l = String(login || "").trim().toLowerCase();
    return l.includes("@") ? l : `${l}@${C.dominioLogin || "acesso.georgiaandrade.com.br"}`;
  };

  function traduzir(m = "") {
    if (/invalid login credentials/i.test(m)) return "Login ou senha incorretos.";
    if (/banned/i.test(m)) return "Este acesso está bloqueado. Fale com a administração.";
    if (/email not confirmed/i.test(m)) return "Acesso ainda não confirmado.";
    if (/clientes_cpf_unico/i.test(m)) return "Já existe um cliente cadastrado com este CPF.";
    if (/row-level security|permission denied/i.test(m)) return "Seu acesso não tem permissão para isso.";
    if (/failed to fetch|network|load failed/i.test(m)) return "Sem conexão com o servidor. Confira a internet e tente de novo.";
    if (/jwt expired|refresh token/i.test(m)) return "Sua sessão expirou. Entre novamente.";
    return m || "Algo deu errado. Tente de novo.";
  }
  const falha = (error) => { if (error) throw new Error(traduzir(error.message)); };
  const num = (l) => l.map((c) => ({ ...c, valor: Number(c.valor || 0), percentual: c.percentual == null ? null : Number(c.percentual) }));

  /* ---------- Supabase ---------- */
  const supa = {
    modo: "real",
    async sessao() {
      const { data } = await sb.auth.getSession();
      const u = data.session && data.session.user;
      if (!u) return null;
      const { data: p, error } = await sb.from("perfis").select("*").eq("id", u.id).maybeSingle();
      if (error) throw new Error(traduzir(error.message));
      const papel = (p && p.papel) || "equipe";
      return {
        id: u.id, email: u.email, papel, semPerfil: !p,
        login: (p && p.login) || u.email.split("@")[0],
        nome: (p && p.nome) || u.email.split("@")[0],
        cargo: (p && p.cargo) || "",
        permissoes: papel === "superadmin" ? TODAS : ((p && p.permissoes) || [])
      };
    },
    async entrar(login, senha) {
      const { error } = await sb.auth.signInWithPassword({ email: emailDe(login), password: senha });
      falha(error);
    },
    async sair() { await sb.auth.signOut(); },
    async novaSenha(senha) { const { error } = await sb.auth.updateUser({ password: senha }); falha(error); },
    aoMudarSessao(fn) { sb.auth.onAuthStateChange((ev) => fn(ev)); },

    async usuarios(acao, dados = {}) {
      const { data, error } = await sb.functions.invoke("gerenciar-usuarios", { body: { acao, ...dados } });
      if (error) {
        let msg = error.message;
        try { const j = await error.context.json(); if (j && j.erro) msg = j.erro; } catch (e) { /* sem corpo */ }
        if (/failed to send|fetch/i.test(msg)) msg = "O serviço de acessos não respondeu. Tente de novo em instantes.";
        throw new Error(msg);
      }
      if (data && data.erro) throw new Error(data.erro);
      return data;
    },

    async clientes() {
      const { data, error } = await sb.from("clientes").select("*").order("criado_em", { ascending: false });
      falha(error); return data;
    },
    async salvarCliente(c) { const { error } = await sb.from("clientes").insert(c); falha(error); },
    async editarCliente(id, campos) {
      const { error } = await sb.from("clientes").update({ ...campos, atualizado_em: new Date().toISOString() }).eq("id", id); falha(error);
    },
    async apagarCliente(id) { const { error } = await sb.from("clientes").delete().eq("id", id); falha(error); },

    async contratos(de, ate) {
      let q = sb.from("contratos").select("*").order("data", { ascending: false }).order("id", { ascending: false });
      if (de) q = q.gte("data", de);
      if (ate) q = q.lte("data", ate);
      const { data, error } = await q; falha(error); return num(data);
    },
    async salvarContrato(c) { const { error } = await sb.from("contratos").insert(c); falha(error); },
    async editarContrato(id, campos) { const { error } = await sb.from("contratos").update(campos).eq("id", id); falha(error); },
    async apagarContrato(id) { const { error } = await sb.from("contratos").delete().eq("id", id); falha(error); },

    async metas(de, ate) {
      const { data, error } = await sb.from("metas").select("*").gte("mes", de).lte("mes", ate).order("tipo").order("nome");
      falha(error); return data.map((m) => ({ ...m, alvo: Number(m.alvo) }));
    },
    async salvarMeta(m) { const { error } = await sb.from("metas").upsert(m, { onConflict: "mes,nome,tipo" }); falha(error); },
    async apagarMeta(id) { const { error } = await sb.from("metas").delete().eq("id", id); falha(error); }
  };

  /* ---------- Demonstração (localStorage) ---------- */
  const K = "ga-demo-v2";
  const hoje = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);
  function semente() {
    const D = window.GA_DATA;
    const vend = ["Ana", "Bruno", "Carla"];
    const clientes = [], contratos = [], metas = [];
    let id = 1;
    for (let m = 0; m <= hoje.getMonth(); m++) {
      const n = 4 + ((m * 7) % 5);
      for (let i = 0; i < n; i++) {
        const dia = Math.min(1 + i * 5, m === hoje.getMonth() ? hoje.getDate() : 28);
        const d = iso(new Date(Date.UTC(hoje.getFullYear(), m, dia)));
        const nome = `Cliente exemplo ${String(id).padStart(2, "0")}`;
        const ben = D.beneficios[id % 12];
        clientes.push({
          id, nome, telefone: `(88) 9${String(9000 + id).padStart(4, "0")}-${String(1000 + id).slice(-4)}`,
          area: ben, status: D.fases[id % D.fases.length].nome, origem: D.origens[id % 5], responsavel: vend[id % 3],
          cidade: "Tianguá", uf: "CE", nascimento: `${1955 + (id % 30)}-0${1 + (id % 9)}-1${id % 9}`, criado_em: d + "T12:00:00Z"
        });
        contratos.push({
          id, data: d, cliente_id: id, cliente_nome: nome, area: ben, valor: [2000, 3500, 5000, 4200][id % 4],
          tipo_honorario: D.honorarios[id % 3], percentual: id % 3 ? 30 : null, vendedor: vend[id % 3],
          origem: D.origens[id % 5], pos_venda: D.posVenda[id % 3], criado_em: d + "T12:00:00Z"
        });
        id++;
      }
      const mes = iso(new Date(Date.UTC(hoje.getFullYear(), m, 1)));
      metas.push({ id: id++, mes, nome: "Equipe", tipo: "Coletiva", alvo: 25000 });
      vend.forEach((v) => metas.push({ id: id++, mes, nome: v, tipo: "Individual", alvo: 9000 }));
    }
    return { clientes, contratos, metas, seq: id + 1 };
  }
  const ler = () => { try { return JSON.parse(localStorage.getItem(K)) || semente(); } catch { return semente(); } };
  const gravar = (db) => localStorage.setItem(K, JSON.stringify(db));
  const SES = "ga-demo-sessao";
  const cpfRepetido = (db, c, id) => c.cpf && db.clientes.some((x) => x.cpf === c.cpf && x.id !== id);

  const demo = {
    modo: "demo",
    async sessao() {
      return sessionStorage.getItem(SES)
        ? { id: "demo", email: "demo", login: "georgia", nome: "Dra. Geórgia", cargo: "Advogada", papel: "superadmin", permissoes: TODAS }
        : null;
    },
    async entrar(login, senha) {
      if (!login || !senha) throw new Error("Preencha login e senha.");
      sessionStorage.setItem(SES, "1");
    },
    async sair() { sessionStorage.removeItem(SES); },
    async novaSenha() { throw new Error("Disponível com o banco ligado."); },
    aoMudarSessao() {},
    async usuarios(acao, d = {}) {
      const KU = "ga-demo-usuarios-v2";
      let us = JSON.parse(localStorage.getItem(KU) || "null") || [
        { id: "demo", login: "georgia", nome: "Dra. Geórgia", cargo: "Advogada", papel: "superadmin", permissoes: TODAS, bloqueado: false, ultimo_acesso: new Date().toISOString(), eu: true },
        { id: "u2", login: "ana.lima", nome: "Ana Lima", cargo: "Atendimento", papel: "equipe", permissoes: window.GA_DATA.perfisPadrao.equipe, bloqueado: false, ultimo_acesso: null }
      ];
      const alvo = us.find((u) => u.id === d.id);
      if (acao === "listar") return { usuarios: us };
      if (acao === "criar") {
        if (us.some((u) => u.login === d.login)) throw new Error("Esse login já existe.");
        us.push({ id: "u" + Date.now(), login: d.login, nome: d.nome, cargo: d.cargo, papel: d.papel, permissoes: d.permissoes, bloqueado: false, ultimo_acesso: null });
      }
      if (acao === "editar" && alvo) Object.assign(alvo, alvo.eu ? { nome: d.nome, cargo: d.cargo } : { nome: d.nome, cargo: d.cargo, papel: d.papel, permissoes: d.permissoes });
      if (acao === "bloquear" && alvo) alvo.bloqueado = true;
      if (acao === "desbloquear" && alvo) alvo.bloqueado = false;
      if (acao === "apagar") us = us.filter((u) => u.id !== d.id);
      localStorage.setItem(KU, JSON.stringify(us));
      return { ok: true };
    },
    async clientes() { return ler().clientes.slice().sort((a, b) => (b.criado_em > a.criado_em ? 1 : -1)); },
    async salvarCliente(c) {
      const db = ler();
      if (cpfRepetido(db, c)) throw new Error("Já existe um cliente cadastrado com este CPF.");
      db.clientes.push({ ...c, id: db.seq++, criado_em: new Date().toISOString() }); gravar(db);
    },
    async editarCliente(id, campos) {
      const db = ler();
      if (cpfRepetido(db, campos, id)) throw new Error("Já existe um cliente cadastrado com este CPF.");
      Object.assign(db.clientes.find((c) => c.id === id) || {}, campos); gravar(db);
    },
    async apagarCliente(id) { const db = ler(); db.clientes = db.clientes.filter((c) => c.id !== id); gravar(db); },
    async contratos(de, ate) {
      return ler().contratos.filter((c) => (!de || c.data >= de) && (!ate || c.data <= ate))
        .sort((a, b) => (b.data > a.data ? 1 : b.data < a.data ? -1 : b.id - a.id));
    },
    async salvarContrato(c) { const db = ler(); db.contratos.push({ ...c, id: db.seq++, criado_em: new Date().toISOString() }); gravar(db); },
    async editarContrato(id, campos) { const db = ler(); Object.assign(db.contratos.find((c) => c.id === id) || {}, campos); gravar(db); },
    async apagarContrato(id) { const db = ler(); db.contratos = db.contratos.filter((c) => c.id !== id); gravar(db); },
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
