(function () {
  "use strict";

  const D = window.GA_DATA;
  const API = window.GA_API;
  const CFG = window.GA_CONFIG || {};
  const app = document.getElementById("app");
  let usuario = null;
  let pedirSenha = window.GA_LINK_SENHA;

  /* ---------- Utilidades ---------- */
  const icon = (id, cls = "ic") => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const opts = (lista, atual) => lista.map((o) => `<option ${o === atual ? "selected" : ""}>${esc(o)}</option>`).join("");
  const pad = (n) => String(n).padStart(2, "0");
  const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

  const hoje = new Date();
  const mesAtual = () => `${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}`;
  const hojeISO = () => `${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-${pad(hoje.getDate())}`;
  function limites(ym) {
    const [a, m] = ym.split("-").map(Number);
    const ult = new Date(a, m, 0).getDate();
    return { de: `${a}-${pad(m)}-01`, ate: `${a}-${pad(m)}-${pad(ult)}` };
  }
  function mesAnterior(ym) {
    const [a, m] = ym.split("-").map(Number);
    return m === 1 ? `${a - 1}-12` : `${a}-${pad(m - 1)}`;
  }
  const nomeMes = (ym) => { const [a, m] = ym.split("-").map(Number); return `${MESES_LONGOS[m - 1]} de ${a}`; };
  const dataBR = (iso) => iso ? iso.slice(0, 10).split("-").reverse().join("/") : "";
  const soma = (l) => l.reduce((t, c) => t + Number(c.valor || 0), 0);
  const variacao = (a, b) => (b ? Math.round(((a - b) / b) * 1000) / 10 : null);

  let mesFiltro = mesAtual();
  const eSuper = () => Boolean(usuario && usuario.papel === "superadmin");
  const PAPEL_NOME = { superadmin: "Superadmin", admin: "Administração", equipe: "Equipe" };

  const ALT = "Geórgia Andrade — Advocacia e Consultoria Jurídica";
  const marca = (tam = "") => tam === "grande"
    ? `<img class="marca marca-vertical" src="assets/marca/logo-vertical.png" width="720" height="331" alt="${ALT}">`
    : `<img class="marca marca-horizontal" src="assets/marca/logo-horizontal.png" width="640" height="101" alt="${ALT}">`;

  function aviso(el, msg, ok = false) {
    el.textContent = msg;
    el.classList.toggle("ok", ok);
    el.hidden = !msg;
  }

  async function enviando(form, fn) {
    const btn = form.querySelector('[type="submit"]');
    const erro = form.querySelector(".form-erro");
    if (erro) aviso(erro, "");
    btn.disabled = true;
    try { await fn(); }
    catch (e) { if (erro) aviso(erro, e.message); else alert(e.message); }
    finally { btn.disabled = false; }
  }

  const faixaDemo = () => API.modo === "demo"
    ? `<p class="faixa-demo">Modo demonstração: dados de exemplo, salvos só neste navegador.</p>` : "";

  /* ---------- Login (escritório e administração) ---------- */
  function telaLogin(modoAdmin = false) {
    app.innerHTML = `
      <main class="tela tela-login ${modoAdmin ? "login-admin" : ""}">
        <section class="login-topo">
          ${marca("grande")}
          <form class="login-form" novalidate>
            ${modoAdmin ? `<h1 class="titulo-int titulo-admin">Painel de <em>administração</em></h1>` : ""}
            <label class="campo">
              <span>Login</span>
              <span class="campo-caixa">${icon("i-user")}<input name="login" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></span>
            </label>
            <label class="campo">
              <span>Senha</span>
              <span class="campo-caixa">${icon("i-lock")}<input name="senha" type="password" autocomplete="current-password" required></span>
            </label>
            <p class="form-erro" role="alert" hidden></p>
            <button class="btn btn-ouro" type="submit">${modoAdmin ? "Entrar na administração" : "Entrar"}</button>
            ${modoAdmin ? "" : `<a class="btn btn-linha" href="https://wa.me/${esc(CFG.whatsapp || "")}" target="_blank" rel="noopener">${icon("i-message")}Contatar</a>`}
            <p class="dica-senha">Esqueceu a senha? Fale com a administração do escritório.</p>
          </form>
          ${faixaDemo()}
        </section>
        ${modoAdmin ? "" : `
        <figure class="equipe">
          <img class="equipe-foto" src="assets/fotos/equipe.webp" width="1280" height="1600" alt="Equipe da Geórgia Andrade Advocacia" loading="lazy" decoding="async">
          <figcaption>Time GA</figcaption>
        </figure>`}
        <footer class="rodape">
          <span>Geórgia Andrade · Advocacia e Consultoria Jurídica</span>
          ${modoAdmin
            ? `<a class="rodape-link" href="#/login">${icon("i-arrow-left", "ic peq")}Painel do escritório</a>`
            : `<a class="rodape-link" href="#/admin/login">${icon("i-shield", "ic peq")}Administração</a>`}
        </footer>
      </main>`;

    const form = app.querySelector("form");
    const erro = form.querySelector(".form-erro");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const login = form.login.value.trim(), senha = form.senha.value;
      if (!login || !senha) { aviso(erro, "Preencha login e senha."); return; }
      enviando(form, async () => {
        await API.entrar(login, senha);
        usuario = await API.sessao();
        if (modoAdmin && (!usuario || usuario.papel !== "superadmin")) {
          await API.sair();
          usuario = null;
          throw new Error("Este acesso não tem permissão de administração.");
        }
        location.hash = modoAdmin ? "#/admin" : "#/painel";
      });
    });
  }

  function telaNovaSenha() {
    app.innerHTML = `
      <main class="tela tela-login">
        <section class="login-topo">
          ${marca("grande")}
          <form class="login-form" novalidate>
            <h1 class="titulo-int">Criar <em>nova senha</em></h1>
            <label class="campo"><span>Nova senha</span><span class="campo-caixa">${icon("i-lock")}<input name="s1" type="password" autocomplete="new-password" minlength="8" required></span></label>
            <label class="campo"><span>Repita a senha</span><span class="campo-caixa">${icon("i-lock")}<input name="s2" type="password" autocomplete="new-password" minlength="8" required></span></label>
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
      enviando(form, async () => {
        await API.novaSenha(form.s1.value);
        pedirSenha = false;
        location.hash = "#/painel";
      });
    });
  }

  /* ---------- Painel (menu principal) ---------- */
  function telaPainel() {
    app.innerHTML = `
      <main class="tela tela-painel">
        ${marca()}
        <h1 class="titulo"><span class="ouro">Painel de</span> acesso rápido</h1>
        ${usuario && usuario.semPerfil ? `<p class="form-erro">Seu usuário ainda não foi liberado. Fale com a administração.</p>` : ""}
        <div class="sanfona">
          ${D.menu.map((g) => `
            <section class="grupo" data-id="${g.id}">
              <button class="grupo-cab" aria-expanded="false" aria-controls="g-${g.id}">
                <span class="grupo-ic">${icon(g.icone)}</span>
                <span class="grupo-nome">${esc(g.titulo)}</span>
                ${icon("i-chevron-down", "ic seta")}
              </button>
              <div class="grupo-corpo" id="g-${g.id}">
                <div class="grupo-lista">
                  ${g.itens.map(linkMenu).join("")}
                </div>
              </div>
            </section>`).join("")}
        </div>
        <p class="ola">${esc(usuario ? usuario.nome : "")}</p>
        ${eSuper() ? `<a class="btn btn-linha btn-admin" href="#/admin">${icon("i-shield")}Gestão de acessos</a>` : ""}
        <button class="sair" type="button">${icon("i-logout", "ic peq")}Sair</button>
        ${faixaDemo()}
      </main>`;

    app.querySelectorAll(".grupo-cab").forEach((b) =>
      b.addEventListener("click", () => {
        const aberto = b.getAttribute("aria-expanded") === "true";
        b.setAttribute("aria-expanded", String(!aberto));
        b.closest(".grupo").classList.toggle("aberto", !aberto);
      })
    );
    app.querySelector(".sair").addEventListener("click", sair);
  }

  const linkMenu = (i) => i.url
    ? `<a class="grupo-link" href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.rotulo)}${icon("i-external", "ic peq")}</a>`
    : `<a class="grupo-link" href="${i.rota}">${esc(i.rotulo)}${icon("i-chevron-right", "ic peq")}</a>`;

  async function sair() {
    await API.sair();
    usuario = null;
    location.hash = "#/login";
  }

  /* ---------- Estrutura das telas internas ---------- */
  function interna(titulo, destaque, conteudo, voltar = "#/painel") {
    app.innerHTML = `
      <header class="topo">
        <a class="topo-btn" href="${voltar}" aria-label="Voltar">${icon("i-arrow-left")}</a>
        <a class="topo-marca" href="#/painel" aria-label="Início"><img src="assets/marca/ga-ouro.png" width="240" height="161" alt="GA"></a>
        <button class="topo-btn" type="button" aria-label="Abrir menu" aria-expanded="false" aria-controls="gaveta">${icon("i-menu")}</button>
      </header>
      <nav class="gaveta" id="gaveta" aria-label="Menu" hidden>
        <div class="gaveta-cab">
          ${marca()}
          <button class="topo-btn" type="button" aria-label="Fechar menu">${icon("i-x")}</button>
        </div>
        ${D.menu.map((g) => `
          <p class="gaveta-grupo">${esc(g.titulo)}</p>
          ${g.itens.map((i) => i.url
            ? `<a class="gaveta-link" href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.rotulo)}</a>`
            : `<a class="gaveta-link" href="${i.rota}">${esc(i.rotulo)}</a>`).join("")}`).join("")}
        <button class="sair" type="button">${icon("i-logout", "ic peq")}Sair</button>
      </nav>
      <main class="tela tela-interna">
        <h1 class="titulo-int">${esc(titulo)} <em>${esc(destaque)}</em></h1>
        ${faixaDemo()}
        <div class="conteudo">${conteudo}</div>
      </main>`;

    const gaveta = app.querySelector(".gaveta");
    const abrir = app.querySelector('[aria-controls="gaveta"]');
    const fechar = gaveta.querySelector('[aria-label="Fechar menu"]');
    const set = (v) => {
      gaveta.hidden = !v;
      abrir.setAttribute("aria-expanded", String(v));
      document.body.classList.toggle("gaveta-aberta", v);
      (v ? fechar : abrir).focus();
    };
    abrir.addEventListener("click", () => set(true));
    fechar.addEventListener("click", () => set(false));
    gaveta.addEventListener("keydown", (e) => e.key === "Escape" && set(false));
    gaveta.querySelector(".sair").addEventListener("click", sair);
    app.querySelectorAll(".gaveta-link").forEach((a) => {
      if (a.getAttribute("href") === location.hash) a.setAttribute("aria-current", "page");
    });
    return app.querySelector(".conteudo");
  }

  const carregando = () => `<p class="carregando" role="status">Carregando…</p>`;
  const erroTela = (e) => `<p class="form-erro" role="alert">${esc(e.message)}</p>`;

  const abas = (atual) => `
    <nav class="abas" aria-label="Comercial">
      ${[["dashboard", "Dashboard"], ["clientes", "Clientes"], ["metas", "Metas"], ["relatorios", "Relatórios"]]
        .map(([id, r]) => `<a href="#/comercial/${id}" ${id === atual ? 'aria-current="page"' : ""}>${r}</a>`).join("")}
    </nav>`;

  const seletorMes = () => `
    <label class="campo seletor-mes"><span>Mês</span><span class="campo-caixa"><input type="month" value="${mesFiltro}" max="${mesAtual()}" data-mes></span></label>`;

  function ligarMes(area, recarregar) {
    const i = area.querySelector("[data-mes]");
    if (i) i.addEventListener("change", () => { if (i.value) { mesFiltro = i.value; recarregar(); } });
  }

  /* ---------- Indicadores ---------- */
  async function indicadores() {
    const { de, ate } = limites(mesFiltro);
    const ant = limites(mesAnterior(mesFiltro));
    const ano = mesFiltro.slice(0, 4);
    const [clientes, contratosAno, contratosAnt, metas] = await Promise.all([
      API.clientes(),
      API.contratos(`${ano}-01-01`, `${ano}-12-31`),
      API.contratos(ant.de, ant.ate),
      API.metas(de, de)
    ]);
    const doMes = contratosAno.filter((c) => c.data >= de && c.data <= ate);
    const cliMes = clientes.filter((c) => c.criado_em.slice(0, 10) >= de && c.criado_em.slice(0, 10) <= ate).length;
    const cliAnt = clientes.filter((c) => c.criado_em.slice(0, 10) >= ant.de && c.criado_em.slice(0, 10) <= ant.ate).length;
    const valorMes = soma(doMes);
    const coletiva = metas.find((m) => m.tipo === "Coletiva");
    const mensal = MESES.map((m, i) => ({ mes: m, valor: soma(contratosAno.filter((c) => Number(c.data.slice(5, 7)) === i + 1)) }));
    return {
      clientes, doMes, contratosAno, mensal,
      kpis: [
        { rotulo: "Total de clientes", valor: clientes.length.toLocaleString("pt-BR"), variacao: variacao(cliMes, cliAnt), dica: `${cliMes} novos no mês` },
        { rotulo: "Contratos no mês", valor: doMes.length.toLocaleString("pt-BR"), variacao: variacao(doMes.length, contratosAnt.length) },
        { rotulo: "Valor fechado", valor: brl(valorMes), variacao: variacao(valorMes, soma(contratosAnt)) },
        { rotulo: "Meta do mês", valor: coletiva ? `${Math.round((valorMes / coletiva.alvo) * 100)}%` : "—", dica: coletiva ? `de ${brl(coletiva.alvo)}` : "sem meta cadastrada" }
      ]
    };
  }

  const kpiCards = (kpis) => `
    <div class="kpis">
      ${kpis.map((k) => `
        <article class="card kpi">
          ${k.variacao == null ? "" : `<span class="var ${k.variacao < 0 ? "neg" : ""}">${k.variacao > 0 ? "+" : ""}${k.variacao.toLocaleString("pt-BR")}%</span>`}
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
        <h2 class="card-tit">Resultados <em>mensais</em></h2>
        <div class="barras" role="img" aria-label="Valor fechado por mês em ${mesFiltro.slice(0, 4)}">
          ${mensal.map((m, i) => `
            <div class="barra ${i === atual ? "atual" : ""}" title="${m.mes}: ${brl(m.valor)}">
              <span style="--h:${Math.round((m.valor / max) * 100)}%"></span>
              <small>${m.mes}</small>
            </div>`).join("")}
        </div>
      </article>`;
  }

  /* ---------- Comercial: dashboard ---------- */
  async function comDashboard() {
    const area = interna("Painel", "comercial", carregando());
    const desenhar = async () => {
      area.innerHTML = carregando();
      try {
        const d = await indicadores();
        const movs = [
          ...d.contratosAno.map((c) => ({ quando: c.criado_em || c.data, texto: `Contrato fechado — ${c.cliente_nome} (${brl(c.valor)})` })),
          ...d.clientes.map((c) => ({ quando: c.criado_em, texto: `Cliente cadastrado — ${c.nome}` }))
        ].sort((a, b) => (b.quando > a.quando ? 1 : -1)).slice(0, 6);
        area.innerHTML = `
          ${abas("dashboard")}
          ${seletorMes()}
          <p class="periodo">${nomeMes(mesFiltro)}</p>
          ${kpiCards(d.kpis)}
          ${grafico(d.mensal)}
          <article class="card">
            <h2 class="card-tit">Últimas <em>movimentações</em></h2>
            ${movs.length ? `<ul class="movs">${movs.map((m) => `<li><small>${dataBR(m.quando)}</small>${esc(m.texto)}</li>`).join("")}</ul>` : `<p class="vazio">Nada registrado ainda.</p>`}
          </article>`;
        ligarMes(area, desenhar);
      } catch (e) { area.innerHTML = abas("dashboard") + erroTela(e); }
    };
    desenhar();
  }

  /* ---------- Comercial: clientes ---------- */
  async function comClientes() {
    const area = interna("Cadastro de", "clientes", `
      ${abas("clientes")}
      <details class="card novo">
        <summary>${icon("i-user", "ic peq")}Novo cliente</summary>
        <form class="form-grade" novalidate>
          <label class="campo"><span>Nome</span><span class="campo-caixa"><input name="nome" required autocomplete="off"></span></label>
          <label class="campo"><span>Telefone</span><span class="campo-caixa"><input name="telefone" type="tel" inputmode="tel" autocomplete="off"></span></label>
          <label class="campo"><span>Área</span><span class="campo-caixa"><select name="area">${opts(D.areas)}</select></span></label>
          <label class="campo"><span>Situação</span><span class="campo-caixa"><select name="status">${opts(D.statusCliente)}</select></span></label>
          <label class="campo inteiro"><span>Observações</span><span class="campo-caixa"><input name="observacoes" autocomplete="off"></span></label>
          <p class="form-erro inteiro" role="alert" hidden></p>
          <button class="btn btn-ouro inteiro" type="submit">Salvar cliente</button>
        </form>
      </details>
      <label class="campo busca"><span class="sr">Buscar cliente</span><span class="campo-caixa">${icon("i-search")}<input type="search" placeholder="Buscar por nome ou telefone"></span></label>
      <div class="lista-cli">${carregando()}</div>`);

    const lista = area.querySelector(".lista-cli");
    const busca = area.querySelector(".busca input");
    let todos = [];
    const render = () => {
      const t = busca.value.trim().toLowerCase();
      const cs = todos.filter((c) => (c.nome + " " + (c.telefone || "")).toLowerCase().includes(t));
      lista.innerHTML = cs.length ? cs.map((c) => `
        <article class="card cli">
          <p class="cli-nome">${esc(c.nome)}</p>
          <p class="cli-info">${esc(c.telefone || "Sem telefone")} · ${esc(c.area || "")}</p>
          ${c.observacoes ? `<p class="cli-info">${esc(c.observacoes)}</p>` : ""}
          <label class="selo-sel"><span class="sr">Situação de ${esc(c.nome)}</span>
            <select data-id="${c.id}">${opts(D.statusCliente, c.status)}</select></label>
        </article>`).join("") : `<p class="vazio">Nenhum cliente encontrado.</p>`;
    };
    const carregar = async () => {
      try { todos = await API.clientes(); render(); }
      catch (e) { lista.innerHTML = erroTela(e); }
    };
    busca.addEventListener("input", render);
    lista.addEventListener("change", async (e) => {
      const s = e.target.closest("select[data-id]");
      if (!s) return;
      try { await API.editarCliente(Number(s.dataset.id), { status: s.value }); }
      catch (err) { alert(err.message); carregar(); }
    });
    const form = area.querySelector("form");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.nome.value.trim()) { form.nome.focus(); return; }
      enviando(form, async () => {
        await API.salvarCliente({
          nome: form.nome.value.trim(), telefone: form.telefone.value.trim() || null,
          area: form.area.value, status: form.status.value, observacoes: form.observacoes.value.trim() || null
        });
        form.reset();
        await carregar();
      });
    });
    carregar();
  }

  /* ---------- Comercial: metas ---------- */
  async function comMetas() {
    const area = interna("Metas", "comerciais", carregando());
    const admin = usuario && ["admin", "superadmin"].includes(usuario.papel);
    const desenhar = async () => {
      area.innerHTML = abas("metas") + carregando();
      try {
        const { de, ate } = limites(mesFiltro);
        const meses = [];
        let m = mesFiltro;
        for (let i = 0; i < 6; i++) { meses.unshift(m); m = mesAnterior(m); }
        const ini = limites(meses[0]).de;
        const [metas, contratos] = await Promise.all([API.metas(ini, de), API.contratos(ini, ate)]);
        const doMes = contratos.filter((c) => c.data >= de);
        const vendedores = [...new Set(contratos.map((c) => c.vendedor).filter(Boolean))].sort();
        const metasMes = metas.filter((x) => x.mes === de);
        const atingido = (meta, lista) => soma(meta.tipo === "Coletiva" ? lista : lista.filter((c) => (c.vendedor || "").toLowerCase() === meta.nome.toLowerCase()));

        area.innerHTML = `
          ${abas("metas")}
          ${seletorMes()}
          <div class="metas">
            ${metasMes.length ? metasMes.map((x) => {
              const at = atingido(x, doMes), p = Math.round((at / x.alvo) * 100);
              return `
              <article class="card meta">
                <div class="meta-cab"><p>${esc(x.tipo === "Coletiva" ? "Meta coletiva do mês" : x.nome)}</p><span class="selo">${x.tipo}</span></div>
                <div class="progresso" role="progressbar" aria-valuenow="${Math.min(p, 100)}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(x.nome)}"><span style="width:${Math.min(p, 100)}%"></span></div>
                <p class="meta-num">${brl(at)} de ${brl(x.alvo)} · <strong>${p}%</strong></p>
                ${admin ? `<button class="link-simples" type="button" data-apagar="${x.id}">Remover meta</button>` : ""}
              </article>`;
            }).join("") : `<p class="vazio">Nenhuma meta para ${nomeMes(mesFiltro)}.</p>`}
          </div>
          ${admin ? `
          <details class="card novo">
            <summary>${icon("i-target", "ic peq")}Definir meta de ${nomeMes(mesFiltro)}</summary>
            <form class="form-grade" novalidate>
              <label class="campo"><span>Tipo</span><span class="campo-caixa"><select name="tipo"><option>Coletiva</option><option>Individual</option></select></span></label>
              <label class="campo"><span>Vendedor (individual)</span><span class="campo-caixa"><input name="nome" list="vendedores" autocomplete="off"></span></label>
              <datalist id="vendedores">${vendedores.map((v) => `<option value="${esc(v)}">`).join("")}</datalist>
              <label class="campo inteiro"><span>Valor da meta (R$)</span><span class="campo-caixa"><input name="alvo" type="number" min="1" step="100" inputmode="numeric" required></span></label>
              <p class="form-erro inteiro" role="alert" hidden></p>
              <button class="btn btn-ouro inteiro" type="submit">Salvar meta</button>
            </form>
          </details>` : ""}
          <article class="card">
            <h2 class="card-tit">Histórico de <em>metas</em></h2>
            <ul class="movs">
              ${meses.slice(0, -1).reverse().map((ym) => {
                const l = limites(ym), mc = metas.find((x) => x.mes === l.de && x.tipo === "Coletiva");
                const at = soma(contratos.filter((c) => c.data >= l.de && c.data <= l.ate));
                return `<li><small>${nomeMes(ym)}</small>${brl(at)}${mc ? ` de ${brl(mc.alvo)} (${Math.round((at / mc.alvo) * 100)}%)` : " · sem meta"}</li>`;
              }).join("")}
            </ul>
          </article>`;
        ligarMes(area, desenhar);
        area.querySelectorAll("[data-apagar]").forEach((b) => b.addEventListener("click", async () => {
          if (!confirm("Remover esta meta?")) return;
          try { await API.apagarMeta(Number(b.dataset.apagar)); desenhar(); } catch (e) { alert(e.message); }
        }));
        const form = area.querySelector("details form");
        if (form) form.addEventListener("submit", (e) => {
          e.preventDefault();
          const erro = form.querySelector(".form-erro");
          const tipo = form.tipo.value, nome = tipo === "Coletiva" ? "Equipe" : form.nome.value.trim();
          const alvo = Number(form.alvo.value);
          if (!nome) { aviso(erro, "Digite o nome do vendedor."); return; }
          if (!(alvo > 0)) { aviso(erro, "Digite o valor da meta."); return; }
          enviando(form, async () => { await API.salvarMeta({ mes: de, nome, tipo, alvo }); desenhar(); });
        });
      } catch (e) { area.innerHTML = abas("metas") + erroTela(e); }
    };
    desenhar();
  }

  /* ---------- Comercial: relatórios ---------- */
  function baixarCSV(nome, cab, linhas) {
    const cel = (v) => { const s = String(v == null ? "" : v); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const txt = "﻿" + [cab, ...linhas].map((l) => l.map(cel).join(";")).join("\r\n");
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
      <h1>${esc(titulo)}</h1>
      <p>Gerado em ${dataBR(hojeISO())}</p>
      <table><thead><tr>${cab.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
      <tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    const logo = el.querySelector("img");
    const ir = () => window.print();
    if (logo.complete) ir(); else { logo.onload = ir; logo.onerror = ir; }
  }

  const RELATORIOS = [
    {
      id: "clientes", titulo: "Relatório de clientes",
      async dados() {
        const cs = await API.clientes();
        return [["Cadastro", "Nome", "Telefone", "Área", "Situação", "Observações"],
          cs.map((c) => [dataBR(c.criado_em), c.nome, c.telefone, c.area, c.status, c.observacoes])];
      }
    },
    {
      id: "contratos", titulo: "Relatório de contratos do mês",
      async dados() {
        const { de, ate } = limites(mesFiltro);
        const cs = await API.contratos(de, ate);
        return [["Data", "Cliente", "Área", "Valor", "Vendedor", "Origem", "Pós-venda"],
          cs.map((c) => [dataBR(c.data), c.cliente_nome, c.area, brl(c.valor), c.vendedor, c.origem, c.pos_venda])];
      }
    },
    {
      id: "desempenho", titulo: "Desempenho por vendedor no mês",
      async dados() {
        const { de, ate } = limites(mesFiltro);
        const cs = await API.contratos(de, ate);
        const por = {};
        cs.forEach((c) => { const v = c.vendedor || "Sem vendedor"; por[v] = por[v] || { n: 0, t: 0 }; por[v].n++; por[v].t += c.valor; });
        return [["Vendedor", "Contratos", "Valor fechado", "Ticket médio"],
          Object.entries(por).sort((a, b) => b[1].t - a[1].t).map(([v, x]) => [v, x.n, brl(x.t), brl(x.t / x.n)])];
      }
    },
    {
      id: "mensal", titulo: "Resultados mensais do ano",
      async dados() {
        const a = mesFiltro.slice(0, 4);
        const cs = await API.contratos(`${a}-01-01`, `${a}-12-31`);
        return [["Mês", "Contratos", "Valor fechado"],
          MESES.map((m, i) => { const l = cs.filter((c) => Number(c.data.slice(5, 7)) === i + 1); return [`${m}/${a}`, l.length, brl(soma(l))]; })];
      }
    },
    {
      id: "anual", titulo: "Comparativo anual",
      async dados() {
        const a = Number(mesFiltro.slice(0, 4));
        const cs = await API.contratos(`${a - 1}-01-01`, `${a}-12-31`);
        const v = (ano, i) => soma(cs.filter((c) => c.data.startsWith(`${ano}-${pad(i + 1)}`)));
        return [["Mês", String(a - 1), String(a), "Variação"],
          MESES.map((m, i) => { const x = v(a - 1, i), y = v(a, i), d = variacao(y, x); return [m, brl(x), brl(y), d == null ? "—" : `${d.toLocaleString("pt-BR")}%`]; })];
      }
    }
  ];

  function comRelatorios() {
    const area = interna("Relatórios", "comerciais", `
      ${abas("relatorios")}
      ${seletorMes()}
      <p class="periodo">Período: ${nomeMes(mesFiltro)}</p>
      <div class="rels">
        ${RELATORIOS.map((r) => `
          <article class="card rel">
            <span class="grupo-ic">${icon("i-chart")}</span>
            <p>${r.titulo}</p>
            <div class="rel-acoes">
              <button class="btn-mini" type="button" data-rel="${r.id}" data-fmt="pdf">${icon("i-download", "ic peq")}PDF</button>
              <button class="btn-mini" type="button" data-rel="${r.id}" data-fmt="excel">${icon("i-download", "ic peq")}Excel</button>
            </div>
          </article>`).join("")}
      </div>
      <p class="nota">O Excel abre o arquivo .csv direto. No PDF, escolha “Salvar como PDF” na janela de impressão.</p>`);
    ligarMes(area, comRelatorios);
    area.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-rel]");
      if (!b) return;
      const r = RELATORIOS.find((x) => x.id === b.dataset.rel);
      b.disabled = true;
      try {
        const [cab, linhas] = await r.dados();
        const titulo = `${r.titulo} — ${r.id === "clientes" ? dataBR(hojeISO()) : nomeMes(mesFiltro)}`;
        if (b.dataset.fmt === "excel") baixarCSV(`${r.id}-${mesFiltro}`, cab, linhas);
        else imprimir(titulo, cab, linhas);
      } catch (err) { alert(err.message); }
      finally { b.disabled = false; }
    });
  }

  /* ---------- Contratos ---------- */
  async function contratos() {
    const area = interna("Contratos", "fechados", carregando());
    const desenhar = async () => {
      area.innerHTML = carregando();
      try {
        const { de, ate } = limites(mesFiltro);
        const [lista, clientes] = await Promise.all([API.contratos(de, ate), API.clientes()]);
        area.innerHTML = `
          ${seletorMes()}
          <details class="card novo">
            <summary>${icon("i-file", "ic peq")}Novo contrato</summary>
            <form class="form-grade" novalidate>
              <label class="campo inteiro"><span>Cliente</span><span class="campo-caixa"><input name="cliente" list="lista-clientes" required autocomplete="off"></span></label>
              <datalist id="lista-clientes">${clientes.map((c) => `<option value="${esc(c.nome)}">`).join("")}</datalist>
              <label class="campo"><span>Data</span><span class="campo-caixa"><input name="data" type="date" value="${hojeISO()}" required></span></label>
              <label class="campo"><span>Valor (R$)</span><span class="campo-caixa"><input name="valor" type="number" min="0" step="0.01" inputmode="decimal" required></span></label>
              <label class="campo"><span>Área</span><span class="campo-caixa"><select name="area">${opts(D.areas)}</select></span></label>
              <label class="campo"><span>Vendedor</span><span class="campo-caixa"><input name="vendedor" autocomplete="off"></span></label>
              <label class="campo"><span>Origem</span><span class="campo-caixa"><select name="origem">${opts(D.origens)}</select></span></label>
              <label class="campo"><span>Pós-venda</span><span class="campo-caixa"><select name="pos_venda">${opts(D.posVenda, "Pendente")}</select></span></label>
              <p class="form-erro inteiro" role="alert" hidden></p>
              <button class="btn btn-ouro inteiro" type="submit">Salvar contrato</button>
            </form>
          </details>
          <p class="periodo">${lista.length} contrato${lista.length === 1 ? "" : "s"} · ${brl(soma(lista))} · ${nomeMes(mesFiltro)}</p>
          <div class="contratos">
            ${lista.length ? lista.map((c) => `
              <article class="card contrato">
                <div class="contrato-cab"><p class="cli-nome">${esc(c.cliente_nome)}</p><span class="valor">${brl(c.valor)}</span></div>
                <p class="cli-info">${dataBR(c.data)} · ${esc(c.area || "")}${c.vendedor ? " · " + esc(c.vendedor) : ""}</p>
                ${c.origem ? `<p class="cli-info">Origem: ${esc(c.origem)}</p>` : ""}
                <label class="selo-sel ${c.pos_venda === "Feito" ? "ok" : ""}"><span>Pós-venda</span>
                  <select data-id="${c.id}">${opts(D.posVenda, c.pos_venda)}</select></label>
              </article>`).join("") : `<p class="vazio">Nenhum contrato em ${nomeMes(mesFiltro)}.</p>`}
          </div>`;
        ligarMes(area, desenhar);
        area.querySelector(".contratos").addEventListener("change", async (e) => {
          const s = e.target.closest("select[data-id]");
          if (!s) return;
          try { await API.editarContrato(Number(s.dataset.id), { pos_venda: s.value }); s.parentElement.classList.toggle("ok", s.value === "Feito"); }
          catch (err) { alert(err.message); desenhar(); }
        });
        const form = area.querySelector("form");
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const erro = form.querySelector(".form-erro");
          const nome = form.cliente.value.trim(), valor = Number(form.valor.value);
          if (!nome) { aviso(erro, "Digite o nome do cliente."); return; }
          if (!form.data.value) { aviso(erro, "Escolha a data."); return; }
          if (!(valor >= 0) || form.valor.value === "") { aviso(erro, "Digite o valor."); return; }
          const cli = clientes.find((c) => c.nome.toLowerCase() === nome.toLowerCase());
          enviando(form, async () => {
            await API.salvarContrato({
              data: form.data.value, cliente_id: cli ? cli.id : null, cliente_nome: nome, area: form.area.value,
              valor, vendedor: form.vendedor.value.trim() || null, origem: form.origem.value, pos_venda: form.pos_venda.value
            });
            mesFiltro = form.data.value.slice(0, 7);
            desenhar();
          });
        });
      } catch (e) { area.innerHTML = erroTela(e); }
    };
    desenhar();
  }

  /* ---------- Dash geral e marketing ---------- */
  async function dashGeral() {
    const area = interna("Dash", "geral", carregando());
    const desenhar = async () => {
      area.innerHTML = carregando();
      try {
        const d = await indicadores();
        const porOrigem = {};
        d.doMes.forEach((c) => { const o = c.origem || "Outra"; porOrigem[o] = (porOrigem[o] || 0) + 1; });
        const origens = Object.entries(porOrigem).sort((a, b) => b[1] - a[1]);
        const pend = d.doMes.filter((c) => c.pos_venda !== "Feito").length;
        area.innerHTML = `
          ${seletorMes()}
          <p class="periodo">${nomeMes(mesFiltro)}</p>
          ${kpiCards(d.kpis)}
          ${grafico(d.mensal)}
          <div class="dois">
            <article class="card">
              <h2 class="card-tit">Origem dos <em>contratos</em></h2>
              ${origens.length ? `<ul class="movs">${origens.map(([o, n]) => `<li><small>${n} contrato${n === 1 ? "" : "s"}</small>${esc(o)}</li>`).join("")}</ul>` : `<p class="vazio">Sem contratos no mês.</p>`}
            </article>
            <article class="card">
              <h2 class="card-tit">Pós-<em>venda</em></h2>
              <p class="kpi-val">${d.doMes.length - pend} feitos · ${pend} pendentes</p>
            </article>
          </div>`;
        ligarMes(area, desenhar);
      } catch (e) { area.innerHTML = erroTela(e); }
    };
    desenhar();
  }

  function marketing() {
    const g = D.menu.find((x) => x.id === "marketing");
    interna("Painel de", "marketing", `
      <div class="sanfona">
        ${g.itens.filter((i) => i.url).map((i) => `<a class="grupo-link" href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.rotulo)}${icon("i-external", "ic peq")}</a>`).join("")}
      </div>
      <article class="card vazio-card">
        <span class="grupo-ic">${icon("i-megaphone")}</span>
        <p>O dashboard de tráfego pago e os arquivos de identidade visual entram aqui.</p>
      </article>`);
  }


  /* ---------- Superadmin: gestão de acessos ---------- */
  function telaAdmin() {
    const area = interna("Gestão de", "acessos", carregando());
    const quando = (iso) => iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "nunca entrou";
    const desenhar = async () => {
      area.innerHTML = carregando();
      let lista = [];
      try { lista = (await API.usuarios("listar")).usuarios; }
      catch (e) { area.innerHTML = erroTela(e) + `<button class="btn btn-linha" type="button" data-tentar>Tentar de novo</button>`; area.querySelector("[data-tentar]").onclick = desenhar; return; }
      area.innerHTML = `
        <details class="card novo" ${lista.length <= 1 ? "open" : ""}>
          <summary>${icon("i-user", "ic peq")}Novo acesso</summary>
          <form class="form-grade" data-criar novalidate>
            <label class="campo inteiro"><span>Nome do funcionário</span><span class="campo-caixa"><input name="nome" autocomplete="off" required></span></label>
            <label class="campo"><span>Login</span><span class="campo-caixa"><input name="login" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="ex.: ana.lima" required></span></label>
            <label class="campo"><span>Senha (mín. 8)</span><span class="campo-caixa"><input name="senha" type="text" autocomplete="new-password" autocapitalize="none" spellcheck="false" minlength="8" required></span></label>
            <label class="campo inteiro"><span>Tipo de acesso</span><span class="campo-caixa"><select name="papel">
              <option value="equipe">Equipe — usa o painel</option>
              <option value="admin">Administração — também cria metas e apaga registros</option>
            </select></span></label>
            <p class="form-erro inteiro" role="alert" hidden></p>
            <button class="btn btn-ouro inteiro" type="submit">Criar acesso</button>
          </form>
        </details>
        <p class="periodo">${lista.length} acesso${lista.length === 1 ? "" : "s"}</p>
        <div class="usuarios">
          ${lista.map((u) => `
            <article class="card usuario ${u.bloqueado ? "bloqueado" : ""}" data-id="${esc(u.id)}">
              <div class="contrato-cab">
                <div><p class="cli-nome">${esc(u.nome || u.login)}</p><p class="cli-info">Login: <strong>${esc(u.login)}</strong></p></div>
                <span class="selo ${u.bloqueado ? "" : "ok"}">${u.bloqueado ? "Bloqueado" : esc(PAPEL_NOME[u.papel] || u.papel)}</span>
              </div>
              <p class="cli-info">Último acesso: ${esc(quando(u.ultimo_acesso))}</p>
              <details class="acoes">
                <summary>Gerenciar</summary>
                <form class="form-grade" data-editar novalidate>
                  <label class="campo"><span>Nome</span><span class="campo-caixa"><input name="nome" value="${esc(u.nome)}" autocomplete="off"></span></label>
                  ${u.eu ? "" : `<label class="campo"><span>Tipo de acesso</span><span class="campo-caixa"><select name="papel">
                    <option value="equipe" ${u.papel === "equipe" ? "selected" : ""}>Equipe</option>
                    <option value="admin" ${u.papel === "admin" ? "selected" : ""}>Administração</option>
                  </select></span></label>`}
                  <p class="form-erro inteiro" role="alert" hidden></p>
                  <button class="btn-mini inteiro" type="submit">Salvar nome e tipo</button>
                </form>
                <form class="form-grade" data-senha novalidate>
                  <label class="campo inteiro"><span>Nova senha (mín. 8)</span><span class="campo-caixa"><input name="senha" type="text" autocomplete="new-password" autocapitalize="none" spellcheck="false" minlength="8"></span></label>
                  <p class="form-erro inteiro" role="alert" hidden></p>
                  <button class="btn-mini inteiro" type="submit">Trocar senha</button>
                </form>
                ${u.eu ? "" : `
                <div class="rel-acoes">
                  <button class="btn-mini" type="button" data-acao="${u.bloqueado ? "desbloquear" : "bloquear"}">${u.bloqueado ? "Desbloquear" : "Bloquear"}</button>
                  <button class="btn-mini perigo" type="button" data-acao="apagar">Remover</button>
                </div>`}
              </details>
            </article>`).join("")}
        </div>
        <p class="nota">Senhas não ficam visíveis depois de salvas. Passe o login e a senha para o funcionário pessoalmente ou por mensagem privada.</p>`;

      const criar = area.querySelector("[data-criar]");
      criar.addEventListener("submit", (e) => {
        e.preventDefault();
        const erro = criar.querySelector(".form-erro");
        const login = criar.login.value.trim().toLowerCase();
        if (!criar.nome.value.trim()) { aviso(erro, "Digite o nome."); return; }
        if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(login)) { aviso(erro, "Login: de 3 a 30 letras minúsculas, números, ponto ou hífen, sem espaço nem acento."); return; }
        if (criar.senha.value.length < 8) { aviso(erro, "A senha precisa ter pelo menos 8 caracteres."); return; }
        enviando(criar, async () => {
          await API.usuarios("criar", { nome: criar.nome.value.trim(), login, senha: criar.senha.value, papel: criar.papel.value });
          await desenhar();
          const ok = area.querySelector(".periodo");
          if (ok) ok.textContent = `Acesso “${login}” criado.`;
        });
      });

      area.querySelectorAll(".usuario").forEach((card) => {
        const id = card.dataset.id;
        const ed = card.querySelector("[data-editar]");
        ed.addEventListener("submit", (e) => {
          e.preventDefault();
          enviando(ed, async () => {
            await API.usuarios("editar", { id, nome: ed.nome.value.trim(), papel: ed.papel ? ed.papel.value : undefined });
            await desenhar();
          });
        });
        const se = card.querySelector("[data-senha]");
        se.addEventListener("submit", (e) => {
          e.preventDefault();
          const erro = se.querySelector(".form-erro");
          if (se.senha.value.length < 8) { aviso(erro, "A senha precisa ter pelo menos 8 caracteres."); return; }
          enviando(se, async () => {
            await API.usuarios("senha", { id, senha: se.senha.value });
            se.reset();
            aviso(erro, "Senha trocada.", true);
          });
        });
        card.querySelectorAll("[data-acao]").forEach((b) => b.addEventListener("click", async () => {
          const acao = b.dataset.acao;
          const nome = card.querySelector(".cli-nome").textContent;
          if (acao === "apagar" && !confirm(`Remover o acesso de ${nome}? Isso não pode ser desfeito. Os clientes e contratos cadastrados continuam.`)) return;
          if (acao === "bloquear" && !confirm(`Bloquear o acesso de ${nome}?`)) return;
          b.disabled = true;
          try { await API.usuarios(acao, { id }); await desenhar(); }
          catch (err) { alert(err.message); b.disabled = false; }
        }));
      });
    };
    desenhar();
  }

  /* ---------- Rotas ---------- */
  const rotas = {
    "#/login": () => telaLogin(false),
    "#/admin/login": () => telaLogin(true),
    "#/admin": telaAdmin,
    "#/nova-senha": telaNovaSenha,
    "#/painel": telaPainel,
    "#/comercial/dashboard": comDashboard,
    "#/comercial/clientes": comClientes,
    "#/comercial/metas": comMetas,
    "#/comercial/relatorios": comRelatorios,
    "#/contratos": contratos,
    "#/dash": dashGeral,
    "#/marketing": marketing
  };

  async function rotear() {
    let h = rotas[location.hash] ? location.hash : "";
    if (!usuario) usuario = await API.sessao().catch(() => null);
    if (usuario && pedirSenha) h = "#/nova-senha";
    else if (!usuario) h = h.startsWith("#/admin") ? "#/admin/login" : "#/login";
    else if (h === "#/admin/login") h = eSuper() ? "#/admin" : "#/painel";
    else if (h === "#/admin" && !eSuper()) h = "#/painel";
    else if (!h || h === "#/login") h = "#/painel";
    if (h !== location.hash) history.replaceState(null, "", h);
    document.body.classList.remove("gaveta-aberta");
    rotas[h]();
    document.body.dataset.tela = h.slice(2).replace("/", "-");
    window.scrollTo(0, 0);
  }

  API.aoMudarSessao((ev) => {
    if (ev === "PASSWORD_RECOVERY") { pedirSenha = true; rotear(); }
    if (ev === "SIGNED_OUT") { usuario = null; if (location.hash !== "#/login") location.hash = "#/login"; }
  });
  window.addEventListener("hashchange", rotear);
  rotear();
})();
