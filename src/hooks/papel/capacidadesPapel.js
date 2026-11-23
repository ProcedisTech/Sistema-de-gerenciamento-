import { PERMISSOES as P } from "../../constants/permissoes";

// Etapa do atendimento -> [pode gerenciar, pode ver]; etapa fora da lista fica disponível.
const ETAPAS = {
  anamnese: ["canManageAtendimentoAnamnese", "canSeeAtendimentoAnamnese"],
  avaliacao: ["canManageAtendimentoAvaliacao", "canSeeAtendimentoAvaliacao"],
  planejamento: [
    "canManageAtendimentoPlanejamento",
    "canSeeAtendimentoPlanejamento",
  ],
  termos: ["canManageAtendimentoTermos", "canSeeAtendimentoTermos"],
  procedimento: [
    "canManageAtendimentoProcedimento",
    "canSeeAtendimentoProcedimento",
  ],
  retorno: ["canManageAtendimentoRetorno", "canSeeAtendimentoRetorno"],
};
ETAPAS["retorno-avulso"] = ETAPAS.retorno;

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

  const canSeeAgenda = hasPerm(P.AGENDA_VER);
  const canCreateAgenda = hasPerm(P.AGENDA_CRIAR);
  const canEditAgenda = hasPerm(P.AGENDA_EDITAR);
  const canDeleteAgenda = hasPerm(P.AGENDA_EXCLUIR);
  const canSeeAgendaMulti = hasPerm(P.AGENDA_MULTI_VER);

  const canSeePacientes = hasPerm(P.PACIENTE_VER);
  const canEditPacientes = hasPerm(P.PACIENTE_EDITAR);
  const canInativarPacientes = hasPerm(P.PACIENTE_INATIVAR);

  const canRealizarAtendimento = hasPerm(P.ATENDIMENTO_REALIZAR);
  const canSeeAtendimentoAnamnese = hasPerm(P.ATENDIMENTO_ANAMNESE_VER);
  const canManageAtendimentoAnamnese =
    hasPerm(P.ATENDIMENTO_ANAMNESE_PREENCHER) || canRealizarAtendimento;
  const canSeeAtendimentoAvaliacao = hasPerm(P.ATENDIMENTO_AVALIACAO_VER);
  // Aqui o peso do perfil entra: realizar atendimento só basta para profissional.
  const canManageAtendimentoAvaliacao =
    hasPerm(P.ATENDIMENTO_AVALIACAO_GERENCIAR) ||
    (canRealizarAtendimento && isProfissional);
  const canSeeAtendimentoPlanejamento =
    hasPerm(P.ATENDIMENTO_PLANEJAMENTO_VER) ||
    hasPerm(P.PACIENTE_ORCAMENTO_VER);
  const canManageAtendimentoPlanejamento =
    hasPerm(P.ATENDIMENTO_PLANEJAMENTO_GERENCIAR) ||
    hasPerm(P.PACIENTE_ORCAMENTO_EDITAR);
  const canSeeAtendimentoTermos = hasPerm(P.ATENDIMENTO_TERMOS_VER);
  const canManageAtendimentoTermos =
    hasPerm(P.ATENDIMENTO_TERMO_COLETAR) || canSeeAtendimentoTermos;
  // Executar vale também como ver.
  const canSeeAtendimentoProcedimento =
    hasPerm(P.ATENDIMENTO_PROCEDIMENTO_VER) ||
    hasPerm(P.ATENDIMENTO_PROCEDIMENTO_EXECUTAR);
  const canManageAtendimentoProcedimento = hasPerm(
    P.ATENDIMENTO_PROCEDIMENTO_EXECUTAR,
  );
  const canSeeAtendimentoRetorno = hasPerm(P.ATENDIMENTO_RETORNO_VER);
  const canManageAtendimentoRetorno = hasPerm(P.ATENDIMENTO_RETORNO_GERENCIAR);

  const canSeeConfigAnamnese = hasPerm(P.ANAMNESE_MODELO_VER);
  const canSeeConfigProcedimentos = hasPerm(P.CLINICA_CATALOGO_VER);
  const canSeeConfigTermos = hasPerm(P.DOC_MODELO_VER);
  // Ver a configuração da clínica depende da permissão de editar, de propósito.
  const canSeeConfigClinica = hasPerm(P.CLINICA_DADOS_EDITAR);
  const canSeeConfigAgenda = hasPerm(P.CLINICA_HORARIOS_EDITAR);
  const canSeeConfigEquipe = hasPerm(P.ACESSO_CONFIGURACOES_VER);
  const canSeeConfigPerfil = hasPerm(P.ACESSO_CONFIGURACOES_VER);
  const canSeeConfigAuditoria = hasPerm(P.AUDITORIA_VER);

  const caps = {
    canSeePacientes,
    canSeeAgenda,
    // canManageEspecialidades fica de fora de propósito.
    canSeeConfig:
      canSeeConfigAnamnese ||
      canSeeConfigProcedimentos ||
      canSeeConfigTermos ||
      canSeeConfigPerfil ||
      canSeeConfigClinica ||
      canSeeConfigAgenda ||
      canSeeConfigEquipe ||
      canSeeConfigAuditoria,

    canCreateAgenda,
    canEditAgenda,
    canDeleteAgenda,
    canCancelarAgendamento: canDeleteAgenda,
    canExcluirAgenda: canDeleteAgenda,
    canWriteAgenda: canCreateAgenda || canEditAgenda,
    canManageBloqueiosAgenda: hasPerm(P.AGENDA_BLOQUEIO_GERENCIAR),
    canManageConfirmacoes: canEditAgenda,
    canSeeAgendaMulti,
    canSeeAgendaPropria: hasPerm(P.AGENDA_PROPRIA_VER),
    canEncaixarForaDisp: hasPerm(P.AGENDA_FORA_DISP_ENCAIXAR),
    canAparecerNaAgenda: hasPerm(P.AGENDA_APARECER),
    canTrocarProfissional:
      hasPerm(P.AGENDA_TROCAR_PROFISSIONAL) ||
      (canEditAgenda && canSeeAgendaMulti),

    canCreatePacientes: hasPerm(P.PACIENTE_CRIAR),
    canEditPacientes,
    canWritePacientes: canEditPacientes,
    canInativarPacientes,
    canReativarPacientes: canInativarPacientes,

    canStartAnamnese: canRealizarAtendimento,
    canRealizarAtendimento,
    canStartAtendimento: canRealizarAtendimento,

    canSeeAtendimentoAnamnese,
    canManageAtendimentoAnamnese,
    canSeeAtendimentoAvaliacao,
    canManageAtendimentoAvaliacao,
    canSeeAtendimentoPlanejamento,
    canManageAtendimentoPlanejamento,
    canSeeAtendimentoTermos,
    canManageAtendimentoTermos,
    canSeeAtendimentoProcedimento,
    canManageAtendimentoProcedimento,
    canSeeAtendimentoRetorno,
    canManageAtendimentoRetorno,

    canSeeHubAvaliacao: canSeeAtendimentoAvaliacao,
    canSeeHubAnamnese: canSeeAtendimentoAnamnese,
    canSeeHubTermos: canSeeAtendimentoTermos,
    canExecuteHubProcedimento: canManageAtendimentoProcedimento,
    canSeeHubOrientacao: canSeeAtendimentoRetorno,

    canSeeConfigAnamnese,
    canConfigModelosAnamnese: hasPerm(P.ANAMNESE_MODELO_EDITAR),

    canSeeProntuario: hasPerm(P.PRONTUARIO_VER),
    canCreateProntuario: hasPerm(P.PRONTUARIO_EDITAR),
    canSeeNotasPaciente: hasPerm(P.PRONTUARIO_VER),
    canCreateNotaPaciente: hasPerm(P.PRONTUARIO_EDITAR),
    canEditNotaPaciente: hasPerm(P.PRONTUARIO_EDITAR),
    canManageEvolucoes: hasPerm(P.PRONTUARIO_EDITAR),
    canManageOrientacoes: canManageAtendimentoRetorno,
    canSeeGaleria: hasPerm(P.PACIENTE_GALERIA_VER),
    canSeeFotosAnexo: hasPerm(P.PACIENTE_GALERIA_VER),
    canSeeRespostasAnamnese: hasPerm(P.PACIENTE_ANAMNESE_VER),

    canSeeDocumentos: hasPerm(P.PACIENTE_DOCUMENTO_VER),
    canCreateAssinaturaDigital: canSeeAtendimentoTermos,
    canSeeConfigTermos,
    canEditConfigTermos: hasPerm(P.DOC_MODELO_EDITAR),

    canSeeConfigProcedimentos,
    canEditConfigProcedimentos: hasPerm(P.CLINICA_CATALOGO_EDITAR),
    canEditPrecos: hasPerm(P.CLINICA_PRECOS_EDITAR),
    canSeeOrcamentos: hasPerm(P.PACIENTE_ORCAMENTO_VER),
    canEditPrecosOrcados: hasPerm(P.PACIENTE_ORCAMENTO_EDITAR),

    canSeeConfigClinica,
    canSeeConfigAgenda,
    canManageEspecialidades: hasPerm(P.ACESSO_CONFIGURACOES_VER),

    canSeeConfigEquipe,
    canCreateUsers: hasPerm(P.ACESSO_COLABORADORES_CRIAR),
    canManageUsers: hasPerm(P.ACESSO_COLABORADORES_EDITAR),
    canDeleteUsers: hasPerm(P.ACESSO_COLABORADORES_INATIVAR),
    canSeeConfigPerfil,
    canEditConfigPerfil: hasPerm(P.ACESSO_PERFIL_EDITAR),
    // Não usa permissão: basta ter perfil ou vínculo de usuário.
    canSeeMeuPerfil: Boolean(roleUserId || papel),

    canSeeConfigAuditoria,
    canExportPdf: hasPerm(P.PDF_EXPORTAR),
    canSeeNotificacoes: hasPerm(P.NOTIFICACAO_VER),
    canManageMsgTemplates: hasPerm(P.MSG_TEMPLATE_GERENCIAR),
  };

  const getEstadoEtapaAtendimento = (etapa) => {
    // Sem papel e sem permissões: modo permissivo de teste neutro.
    if (!papel && !permissoes?.length) return "disponivel";
    if (!canRealizarAtendimento && !isDono && !isAdmin) return "bloqueado";
    const regra = Object.hasOwn(ETAPAS, etapa) ? ETAPAS[etapa] : null;
    if (!regra) return "disponivel";
    const [gerencia, ve] = regra;
    if (caps[gerencia] || isDono || isAdmin) return "disponivel";
    return caps[ve] ? "leitura" : "bloqueado";
  };

  return {
    hasPerm,
    hasAllPerms,
    hasAnyPerm,
    getEstadoEtapaAtendimento,
    ...caps,
  };
}
