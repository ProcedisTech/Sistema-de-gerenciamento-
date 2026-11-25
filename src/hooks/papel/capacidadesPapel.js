import { PERMISSOES as P } from "../../constants/permissoes";

// Etapa -> par [gerenciar, ver]. Etapa que não consta aqui nunca bloqueia.
const PAR_POR_ETAPA = (() => {
  const nomes = {
    anamnese: "Anamnese",
    avaliacao: "Avaliacao",
    planejamento: "Planejamento",
    termos: "Termos",
    procedimento: "Procedimento",
    retorno: "Retorno",
  };
  const mapa = {};
  for (const [etapa, sufixo] of Object.entries(nomes)) {
    mapa[etapa] = [
      `canManageAtendimento${sufixo}`,
      `canSeeAtendimento${sufixo}`,
    ];
  }
  mapa["retorno-avulso"] = mapa.retorno;
  return mapa;
})();

// Capacidades que são exatamente uma permissão: nome público -> código.
const UMA_PERMISSAO = {
  canSeePacientes: P.PACIENTE_VER,
  canSeeAgenda: P.AGENDA_VER,
  canCreateAgenda: P.AGENDA_CRIAR,
  canEditAgenda: P.AGENDA_EDITAR,
  canDeleteAgenda: P.AGENDA_EXCLUIR,
  canManageBloqueiosAgenda: P.AGENDA_BLOQUEIO_GERENCIAR,
  canSeeAgendaMulti: P.AGENDA_MULTI_VER,
  canSeeAgendaPropria: P.AGENDA_PROPRIA_VER,
  canEncaixarForaDisp: P.AGENDA_FORA_DISP_ENCAIXAR,
  canAparecerNaAgenda: P.AGENDA_APARECER,

  canCreatePacientes: P.PACIENTE_CRIAR,
  canEditPacientes: P.PACIENTE_EDITAR,
  canInativarPacientes: P.PACIENTE_INATIVAR,

  canRealizarAtendimento: P.ATENDIMENTO_REALIZAR,
  canSeeAtendimentoAnamnese: P.ATENDIMENTO_ANAMNESE_VER,
  canSeeAtendimentoAvaliacao: P.ATENDIMENTO_AVALIACAO_VER,
  canSeeAtendimentoTermos: P.ATENDIMENTO_TERMOS_VER,
  canManageAtendimentoProcedimento: P.ATENDIMENTO_PROCEDIMENTO_EXECUTAR,
  canSeeAtendimentoRetorno: P.ATENDIMENTO_RETORNO_VER,
  canManageAtendimentoRetorno: P.ATENDIMENTO_RETORNO_GERENCIAR,

  canSeeConfigAnamnese: P.ANAMNESE_MODELO_VER,
  canConfigModelosAnamnese: P.ANAMNESE_MODELO_EDITAR,
  canSeeConfigProcedimentos: P.CLINICA_CATALOGO_VER,
  canEditConfigProcedimentos: P.CLINICA_CATALOGO_EDITAR,
  canSeeConfigTermos: P.DOC_MODELO_VER,
  canEditConfigTermos: P.DOC_MODELO_EDITAR,
  // Ver a configuração da clínica depende da permissão de editar, de propósito.
  canSeeConfigClinica: P.CLINICA_DADOS_EDITAR,
  canSeeConfigAgenda: P.CLINICA_HORARIOS_EDITAR,
  canSeeConfigEquipe: P.ACESSO_CONFIGURACOES_VER,
  canSeeConfigPerfil: P.ACESSO_CONFIGURACOES_VER,
  canSeeConfigAuditoria: P.AUDITORIA_VER,
  canManageEspecialidades: P.ACESSO_CONFIGURACOES_VER,
  canEditConfigPerfil: P.ACESSO_PERFIL_EDITAR,

  canSeeProntuario: P.PRONTUARIO_VER,
  canCreateProntuario: P.PRONTUARIO_EDITAR,
  canSeeNotasPaciente: P.PRONTUARIO_VER,
  canCreateNotaPaciente: P.PRONTUARIO_EDITAR,
  canEditNotaPaciente: P.PRONTUARIO_EDITAR,
  canManageEvolucoes: P.PRONTUARIO_EDITAR,
  canSeeGaleria: P.PACIENTE_GALERIA_VER,
  canSeeFotosAnexo: P.PACIENTE_GALERIA_VER,
  canSeeRespostasAnamnese: P.PACIENTE_ANAMNESE_VER,
  canSeeDocumentos: P.PACIENTE_DOCUMENTO_VER,

  canEditPrecos: P.CLINICA_PRECOS_EDITAR,
  canSeeOrcamentos: P.PACIENTE_ORCAMENTO_VER,
  canEditPrecosOrcados: P.PACIENTE_ORCAMENTO_EDITAR,

  canCreateUsers: P.ACESSO_COLABORADORES_CRIAR,
  canManageUsers: P.ACESSO_COLABORADORES_EDITAR,
  canDeleteUsers: P.ACESSO_COLABORADORES_INATIVAR,
  canExportPdf: P.PDF_EXPORTAR,
  canSeeNotificacoes: P.NOTIFICACAO_VER,
  canManageMsgTemplates: P.MSG_TEMPLATE_GERENCIAR,
};

// Quem enxerga o menu "Configurações": qualquer uma destas.
const PERMISSOES_DO_MENU_CONFIG = [
  P.ANAMNESE_MODELO_VER,
  P.CLINICA_CATALOGO_VER,
  P.DOC_MODELO_VER,
  P.ACESSO_CONFIGURACOES_VER,
  P.CLINICA_DADOS_EDITAR,
  P.CLINICA_HORARIOS_EDITAR,
  P.AUDITORIA_VER,
];

// O Dono não ganha permissões aqui: o servidor é quem devolve a lista cheia.
export function capacidadesPapel({
  permissoes,
  roleUserId,
  papel,
  identidade: { isProfissional, isDono, isAdmin },
}) {
  // Apelido literal na lista não vale: só o código canônico.
  const hasPerm = (codigo) =>
    Array.isArray(permissoes) && permissoes.includes(codigo);
  const hasAllPerms = (codigos = []) => codigos.every(hasPerm);
  const hasAnyPerm = (codigos = []) => codigos.some(hasPerm);

  const caps = {};
  for (const [nome, codigo] of Object.entries(UMA_PERMISSAO)) {
    caps[nome] = hasPerm(codigo);
  }

  // canManageEspecialidades fica de fora do menu de propósito.
  caps.canSeeConfig = hasAnyPerm(PERMISSOES_DO_MENU_CONFIG);

  // Combinações e apelidos.
  caps.canManageAtendimentoAnamnese =
    hasPerm(P.ATENDIMENTO_ANAMNESE_PREENCHER) || caps.canRealizarAtendimento;
  // Aqui o peso do perfil entra: realizar atendimento só basta para profissional.
  caps.canManageAtendimentoAvaliacao =
    hasPerm(P.ATENDIMENTO_AVALIACAO_GERENCIAR) ||
    (isProfissional && caps.canRealizarAtendimento);
  caps.canSeeAtendimentoPlanejamento = hasAnyPerm([
    P.ATENDIMENTO_PLANEJAMENTO_VER,
    P.PACIENTE_ORCAMENTO_VER,
  ]);
  caps.canManageAtendimentoPlanejamento = hasAnyPerm([
    P.ATENDIMENTO_PLANEJAMENTO_GERENCIAR,
    P.PACIENTE_ORCAMENTO_EDITAR,
  ]);
  caps.canManageAtendimentoTermos =
    hasPerm(P.ATENDIMENTO_TERMO_COLETAR) || caps.canSeeAtendimentoTermos;
  // Executar vale também como ver.
  caps.canSeeAtendimentoProcedimento = hasAnyPerm([
    P.ATENDIMENTO_PROCEDIMENTO_VER,
    P.ATENDIMENTO_PROCEDIMENTO_EXECUTAR,
  ]);

  caps.canCancelarAgendamento = caps.canDeleteAgenda;
  caps.canExcluirAgenda = caps.canDeleteAgenda;
  caps.canWriteAgenda = caps.canCreateAgenda || caps.canEditAgenda;
  caps.canManageConfirmacoes = caps.canEditAgenda;
  caps.canTrocarProfissional =
    hasPerm(P.AGENDA_TROCAR_PROFISSIONAL) ||
    (caps.canEditAgenda && caps.canSeeAgendaMulti);

  caps.canWritePacientes = caps.canEditPacientes;
  caps.canReativarPacientes = caps.canInativarPacientes;

  caps.canStartAnamnese = caps.canRealizarAtendimento;
  caps.canStartAtendimento = caps.canRealizarAtendimento;

  caps.canSeeHubAvaliacao = caps.canSeeAtendimentoAvaliacao;
  caps.canSeeHubAnamnese = caps.canSeeAtendimentoAnamnese;
  caps.canSeeHubTermos = caps.canSeeAtendimentoTermos;
  caps.canExecuteHubProcedimento = caps.canManageAtendimentoProcedimento;
  caps.canSeeHubOrientacao = caps.canSeeAtendimentoRetorno;

  caps.canManageOrientacoes = caps.canManageAtendimentoRetorno;
  caps.canCreateAssinaturaDigital = caps.canSeeAtendimentoTermos;

  // Não usa permissão: basta ter perfil ou vínculo de usuário.
  caps.canSeeMeuPerfil = Boolean(roleUserId || papel);

  const getEstadoEtapaAtendimento = (etapa) => {
    // Sem papel e sem permissões: modo permissivo de teste neutro.
    if (!papel && !permissoes?.length) return "disponivel";
    const poderoso = isDono || isAdmin;
    if (!caps.canRealizarAtendimento && !poderoso) return "bloqueado";
    if (!Object.hasOwn(PAR_POR_ETAPA, etapa)) return "disponivel";
    const [chaveGerenciar, chaveVer] = PAR_POR_ETAPA[etapa];
    if (poderoso || caps[chaveGerenciar]) return "disponivel";
    return caps[chaveVer] ? "leitura" : "bloqueado";
  };

  return Object.assign(
    { hasPerm, hasAllPerms, hasAnyPerm, getEstadoEtapaAtendimento },
    caps,
  );
}
