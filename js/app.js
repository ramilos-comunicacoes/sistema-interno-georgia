(function () {
  "use strict";

  const D = window.GA_DATA;
  const API = window.GA_API;
  const CFG = window.GA_CONFIG || {};
  const UI = window.GA_UI;
  const { esc, icon, toast, modal, confirmar, mascaras } = UI;
  const app = document.getElementById("app");
  let usuario = null;
  let pedirSenha = window.GA_LINK_SENHA;

  /* ---------- Utilidades ---------- */
  const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const brl2 = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const pad = (n) => String(n).padStart(2, "0");
  const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const hoje = new Date();
  const mesAtual = () => `${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}`;
  const hojeISO7 = () => { const d = new Date(); d.setDate(d.getDate() + 7); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const hojeISO = () => `${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-${pad(hoje.getDate())}`;
  function limites(ym) {
    const [a, m] = ym.split("-").map(Number);
    return { de: `${a}-${pad(m)}-01`, ate: `${a}-${pad(m)}-${pad(new Date(a, m, 0).getDate())}` };
  }
  const somarMes = (ym, n) => { const [a, m] = ym.split("-").map(Number); const d = new Date(a, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const nomeMes = (ym) => { const [a, m] = ym.split("-").map(Number); const n = MESES_LONGOS[m - 1]; return `${n[0].toUpperCase()}${n.slice(1)} de ${a}`; };
  const dataBR = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
  const soma = (l) => l.reduce((t, c) => t + Number(c.valor || 0), 0);
  const variacao = (a, b) => (b ? Math.round(((a - b) / b) * 1000) / 10 : null);
  const idade = (iso) => {
    if (!iso) return null;
    const n = new Date(iso + "T12:00:00");
    let a = hoje.getFullYear() - n.getFullYear();
    if (hoje.getMonth() < n.getMonth() || (hoje.getMonth() === n.getMonth() && hoje.getDate() < n.getDate())) a--;
    return a >= 0 && a < 130 ? a : null;
  };
  const iniciais = (n) => String(n || "?").trim().split(/\s+/).filter((p) => !/^(da|de|do|das|dos|e)$/i.test(p)).map((p) => (p.match(/\p{L}/u) || [""])[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";
  const vazioNull = (v) => { const s = String(v == null ? "" : v).trim(); return s === "" ? null : s; };
  const corFase = (f) => (D.fases.find((x) => x.nome === f) || {}).cor || "neutra";
  const contar = (lista, chave) => {
    const m = {};
    lista.forEach((x) => { const k = x[chave] || "Não informado"; m[k] = (m[k] || 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  };

  let mesFiltro = mesAtual();
  const eSuper = () => Boolean(usuario && usuario.papel === "superadmin");
  const pode = (p) => Boolean(usuario && (eSuper() || (usuario.permissoes || []).includes(p)));
  const PAPEL_NOME = { superadmin: "Superadmin", admin: "Gestão", equipe: "Equipe" };

  const ALT = "Geórgia Andrade — Advocacia e Consultoria Jurídica";
  const logoVertical = `<img class="marca marca-vertical" src="assets/marca/logo-vertical.png" width="720" height="331" alt="${ALT}">`;
  const logoHorizontal = `<img class="marca marca-horizontal" src="assets/marca/logo-horizontal.png" width="640" height="101" alt="${ALT}">`;

  /* ---------- Peças de formulário ---------- */
  const opts = (lista, atual, vazio) =>
    (vazio != null ? `<option value="">${esc(vazio)}</option>` : "") +
    (atual != null && atual !== "" && !lista.some((o) => String(Array.isArray(o) ? o[0] : o) === String(atual)) ? `<option value="${esc(atual)}" selected>${esc(atual)}</option>` : "") +
    lista.map((o) => {
      const [v, r] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(v)}" ${String(v) === String(atual == null ? "" : atual) ? "selected" : ""}>${esc(r)}</option>`;
    }).join("");
  function campo(rotulo, input, { cls = "", dica = "" } = {}) {
    return `<label class="campo ${cls}"><span class="campo-rot">${rotulo}</span><span class="campo-caixa">${input}</span>${dica ? `<span class="campo-dica">${dica}</span>` : ""}</label>`;
  }
  function campoSel(rotulo, nome, opcoes, { cls = "" } = {}) {
    const id = UI.novoId("rot");
    return `<div class="campo ${cls}"><span class="campo-rot" id="${id}">${rotulo}</span><select name="${nome}" aria-labelledby="${id}">${opcoes}</select></div>`;
  }
  const inp = (nome, valor = "", extra = "") => `<input name="${nome}" value="${esc(valor == null ? "" : valor)}" autocomplete="off" ${extra}>`;

  function aviso(el, msg, ok = false) {
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("ok", ok);
    el.hidden = !msg;
  }
  async function enviando(btn, erroEl, fn) {
    aviso(erroEl, "");
    btn.disabled = true;
    btn.classList.add("carregando-btn");
    try { await fn(); return true; }
    catch (e) { if (erroEl) aviso(erroEl, e.message); else toast(e.message, "erro"); return false; }
    finally { btn.disabled = false; btn.classList.remove("carregando-btn"); }
  }

  const faixaDemo = () => (API.modo === "demo" ? `<p class="faixa-demo">${icon("i-alert", "ic peq")}Modo demonstração: dados de exemplo, salvos só neste navegador.</p>` : "");
  const esqueleto = (n = 3) => `<div class="esqueleto" aria-hidden="true">${"<span></span>".repeat(n)}</div><p class="sr" role="status">Carregando…</p>`;
  const erroTela = (e) => `<div class="card estado-erro">${icon("i-alert")}<p>${esc(e.message)}</p><button class="btn btn-linha" type="button" data-tentar>Tentar de novo</button></div>`;
  function animar(raiz) {
    raiz.querySelectorAll(".card, .grupo, .kpi").forEach((el, i) => {
      el.classList.add("entra");
      el.style.setProperty("--i", Math.min(i, 14));
      el.addEventListener("animationend", (e) => { if (e.target === el) el.classList.remove("entra"); }, { once: true });
    });
  }
  function tentarDeNovo(area, fn) { const b = area.querySelector("[data-tentar]"); if (b) b.addEventListener("click", fn); }

  /* ---------- Login ---------- */
  function telaLogin(modoAdmin = false) {
    app.innerHTML = `
      <main class="login ${modoAdmin ? "login-admin" : ""}">
        <section class="login-cartao entra">
          ${logoVertical}
          ${modoAdmin ? `<p class="login-selo">${icon("i-shield", "ic peq")}Administração</p>` : ""}
          <form class="login-form" novalidate>
            ${campo("Login", `${icon("i-user")}<input name="login" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required>`)}
            ${campo("Senha", `${icon("i-lock")}<input name="senha" type="password" autocomplete="current-password" required><button class="olho" type="button" aria-label="Mostrar senha" aria-pressed="false">${icon("i-eye")}</button>`)}
            <p class="form-erro" role="alert" hidden></p>
            <button class="btn btn-ouro" type="submit">${modoAdmin ? "Entrar na administração" : "Entrar"}</button>
            ${modoAdmin ? "" : `<a class="btn btn-linha" href="https://wa.me/${esc(CFG.whatsapp || "")}" target="_blank" rel="noopener">${icon("i-message")}Contatar o escritório</a>`}
          </form>
          <p class="dica-senha">Esqueceu a senha? Fale com a administração.</p>
          ${faixaDemo()}
        </section>
        <footer class="login-rodape">
          ${modoAdmin
            ? `<a class="rodape-link" href="#/login">${icon("i-arrow-left", "ic peq")}Painel do escritório</a>`
            : `<a class="rodape-link" href="#/admin/login">${icon("i-shield", "ic peq")}Administração</a>`}
        </footer>
      </main>`;

    const form = app.querySelector("form");
    const erro = form.querySelector(".form-erro");
    ligarOlho(form);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const login = form.login.value.trim(), senha = form.senha.value;
      if (!login || !senha) { aviso(erro, "Preencha login e senha."); return; }
      enviando(form.querySelector("[type=submit]"), erro, async () => {
        await API.entrar(login, senha);
        usuario = await API.sessao();
        if (modoAdmin && !eSuper()) {
          await API.sair();
          usuario = null;
          throw new Error("Este acesso não tem permissão de administração.");
        }
        location.hash = modoAdmin ? "#/admin" : "#/painel";
      });
    });
  }

  function ligarOlho(raiz) {
    raiz.querySelectorAll(".olho").forEach((b) => b.addEventListener("click", () => {
      const i = b.parentElement.querySelector("input");
      const mostrar = i.type === "password";
      i.type = mostrar ? "text" : "password";
      b.setAttribute("aria-pressed", String(mostrar));
      b.setAttribute("aria-label", mostrar ? "Ocultar senha" : "Mostrar senha");
      b.innerHTML = icon(mostrar ? "i-eye-off" : "i-eye");
    }));
  }

  function telaNovaSenha() {
    app.innerHTML = `
      <main class="login">
        <section class="login-cartao entra">
          ${logoVertical}
          <form class="login-form" novalidate>
            <h1 class="titulo-int centro">Criar <em>nova senha</em></h1>
            ${campo("Nova senha", `${icon("i-lock")}<input name="s1" type="password" autocomplete="new-password" required>`)}
            ${campo("Repita a senha", `${icon("i-lock")}<input name="s2" type="password" autocomplete="new-password" required>`)}
            <p class="form-erro" role="alert" hidden></p>
            <button class="btn btn-ouro" type="submit">Salvar senha</button>
          </form>
        </section>
      </main>`;
    const form = app.querySelector("form");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const erro = form.querySelector(".form-erro");
      if (form.s1.value.length < 8) { aviso(erro, "Use pelo menos 8 caracteres."); return; }
      if (form.s1.value !== form.s2.value) { aviso(erro, "As senhas não são iguais."); return; }
      enviando(form.querySelector("[type=submit]"), erro, async () => {
        await API.novaSenha(form.s1.value);
        pedirSenha = false;
        location.hash = "#/painel";
      });
    });
  }

  /* ---------- Navegação ---------- */
  const menuVisivel = () => D.menu
    .map((g) => ({ ...g, itens: g.itens.filter((i) => pode(i.pode)) }))
    .filter((g) => g.itens.length);

  const linkNav = (i, cls) => i.url
    ? `<a class="${cls}" href="${esc(i.url)}" target="_blank" rel="noopener"><span>${esc(i.rotulo)}</span>${icon("i-external", "ic peq")}</a>`
    : `<a class="${cls}" href="${i.rota}" ${location.hash === i.rota ? 'aria-current="page"' : ""}><span>${esc(i.rotulo)}</span>${icon("i-chevron-right", "ic peq")}</a>`;

  function navHtml() {
    return `
      <a class="nav-link nav-inicio" href="#/painel" ${location.hash === "#/painel" ? 'aria-current="page"' : ""}>${icon("i-home", "ic peq")}<span>Início</span></a>
      ${menuVisivel().map((g) => `
        <p class="nav-grupo">${icon(g.icone, "ic peq")}${esc(g.titulo)}</p>
        ${g.itens.map((i) => linkNav(i, "nav-link")).join("")}`).join("")}
      ${eSuper() ? `<p class="nav-grupo">${icon("i-shield", "ic peq")}Administração</p>${linkNav({ rotulo: "Gestão de acessos", rota: "#/admin" }, "nav-link")}` : ""}`;
  }
  const cartaoUsuario = () => `
    <div class="usuario-mini">
      <span class="avatar">${esc(iniciais(usuario.nome))}</span>
      <span class="usuario-mini-txt"><strong>${esc(usuario.nome)}</strong><small>${esc(usuario.cargo || PAPEL_NOME[usuario.papel] || "")}</small></span>
      <button class="topo-btn sair-btn" type="button" aria-label="Sair">${icon("i-logout", "ic peq")}</button>
    </div>`;

  async function sair() {
    await API.sair();
    usuario = null;
    location.hash = "#/login";
  }

  /* ---------- Painel (início) ---------- */
  function telaPainel() {
    const grupos = menuVisivel();
    app.innerHTML = `
      <main class="tela tela-painel">
        ${logoHorizontal}
        <p class="ola">Olá, <strong>${esc(usuario.nome)}</strong>${usuario.cargo ? ` · ${esc(usuario.cargo)}` : ""}</p>
        <h1 class="titulo"><span class="ouro">Painel de</span> acesso rápido</h1>
        ${usuario.semPerfil ? `<p class="form-erro">Seu acesso ainda não foi configurado. Fale com a administração.</p>` : ""}
        ${!grupos.length && !eSuper() ? `<p class="vazio">Nenhuma área liberada para o seu acesso ainda.</p>` : ""}
        <div class="sanfona">
          ${grupos.map((g, n) => `
            <section class="grupo ${n === 0 ? "aberto" : ""}">
              <button class="grupo-cab" aria-expanded="${n === 0}" aria-controls="g-${g.id}">
                <span class="grupo-ic">${icon(g.icone)}</span>
                <span class="grupo-nome">${esc(g.titulo)}</span>
                ${icon("i-chevron-down", "ic seta")}
              </button>
              <div class="grupo-corpo" id="g-${g.id}"><div class="grupo-lista">${g.itens.map((i) => linkNav(i, "grupo-link")).join("")}</div></div>
            </section>`).join("")}
        </div>
        ${eSuper() ? `<a class="btn btn-linha btn-admin" href="#/admin">${icon("i-shield")}Gestão de acessos</a>` : ""}
        <button class="sair" type="button">${icon("i-logout", "ic peq")}Sair</button>
        ${faixaDemo()}
      </main>`;
    app.querySelectorAll(".grupo-cab").forEach((b) => b.addEventListener("click", () => {
      const aberto = b.getAttribute("aria-expanded") === "true";
      b.setAttribute("aria-expanded", String(!aberto));
      b.closest(".grupo").classList.toggle("aberto", !aberto);
    }));
    app.querySelector(".sair").addEventListener("click", sair);
    animar(app);
    if (pode("protocolos_ver")) API.protocolos().then((ps) => {
      const n = ps.filter((p) => p.prazo && !["Deferido", "Indeferido", "Arquivado"].includes(p.situacao) && p.prazo <= hojeISO7()).length;
      if (!n || location.hash !== "#/painel") return;
      const a = document.createElement("a");
      a.className = "alerta-prazo entra";
      a.href = "#/protocolos";
      a.innerHTML = `${icon("i-clock", "ic peq")}<span><strong>${n} protocolo${n === 1 ? "" : "s"}</strong> com prazo em até 7 dias ou vencido</span>${icon("i-chevron-right", "ic peq")}`;
      app.querySelector(".sanfona").before(a);
    }).catch(() => {});
  }

  /* ---------- Estrutura das telas internas ---------- */
  function interna(titulo, destaque, { acoes = "", voltar = "#/painel" } = {}) {
    app.innerHTML = `
      <div class="layout">
        <aside class="lateral" aria-label="Menu principal">
          <a class="lateral-marca" href="#/painel">${logoHorizontal}</a>
          <nav class="lateral-nav">${navHtml()}</nav>
          ${cartaoUsuario()}
        </aside>
        <div class="principal">
          <header class="topo">
            <a class="topo-btn" href="${voltar}" aria-label="Voltar">${icon("i-arrow-left")}</a>
            <a class="topo-marca" href="#/painel" aria-label="Início"><img src="assets/marca/ga-ouro.png" width="240" height="161" alt="GA"></a>
            <button class="topo-btn" type="button" aria-label="Abrir menu" aria-expanded="false" aria-controls="gaveta">${icon("i-menu")}</button>
          </header>
          <main class="tela-interna">
            <div class="cabecalho">
              <h1 class="titulo-int">${esc(titulo)} <em>${esc(destaque)}</em></h1>
              ${acoes ? `<div class="cabecalho-acoes">${acoes}</div>` : ""}
            </div>
            ${faixaDemo()}
            <div class="conteudo">${esqueleto()}</div>
          </main>
        </div>
      </div>
      <div class="gaveta-fundo" hidden></div>
      <nav class="gaveta" id="gaveta" aria-label="Menu" hidden>
        <div class="gaveta-cab">${logoHorizontal}<button class="topo-btn" type="button" aria-label="Fechar menu">${icon("i-x")}</button></div>
        <div class="gaveta-nav">${navHtml()}</div>
        ${cartaoUsuario()}
      </nav>`;

    const gaveta = app.querySelector(".gaveta"), fundo = app.querySelector(".gaveta-fundo");
    const abrir = app.querySelector('[aria-controls="gaveta"]');
    const fechar = gaveta.querySelector('[aria-label="Fechar menu"]');
    const set = (v) => {
      gaveta.hidden = !v; fundo.hidden = !v;
      abrir.setAttribute("aria-expanded", String(v));
      document.documentElement.classList.toggle("gaveta-aberta", v);
      (v ? fechar : abrir).focus();
    };
    abrir.addEventListener("click", () => set(true));
    fechar.addEventListener("click", () => set(false));
    fundo.addEventListener("click", () => set(false));
    gaveta.addEventListener("keydown", (e) => e.key === "Escape" && set(false));
    app.querySelectorAll(".sair-btn").forEach((b) => b.addEventListener("click", sair));
    return app.querySelector(".conteudo");
  }

  const abas = (atual) => {
    const l = [["dashboard", "Dashboard", "dashboard"], ["clientes", "Clientes", "clientes_ver"], ["metas", "Metas", "metas_ver"], ["relatorios", "Relatórios", "relatorios"]].filter((a) => pode(a[2]));
    return l.length > 1 ? `<nav class="abas" aria-label="Comercial">${l.map(([id, r]) => `<a href="#/comercial/${id}" ${id === atual ? 'aria-current="page"' : ""}>${r}</a>`).join("")}</nav>` : "";
  };

  const mesNav = () => `
    <div class="mes-nav">
      <button class="topo-btn" type="button" data-mes="-1" aria-label="Mês anterior">${icon("i-chevron-left")}</button>
      <span class="mes-nome" aria-live="polite">${nomeMes(mesFiltro)}</span>
      <button class="topo-btn" type="button" data-mes="1" aria-label="Próximo mês" ${mesFiltro >= mesAtual() ? "disabled" : ""}>${icon("i-chevron-right")}</button>
    </div>`;
  function ligarMes(area, recarregar) {
    area.querySelectorAll("[data-mes]").forEach((b) => b.addEventListener("click", () => {
      mesFiltro = somarMes(mesFiltro, Number(b.dataset.mes));
      if (mesFiltro > mesAtual()) mesFiltro = mesAtual();
      recarregar();
    }));
  }

  /* ---------- Indicadores ---------- */
  async function indicadores() {
    const { de, ate } = limites(mesFiltro);
    const ant = limites(somarMes(mesFiltro, -1));
    const ano = mesFiltro.slice(0, 4);
    const [clientes, contratosAno, contratosAnt, metas] = await Promise.all([
      API.clientes(), API.contratos(`${ano}-01-01`, `${ano}-12-31`), API.contratos(ant.de, ant.ate), API.metas(de, de)
    ]);
    const noMes = (c, l) => { const d = String(c.criado_em).slice(0, 10); return d >= l.de && d <= l.ate; };
    const doMes = contratosAno.filter((c) => c.data >= de && c.data <= ate);
    const cliMes = clientes.filter((c) => noMes(c, { de, ate })).length;
    const cliAnt = clientes.filter((c) => noMes(c, ant)).length;
    const valorMes = soma(doMes);
    const coletiva = metas.find((m) => m.tipo === "Coletiva");
    return {
      clientes, doMes, contratosAno,
      mensal: MESES.map((m, i) => ({ mes: m, valor: soma(contratosAno.filter((c) => Number(c.data.slice(5, 7)) === i + 1)) })),
      kpis: [
        { rotulo: "Clientes cadastrados", valor: clientes.length.toLocaleString("pt-BR"), variacao: variacao(cliMes, cliAnt), dica: `${cliMes} novos no mês`, icone: "i-users" },
        { rotulo: "Contratos no mês", valor: doMes.length.toLocaleString("pt-BR"), variacao: variacao(doMes.length, contratosAnt.length), icone: "i-file" },
        { rotulo: "Valor fechado", valor: brl(valorMes), variacao: variacao(valorMes, soma(contratosAnt)), icone: "i-trending" },
        { rotulo: "Meta do mês", valor: coletiva ? `${Math.round((valorMes / coletiva.alvo) * 100)}%` : "—", dica: coletiva ? `de ${brl(coletiva.alvo)}` : "sem meta definida", icone: "i-target" }
      ]
    };
  }

  const kpiCards = (kpis) => `
    <div class="kpis">
      ${kpis.map((k) => `
        <article class="card kpi">
          <div class="kpi-topo"><span class="kpi-ic">${icon(k.icone, "ic peq")}</span>
          ${k.variacao == null ? "" : `<span class="var ${k.variacao < 0 ? "neg" : ""}">${k.variacao > 0 ? "+" : ""}${k.variacao.toLocaleString("pt-BR")}%</span>`}</div>
          <p class="kpi-rot">${esc(k.rotulo)}</p>
          <p class="kpi-val">${esc(k.valor)}</p>
          ${k.dica ? `<p class="kpi-dica">${esc(k.dica)}</p>` : ""}
        </article>`).join("")}
    </div>`;

  function grafico(mensal) {
    const max = Math.max(1, ...mensal.map((m) => m.valor));
    const atual = Number(mesFiltro.slice(5, 7)) - 1;
    return `
      <article class="card">
        <h2 class="card-tit">Resultados <em>mensais</em> <small>${mesFiltro.slice(0, 4)}</small></h2>
        <div class="barras" role="img" aria-label="Valor fechado por mês em ${mesFiltro.slice(0, 4)}">
          ${mensal.map((m, i) => `
            <div class="barra ${i === atual ? "atual" : ""}" title="${m.mes}: ${brl(m.valor)}">
              <span style="--h:${Math.round((m.valor / max) * 100)}%"></span><small>${m.mes}</small>
            </div>`).join("")}
        </div>
      </article>`;
  }

  function barrasH(titulo, destaque, lista, { vazio = "Sem dados.", cor = false, max = 7 } = {}) {
    const top = lista.slice(0, max);
    const m = Math.max(1, ...top.map((x) => x[1]));
    return `
      <article class="card">
        <h2 class="card-tit">${titulo} <em>${destaque}</em></h2>
        ${top.length ? `<ul class="barras-h">${top.map(([r, n]) => `
          <li><div class="bh-rot"><span>${esc(r)}</span><strong>${n}</strong></div>
          <div class="bh-trilho"><span class="${cor ? "c-" + corFase(r) : ""}" style="width:${Math.max(4, Math.round((n / m) * 100))}%"></span></div></li>`).join("")}</ul>`
          : `<p class="vazio">${vazio}</p>`}
      </article>`;
  }

  /* ---------- Dashboard comercial ---------- */
  function comDashboard() {
    const area = interna("Painel", "comercial");
    const desenhar = async () => {
      area.innerHTML = abas("dashboard") + esqueleto(4);
      try {
        const d = await indicadores();
        const movs = [
          ...d.contratosAno.map((c) => ({ quando: c.criado_em || c.data, ic: "i-file", texto: `Contrato fechado — ${c.cliente_nome}`, valor: brl(c.valor) })),
          ...d.clientes.map((c) => ({ quando: c.criado_em, ic: "i-user", texto: `Cliente cadastrado — ${c.nome}`, valor: c.area || "" }))
        ].sort((a, b) => (String(b.quando) > String(a.quando) ? 1 : -1)).slice(0, 6);
        area.innerHTML = `
          ${abas("dashboard")}
          ${mesNav()}
          ${kpiCards(d.kpis)}
          ${grafico(d.mensal)}
          <div class="dois">
            ${barrasH("Clientes por", "fase", contar(d.clientes, "status"), { cor: true, max: 11 })}
            ${barrasH("Benefícios mais", "procurados", contar(d.clientes, "area"))}
          </div>
          <article class="card">
            <h2 class="card-tit">Últimas <em>movimentações</em></h2>
            ${movs.length ? `<ul class="movs">${movs.map((m) => `<li><span class="mov-ic">${icon(m.ic, "ic peq")}</span><div><p>${esc(m.texto)}</p><small>${dataBR(m.quando)}${m.valor ? " · " + esc(m.valor) : ""}</small></div></li>`).join("")}</ul>` : `<p class="vazio">Nada registrado ainda.</p>`}
          </article>`;
        ligarMes(area, desenhar);
        animar(area);
      } catch (e) { area.innerHTML = abas("dashboard") + erroTela(e); tentarDeNovo(area, desenhar); }
    };
    desenhar();
  }

  /* ---------- Clientes ---------- */
  function formCliente(c = {}) {
    const idd = idade(c.nascimento);
    return `
      <form class="form-cliente" novalidate>
        <fieldset class="secao" ${pode("clientes_editar") ? "" : "disabled"}>
          <legend>${icon("i-user", "ic peq")}Dados pessoais</legend>
          <div class="grade">
            ${campo("Nome completo *", inp("nome", c.nome, 'required maxlength="120"'), { cls: "inteiro" })}
            ${campo("CPF", inp("cpf", c.cpf, 'inputmode="numeric" data-mascara="cpf" placeholder="000.000.000-00"'))}
            ${campo("Data de nascimento", `<input name="nascimento" type="date" value="${esc(c.nascimento || "")}" max="${hojeISO()}">`, { dica: `<span data-idade>${idd != null ? idd + " anos" : ""}</span>` })}
            ${campo("Telefone / WhatsApp", inp("telefone", c.telefone, 'type="tel" inputmode="tel" data-mascara="tel" placeholder="(88) 90000-0000"'))}
            ${campo("E-mail", inp("email", c.email, 'type="email" inputmode="email" maxlength="120"'))}
          </div>
        </fieldset>
        <fieldset class="secao" ${pode("clientes_editar") ? "" : "disabled"}>
          <legend>${icon("i-file", "ic peq")}Previdenciário</legend>
          <div class="grade">
            ${campoSel("Benefício pretendido", "area", opts(D.beneficios, c.area, "Selecione"), { cls: "inteiro" })}
            ${campoSel("Fase do processo", "status", opts(D.fases.map((f) => f.nome), c.status || "Primeiro contato"))}
            ${campo("NIT / PIS", inp("nit", c.nit, 'inputmode="numeric" data-mascara="nit"'))}
            ${campo("Número do benefício (NB)", inp("nb", c.nb, 'inputmode="numeric" data-mascara="nb"'))}
            ${campo("DER (data do requerimento)", `<input name="der" type="date" value="${esc(c.der || "")}">`)}
          </div>
        </fieldset>
        <fieldset class="secao" ${pode("clientes_editar") ? "" : "disabled"}>
          <legend>${icon("i-map", "ic peq")}Endereço</legend>
          <div class="grade">
            ${campo("CEP", inp("cep", c.cep, 'inputmode="numeric" data-mascara="cep" placeholder="00000-000"'), { dica: '<span data-cep-status></span>' })}
            ${campo("Cidade", inp("cidade", c.cidade, 'maxlength="80"'))}
            ${campo("Endereço", inp("endereco", c.endereco, 'maxlength="160"'), { cls: "inteiro" })}
            ${campoSel("UF", "uf", opts(D.ufs, c.uf || "CE", "—"))}
          </div>
        </fieldset>
        <fieldset class="secao" ${pode("clientes_editar") ? "" : "disabled"}>
          <legend>${icon("i-message", "ic peq")}Atendimento</legend>
          <div class="grade">
            ${campoSel("Origem do cliente", "origem", opts(D.origens, c.origem, "Selecione"))}
            ${campo("Responsável", inp("responsavel", c.responsavel || (c.id ? "" : usuario.nome), 'maxlength="80" list="lista-resp"'))}
            <label class="campo inteiro"><span class="campo-rot">Observações</span><span class="campo-caixa area-texto"><textarea name="observacoes" rows="3" maxlength="2000">${esc(c.observacoes || "")}</textarea></span></label>
          </div>
        </fieldset>
        <p class="form-erro" role="alert" hidden></p>
      </form>`;
  }

  async function abrirCliente(c, aoSalvar, responsaveis = []) {
    const editar = pode("clientes_editar");
    const novo = !c;
    c = c || {};
    const m = modal({
      titulo: novo ? "Novo cliente" : esc(c.nome),
      largura: "modal-grande",
      corpo: formCliente(c) + `<datalist id="lista-resp">${responsaveis.map((r) => `<option value="${esc(r)}">`).join("")}</datalist>`,
      rodape: `
        ${!novo && pode("clientes_apagar") ? `<button class="btn btn-texto perigo" type="button" data-apagar>${icon("i-trash", "ic peq")}Excluir</button>` : ""}
        <span class="espaco"></span>
        <button class="btn btn-linha" type="button" data-cancelar>${editar ? "Cancelar" : "Fechar"}</button>
        ${editar ? `<button class="btn btn-ouro" type="button" data-salvar>${novo ? "Cadastrar cliente" : "Salvar alterações"}</button>` : ""}`
    });
    const f = m.el.querySelector("form");
    const erro = f.querySelector(".form-erro");
    UI.aplicarMascaras(f);
    m.el.querySelector("[data-cancelar]").addEventListener("click", m.fechar);
    f.nascimento.addEventListener("change", () => { const a = idade(f.nascimento.value); m.el.querySelector("[data-idade]").textContent = a != null ? `${a} anos` : ""; });
    f.cep.addEventListener("input", async () => {
      const d = UI.digitos(f.cep.value), st = m.el.querySelector("[data-cep-status]");
      if (d.length !== 8) { st.textContent = ""; return; }
      st.textContent = "Buscando endereço…";
      try {
        const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
        const j = await r.json();
        if (j.erro) { st.textContent = "CEP não encontrado."; return; }
        if (!f.endereco.value) f.endereco.value = [j.logradouro, j.bairro].filter(Boolean).join(", ");
        f.cidade.value = j.localidade || f.cidade.value;
        if (j.uf) { f.uf.value = j.uf; f.uf._atualizar && f.uf._atualizar(); }
        st.textContent = "Endereço preenchido.";
      } catch { st.textContent = "Não foi possível buscar o CEP."; }
    });
    const apagar = m.el.querySelector("[data-apagar]");
    if (apagar) apagar.addEventListener("click", async () => {
      if (!(await confirmar(`Excluir o cadastro de ${c.nome}? Os contratos já lançados continuam, mas ficam sem vínculo com este cadastro.`, { ok: "Excluir", perigo: true }))) return;
      try { await API.apagarCliente(c.id); toast("Cliente excluído."); m.fechar(); aoSalvar(); }
      catch (e) { toast(e.message, "erro"); }
    });
    const salvar = m.el.querySelector("[data-salvar]");
    if (salvar) salvar.addEventListener("click", () => {
      const nome = f.nome.value.trim();
      if (!nome) { aviso(erro, "Digite o nome do cliente."); f.nome.focus(); return; }
      if (f.cpf.value && !UI.cpfValido(f.cpf.value)) { aviso(erro, "CPF inválido. Confira os números."); f.cpf.focus(); return; }
      if (f.email.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim())) { aviso(erro, "E-mail inválido."); f.email.focus(); return; }
      const dados = {
        nome, cpf: vazioNull(f.cpf.value), nascimento: vazioNull(f.nascimento.value), telefone: vazioNull(f.telefone.value),
        email: vazioNull(f.email.value.toLowerCase()), area: vazioNull(f.area.value), status: f.status.value,
        nit: vazioNull(f.nit.value), nb: vazioNull(f.nb.value), der: vazioNull(f.der.value), cep: vazioNull(f.cep.value),
        cidade: vazioNull(f.cidade.value), endereco: vazioNull(f.endereco.value), uf: vazioNull(f.uf.value),
        origem: vazioNull(f.origem.value), responsavel: vazioNull(f.responsavel.value), observacoes: vazioNull(f.observacoes.value)
      };
      enviando(salvar, erro, async () => {
        if (novo) await API.salvarCliente(dados); else await API.editarCliente(c.id, dados);
        toast(novo ? "Cliente cadastrado." : "Alterações salvas.");
        m.fechar();
        aoSalvar();
      });
    });
  }

  function comClientes() {
    const area = interna("Clientes", "", {
      acoes: pode("clientes_editar") ? `<button class="btn btn-ouro btn-acao" type="button" data-novo>${icon("i-plus", "ic peq")}Novo cliente</button>` : ""
    });
    let todos = [], limite = 24;
    const filtros = { busca: "", fase: "", ben: "" };
    const responsaveis = () => [...new Set(todos.map((c) => c.responsavel).filter(Boolean))].sort();

    function lista() {
      const t = UI.semAcento(filtros.busca), dg = UI.digitos(filtros.busca);
      return todos.filter((c) =>
        (!t || UI.semAcento(c.nome).includes(t) || (dg && (UI.digitos(c.cpf).includes(dg) || UI.digitos(c.telefone).includes(dg) || UI.digitos(c.nb).includes(dg)))) &&
        (!filtros.fase || c.status === filtros.fase) && (!filtros.ben || c.area === filtros.ben));
    }
    function render() {
      const l = lista();
      const alvo = area.querySelector(".lista-cli");
      area.querySelector("[data-total]").textContent = `${l.length} de ${todos.length} cliente${todos.length === 1 ? "" : "s"}`;
      alvo.innerHTML = l.length ? l.slice(0, limite).map((c, i) => {
        const a = idade(c.nascimento);
        const wpp = UI.digitos(c.telefone);
        return `
        <article class="card cli" data-i="${todos.indexOf(c)}">
          <button class="cli-abrir" type="button" aria-label="Abrir cadastro de ${esc(c.nome)}"></button>
          <span class="avatar">${esc(iniciais(c.nome))}</span>
          <div class="cli-txt">
            <p class="cli-nome">${esc(c.nome)}</p>
            <p class="cli-info">${[c.cpf, a != null ? a + " anos" : "", c.cidade].filter(Boolean).map(esc).join(" · ") || "Sem dados pessoais"}</p>
            <p class="cli-ben">${esc(c.area || "Benefício não informado")}</p>
          </div>
          <div class="cli-lado">
            <span class="selo c-${corFase(c.status)}">${esc(c.status || "—")}</span>
            ${wpp.length >= 10 ? `<a class="topo-btn wpp" href="https://wa.me/55${wpp}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(c.nome)}">${icon("i-message", "ic peq")}</a>` : ""}
          </div>
        </article>`;
      }).join("") + (l.length > limite ? `<button class="btn btn-linha mais" type="button" data-mais>Mostrar mais (${l.length - limite})</button>` : "")
        : `<div class="card estado-vazio">${icon("i-users")}<p>${todos.length ? "Nenhum cliente com esses filtros." : "Nenhum cliente cadastrado ainda."}</p></div>`;
      animar(alvo);
    }
    const carregar = async () => {
      area.innerHTML = abas("clientes") + esqueleto(5);
      try { todos = await API.clientes(); }
      catch (e) { area.innerHTML = abas("clientes") + erroTela(e); tentarDeNovo(area, carregar); return; }
      area.innerHTML = `
        ${abas("clientes")}
        <div class="filtros card">
          ${campo("Buscar", `${icon("i-search")}<input type="search" data-busca placeholder="Nome, CPF, telefone ou NB" value="${esc(filtros.busca)}">`, { cls: "f-busca" })}
          ${campoSel("Fase", "f_fase", opts(D.fases.map((x) => x.nome), filtros.fase, "Todas as fases"))}
          ${campoSel("Benefício", "f_ben", opts(D.beneficios, filtros.ben, "Todos os benefícios"))}
        </div>
        <p class="periodo" data-total></p>
        <div class="lista-cli"></div>`;
      UI.aprimorar(area);
      area.querySelector("[data-busca]").addEventListener("input", (e) => { filtros.busca = e.target.value; limite = 24; render(); });
      area.querySelector('[name="f_fase"]').addEventListener("change", (e) => { filtros.fase = e.target.value; limite = 24; render(); });
      area.querySelector('[name="f_ben"]').addEventListener("change", (e) => { filtros.ben = e.target.value; limite = 24; render(); });
      area.querySelector(".lista-cli").addEventListener("click", (e) => {
        if (e.target.closest("[data-mais]")) { limite += 24; render(); return; }
        if (e.target.closest(".wpp")) return;
        const card = e.target.closest(".cli");
        if (card) abrirCliente(todos[Number(card.dataset.i)], carregar, responsaveis());
      });
      render();
    };
    const novo = app.querySelector("[data-novo]");
    if (novo) novo.addEventListener("click", () => abrirCliente(null, carregar, responsaveis()));
    carregar();
  }

  /* ---------- Metas ---------- */
  function comMetas() {
    const area = interna("Metas", "comerciais", {
      acoes: pode("metas_editar") ? `<button class="btn btn-ouro btn-acao" type="button" data-nova>${icon("i-target", "ic peq")}Definir meta</button>` : ""
    });
    let vendedores = [];
    const desenhar = async () => {
      area.innerHTML = abas("metas") + esqueleto(3);
      try {
        const { de, ate } = limites(mesFiltro);
        const meses = [];
        for (let i = 5; i >= 0; i--) meses.push(somarMes(mesFiltro, -i));
        const ini = limites(meses[0]).de;
        const [metas, contratos] = await Promise.all([API.metas(ini, de), API.contratos(ini, ate)]);
        const doMes = contratos.filter((c) => c.data >= de);
        vendedores = [...new Set(contratos.map((c) => c.vendedor).filter(Boolean))].sort();
        const metasMes = metas.filter((x) => x.mes === de);
        const atingido = (meta, lista) => soma(meta.tipo === "Coletiva" ? lista : lista.filter((c) => (c.vendedor || "").toLowerCase() === meta.nome.toLowerCase()));
        area.innerHTML = `
          ${abas("metas")}
          ${mesNav()}
          <div class="metas">
            ${metasMes.length ? metasMes.map((x) => {
              const at = atingido(x, doMes), p = Math.round((at / x.alvo) * 100);
              return `
              <article class="card meta ${p >= 100 ? "batida" : ""}">
                <div class="meta-cab"><p>${esc(x.tipo === "Coletiva" ? "Meta da equipe" : x.nome)}</p><span class="selo">${x.tipo}</span></div>
                <p class="meta-pct">${p}%</p>
                <div class="progresso" role="progressbar" aria-valuenow="${Math.min(p, 100)}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(x.nome)}"><span style="width:${Math.min(p, 100)}%"></span></div>
                <p class="meta-num">${brl(at)} de ${brl(x.alvo)}${p < 100 ? ` · faltam ${brl(x.alvo - at)}` : " · meta batida"}</p>
                ${pode("metas_editar") ? `<button class="btn-texto perigo" type="button" data-apagar="${x.id}">${icon("i-trash", "ic peq")}Remover</button>` : ""}
              </article>`;
            }).join("") : `<div class="card estado-vazio">${icon("i-target")}<p>Nenhuma meta para ${nomeMes(mesFiltro)}.</p></div>`}
          </div>
          <article class="card">
            <h2 class="card-tit">Histórico da <em>equipe</em></h2>
            <ul class="historico">
              ${meses.slice().reverse().map((ym) => {
                const l = limites(ym), mc = metas.find((x) => x.mes === l.de && x.tipo === "Coletiva");
                const at = soma(contratos.filter((c) => c.data >= l.de && c.data <= l.ate));
                const p = mc ? Math.round((at / mc.alvo) * 100) : null;
                return `<li><span>${nomeMes(ym)}</span><strong>${brl(at)}</strong><span class="selo ${p == null ? "" : p >= 100 ? "c-ok" : "c-alerta"}">${p == null ? "sem meta" : p + "%"}</span></li>`;
              }).join("")}
            </ul>
          </article>`;
        ligarMes(area, desenhar);
        area.querySelectorAll("[data-apagar]").forEach((b) => b.addEventListener("click", async () => {
          if (!(await confirmar("Remover esta meta?", { ok: "Remover", perigo: true }))) return;
          try { await API.apagarMeta(Number(b.dataset.apagar)); toast("Meta removida."); desenhar(); } catch (e) { toast(e.message, "erro"); }
        }));
        animar(area);
      } catch (e) { area.innerHTML = abas("metas") + erroTela(e); tentarDeNovo(area, desenhar); }
    };
    const nova = app.querySelector("[data-nova]");
    if (nova) nova.addEventListener("click", () => {
      const { de } = limites(mesFiltro);
      const m = modal({
        titulo: `Meta de ${nomeMes(mesFiltro)}`,
        largura: "modal-pequeno",
        corpo: `<form class="grade" novalidate>
          ${campoSel("Tipo", "tipo", opts([["Coletiva", "Da equipe (coletiva)"], ["Individual", "Individual"]], "Coletiva"), { cls: "inteiro" })}
          ${campo("Vendedor", inp("nome", "", `list="lista-vend" placeholder="Nome de quem vende"`), { cls: "inteiro campo-vend" })}
          <datalist id="lista-vend">${vendedores.map((v) => `<option value="${esc(v)}">`).join("")}</datalist>
          ${campo("Valor da meta (R$)", inp("alvo", "", 'inputmode="numeric" data-mascara="moeda" placeholder="0,00"'), { cls: "inteiro" })}
          <p class="form-erro inteiro" role="alert" hidden></p></form>`,
        rodape: `<span class="espaco"></span><button class="btn btn-linha" type="button" data-cancelar>Cancelar</button><button class="btn btn-ouro" type="button" data-salvar>Salvar meta</button>`
      });
      const f = m.el.querySelector("form"), erro = f.querySelector(".form-erro");
      UI.aplicarMascaras(f);
      const vend = m.el.querySelector(".campo-vend");
      const sync = () => { vend.hidden = f.tipo.value === "Coletiva"; };
      f.tipo.addEventListener("change", sync); sync();
      m.el.querySelector("[data-cancelar]").addEventListener("click", m.fechar);
      const b = m.el.querySelector("[data-salvar]");
      b.addEventListener("click", () => {
        const tipo = f.tipo.value, nome = tipo === "Coletiva" ? "Equipe" : f.nome.value.trim(), alvo = UI.lerMoeda(f.alvo.value);
        if (!nome) { aviso(erro, "Digite o nome do vendedor."); return; }
        if (!(alvo > 0)) { aviso(erro, "Digite o valor da meta."); return; }
        enviando(b, erro, async () => { await API.salvarMeta({ mes: de, nome, tipo, alvo }); toast("Meta salva."); m.fechar(); desenhar(); });
      });
    });
    desenhar();
  }

  /* ---------- Relatórios ---------- */
  function baixarCSV(nome, cab, linhas) {
    const cel = (v) => { const s = String(v == null ? "" : v); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const txt = "\ufeff" + [cab, ...linhas].map((l) => l.map(cel).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" }));
    a.download = `${nome}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function imprimir(titulo, cab, linhas) {
    let el = document.getElementById("impressao");
    if (!el) { el = document.createElement("section"); el.id = "impressao"; document.body.appendChild(el); }
    el.innerHTML = `
      <img src="assets/marca/logo-horizontal.png" alt="${ALT}" class="imp-logo">
      <h1>${esc(titulo)}</h1><p>Gerado em ${dataBR(hojeISO())} por ${esc(usuario.nome)}</p>
      <table><thead><tr>${cab.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
      <tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    const logo = el.querySelector("img");
    const ir = () => window.print();
    if (logo.complete) ir(); else { logo.onload = ir; logo.onerror = ir; }
  }
  const RELATORIOS = [
    { id: "clientes", titulo: "Cadastro de clientes", desc: "Todos os clientes com dados previdenciários", async dados() {
      const cs = await API.clientes();
      return [["Cadastro", "Nome", "CPF", "Nascimento", "Telefone", "Cidade/UF", "Benefício", "Fase", "NB", "DER", "Origem", "Responsável"],
        cs.map((c) => [dataBR(c.criado_em), c.nome, c.cpf, dataBR(c.nascimento), c.telefone, [c.cidade, c.uf].filter(Boolean).join("/"), c.area, c.status, c.nb, dataBR(c.der), c.origem, c.responsavel])];
    } },
    { id: "contratos", titulo: "Contratos do mês", desc: "Contratos fechados no mês escolhido", async dados() {
      const { de, ate } = limites(mesFiltro); const cs = await API.contratos(de, ate);
      return [["Data", "Cliente", "Benefício", "Honorário", "Valor", "%", "Vendedor", "Origem", "Pós-venda"],
        cs.map((c) => [dataBR(c.data), c.cliente_nome, c.area, c.tipo_honorario, brl2(c.valor), c.percentual == null ? "" : c.percentual + "%", c.vendedor, c.origem, c.pos_venda])];
    } },
    { id: "desempenho", titulo: "Desempenho por vendedor", desc: "Contratos, valor e ticket médio no mês", async dados() {
      const { de, ate } = limites(mesFiltro); const cs = await API.contratos(de, ate); const por = {};
      cs.forEach((c) => { const v = c.vendedor || "Sem vendedor"; por[v] = por[v] || { n: 0, t: 0 }; por[v].n++; por[v].t += c.valor; });
      return [["Vendedor", "Contratos", "Valor fechado", "Ticket médio"], Object.entries(por).sort((a, b) => b[1].t - a[1].t).map(([v, x]) => [v, x.n, brl2(x.t), brl2(x.t / x.n)])];
    } },
    { id: "beneficios", titulo: "Clientes por benefício e fase", desc: "Visão da carteira previdenciária", async dados() {
      const cs = await API.clientes(); const m = {};
      cs.forEach((c) => { const k = `${c.area || "Não informado"}|${c.status || "—"}`; m[k] = (m[k] || 0) + 1; });
      return [["Benefício", "Fase", "Clientes"], Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, n]) => [...k.split("|"), n])];
    } },
    { id: "todos-contratos", titulo: "Contratos gerais", desc: "Todos os contratos do escritório", async dados() {
      const cs = await API.contratos();
      return [["Data", "Cliente", "Benefício", "Honorário", "Valor", "%", "Vendedor", "Origem", "Unidade", "Pós-venda", "Observações"],
        cs.map((c) => [dataBR(c.data), c.cliente_nome, c.area, c.tipo_honorario, brl2(c.valor), c.percentual == null ? "" : c.percentual + "%", c.vendedor, c.origem, c.unidade, c.pos_venda, c.observacoes])];
    }, pode: "contratos_ver" },
    { id: "protocolos", titulo: "Protocolos", desc: "Requerimentos, situação e prazos", async dados() {
      const ps = await API.protocolos();
      return [["Data", "Cliente", "Número", "Órgão", "Serviço", "Unidade", "Situação", "Resultado em", "Prazo", "Valor da causa", "Responsável", "Observações"],
        ps.map((p) => [dataBR(p.data_protocolo), p.cliente_nome, p.numero, p.orgao, p.servico, p.unidade, p.situacao, dataBR(p.data_resultado), dataBR(p.prazo), p.valor_causa ? brl2(p.valor_causa) : "", p.responsavel, p.observacoes])];
    }, pode: "protocolos_ver" },
    { id: "mensal", titulo: "Resultados mensais do ano", desc: "Contratos e valor mês a mês", async dados() {
      const a = mesFiltro.slice(0, 4); const cs = await API.contratos(`${a}-01-01`, `${a}-12-31`);
      return [["Mês", "Contratos", "Valor fechado"], MESES.map((m, i) => { const l = cs.filter((c) => Number(c.data.slice(5, 7)) === i + 1); return [`${m}/${a}`, l.length, brl2(soma(l))]; })];
    } },
    { id: "anual", titulo: "Comparativo anual", desc: "Este ano contra o ano anterior", async dados() {
      const a = Number(mesFiltro.slice(0, 4)); const cs = await API.contratos(`${a - 1}-01-01`, `${a}-12-31`);
      const v = (ano, i) => soma(cs.filter((c) => c.data.startsWith(`${ano}-${pad(i + 1)}`)));
      return [["Mês", String(a - 1), String(a), "Variação"], MESES.map((m, i) => { const x = v(a - 1, i), y = v(a, i), d = variacao(y, x); return [m, brl2(x), brl2(y), d == null ? "—" : `${d.toLocaleString("pt-BR")}%`]; })];
    } }
  ];
  function comRelatorios() {
    const area = interna("Relatórios", "comerciais");
    const desenhar = () => {
      area.innerHTML = `
        ${abas("relatorios")}
        ${mesNav()}
        <div class="rels">
          ${RELATORIOS.filter((r) => !r.pode || pode(r.pode)).map((r) => `
            <article class="card rel">
              <span class="grupo-ic">${icon("i-chart")}</span>
              <div><p class="rel-tit">${r.titulo}</p><p class="cli-info">${r.desc}</p></div>
              <div class="rel-acoes">
                <button class="btn-mini" type="button" data-rel="${r.id}" data-fmt="pdf">${icon("i-download", "ic peq")}PDF</button>
                <button class="btn-mini" type="button" data-rel="${r.id}" data-fmt="excel">${icon("i-download", "ic peq")}Excel</button>
              </div>
            </article>`).join("")}
        </div>
        <p class="nota">O Excel abre o arquivo .csv direto. No PDF, escolha “Salvar como PDF” na janela de impressão.</p>`;
      ligarMes(area, desenhar);
      animar(area);
    };
    area.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-rel]");
      if (!b) return;
      const r = RELATORIOS.find((x) => x.id === b.dataset.rel);
      b.disabled = true;
      try {
        const [cab, linhas] = await r.dados();
        if (!linhas.length) { toast("Não há dados para este relatório.", "erro"); return; }
        if (b.dataset.fmt === "excel") baixarCSV(`${r.id}-${mesFiltro}`, cab, linhas);
        else imprimir(`${r.titulo} — ${["clientes", "beneficios", "todos-contratos", "protocolos"].includes(r.id) ? dataBR(hojeISO()) : nomeMes(mesFiltro)}`, cab, linhas);
      } catch (err) { toast(err.message, "erro"); }
      finally { b.disabled = false; }
    });
    desenhar();
  }

  /* ---------- Contratos ---------- */
  async function abrirContrato(c, clientes, vendedores, aoSalvar) {
    const editar = pode("contratos_editar"), novo = !c;
    c = c || { data: hojeISO(), pos_venda: "Pendente", vendedor: usuario.nome };
    const listaCli = clientes.map((x) => [String(x.id), x.nome + (x.cpf ? ` — ${x.cpf}` : "")]);
    if (c.cliente_id == null && c.cliente_nome) listaCli.unshift(["", c.cliente_nome + " (sem cadastro)"]);
    const m = modal({
      titulo: novo ? "Novo contrato" : `Contrato — ${esc(c.cliente_nome)}`,
      largura: "modal-grande",
      corpo: `
        <form novalidate>
          <fieldset class="secao" ${editar ? "" : "disabled"}>
            <legend>${icon("i-file", "ic peq")}Contrato</legend>
            <div class="grade">
              ${clientes.length || c.cliente_nome ? campoSel("Cliente *", "cliente", opts(listaCli, c.cliente_id == null ? "" : String(c.cliente_id), novo ? "Selecione o cliente" : null), { cls: "inteiro" })
                : `<p class="aviso-inline inteiro">Cadastre o cliente na tela Clientes antes de lançar o contrato.</p>`}
              ${campo("Data do contrato *", `<input name="data" type="date" value="${esc(c.data)}" max="${hojeISO()}" required>`)}
              ${campoSel("Benefício", "area", opts(D.beneficios, c.area, "Selecione"))}
            </div>
          </fieldset>
          <fieldset class="secao" ${editar ? "" : "disabled"}>
            <legend>${icon("i-trending", "ic peq")}Honorários</legend>
            <div class="grade">
              ${campoSel("Tipo de honorário", "tipo_honorario", opts(D.honorarios, c.tipo_honorario || "Valor fixo"))}
              ${campo("Valor (R$) *", inp("valor", c.valor != null ? mascaras.moeda(Math.round(c.valor * 100)) : "", 'inputmode="numeric" data-mascara="moeda" placeholder="0,00"'))}
              ${campo("Percentual sobre atrasados (%)", inp("percentual", c.percentual == null ? "" : String(c.percentual).replace(".", ","), 'inputmode="decimal" maxlength="5" placeholder="30"'), { cls: "campo-pct" })}
            </div>
          </fieldset>
          <fieldset class="secao" ${editar ? "" : "disabled"}>
            <legend>${icon("i-users", "ic peq")}Venda e pós-venda</legend>
            <div class="grade">
              ${campo("Vendedor", inp("vendedor", c.vendedor, 'maxlength="80" list="lista-vend2"'))}
              <datalist id="lista-vend2">${vendedores.map((v) => `<option value="${esc(v)}">`).join("")}</datalist>
              ${campoSel("Origem", "origem", opts(D.origens, c.origem, "Selecione"))}
              ${campoSel("Pós-venda", "pos_venda", opts(D.posVenda, c.pos_venda))}
              ${campoSel("Unidade", "unidade", opts(D.unidades, c.unidade, "Selecione"))}
              <label class="campo inteiro"><span class="campo-rot">Observações</span><span class="campo-caixa area-texto"><textarea name="observacoes" rows="2" maxlength="2000">${esc(c.observacoes || "")}</textarea></span></label>
            </div>
          </fieldset>
          <p class="form-erro" role="alert" hidden></p>
        </form>`,
      rodape: `
        ${!novo && pode("contratos_apagar") ? `<button class="btn btn-texto perigo" type="button" data-apagar>${icon("i-trash", "ic peq")}Excluir</button>` : ""}
        <span class="espaco"></span>
        <button class="btn btn-linha" type="button" data-cancelar>${editar ? "Cancelar" : "Fechar"}</button>
        ${editar && (clientes.length || c.cliente_nome) ? `<button class="btn btn-ouro" type="button" data-salvar>${novo ? "Lançar contrato" : "Salvar alterações"}</button>` : ""}`
    });
    const f = m.el.querySelector("form"), erro = f.querySelector(".form-erro");
    UI.aplicarMascaras(f);
    m.el.querySelector("[data-cancelar]").addEventListener("click", m.fechar);
    const pct = m.el.querySelector(".campo-pct");
    const syncPct = () => { pct.hidden = f.tipo_honorario.value === "Valor fixo"; };
    f.tipo_honorario.addEventListener("change", syncPct); syncPct();
    if (f.cliente) f.cliente.addEventListener("change", () => {
      const cli = clientes.find((x) => String(x.id) === f.cliente.value);
      if (!cli) return;
      if (!f.area.value && cli.area) { f.area.value = cli.area; f.area._atualizar(); }
      if (!f.origem.value && cli.origem) { f.origem.value = cli.origem; f.origem._atualizar(); }
    });
    const apagar = m.el.querySelector("[data-apagar]");
    if (apagar) apagar.addEventListener("click", async () => {
      if (!(await confirmar(`Excluir o contrato de ${c.cliente_nome} (${brl2(c.valor)})?`, { ok: "Excluir", perigo: true }))) return;
      try { await API.apagarContrato(c.id); toast("Contrato excluído."); m.fechar(); aoSalvar(); } catch (e) { toast(e.message, "erro"); }
    });
    const salvar = m.el.querySelector("[data-salvar]");
    if (salvar) salvar.addEventListener("click", () => {
      const cli = clientes.find((x) => String(x.id) === f.cliente.value);
      if (!cli && !(f.cliente.value === "" && !novo && c.cliente_nome)) { aviso(erro, "Escolha o cliente."); return; }
      if (!f.data.value) { aviso(erro, "Escolha a data do contrato."); return; }
      const valor = UI.lerMoeda(f.valor.value);
      if (valor == null) { aviso(erro, "Digite o valor do contrato."); f.valor.focus(); return; }
      let percentual = null;
      if (f.tipo_honorario.value !== "Valor fixo" && f.percentual.value.trim()) {
        percentual = Number(f.percentual.value.replace(",", "."));
        if (!(percentual > 0 && percentual <= 100)) { aviso(erro, "Percentual deve ficar entre 0 e 100."); return; }
      }
      const dados = {
        data: f.data.value, cliente_id: cli ? cli.id : null, cliente_nome: cli ? cli.nome : c.cliente_nome,
        area: vazioNull(f.area.value), tipo_honorario: f.tipo_honorario.value, valor, percentual,
        vendedor: vazioNull(f.vendedor.value), origem: vazioNull(f.origem.value), pos_venda: f.pos_venda.value, unidade: vazioNull(f.unidade.value),
        observacoes: vazioNull(f.observacoes.value)
      };
      enviando(salvar, erro, async () => {
        if (novo) await API.salvarContrato(dados); else await API.editarContrato(c.id, dados);
        toast(novo ? "Contrato lançado." : "Alterações salvas.");
        m.fechar();
        mesFiltro = dados.data.slice(0, 7);
        aoSalvar();
      });
    });
  }

  const cardContrato = (c) => `
              <article class="card contrato" data-id="${c.id}">
                <button class="cli-abrir" type="button" aria-label="Abrir contrato de ${esc(c.cliente_nome)}"></button>
                <div class="contrato-cab"><p class="cli-nome">${esc(c.cliente_nome)}</p><span class="valor">${brl2(c.valor)}</span></div>
                <p class="cli-ben">${esc(c.area || "Benefício não informado")}</p>
                <p class="cli-info">${dataBR(c.data)}${c.vendedor ? " · " + esc(c.vendedor) : ""}${c.origem ? " · " + esc(c.origem) : ""}${c.unidade ? " · " + esc(c.unidade) : ""}</p>
                <p class="cli-info">${esc(c.tipo_honorario || "")}${c.percentual != null ? ` · ${String(c.percentual).replace(".", ",")}% dos atrasados` : ""}</p>
                <span class="selo ${c.pos_venda === "Feito" ? "c-ok" : c.pos_venda === "Pendente" ? "c-alerta" : "c-info"}">Pós-venda: ${esc(c.pos_venda)}</span>
              </article>`;
  const abasContratos = (atual) => `<nav class="abas" aria-label="Contratos">
      <a href="#/contratos" ${atual === "mes" ? 'aria-current="page"' : ""}>Do mês</a>
      <a href="#/contratos/gerais" ${atual === "gerais" ? 'aria-current="page"' : ""}>Contratos gerais</a></nav>`;

  function contratos(gerais = false) {
    const area = interna("Contratos", gerais ? "gerais" : "do mês", {
      acoes: pode("contratos_editar") ? `<button class="btn btn-ouro btn-acao" type="button" data-novo>${icon("i-plus", "ic peq")}Novo contrato</button>` : ""
    });
    let lista = [], clientes = [], vendedores = [], limite = 30;
    const f = { pos: "", busca: "", ano: "", ben: "", un: "" };
    const carregarClientes = async () => { try { clientes = await API.clientes(); } catch { clientes = []; } };

    function filtrados() {
      const t = UI.semAcento(f.busca);
      return lista.filter((c) => (!f.pos || c.pos_venda === f.pos) && (!f.ano || c.data.startsWith(f.ano)) && (!f.ben || c.area === f.ben) && (!f.un || c.unidade === f.un) &&
        (!t || UI.semAcento(c.cliente_nome).includes(t) || UI.semAcento(c.vendedor).includes(t)));
    }
    function renderLista() {
      const vis = filtrados(), total = soma(vis);
      area.querySelector(".resumo").innerHTML = `
        <div class="card resumo-item"><small>Contratos</small><strong>${vis.length}</strong></div>
        <div class="card resumo-item"><small>Valor fechado</small><strong>${brl(total)}</strong></div>
        <div class="card resumo-item"><small>Ticket médio</small><strong>${brl(vis.length ? total / vis.length : 0)}</strong></div>
        <div class="card resumo-item"><small>Pós-venda pendente</small><strong>${vis.filter((c) => c.pos_venda !== "Feito").length}</strong></div>`;
      const alvo = area.querySelector(".contratos");
      alvo.innerHTML = vis.length
        ? vis.slice(0, limite).map(cardContrato).join("") + (vis.length > limite ? `<button class="btn btn-linha mais" type="button" data-mais>Mostrar mais (${vis.length - limite})</button>` : "")
        : `<div class="card estado-vazio">${icon("i-file")}<p>${gerais ? (lista.length ? "Nenhum contrato com esses filtros." : "Nenhum contrato lançado ainda.") : `Nenhum contrato em ${nomeMes(mesFiltro)}.`}</p></div>`;
      animar(alvo);
    }
    const desenhar = async () => {
      area.innerHTML = abasContratos(gerais ? "gerais" : "mes") + esqueleto(4);
      try {
        const { de, ate } = limites(mesFiltro);
        [lista] = await Promise.all([gerais ? API.contratos() : API.contratos(de, ate), carregarClientes()]);
        vendedores = [...new Set(lista.map((c) => c.vendedor).filter(Boolean))].sort();
        const anos = [...new Set(lista.map((c) => c.data.slice(0, 4)))].sort().reverse();
        area.innerHTML = `
          ${abasContratos(gerais ? "gerais" : "mes")}
          ${gerais ? "" : mesNav()}
          <div class="resumo"></div>
          ${gerais ? `<div class="filtros filtros-4 card">
              ${campo("Buscar", `${icon("i-search")}<input type="search" data-busca placeholder="Cliente ou vendedor" value="${esc(f.busca)}">`, { cls: "f-busca" })}
              ${campoSel("Ano", "f_ano", opts(anos, f.ano, "Todos os anos"))}
              ${campoSel("Benefício", "f_ben", opts(D.beneficios, f.ben, "Todos"))}
              ${campoSel("Pós-venda", "f_pos", opts(D.posVenda, f.pos, "Todos"))}
              ${campoSel("Unidade", "f_un", opts(D.unidades, f.un, "Todas"))}
            </div>` : `<div class="filtros filtros-linha">${campoSel("Pós-venda", "f_pos", opts(D.posVenda, f.pos, "Todos"))}</div>`}
          <div class="contratos"></div>`;
        UI.aprimorar(area);
        if (!gerais) ligarMes(area, desenhar);
        const liga = (sel, k, ev = "change") => { const el = area.querySelector(sel); if (el) el.addEventListener(ev, (e) => { f[k] = e.target.value; limite = 30; renderLista(); }); };
        liga('[name="f_pos"]', "pos"); liga('[name="f_ano"]', "ano"); liga('[name="f_ben"]', "ben"); liga('[name="f_un"]', "un"); liga("[data-busca]", "busca", "input");
        area.querySelector(".contratos").addEventListener("click", (e) => {
          if (e.target.closest("[data-mais]")) { limite += 30; renderLista(); return; }
          const card = e.target.closest(".contrato");
          if (card) abrirContrato(lista.find((x) => String(x.id) === card.dataset.id), clientes, vendedores, desenhar);
        });
        renderLista();
        animar(area.querySelector(".resumo"));
      } catch (e) { area.innerHTML = abasContratos(gerais ? "gerais" : "mes") + erroTela(e); tentarDeNovo(area, desenhar); }
    };
    const novo = app.querySelector("[data-novo]");
    if (novo) novo.addEventListener("click", async () => { if (!clientes.length) await carregarClientes(); abrirContrato(null, clientes, vendedores, desenhar); });
    desenhar();
  }

  /* ---------- Protocolos (requerimentos no INSS e na Justiça) ---------- */
  const corSituacao = (s) => (D.situacoesProtocolo.find((x) => x.nome === s) || {}).cor || "neutra";
  const ENCERRADAS = ["Deferido", "Indeferido", "Arquivado"];
  function diasAte(iso) {
    if (!iso) return null;
    const h = new Date(hojeISO() + "T12:00:00"), d = new Date(String(iso).slice(0, 10) + "T12:00:00");
    return Math.round((d - h) / 86400000);
  }
  function seloPrazo(p) {
    if (!p.prazo || ENCERRADAS.includes(p.situacao)) return "";
    const n = diasAte(p.prazo);
    const txt = n < 0 ? `Prazo vencido há ${-n} dia${n === -1 ? "" : "s"}` : n === 0 ? "Prazo vence hoje" : `Prazo em ${n} dia${n === 1 ? "" : "s"} · ${dataBR(p.prazo)}`;
    return `<span class="prazo ${n < 0 ? "vencido" : n <= 7 ? "proximo" : ""}">${icon("i-clock", "ic peq")}${txt}</span>`;
  }

  function abrirProtocolo(p, clientes, aoSalvar) {
    const editar = pode("protocolos_editar"), novo = !p;
    p = p || { data_protocolo: hojeISO(), situacao: "Em análise", orgao: "INSS", responsavel: usuario.nome };
    const listaCli = clientes.map((x) => [String(x.id), x.nome + (x.cpf ? ` — ${x.cpf}` : "")]);
    if (p.cliente_id == null && p.cliente_nome) listaCli.unshift(["", p.cliente_nome + " (sem cadastro)"]);
    const m = modal({
      titulo: novo ? "Novo protocolo" : `Protocolo — ${esc(p.cliente_nome)}`,
      largura: "modal-grande",
      corpo: `
        <form novalidate>
          <fieldset class="secao" ${editar ? "" : "disabled"}>
            <legend>${icon("i-clipboard", "ic peq")}Requerimento</legend>
            <div class="grade">
              ${clientes.length || p.cliente_nome ? campoSel("Cliente *", "cliente", opts(listaCli, p.cliente_id == null ? "" : String(p.cliente_id), novo ? "Selecione o cliente" : null), { cls: "inteiro" })
                : `<p class="aviso-inline inteiro">Cadastre o cliente na tela Clientes antes de lançar o protocolo.</p>`}
              ${campo("Número do protocolo", inp("numero", p.numero, 'maxlength="40" inputmode="numeric" placeholder="Ex.: 1234567890"'))}
              ${campo("Data do protocolo *", `<input name="data_protocolo" type="date" value="${esc(p.data_protocolo)}" max="${hojeISO()}" required>`)}
              ${campoSel("Órgão", "orgao", opts(D.orgaos, p.orgao))}
              ${campoSel("Serviço / benefício", "servico", opts(D.beneficios, p.servico, "Selecione"))}
              ${campoSel("Unidade", "unidade", opts(D.unidades, p.unidade, "Selecione"))}
              ${campo("Valor da causa (R$)", inp("valor_causa", p.valor_causa != null ? brl2(p.valor_causa).replace("R$", "").trim() : "", 'inputmode="numeric" data-mascara="moeda" placeholder="0,00"'), { dica: "Para ações judiciais." })}
            </div>
          </fieldset>
          <fieldset class="secao" ${editar ? "" : "disabled"}>
            <legend>${icon("i-clock", "ic peq")}Andamento</legend>
            <div class="grade">
              ${campoSel("Situação", "situacao", opts(D.situacoesProtocolo.map((s) => s.nome), p.situacao))}
              ${campo("Prazo (exigência, perícia, audiência)", `<input name="prazo" type="date" value="${esc(p.prazo || "")}">`, { dica: "Fica em destaque quando faltar 7 dias ou menos." })}
              ${campo("Data do resultado", `<input name="data_resultado" type="date" value="${esc(p.data_resultado || "")}">`)}
              ${campo("Responsável", inp("responsavel", p.responsavel, 'maxlength="80"'))}
              <label class="campo inteiro"><span class="campo-rot">Observações</span><span class="campo-caixa area-texto"><textarea name="observacoes" rows="3" maxlength="2000">${esc(p.observacoes || "")}</textarea></span></label>
            </div>
          </fieldset>
          <p class="form-erro" role="alert" hidden></p>
        </form>`,
      rodape: `
        ${!novo && pode("protocolos_apagar") ? `<button class="btn btn-texto perigo" type="button" data-apagar>${icon("i-trash", "ic peq")}Excluir</button>` : ""}
        <span class="espaco"></span>
        <button class="btn btn-linha" type="button" data-cancelar>${editar ? "Cancelar" : "Fechar"}</button>
        ${editar && (clientes.length || p.cliente_nome) ? `<button class="btn btn-ouro" type="button" data-salvar>${novo ? "Lançar protocolo" : "Salvar alterações"}</button>` : ""}`
    });
    const f = m.el.querySelector("form"), erro = f.querySelector(".form-erro");
    m.el.querySelector("[data-cancelar]").addEventListener("click", m.fechar);
    UI.aplicarMascaras(f);
    if (f.cliente) f.cliente.addEventListener("change", () => {
      const cli = clientes.find((x) => String(x.id) === f.cliente.value);
      if (cli && !f.servico.value && cli.area) { f.servico.value = cli.area; f.servico._atualizar && f.servico._atualizar(); }
    });
    const apagar = m.el.querySelector("[data-apagar]");
    if (apagar) apagar.addEventListener("click", async () => {
      if (!(await confirmar(`Excluir o protocolo de ${p.cliente_nome}${p.numero ? ` (nº ${p.numero})` : ""}? Isso não pode ser desfeito.`, { ok: "Excluir", perigo: true }))) return;
      try { await API.apagarProtocolo(p.id); toast("Protocolo excluído."); m.fechar(); aoSalvar(); } catch (e) { toast(e.message, "erro"); }
    });
    const salvar = m.el.querySelector("[data-salvar]");
    if (salvar) salvar.addEventListener("click", () => {
      const cli = clientes.find((x) => String(x.id) === f.cliente.value);
      if (!cli && !(f.cliente.value === "" && !novo && p.cliente_nome)) { aviso(erro, "Escolha o cliente."); return; }
      if (!f.data_protocolo.value) { aviso(erro, "Informe a data do protocolo."); return; }
      const dados = {
        cliente_id: cli ? cli.id : null, cliente_nome: cli ? cli.nome : p.cliente_nome,
        numero: vazioNull(f.numero.value), data_protocolo: f.data_protocolo.value, orgao: vazioNull(f.orgao.value),
        servico: vazioNull(f.servico.value), situacao: f.situacao.value, prazo: vazioNull(f.prazo.value),
        unidade: vazioNull(f.unidade.value), data_resultado: vazioNull(f.data_resultado.value),
        valor_causa: f.valor_causa.value.trim() ? UI.lerMoeda(f.valor_causa.value) : null,
        responsavel: vazioNull(f.responsavel.value), observacoes: vazioNull(f.observacoes.value)
      };
      enviando(salvar, erro, async () => {
        if (novo) await API.salvarProtocolo(dados); else await API.editarProtocolo(p.id, dados);
        toast(novo ? "Protocolo lançado." : "Alterações salvas.");
        m.fechar(); aoSalvar();
      });
    });
  }

  function telaProtocolos() {
    const area = interna("Protocolos", "do escritório", {
      acoes: pode("protocolos_editar") ? `<button class="btn btn-ouro btn-acao" type="button" data-novo>${icon("i-plus", "ic peq")}Novo protocolo</button>` : ""
    });
    let lista = [], clientes = [], limite = 30;
    const f = { busca: "", sit: "", org: "", un: "", vista: "andamento" };
    const carregarClientes = async () => { try { clientes = await API.clientes(); } catch { clientes = []; } };
    const peso = (p) => (p.prazo && !ENCERRADAS.includes(p.situacao) ? diasAte(p.prazo) : 99999);

    function naVista(p) {
      if (f.vista === "todos") return true;
      if (f.vista === "andamento") return !ENCERRADAS.includes(p.situacao);
      if (f.vista === "prazos") return Boolean(p.prazo) && !ENCERRADAS.includes(p.situacao) && diasAte(p.prazo) <= 7;
      return ENCERRADAS.includes(p.situacao);
    }
    function filtrados() {
      const t = UI.semAcento(f.busca), dg = UI.digitos(f.busca);
      return lista.filter((p) => naVista(p) && (!f.sit || p.situacao === f.sit) && (!f.org || p.orgao === f.org) && (!f.un || p.unidade === f.un) &&
        (!t || UI.semAcento(p.cliente_nome).includes(t) || (dg && UI.digitos(p.numero).includes(dg))))
        .sort((a, b) => peso(a) - peso(b) || (b.data_protocolo > a.data_protocolo ? 1 : -1));
    }
    function renderLista() {
      const vis = filtrados();
      area.querySelector("[data-total]").textContent = `${vis.length} protocolo${vis.length === 1 ? "" : "s"}`;
      const alvo = area.querySelector(".protocolos");
      alvo.innerHTML = vis.length ? vis.slice(0, limite).map((p) => `
        <article class="card protocolo ${p.prazo && !ENCERRADAS.includes(p.situacao) && diasAte(p.prazo) < 0 ? "atrasado" : ""}" data-id="${p.id}">
          <button class="cli-abrir" type="button" aria-label="Abrir protocolo de ${esc(p.cliente_nome)}"></button>
          <div class="contrato-cab"><p class="cli-nome">${esc(p.cliente_nome)}</p><span class="selo c-${corSituacao(p.situacao)}">${esc(p.situacao)}</span></div>
          <p class="cli-ben">${esc(p.servico || "Serviço não informado")}</p>
          <p class="cli-info">${p.numero ? `Nº <strong>${esc(p.numero)}</strong> · ` : ""}${esc(p.orgao || "")} · ${dataBR(p.data_protocolo)}${p.responsavel ? " · " + esc(p.responsavel) : ""}${p.unidade ? " · " + esc(p.unidade) : ""}</p>
          ${p.valor_causa ? `<p class="cli-info">Valor da causa: ${brl2(p.valor_causa)}</p>` : ""}
          ${p.data_resultado && ENCERRADAS.includes(p.situacao) ? `<p class="cli-info">Resultado em ${dataBR(p.data_resultado)}</p>` : ""}
          ${seloPrazo(p)}
        </article>`).join("") + (vis.length > limite ? `<button class="btn btn-linha mais" type="button" data-mais>Mostrar mais (${vis.length - limite})</button>` : "")
        : `<div class="card estado-vazio">${icon("i-clipboard")}<p>${lista.length ? "Nenhum protocolo nesta visão." : "Nenhum protocolo lançado ainda."}</p></div>`;
      animar(alvo);
    }
    const desenhar = async () => {
      area.innerHTML = esqueleto(4);
      try {
        [lista] = await Promise.all([API.protocolos(), carregarClientes()]);
        const ativos = lista.filter((p) => !ENCERRADAS.includes(p.situacao));
        const urgentes = ativos.filter((p) => p.prazo && diasAte(p.prazo) <= 7);
        const vencidos = ativos.filter((p) => p.prazo && diasAte(p.prazo) < 0);
        const vistas = [["andamento", `Em andamento (${ativos.length})`], ["prazos", `Prazos (${urgentes.length})`], ["encerrados", "Encerrados"], ["todos", "Todos"]];
        area.innerHTML = `
          <div class="resumo">
            <div class="card resumo-item"><small>Em andamento</small><strong>${ativos.length}</strong></div>
            <div class="card resumo-item"><small>Em exigência</small><strong>${ativos.filter((p) => p.situacao === "Em exigência").length}</strong></div>
            <div class="card resumo-item ${urgentes.length - vencidos.length ? "destaque-alerta" : ""}"><small>Prazo em até 7 dias</small><strong>${urgentes.length - vencidos.length}</strong></div>
            <div class="card resumo-item ${vencidos.length ? "destaque-erro" : ""}"><small>Prazos vencidos</small><strong>${vencidos.length}</strong></div>
          </div>
          <nav class="abas" aria-label="Visão">${vistas.map(([k, r]) => `<a href="#/protocolos" data-vista="${k}" ${f.vista === k ? 'aria-current="page"' : ""}>${r}</a>`).join("")}</nav>
          <div class="filtros filtros-4 card">
            ${campo("Buscar", `${icon("i-search")}<input type="search" data-busca placeholder="Cliente ou número do protocolo" value="${esc(f.busca)}">`, { cls: "f-busca" })}
            ${campoSel("Situação", "f_sit", opts(D.situacoesProtocolo.map((s) => s.nome), f.sit, "Todas"))}
            ${campoSel("Órgão", "f_org", opts(D.orgaos, f.org, "Todos"))}
            ${campoSel("Unidade", "f_un", opts(D.unidades, f.un, "Todas"))}
          </div>
          <p class="periodo" data-total></p>
          <div class="protocolos"></div>`;
        UI.aprimorar(area);
        area.querySelectorAll("[data-vista]").forEach((a) => a.addEventListener("click", (e) => {
          e.preventDefault(); f.vista = a.dataset.vista; limite = 30;
          area.querySelectorAll("[data-vista]").forEach((x) => (x === a ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current")));
          renderLista();
        }));
        area.querySelector("[data-busca]").addEventListener("input", (e) => { f.busca = e.target.value; limite = 30; renderLista(); });
        area.querySelector('[name="f_sit"]').addEventListener("change", (e) => { f.sit = e.target.value; renderLista(); });
        area.querySelector('[name="f_org"]').addEventListener("change", (e) => { f.org = e.target.value; renderLista(); });
        area.querySelector('[name="f_un"]').addEventListener("change", (e) => { f.un = e.target.value; renderLista(); });
        area.querySelector(".protocolos").addEventListener("click", (e) => {
          if (e.target.closest("[data-mais]")) { limite += 30; renderLista(); return; }
          const card = e.target.closest(".protocolo");
          if (card) abrirProtocolo(lista.find((x) => String(x.id) === card.dataset.id), clientes, desenhar);
        });
        renderLista();
        animar(area.querySelector(".resumo"));
      } catch (e) { area.innerHTML = erroTela(e); tentarDeNovo(area, desenhar); }
    };
    const novo = app.querySelector("[data-novo]");
    if (novo) novo.addEventListener("click", async () => { if (!clientes.length) await carregarClientes(); abrirProtocolo(null, clientes, desenhar); });
    desenhar();
  }

  /* ---------- Documentos do escritório ---------- */
  const tamanho = (b) => (b == null ? "" : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1).replace(".", ",")} MB`);
  const extensao = (n) => (String(n || "").split(".").pop() || "").toUpperCase().slice(0, 4);
  const ACEITOS = ".pdf,.doc,.docx,.xls,.xlsx,.odt,.png,.jpg,.jpeg,.txt";

  async function baixar(doc) {
    try {
      const blob = await API.baixarDocumento(doc);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.arquivo_nome || "documento";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { toast(e.message, "erro"); }
  }

  function lerDocumento(doc, aoMudar) {
    const m = modal({
      titulo: esc(doc.titulo),
      largura: "modal-grande",
      corpo: `
        <p class="periodo">${esc(doc.categoria)}</p>
        ${doc.descricao ? `<p class="confirmar-texto">${esc(doc.descricao)}</p>` : ""}
        ${doc.conteudo ? `<div class="doc-texto">${esc(doc.conteudo)}</div>` : ""}
        ${doc.arquivo_path ? `<div class="doc-arquivo"><span class="doc-ext">${esc(extensao(doc.arquivo_nome))}</span><div><p class="rel-tit">${esc(doc.arquivo_nome)}</p><p class="cli-info">${tamanho(doc.arquivo_tamanho)}</p></div></div>` : ""}`,
      rodape: `
        ${pode("documentos_editar") ? `<button class="btn btn-texto" type="button" data-editar>${icon("i-pencil", "ic peq")}Editar</button>` : ""}
        <span class="espaco"></span>
        ${doc.conteudo ? `<button class="btn btn-linha" type="button" data-copiar>${icon("i-copy", "ic peq")}Copiar texto</button>` : ""}
        ${doc.arquivo_path ? `<button class="btn btn-ouro" type="button" data-baixar>${icon("i-download", "ic peq")}Baixar</button>` : `<button class="btn btn-ouro" type="button" data-fechar>Fechar</button>`}`
    });
    const q = (s) => m.el.querySelector(s);
    if (q("[data-fechar]")) q("[data-fechar]").addEventListener("click", m.fechar);
    if (q("[data-baixar]")) q("[data-baixar]").addEventListener("click", (e) => { e.currentTarget.disabled = true; baixar(doc).finally(() => { if (q("[data-baixar]")) q("[data-baixar]").disabled = false; }); });
    if (q("[data-copiar]")) q("[data-copiar]").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(doc.conteudo); toast("Texto copiado."); } catch { toast("Não foi possível copiar.", "erro"); }
    });
    if (q("[data-editar]")) q("[data-editar]").addEventListener("click", () => { m.fechar(); setTimeout(() => abrirDocumento(doc, aoMudar), 220); });
  }

  function abrirDocumento(doc, aoSalvar) {
    const novo = !doc;
    doc = doc || { categoria: D.categoriasDoc[0] };
    let arquivo = null, removerArquivo = false;
    const m = modal({
      titulo: novo ? "Novo documento" : "Editar documento",
      largura: "modal-grande",
      corpo: `
        <form novalidate>
          <div class="grade">
            ${campoSel("Categoria", "categoria", opts(D.categoriasDoc, doc.categoria))}
            ${campo("Título *", inp("titulo", doc.titulo, 'maxlength="120" required placeholder="Ex.: Contrato de honorários — BPC"'))}
            ${campo("Descrição", inp("descricao", doc.descricao, 'maxlength="240" placeholder="Para que serve"'), { cls: "inteiro" })}
            <label class="campo inteiro"><span class="campo-rot">Texto do procedimento (opcional)</span><span class="campo-caixa area-texto"><textarea name="conteudo" rows="6" maxlength="20000" placeholder="Escreva aqui o passo a passo, se não for enviar arquivo.">${esc(doc.conteudo || "")}</textarea></span></label>
            <div class="campo inteiro">
              <span class="campo-rot">Arquivo (PDF, Word, Excel, imagem — até 20 MB)</span>
              <label class="arquivo-caixa">
                <input type="file" name="arquivo" accept="${ACEITOS}">
                <span class="arquivo-btn">${icon("i-upload", "ic peq")}Escolher arquivo</span>
                <span class="arquivo-nome" data-nome>${doc.arquivo_nome ? esc(doc.arquivo_nome) + " · " + tamanho(doc.arquivo_tamanho) : "Nenhum arquivo"}</span>
              </label>
              ${doc.arquivo_path ? `<button class="btn-texto perigo" type="button" data-tirar>${icon("i-trash", "ic peq")}Remover arquivo atual</button>` : ""}
            </div>
          </div>
          <p class="form-erro" role="alert" hidden></p>
        </form>`,
      rodape: `
        ${!novo ? `<button class="btn btn-texto perigo" type="button" data-apagar>${icon("i-trash", "ic peq")}Excluir</button>` : ""}
        <span class="espaco"></span>
        <button class="btn btn-linha" type="button" data-cancelar>Cancelar</button>
        <button class="btn btn-ouro" type="button" data-salvar>${novo ? "Salvar documento" : "Salvar alterações"}</button>`
    });
    const f = m.el.querySelector("form"), erro = f.querySelector(".form-erro"), nomeEl = m.el.querySelector("[data-nome]");
    m.el.querySelector("[data-cancelar]").addEventListener("click", m.fechar);
    f.arquivo.addEventListener("change", () => {
      arquivo = f.arquivo.files[0] || null;
      if (arquivo && arquivo.size > 20 * 1024 * 1024) { aviso(erro, "Arquivo maior que 20 MB."); arquivo = null; f.arquivo.value = ""; }
      else aviso(erro, "");
      nomeEl.textContent = arquivo ? `${arquivo.name} · ${tamanho(arquivo.size)}` : (doc.arquivo_nome && !removerArquivo ? doc.arquivo_nome : "Nenhum arquivo");
      if (arquivo && !f.titulo.value.trim()) f.titulo.value = arquivo.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 120);
    });
    const tirar = m.el.querySelector("[data-tirar]");
    if (tirar) tirar.addEventListener("click", () => { removerArquivo = true; tirar.remove(); if (!arquivo) nomeEl.textContent = "Nenhum arquivo"; });
    const apagar = m.el.querySelector("[data-apagar]");
    if (apagar) apagar.addEventListener("click", async () => {
      if (!(await confirmar(`Excluir "${doc.titulo}"${doc.arquivo_nome ? " e o arquivo anexado" : ""}? Isso não pode ser desfeito.`, { ok: "Excluir", perigo: true }))) return;
      try { await API.apagarDocumento(doc); toast("Documento excluído."); m.fechar(); aoSalvar(); } catch (e) { toast(e.message, "erro"); }
    });
    const salvar = m.el.querySelector("[data-salvar]");
    salvar.addEventListener("click", () => {
      const titulo = f.titulo.value.trim();
      if (!titulo) { aviso(erro, "Digite o título."); f.titulo.focus(); return; }
      const temArquivo = arquivo || (doc.arquivo_path && !removerArquivo);
      if (!temArquivo && !f.conteudo.value.trim()) { aviso(erro, "Envie um arquivo ou escreva o texto do procedimento."); return; }
      const dados = { categoria: f.categoria.value, titulo, descricao: vazioNull(f.descricao.value), conteudo: vazioNull(f.conteudo.value) };
      const antigo = doc.arquivo_path;
      if (removerArquivo && !arquivo) Object.assign(dados, { arquivo_path: null, arquivo_nome: null, arquivo_tamanho: null, arquivo_tipo: null });
      enviando(salvar, erro, async () => {
        await API.salvarDocumento(dados, arquivo, novo ? null : doc.id);
        if (antigo && (arquivo || removerArquivo)) await API.apagarArquivo(antigo);
        toast(novo ? "Documento salvo." : "Alterações salvas.");
        m.fechar(); aoSalvar();
      });
    });
  }

  function telaDocumentos() {
    const area = interna("Documentos", "do escritório", {
      acoes: pode("documentos_editar") ? `<button class="btn btn-ouro btn-acao" type="button" data-novo>${icon("i-upload", "ic peq")}Novo documento</button>` : ""
    });
    let lista = [];
    const f = { cat: "", busca: "" };
    function render() {
      const t = UI.semAcento(f.busca);
      const vis = lista.filter((d) => (!f.cat || d.categoria === f.cat) && (!t || UI.semAcento(`${d.titulo} ${d.descricao || ""} ${d.arquivo_nome || ""}`).includes(t)));
      const alvo = area.querySelector(".docs");
      alvo.innerHTML = vis.length ? vis.map((d) => `
        <article class="card doc" data-id="${d.id}">
          <button class="cli-abrir" type="button" aria-label="Abrir ${esc(d.titulo)}"></button>
          <span class="doc-ext ${d.arquivo_path ? "" : "texto"}">${d.arquivo_path ? esc(extensao(d.arquivo_nome)) : icon("i-file", "ic peq")}</span>
          <div class="cli-txt">
            <p class="cli-nome">${esc(d.titulo)}</p>
            <p class="cli-info">${esc(d.categoria)}${d.arquivo_path ? " · " + tamanho(d.arquivo_tamanho) : " · Texto"}</p>
            ${d.descricao ? `<p class="cli-ben">${esc(d.descricao)}</p>` : ""}
          </div>
          ${d.arquivo_path ? `<button class="topo-btn doc-baixar" type="button" data-baixar="${d.id}" aria-label="Baixar ${esc(d.titulo)}">${icon("i-download", "ic peq")}</button>` : ""}
        </article>`).join("")
        : `<div class="card estado-vazio">${icon("i-folder")}<p>${lista.length ? "Nada encontrado." : "Nenhum documento ainda. Envie os procedimentos, modelos de contrato e procurações do escritório."}</p></div>`;
      animar(alvo);
    }
    const desenhar = async () => {
      area.innerHTML = esqueleto(4);
      try { lista = await API.documentos(); }
      catch (e) { area.innerHTML = erroTela(e); tentarDeNovo(area, desenhar); return; }
      const cont = (c) => lista.filter((d) => d.categoria === c).length;
      area.innerHTML = `
        <nav class="abas abas-cat" aria-label="Categorias">
          <a href="#/documentos" data-cat="" ${!f.cat ? 'aria-current="page"' : ""}>Todos (${lista.length})</a>
          ${D.categoriasDoc.map((c) => `<a href="#/documentos" data-cat="${esc(c)}" ${f.cat === c ? 'aria-current="page"' : ""}>${esc(c)} (${cont(c)})</a>`).join("")}
        </nav>
        <div class="filtros filtros-linha filtros-busca">${campo("Buscar", `${icon("i-search")}<input type="search" data-busca placeholder="Título, descrição ou arquivo" value="${esc(f.busca)}">`)}</div>
        <div class="docs"></div>`;
      area.querySelectorAll("[data-cat]").forEach((a) => a.addEventListener("click", (e) => {
        e.preventDefault(); f.cat = a.dataset.cat;
        area.querySelectorAll("[data-cat]").forEach((x) => (x === a ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current")));
        render();
      }));
      area.querySelector("[data-busca]").addEventListener("input", (e) => { f.busca = e.target.value; render(); });
      area.querySelector(".docs").addEventListener("click", (e) => {
        const doc = (id) => lista.find((x) => String(x.id) === String(id));
        const b = e.target.closest("[data-baixar]");
        if (b) { b.disabled = true; baixar(doc(b.dataset.baixar)).finally(() => { b.disabled = false; }); return; }
        const card = e.target.closest(".doc");
        if (card) lerDocumento(doc(card.dataset.id), desenhar);
      });
      render();
    };
    const novo = app.querySelector("[data-novo]");
    if (novo) novo.addEventListener("click", () => abrirDocumento(null, desenhar));
    desenhar();
  }

  /* ---------- Dash geral ---------- */
  function dashGeral() {
    const area = interna("Dash", "geral");
    const desenhar = async () => {
      area.innerHTML = esqueleto(4);
      try {
        const d = await indicadores();
        const pend = d.doMes.filter((c) => c.pos_venda !== "Feito").length;
        const porBen = {};
        d.doMes.forEach((c) => { const k = c.area || "Não informado"; porBen[k] = (porBen[k] || 0) + c.valor; });
        area.innerHTML = `
          ${mesNav()}
          ${kpiCards(d.kpis)}
          ${grafico(d.mensal)}
          <div class="dois">
            ${barrasH("Origem dos", "contratos", contar(d.doMes, "origem"), { vazio: "Sem contratos no mês." })}
            <article class="card">
              <h2 class="card-tit">Pós-<em>venda</em></h2>
              <div class="pos-venda"><div><strong>${d.doMes.length - pend}</strong><small>feitos</small></div><div><strong>${pend}</strong><small>pendentes</small></div></div>
              <div class="progresso"><span style="width:${d.doMes.length ? Math.round(((d.doMes.length - pend) / d.doMes.length) * 100) : 0}%"></span></div>
            </article>
          </div>
          <article class="card">
            <h2 class="card-tit">Valor por <em>benefício</em> no mês</h2>
            ${Object.keys(porBen).length ? `<ul class="historico">${Object.entries(porBen).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<li><span>${esc(k)}</span><strong>${brl(v)}</strong></li>`).join("")}</ul>` : `<p class="vazio">Sem contratos no mês.</p>`}
          </article>`;
        ligarMes(area, desenhar);
        animar(area);
      } catch (e) { area.innerHTML = erroTela(e); tentarDeNovo(area, desenhar); }
    };
    desenhar();
  }

  /* ---------- Marketing ---------- */
  function marketing() {
    const area = interna("Painel de", "marketing");
    const g = D.menu.find((x) => x.id === "marketing");
    area.innerHTML = `
      <div class="rels">
        ${g.itens.filter((i) => i.url).map((i) => `
          <a class="card rel link-card" href="${esc(i.url)}" target="_blank" rel="noopener">
            <span class="grupo-ic">${icon("i-megaphone")}</span><div><p class="rel-tit">${esc(i.rotulo)}</p><p class="cli-info">Abre em nova aba</p></div>${icon("i-external", "ic peq")}
          </a>`).join("")}
      </div>
      <div class="card estado-vazio">${icon("i-chart")}<p>O dashboard de tráfego pago e os arquivos de identidade visual entram aqui.</p></div>`;
    animar(area);
  }

  /* ---------- Superadmin: gestão de acessos ---------- */
  function formUsuario(u) {
    const novo = !u, eu = u && u.eu;
    const perms = new Set(u ? u.permissoes : D.perfisPadrao.equipe);
    return `
      <form novalidate>
        <fieldset class="secao"><legend>${icon("i-user", "ic peq")}Dados do funcionário</legend>
          <div class="grade">
            ${campo("Nome *", inp("nome", u && u.nome, 'maxlength="80" required'))}
            ${campo("Cargo", inp("cargo", u && u.cargo, 'maxlength="60" placeholder="Ex.: Atendimento, Advogada"'))}
            ${campo("Login *", inp("login", u && u.login, `${novo ? "" : "readonly"} autocapitalize="none" spellcheck="false" maxlength="30" placeholder="ex.: ana.lima"`), { dica: novo ? "Letras minúsculas, números, ponto ou hífen. Sem espaço." : "O login não muda depois de criado." })}
            ${campo(novo ? "Senha *" : "Nova senha (opcional)", `<input name="senha" type="password" autocomplete="new-password" autocapitalize="none" spellcheck="false" maxlength="72"><button class="olho" type="button" aria-label="Mostrar senha" aria-pressed="false">${icon("i-eye")}</button>`,
              { dica: `<button class="btn-texto" type="button" data-gerar>${icon("i-key", "ic peq")}Gerar senha forte</button> Mínimo de 8 caracteres.` })}
          </div>
        </fieldset>
        <fieldset class="secao" ${eu ? "disabled" : ""}><legend>${icon("i-shield", "ic peq")}O que pode fazer</legend>
          ${eu ? `<p class="aviso-inline">Superadmin tem acesso total, sempre.</p>` : `
          <div class="grade">${campoSel("Modelo de acesso", "papel", opts([["equipe", "Equipe — uso do dia a dia"], ["admin", "Gestão — acesso completo"]], u ? u.papel : "equipe"), { cls: "inteiro" })}</div>
          <p class="campo-dica">O modelo marca as opções abaixo. Depois você pode ajustar uma por uma.</p>
          <div class="perms">
            ${D.permissoes.map((g) => `
              <div class="perm-grupo"><p class="perm-tit">${g.grupo}</p>
                ${g.itens.map(([k, r]) => `
                  <label class="interruptor"><input type="checkbox" name="perm" value="${k}" ${perms.has(k) ? "checked" : ""}><span class="int-trilho" aria-hidden="true"></span><span>${r}</span></label>`).join("")}
              </div>`).join("")}
          </div>`}
        </fieldset>
        <p class="form-erro" role="alert" hidden></p>
      </form>`;
  }

  function abrirUsuario(u, recarregar) {
    const novo = !u;
    const m = modal({
      titulo: novo ? "Novo acesso" : esc(u.nome || u.login),
      largura: "modal-grande",
      corpo: formUsuario(u),
      rodape: `
        ${!novo && !u.eu ? `<button class="btn btn-texto perigo" type="button" data-acao="apagar">${icon("i-trash", "ic peq")}Remover</button>
          <button class="btn btn-texto" type="button" data-acao="${u.bloqueado ? "desbloquear" : "bloquear"}">${icon(u.bloqueado ? "i-unlock" : "i-lock", "ic peq")}${u.bloqueado ? "Desbloquear" : "Bloquear"}</button>` : ""}
        <span class="espaco"></span>
        <button class="btn btn-linha" type="button" data-cancelar>Cancelar</button>
        <button class="btn btn-ouro" type="button" data-salvar>${novo ? "Criar acesso" : "Salvar"}</button>`
    });
    const f = m.el.querySelector("form"), erro = f.querySelector(".form-erro");
    ligarOlho(f);
    m.el.querySelector("[data-cancelar]").addEventListener("click", m.fechar);
    m.el.querySelector("[data-gerar]").addEventListener("click", () => {
      f.senha.value = UI.gerarSenha();
      if (f.senha.type === "password") f.querySelector(".olho").click();
    });
    if (f.papel) f.papel.addEventListener("change", () => {
      const p = new Set(D.perfisPadrao[f.papel.value]);
      f.querySelectorAll('[name="perm"]').forEach((c) => { c.checked = p.has(c.value); });
    });
    m.el.querySelectorAll("[data-acao]").forEach((b) => b.addEventListener("click", async () => {
      const acao = b.dataset.acao, nome = u.nome || u.login;
      const txt = acao === "apagar" ? `Remover o acesso de ${nome}? Isso não pode ser desfeito. Os clientes e contratos cadastrados continuam.`
        : acao === "bloquear" ? `Bloquear o acesso de ${nome}? A pessoa não conseguirá mais entrar até ser desbloqueada.` : `Desbloquear o acesso de ${nome}?`;
      if (!(await confirmar(txt, { ok: acao === "apagar" ? "Remover" : acao === "bloquear" ? "Bloquear" : "Desbloquear", perigo: acao !== "desbloquear" }))) return;
      try { await API.usuarios(acao, { id: u.id }); toast(acao === "apagar" ? "Acesso removido." : acao === "bloquear" ? "Acesso bloqueado." : "Acesso desbloqueado."); m.fechar(); recarregar(); }
      catch (e) { toast(e.message, "erro"); }
    }));
    const salvar = m.el.querySelector("[data-salvar]");
    salvar.addEventListener("click", () => {
      const nome = f.nome.value.trim(), login = f.login.value.trim().toLowerCase(), senha = f.senha.value;
      const permissoes = [...f.querySelectorAll('[name="perm"]:checked')].map((c) => c.value);
      if (!nome) { aviso(erro, "Digite o nome."); f.nome.focus(); return; }
      if (novo && !/^[a-z0-9][a-z0-9._-]{2,29}$/.test(login)) { aviso(erro, "Login: de 3 a 30 letras minúsculas, números, ponto ou hífen, sem espaço nem acento."); f.login.focus(); return; }
      if ((novo || senha) && senha.length < 8) { aviso(erro, "A senha precisa ter pelo menos 8 caracteres."); f.senha.focus(); return; }
      if (!u || !u.eu) { if (!permissoes.length) { aviso(erro, "Marque pelo menos uma permissão."); return; } }
      const papel = f.papel ? f.papel.value : u.papel;
      enviando(salvar, erro, async () => {
        if (novo) {
          await API.usuarios("criar", { nome, cargo: f.cargo.value.trim(), login, senha, papel, permissoes });
        } else {
          await API.usuarios("editar", { id: u.id, nome, cargo: f.cargo.value.trim(), papel, permissoes });
          if (senha) await API.usuarios("senha", { id: u.id, senha });
        }
        m.fechar();
        recarregar();
        if (novo || senha) mostrarCredencial(login || u.login, senha, novo);
        else toast("Acesso atualizado.");
      });
    });
  }

  function mostrarCredencial(login, senha, novo) {
    const m = modal({
      titulo: novo ? "Acesso criado" : "Senha alterada",
      largura: "modal-pequeno",
      corpo: `
        <p class="confirmar-texto">Passe estes dados para o funcionário por mensagem privada. A senha não aparece de novo depois que esta janela fechar.</p>
        <div class="credencial"><span>Login</span><strong>${esc(login)}</strong><span>Senha</span><strong class="mono">${esc(senha)}</strong><span>Endereço</span><strong>${esc(location.origin)}</strong></div>`,
      rodape: `<span class="espaco"></span><button class="btn btn-linha" type="button" data-copiar>${icon("i-copy", "ic peq")}Copiar</button><button class="btn btn-ouro" type="button" data-ok>Pronto</button>`
    });
    m.el.querySelector("[data-ok]").addEventListener("click", m.fechar);
    m.el.querySelector("[data-copiar]").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(`Painel Geórgia Andrade\nEndereço: ${location.origin}\nLogin: ${login}\nSenha: ${senha}`); toast("Copiado."); }
      catch { toast("Não foi possível copiar. Selecione e copie manualmente.", "erro"); }
    });
  }

  function telaAdmin() {
    const area = interna("Gestão de", "acessos", {
      acoes: `<button class="btn btn-ouro btn-acao" type="button" data-novo>${icon("i-plus", "ic peq")}Novo acesso</button>`
    });
    const quando = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "Nunca entrou");
    const total = D.permissoes.reduce((t, g) => t + g.itens.length, 0);
    let lista = [];
    const desenhar = async () => {
      area.innerHTML = esqueleto(3);
      try { lista = (await API.usuarios("listar")).usuarios; }
      catch (e) { area.innerHTML = erroTela(e); tentarDeNovo(area, desenhar); return; }
      const ativos = lista.filter((u) => !u.bloqueado).length;
      area.innerHTML = `
        <div class="resumo">
          <div class="card resumo-item"><small>Acessos</small><strong>${lista.length}</strong></div>
          <div class="card resumo-item"><small>Ativos</small><strong>${ativos}</strong></div>
          <div class="card resumo-item"><small>Bloqueados</small><strong>${lista.length - ativos}</strong></div>
        </div>
        <div class="usuarios">
          ${lista.map((u, i) => `
            <article class="card usuario ${u.bloqueado ? "bloqueado" : ""}" data-i="${i}">
              <button class="cli-abrir" type="button" aria-label="Editar acesso de ${esc(u.nome || u.login)}"></button>
              <span class="avatar ${u.papel === "superadmin" ? "avatar-ouro" : ""}">${esc(iniciais(u.nome || u.login))}</span>
              <div class="cli-txt">
                <p class="cli-nome">${esc(u.nome || u.login)}${u.eu ? ' <small class="voce">você</small>' : ""}</p>
                <p class="cli-info">${esc(u.cargo || "Sem cargo")} · <strong>${esc(u.login)}</strong></p>
                <p class="cli-info">${u.papel === "superadmin" ? "Acesso total" : `${(u.permissoes || []).length} de ${total} permissões`} · ${esc(quando(u.ultimo_acesso))}</p>
              </div>
              <div class="cli-lado">
                <span class="selo ${u.bloqueado ? "c-erro" : u.papel === "superadmin" ? "c-ouro" : "c-ok"}">${u.bloqueado ? "Bloqueado" : esc(PAPEL_NOME[u.papel] || u.papel)}</span>
                ${icon("i-chevron-right", "ic peq seta-dir")}
              </div>
            </article>`).join("")}
        </div>
        <p class="nota">Cada funcionário entra com o próprio login e senha. As permissões valem na hora, também no banco de dados.</p>`;
      area.querySelector(".usuarios").addEventListener("click", (e) => {
        const c = e.target.closest(".usuario");
        if (c) abrirUsuario(lista[Number(c.dataset.i)], desenhar);
      });
      animar(area);
    };
    app.querySelector("[data-novo]").addEventListener("click", () => abrirUsuario(null, desenhar));
    desenhar();
  }

  /* ---------- Rotas ---------- */
  const rotas = {
    "#/login": { tela: () => telaLogin(false), publica: true },
    "#/admin/login": { tela: () => telaLogin(true), publica: true },
    "#/nova-senha": { tela: telaNovaSenha },
    "#/painel": { tela: telaPainel },
    "#/admin": { tela: telaAdmin, super: true },
    "#/comercial/dashboard": { tela: comDashboard, pode: "dashboard" },
    "#/comercial/clientes": { tela: comClientes, pode: "clientes_ver" },
    "#/comercial/metas": { tela: comMetas, pode: "metas_ver" },
    "#/comercial/relatorios": { tela: comRelatorios, pode: "relatorios" },
    "#/contratos": { tela: () => contratos(false), pode: "contratos_ver" },
    "#/contratos/gerais": { tela: () => contratos(true), pode: "contratos_ver" },
    "#/protocolos": { tela: telaProtocolos, pode: "protocolos_ver" },
    "#/documentos": { tela: telaDocumentos, pode: "documentos_ver" },
    "#/dash": { tela: dashGeral, pode: "dashboard" },
    "#/marketing": { tela: marketing, pode: "marketing" }
  };

  function fecharSplash() {
    const s = document.getElementById("splash");
    if (!s || s.classList.contains("saindo")) return;
    s.classList.add("saindo");
    setTimeout(() => s.remove(), 500);
  }

  async function rotear() {
    let h = rotas[location.hash] ? location.hash : "";
    if (!usuario) usuario = await API.sessao().catch(() => null);
    if (usuario && pedirSenha) h = "#/nova-senha";
    else if (!usuario) h = h.startsWith("#/admin") ? "#/admin/login" : "#/login";
    else if (h === "#/admin/login") h = eSuper() ? "#/admin" : "#/painel";
    else if (!h || h === "#/login") h = "#/painel";
    else if (rotas[h].super && !eSuper()) h = "#/painel";
    else if (rotas[h].pode && !pode(rotas[h].pode)) { toast("Seu acesso não inclui essa área.", "erro"); h = "#/painel"; }
    if (h !== location.hash) history.replaceState(null, "", h);
    document.documentElement.classList.remove("gaveta-aberta", "modal-aberto");
    document.querySelectorAll("dialog.modal").forEach((d) => d.remove());
    rotas[h].tela();
    UI.aprimorar(app);
    document.body.dataset.tela = h.slice(2).replace("/", "-");
    document.body.classList.toggle("sem-rolagem", ["#/login", "#/admin/login", "#/nova-senha"].includes(h));
    window.scrollTo(0, 0);
    fecharSplash();
  }

  API.aoMudarSessao((ev) => {
    if (ev === "PASSWORD_RECOVERY") { pedirSenha = true; rotear(); }
    if (ev === "SIGNED_OUT") { usuario = null; if (!["#/login", "#/admin/login"].includes(location.hash)) location.hash = "#/login"; }
  });
  window.addEventListener("hashchange", rotear);
  rotear();
  setTimeout(fecharSplash, 6000);
})();
