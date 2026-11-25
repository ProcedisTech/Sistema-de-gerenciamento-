import { describe, it, expect } from "vitest";
import { papelDe } from "../usePapel";
import { PERMISSOES as P } from "../../constants/permissoes";

// Conjunto de chaves do objeto devolvido, capturado do ultimo commit (95 chaves).
const CHAVES_REF = [
  "PERFIS_ACESSO",
  "PERMISSOES",
  "canAparecerNaAgenda",
  "canCancelarAgendamento",
  "canConfigModelosAnamnese",
  "canCreateAgenda",
  "canCreateAssinaturaDigital",
  "canCreateNotaPaciente",
  "canCreatePacientes",
  "canCreateProntuario",
  "canCreateUsers",
  "canDeleteAgenda",
  "canDeleteUsers",
  "canEditAgenda",
  "canEditConfigPerfil",
  "canEditConfigProcedimentos",
  "canEditConfigTermos",
  "canEditNotaPaciente",
  "canEditPacientes",
  "canEditPrecos",
  "canEditPrecosOrcados",
  "canEncaixarForaDisp",
  "canExcluirAgenda",
  "canExecuteHubProcedimento",
  "canExportPdf",
  "canInativarPacientes",
  "canManageAtendimentoAnamnese",
  "canManageAtendimentoAvaliacao",
  "canManageAtendimentoPlanejamento",
  "canManageAtendimentoProcedimento",
  "canManageAtendimentoRetorno",
  "canManageAtendimentoTermos",
  "canManageBloqueiosAgenda",
  "canManageConfirmacoes",
  "canManageEspecialidades",
  "canManageEvolucoes",
  "canManageMsgTemplates",
  "canManageOrientacoes",
  "canManageUsers",
  "canRealizarAtendimento",
  "canReativarPacientes",
  "canSeeAgenda",
  "canSeeAgendaMulti",
  "canSeeAgendaPropria",
  "canSeeAtendimentoAnamnese",
  "canSeeAtendimentoAvaliacao",
  "canSeeAtendimentoPlanejamento",
  "canSeeAtendimentoProcedimento",
  "canSeeAtendimentoRetorno",
  "canSeeAtendimentoTermos",
  "canSeeConfig",
  "canSeeConfigAgenda",
  "canSeeConfigAnamnese",
  "canSeeConfigAuditoria",
  "canSeeConfigClinica",
  "canSeeConfigEquipe",
  "canSeeConfigPerfil",
  "canSeeConfigProcedimentos",
  "canSeeConfigTermos",
  "canSeeDocumentos",
  "canSeeFotosAnexo",
  "canSeeGaleria",
  "canSeeHubAnamnese",
  "canSeeHubAvaliacao",
  "canSeeHubOrientacao",
  "canSeeHubTermos",
  "canSeeMeuPerfil",
  "canSeeNotasPaciente",
  "canSeeNotificacoes",
  "canSeeOrcamentos",
  "canSeePacientes",
  "canSeeProntuario",
  "canSeeRespostasAnamnese",
  "canStartAnamnese",
  "canStartAtendimento",
  "canTrocarProfissional",
  "canWriteAgenda",
  "canWritePacientes",
  "getEstadoEtapaAtendimento",
  "hasAllPerms",
  "hasAnyPerm",
  "hasPerm",
  "isAdmin",
  "isAtLeast",
  "isBiomedico",
  "isDono",
  "isEnfermeiro",
  "isMedico",
  "isNivel1",
  "isProfissional",
  "isProfissionalClinico",
  "isSocio",
  "papel",
  "permissoes",
  "roleUserId",
];

const PERMISSOES_DO_MENU_CONFIG = [
  P.ANAMNESE_MODELO_VER,
  P.CLINICA_CATALOGO_VER,
  P.DOC_MODELO_VER,
  P.ACESSO_CONFIGURACOES_VER,
  P.CLINICA_DADOS_EDITAR,
  P.CLINICA_HORARIOS_EDITAR,
  P.AUDITORIA_VER,
];
const h = (permissoes, papel = "NIVEL_3") => papelDe({ papel, permissoes });

describe("papelDe: conjunto de chaves", () => {
  it("tem exatamente as 95 chaves do ultimo commit", () => {
    expect(CHAVES_REF).toHaveLength(95);
    expect(Object.keys(h([])).sort()).toEqual(CHAVES_REF);
    expect(Object.keys(papelDe()).sort()).toEqual(CHAVES_REF);
  });
});

describe("canSeeConfig", () => {
  it.each(PERMISSOES_DO_MENU_CONFIG)("liga com so a permissao %s", (p) => {
    expect(h([p]).canSeeConfig).toBe(true);
  });

  it("nenhuma das outras permissoes liga sozinha", () => {
    const outras = Object.values(P).filter(
      (p) => !PERMISSOES_DO_MENU_CONFIG.includes(p),
    );
    expect(outras.length).toBeGreaterThan(50);
    for (const p of outras) expect(h([p]).canSeeConfig, p).toBe(false);
  });

  it("sem permissoes desliga; canManageEspecialidades nao liga o menu", () => {
    expect(h([]).canSeeConfig).toBe(false);
    expect(papelDe({ papel: "DONO" }).canSeeConfig).toBe(false);
    expect(h([P.ACESSO_CONFIGURACOES_VER]).canManageEspecialidades).toBe(true);
    expect(h([]).canManageEspecialidades).toBe(false);
  });

  it("apelido literal na lista nao vale", () => {
    expect(h(["canSeeConfig", "configuracoes"]).canSeeConfig).toBe(false);
  });
});

describe("canCreateAgenda e vizinhas", () => {
  it("canCreateAgenda e chave propria: so AGENDA_CRIAR liga", () => {
    const so = h([P.AGENDA_CRIAR]);
    expect(so.canCreateAgenda).toBe(true);
    expect(so.canWriteAgenda).toBe(true);
    expect(so.canEditAgenda).toBe(false);
    expect(so.canSeeConfig).toBe(false);
    expect(h([P.AGENDA_EDITAR]).canCreateAgenda).toBe(false);
    expect(h([P.AGENDA_EDITAR]).canWriteAgenda).toBe(true);
    expect(h([]).canCreateAgenda).toBe(false);
  });
});

describe("getEstadoEtapaAtendimento", () => {
  const ETAPAS = [
    "anamnese",
    "avaliacao",
    "planejamento",
    "termos",
    "procedimento",
    "retorno",
    "retorno-avulso",
    "xxx",
  ];
  const estados = (x) => ETAPAS.map((e) => x.getEstadoEtapaAtendimento(e));
  const todas = (v) => ETAPAS.map(() => v);

  it("sem papel e sem permissoes: tudo disponivel (modo permissivo)", () => {
    expect(estados(papelDe({ permissoes: [] }))).toEqual(todas("disponivel"));
  });

  it("com papel, sem realizar atendimento e sem ser dono/admin: tudo bloqueado, ate etapa desconhecida", () => {
    expect(estados(h([P.AGENDA_VER], "NIVEL_1"))).toEqual(todas("bloqueado"));
  });

  it("dono: tudo disponivel mesmo sem permissoes", () => {
    expect(estados(papelDe({ papel: "DONO", permissoes: [] }))).toEqual(
      todas("disponivel"),
    );
  });

  it("admin que nao e dono (NIVEL_5): tudo disponivel mesmo sem permissoes", () => {
    const x = papelDe({ papel: "NIVEL_5", permissoes: [P.AGENDA_VER] });
    expect(x.isDono).toBe(false);
    expect(estados(x)).toEqual(todas("disponivel"));
  });

  it("so realizar atendimento: anamnese e desconhecida disponiveis, demais bloqueadas", () => {
    expect(estados(h([P.ATENDIMENTO_REALIZAR], "NIVEL_1"))).toEqual([
      "disponivel",
      "bloqueado",
      "bloqueado",
      "bloqueado",
      "bloqueado",
      "bloqueado",
      "bloqueado",
      "disponivel",
    ]);
  });

  it.each([
    [[P.ATENDIMENTO_AVALIACAO_VER], "avaliacao", "leitura"],
    [[P.ATENDIMENTO_AVALIACAO_GERENCIAR], "avaliacao", "disponivel"],
    [[P.ATENDIMENTO_PLANEJAMENTO_VER], "planejamento", "leitura"],
    [[P.PACIENTE_ORCAMENTO_VER], "planejamento", "leitura"],
    [[P.ATENDIMENTO_PLANEJAMENTO_GERENCIAR], "planejamento", "disponivel"],
    [[P.PACIENTE_ORCAMENTO_EDITAR], "planejamento", "disponivel"],
    [[P.ATENDIMENTO_TERMOS_VER], "termos", "disponivel"],
    [[P.ATENDIMENTO_TERMO_COLETAR], "termos", "disponivel"],
    [[P.ATENDIMENTO_PROCEDIMENTO_VER], "procedimento", "leitura"],
    [[P.ATENDIMENTO_PROCEDIMENTO_EXECUTAR], "procedimento", "disponivel"],
    [[P.ATENDIMENTO_RETORNO_VER], "retorno", "leitura"],
    [[P.ATENDIMENTO_RETORNO_VER], "retorno-avulso", "leitura"],
    [[P.ATENDIMENTO_RETORNO_GERENCIAR], "retorno", "disponivel"],
    [[P.ATENDIMENTO_RETORNO_GERENCIAR], "retorno-avulso", "disponivel"],
  ])("realizar + %j na etapa %s = %s", (extra, etapa, esperado) => {
    const x = h([P.ATENDIMENTO_REALIZAR, ...extra], "NIVEL_1");
    expect(x.getEstadoEtapaAtendimento(etapa)).toBe(esperado);
  });

  it("etapa herdada do prototipo nao conta como etapa conhecida", () => {
    const x = h([P.ATENDIMENTO_REALIZAR], "NIVEL_1");
    for (const e of [
      "toString",
      "__proto__",
      "constructor",
      undefined,
      null,
      "",
    ]) {
      expect(x.getEstadoEtapaAtendimento(e), String(e)).toBe("disponivel");
    }
  });
});
