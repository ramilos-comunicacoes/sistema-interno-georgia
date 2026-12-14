/* Menus e listas fixas do painel. Os dados (clientes, contratos, metas) ficam no banco. */
window.GA_DATA = {
  menu: [
    {
      id: "comercial", titulo: "Comercial", icone: "i-trending",
      itens: [
        { rotulo: "Dashboard comercial", rota: "#/comercial/dashboard" },
        { rotulo: "Cadastro de clientes", rota: "#/comercial/clientes" },
        { rotulo: "Metas comerciais", rota: "#/comercial/metas" },
        { rotulo: "Relatórios", rota: "#/comercial/relatorios" }
      ]
    },
    {
      id: "marketing", titulo: "Marketing", icone: "i-megaphone",
      itens: [
        { rotulo: "Instagram do escritório", url: "https://www.instagram.com/georgiaandradeadvocacia/" },
        { rotulo: "Instagram da Dra. Geórgia", url: "https://www.instagram.com/georgiaandrade.adv/" },
        { rotulo: "Painel de marketing", rota: "#/marketing" }
      ]
    },
    {
      id: "dash", titulo: "Dash geral", icone: "i-layout",
      itens: [{ rotulo: "Principais indicadores", rota: "#/dash" }]
    },
    {
      id: "contratos", titulo: "Contratos", icone: "i-file",
      itens: [{ rotulo: "Contratos fechados", rota: "#/contratos" }]
    }
  ],
  areas: ["Previdenciário", "Trabalhista", "Família", "Cível", "Consumidor", "Outra"],
  statusCliente: ["Primeiro contato", "Em negociação", "Contrato fechado", "Não fechou"],
  origens: ["Indicação", "Tráfego pago", "Instagram", "Site", "WhatsApp", "Presencial", "Outra"],
  posVenda: ["Feito", "Pendente", "Aguardando retorno"]
};
