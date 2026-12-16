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
      itens: [
        { rotulo: "Contratos do mês", rota: "#/contratos", pode: "contratos_ver" },
        { rotulo: "Contratos gerais", rota: "#/contratos/gerais", pode: "contratos_ver" }
      ]
    },
    {
      id: "protocolos", titulo: "Protocolos", icone: "i-clipboard",
      itens: [{ rotulo: "Protocolos do escritório", rota: "#/protocolos", pode: "protocolos_ver" }]
    },
    {
      id: "documentos", titulo: "Documentos", icone: "i-folder",
      itens: [{ rotulo: "Procedimentos e modelos", rota: "#/documentos", pode: "documentos_ver" }]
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
    "Salário-maternidade rural",
    "Auxílio-reclusão",
    "Revisão de benefício",
    "Planejamento previdenciário",
    "Curatela / interdição",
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

  orgaos: ["INSS", "Justiça Federal (JEF)", "Justiça Federal (vara comum)", "Justiça Estadual", "CRPS (recurso administrativo)", "TRF / Turma Recursal", "Outro"],
  situacoesProtocolo: [
    { nome: "Em análise", cor: "info" },
    { nome: "Em exigência", cor: "alerta" },
    { nome: "Perícia agendada", cor: "info" },
    { nome: "Avaliação social agendada", cor: "info" },
    { nome: "Aguardando audiência", cor: "info" },
    { nome: "Em recurso", cor: "alerta" },
    { nome: "Deferido", cor: "ok" },
    { nome: "Indeferido", cor: "erro" },
    { nome: "Arquivado", cor: "neutra" }
  ],
  categoriasDoc: ["Procedimentos do escritório", "Modelos de contrato", "Procurações e declarações", "Checklists de documentos", "Outros"],

  origens: ["Indicação", "Tráfego pago", "IA", "Escritório", "Google", "Instagram", "Site", "WhatsApp", "Presencial", "Parceiro", "Outra"],
  unidades: ["Tianguá", "Ibiapina", "São Benedito"],
  honorarios: ["Valor fixo", "Percentual sobre atrasados", "Fixo + percentual"],
  posVenda: ["Feito", "Pendente", "Aguardando retorno"],
  ufs: ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"],

  permissoes: [
    { grupo: "Painéis", itens: [["dashboard", "Ver dashboard e indicadores"]] },
    { grupo: "Clientes", itens: [["clientes_ver", "Ver clientes"], ["clientes_editar", "Cadastrar e editar clientes"], ["clientes_apagar", "Excluir clientes"]] },
    { grupo: "Contratos", itens: [["contratos_ver", "Ver contratos"], ["contratos_editar", "Lançar e editar contratos"], ["contratos_apagar", "Excluir contratos"]] },
    { grupo: "Metas", itens: [["metas_ver", "Ver metas"], ["metas_editar", "Definir e remover metas"]] },
    { grupo: "Protocolos", itens: [["protocolos_ver", "Ver protocolos"], ["protocolos_editar", "Lançar e editar protocolos"], ["protocolos_apagar", "Excluir protocolos"]] },
    { grupo: "Documentos", itens: [["documentos_ver", "Ver e baixar documentos"], ["documentos_editar", "Enviar, editar e excluir documentos"]] },
    { grupo: "Outros", itens: [["relatorios", "Exportar relatórios"], ["marketing", "Área de marketing"]] }
  ],
  perfisPadrao: {
    equipe: ["dashboard", "clientes_ver", "clientes_editar", "contratos_ver", "contratos_editar", "metas_ver", "marketing", "protocolos_ver", "protocolos_editar", "documentos_ver"],
    admin: ["dashboard", "clientes_ver", "clientes_editar", "clientes_apagar", "contratos_ver", "contratos_editar", "contratos_apagar", "metas_ver", "metas_editar", "relatorios", "marketing", "protocolos_ver", "protocolos_editar", "protocolos_apagar", "documentos_ver", "documentos_editar"]
  }
};
