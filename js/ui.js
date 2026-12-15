/* Componentes de interface: seleção personalizada, janelas, avisos, máscaras. */
(function () {
  "use strict";

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icon = (id, cls = "ic") => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
  const semAcento = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  let seq = 0;
  const novoId = (p) => `${p}-${++seq}`;

  /* ---------- Avisos (toast) ---------- */
  function toast(msg, tipo = "ok") {
    let pilha = document.getElementById("toasts");
    if (!pilha) {
      pilha = document.createElement("div");
      pilha.id = "toasts";
      pilha.setAttribute("aria-live", "polite");
      document.body.appendChild(pilha);
    }
    const t = document.createElement("div");
    t.className = `toast toast-${tipo}`;
    t.setAttribute("role", tipo === "erro" ? "alert" : "status");
    t.innerHTML = `${icon(tipo === "erro" ? "i-alert" : "i-check", "ic peq")}<span>${esc(msg)}</span>`;
    pilha.appendChild(t);
    requestAnimationFrame(() => t.classList.add("visivel"));
    setTimeout(() => { t.classList.remove("visivel"); setTimeout(() => t.remove(), 300); }, tipo === "erro" ? 5200 : 3200);
  }

  /* ---------- Janela (modal) ---------- */
  function modal({ titulo, corpo, rodape = "", largura = "" }) {
    const d = document.createElement("dialog");
    d.className = `modal ${largura}`;
    const tid = novoId("modal-tit");
    d.setAttribute("aria-labelledby", tid);
    d.innerHTML = `
      <div class="modal-caixa">
        <header class="modal-cab">
          <h2 id="${tid}">${titulo}</h2>
          <button class="topo-btn modal-fechar" type="button" aria-label="Fechar">${icon("i-x")}</button>
        </header>
        <div class="modal-corpo">${corpo}</div>
        ${rodape ? `<footer class="modal-rodape">${rodape}</footer>` : ""}
      </div>`;
    document.body.appendChild(d);
    document.documentElement.classList.add("modal-aberto");
    const fechar = () => {
      if (!d.open) return;
      d.classList.add("saindo");
      setTimeout(() => { d.close(); d.remove(); if (!document.querySelector("dialog.modal[open]")) document.documentElement.classList.remove("modal-aberto"); }, 180);
    };
    d.querySelector(".modal-fechar").addEventListener("click", fechar);
    d.addEventListener("cancel", (e) => { e.preventDefault(); fechar(); });
    d.addEventListener("mousedown", (e) => { if (e.target === d) fechar(); });
    d.showModal();
    aprimorar(d);
    const primeiro = d.querySelector(".modal-corpo input:not([type=hidden]):not([readonly]), .modal-corpo .csel-btn, .modal-corpo textarea");
    if (primeiro && window.matchMedia("(min-width: 768px)").matches) primeiro.focus();
    return { el: d, fechar };
  }

  function confirmar(texto, { ok = "Confirmar", perigo = false } = {}) {
    return new Promise((resolver) => {
      const m = modal({
        titulo: "Confirmar",
        largura: "modal-pequeno",
        corpo: `<p class="confirmar-texto">${esc(texto)}</p>`,
        rodape: `<button class="btn btn-linha" type="button" data-nao>Cancelar</button>
                 <button class="btn ${perigo ? "btn-perigo" : "btn-ouro"}" type="button" data-sim>${esc(ok)}</button>`
      });
      let respondeu = false;
      const fim = (v) => { if (respondeu) return; respondeu = true; m.fechar(); resolver(v); };
      m.el.querySelector("[data-sim]").addEventListener("click", () => fim(true));
      m.el.querySelector("[data-nao]").addEventListener("click", () => fim(false));
      m.el.addEventListener("close", () => fim(false));
      m.el.querySelector("[data-nao]").focus();
    });
  }

  /* ---------- Seleção personalizada ---------- */
  let aberto = null;

  function montar(sel) {
    if (sel.dataset.csel) return;
    sel.dataset.csel = "1";
    sel.tabIndex = -1;
    sel.setAttribute("aria-hidden", "true");
    sel.classList.add("csel-nativo");
    const rotId = sel.getAttribute("aria-labelledby");
    const lid = novoId("lista");
    const w = document.createElement("div");
    w.className = "csel";
    w.innerHTML = `
      <button type="button" class="csel-btn" aria-haspopup="listbox" aria-expanded="false" ${rotId ? `aria-labelledby="${rotId} ${lid}-v"` : ""}>
        <span class="csel-valor" id="${lid}-v"></span>${icon("i-chevron-down", "ic peq csel-seta")}
      </button>
      <div class="csel-painel" hidden>
        ${sel.options.length > 9 ? `<div class="csel-busca">${icon("i-search", "ic peq")}<input type="text" placeholder="Buscar…" aria-label="Buscar opção" autocomplete="off"></div>` : ""}
        <ul class="csel-lista" role="listbox" id="${lid}" tabindex="-1"></ul>
      </div>`;
    sel.after(w);
    const btn = w.querySelector(".csel-btn"), painel = w.querySelector(".csel-painel");
    const lista = w.querySelector(".csel-lista"), busca = w.querySelector(".csel-busca input");
    let ativo = -1;

    const opcoes = () => [...sel.options].filter((o) => !o.hidden);
    function atualizar() {
      const o = sel.options[sel.selectedIndex];
      const v = w.querySelector(".csel-valor");
      v.textContent = o ? o.textContent : "";
      v.classList.toggle("sem-valor", !o || o.value === "");
      btn.disabled = sel.disabled;
    }
    function desenhar(filtro = "") {
      const termos = semAcento(filtro).split(/\s+/).filter(Boolean);
      lista.innerHTML = opcoes().map((o, i) => {
        const t = semAcento(o.textContent);
        if (termos.some((x) => !t.includes(x))) return "";
        const marcado = o.selected;
        return `<li role="option" id="${lid}-${i}" data-i="${i}" aria-selected="${marcado}" class="${o.value === "" ? "op-vazia" : ""}">
          <span>${esc(o.textContent)}</span>${marcado ? icon("i-check", "ic peq") : ""}</li>`;
      }).join("") || `<li class="csel-nada">Nada encontrado</li>`;
    }
    function posicionar() {
      const r = btn.getBoundingClientRect();
      const alturaMax = 300;
      const abaixo = window.innerHeight - r.bottom - 12;
      const acima = r.top - 12;
      const paraCima = abaixo < 200 && acima > abaixo;
      painel.style.left = `${Math.max(8, r.left)}px`;
      painel.style.width = `${Math.min(r.width, window.innerWidth - 16)}px`;
      painel.style.maxHeight = `${Math.min(alturaMax, paraCima ? acima : abaixo)}px`;
      if (paraCima) { painel.style.top = ""; painel.style.bottom = `${window.innerHeight - r.top + 6}px`; }
      else { painel.style.bottom = ""; painel.style.top = `${r.bottom + 6}px`; }
      painel.classList.toggle("para-cima", paraCima);
    }
    function marcarAtivo(i) {
      const itens = [...lista.querySelectorAll("[role=option]")];
      itens.forEach((li) => li.classList.remove("ativo"));
      if (!itens.length) return;
      ativo = Math.max(0, Math.min(i, itens.length - 1));
      itens[ativo].classList.add("ativo");
      lista.setAttribute("aria-activedescendant", itens[ativo].id);
      const li = itens[ativo];
      if (li.offsetTop < lista.scrollTop) lista.scrollTop = li.offsetTop - 6;
      else if (li.offsetTop + li.offsetHeight > lista.scrollTop + lista.clientHeight) lista.scrollTop = li.offsetTop + li.offsetHeight - lista.clientHeight + 6;
    }
    function abrir() {
      if (btn.disabled) return;
      if (aberto && aberto !== fechar) aberto();
      desenhar();
      painel.hidden = false;
      w.classList.add("aberto");
      btn.setAttribute("aria-expanded", "true");
      posicionar();
      const itens = [...lista.querySelectorAll("[role=option]")];
      marcarAtivo(Math.max(0, itens.findIndex((li) => li.getAttribute("aria-selected") === "true")));
      (busca || lista).focus({ preventScroll: true });
      aberto = fechar;
    }
    function fechar(devolverFoco = true) {
      if (painel.hidden) return;
      painel.hidden = true;
      w.classList.remove("aberto");
      btn.setAttribute("aria-expanded", "false");
      if (busca) busca.value = "";
      if (aberto === fechar) aberto = null;
      if (devolverFoco) btn.focus({ preventScroll: true });
    }
    function escolher(li) {
      if (!li || !li.dataset.i) return;
      const o = opcoes()[Number(li.dataset.i)];
      sel.value = o.value;
      atualizar();
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      fechar();
    }
    function teclas(e) {
      const itens = lista.querySelectorAll("[role=option]");
      if (e.key === "ArrowDown") { e.preventDefault(); marcarAtivo(ativo + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); marcarAtivo(ativo - 1); }
      else if (e.key === "Home") { e.preventDefault(); marcarAtivo(0); }
      else if (e.key === "End") { e.preventDefault(); marcarAtivo(itens.length - 1); }
      else if (e.key === "Enter") { e.preventDefault(); escolher(itens[ativo]); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fechar(); }
      else if (e.key === "Tab") fechar(false);
      else if (!busca && e.key.length === 1) {
        const k = semAcento(e.key);
        const i = [...itens].findIndex((li, j) => j > ativo && semAcento(li.textContent).startsWith(k));
        marcarAtivo(i >= 0 ? i : [...itens].findIndex((li) => semAcento(li.textContent).startsWith(k)));
      }
    }

    btn.addEventListener("click", () => (painel.hidden ? abrir() : fechar()));
    btn.addEventListener("keydown", (e) => { if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); abrir(); } });
    lista.addEventListener("keydown", teclas);
    lista.addEventListener("click", (e) => escolher(e.target.closest("[role=option]")));
    lista.addEventListener("mousemove", (e) => {
      const li = e.target.closest("[role=option]");
      if (li) marcarAtivo([...lista.querySelectorAll("[role=option]")].indexOf(li));
    });
    if (busca) {
      busca.addEventListener("input", () => { desenhar(busca.value); marcarAtivo(0); });
      busca.addEventListener("keydown", teclas);
    }
    sel.addEventListener("change", atualizar);
    sel._atualizar = atualizar;
    const form = sel.form;
    if (form && !form.dataset.cselReset) {
      form.dataset.cselReset = "1";
      form.addEventListener("reset", () => setTimeout(() => form.querySelectorAll("select[data-csel]").forEach((s) => s._atualizar && s._atualizar())));
    }
    atualizar();
  }

  document.addEventListener("mousedown", (e) => {
    if (aberto && !e.target.closest(".csel")) aberto(false);
  }, true);
  window.addEventListener("resize", () => aberto && aberto(false));
  document.addEventListener("scroll", (e) => {
    if (aberto && !(e.target.closest && e.target.closest(".csel-painel"))) aberto(false);
  }, true);

  function aprimorar(raiz = document) {
    raiz.querySelectorAll("select:not([data-csel])").forEach(montar);
  }

  /* ---------- Máscaras e validações ---------- */
  const digitos = (s) => String(s || "").replace(/\D/g, "");
  const mascaras = {
    cpf: (v) => digitos(v).slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2"),
    tel: (v) => {
      const d = digitos(v).slice(0, 11);
      if (d.length <= 2) return d.length ? `(${d}` : "";
      if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
      if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
      return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    },
    cep: (v) => digitos(v).slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2"),
    nit: (v) => { const d = digitos(v).slice(0, 11); return d.slice(0, 3) + (d.length > 3 ? "." + d.slice(3, 8) : "") + (d.length > 8 ? "." + d.slice(8, 10) : "") + (d.length > 10 ? "-" + d.slice(10) : ""); },
    nb: (v) => digitos(v).slice(0, 10).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/(\d{3}\.\d{3}\.\d{3})(\d)/, "$1-$2"),
    moeda: (v) => {
      const d = digitos(v).slice(0, 12);
      if (!d) return "";
      return (Number(d) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
  };
  const lerMoeda = (v) => { const d = digitos(v); return d ? Number(d) / 100 : null; };

  function cpfValido(v) {
    const c = digitos(v);
    if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
    const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
  }

  function aplicarMascaras(raiz) {
    raiz.querySelectorAll("[data-mascara]").forEach((i) => {
      const f = mascaras[i.dataset.mascara];
      if (!f) return;
      if (i.value) i.value = f(i.value);
      i.addEventListener("input", () => {
        const fim = i.selectionStart === i.value.length;
        i.value = f(i.value);
        if (fim) i.setSelectionRange(i.value.length, i.value.length);
      });
    });
  }

  function gerarSenha(n = 12) {
    const a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$%";
    const r = new Uint32Array(n);
    crypto.getRandomValues(r);
    return [...r].map((x) => a[x % a.length]).join("");
  }

  window.GA_UI = { esc, icon, toast, modal, confirmar, aprimorar, mascaras, aplicarMascaras, lerMoeda, cpfValido, digitos, gerarSenha, novoId, semAcento };
})();
