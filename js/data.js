/* Menus, listas previdenciárias e catálogo de permissões. Os dados ficam no banco. */
window.GA_DATA = {
  menu: [
    {
      id: "comercial", titulo: "Comercial", icone: "i-trending",
      itens: [
        { rotulo: "Dashboard comercial", rota: "#/comercial/dashboard", pode: "dashboard" },
        { rotulo: "Clientes", rota: "#/comercial/clientes", pode: "clientes_ver" },
        { rotulo: "Metas comerciais", rota: "#/comercial/metas", pode: "metas_ver" },
        { rotulo: "Relatórios", rota: "#/comercial/relatorios", pode: "relatorios" }
      ]
    },
    {
      id: "contratos", titulo: "Contratos", icone: "i-file",
      itens: [{ rotulo: "Contratos fechados", rota: "#/contratos", pode: "contratos_ver" }]
    },
    {
      id: "dash", titulo: "Dash geral", icone: "i-layout",
      itens: [{ rotulo: "Principais indicadores", rota: "#/dash", pode: "dashboard" }]
    },
    {
      id: "marketing", titulo: "Marketing", icone: "i-megaphone",
      itens: [
        { rotulo: "Painel de marketing", rota: "#/marketing", pode: "marketing" },
        { rotulo: "Instagram do escritório", url: "https://www.instagram.com/georgiaandradeadvocacia/", pode: "marketing" },
        { rotulo: "Instagram da Dra. Geórgia", url: "https://www.instagram.com/georgiaandrade.adv/", pode: "marketing" }
      ]
    }
  ],

  beneficios: [
    "Aposentadoria por idade",
    "Aposentadoria por idade rural",
    "Aposentadoria por tempo de contribuição",
    "Aposentadoria especial",
    "Aposentadoria da pessoa com deficiência",
    "Aposentadoria por incapacidade permanente",
    "Auxílio por incapacidade temporária",
    "Auxílio-acidente",
    "BPC/LOAS — Idoso",
    "BPC/LOAS — Pessoa com deficiência",
    "Pensão por morte",
    "Salário-maternidade",
    "Auxílio-reclusão",
    "Revisão de benefício",
    "Planejamento previdenciário",
    "Outro"
  ],

  fases: [
    { nome: "Primeiro contato", cor: "neutra" },
    { nome: "Análise de documentos", cor: "info" },
    { nome: "Aguardando documentos", cor: "alerta" },
    { nome: "Requerimento no INSS", cor: "info" },
    { nome: "Em exigência", cor: "alerta" },
    { nome: "Perícia agendada", cor: "info" },
    { nome: "Indeferido", cor: "erro" },
    { nome: "Recurso administrativo", cor: "alerta" },
    { nome: "Ação judicial", cor: "info" },
    { nome: "Concedido", cor: "ok" },
    { nome: "Não fechou", cor: "erro" }
  ],

  origens: ["Indicação", "Tráfego pago", "Google", "Instagram", "Site", "WhatsApp", "Presencial", "Parceiro", "Outra"],
  honorarios: ["Valor fixo", "Percentual sobre atrasados", "Fixo + percentual"],
  posVenda: ["Feito", "Pendente", "Aguardando retorno"],
  ufs: ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"],

  permissoes: [
    { grupo: "Painéis", itens: [["dashboard", "Ver dashboard e indicadores"]] },
    { grupo: "Clientes", itens: [["clientes_ver", "Ver clientes"], ["clientes_editar", "Cadastrar e editar clientes"], ["clientes_apagar", "Excluir clientes"]] },
    { grupo: "Contratos", itens: [["contratos_ver", "Ver contratos"], ["contratos_editar", "Lançar e editar contratos"], ["contratos_apagar", "Excluir contratos"]] },
    { grupo: "Metas", itens: [["metas_ver", "Ver metas"], ["metas_editar", "Definir e remover metas"]] },
    { grupo: "Outros", itens: [["relatorios", "Exportar relatórios"], ["marketing", "Área de marketing"]] }
  ],
  perfisPadrao: {
    equipe: ["dashboard", "clientes_ver", "clientes_editar", "contratos_ver", "contratos_editar", "metas_ver", "marketing"],
    admin: ["dashboard", "clientes_ver", "clientes_editar", "clientes_apagar", "contratos_ver", "contratos_editar", "contratos_apagar", "metas_ver", "metas_editar", "relatorios", "marketing"]
  }
};
