import {
  getRailCardActions,
  getGroupedRailCardActions,
  getRailPrimaryLabel,
  getConsultaEmAndamento,
} from "./agendaCardActions.js";

const MEU = "ru-meu";
const COLEGA = "ru-colega";
const SEM_ANDAMENTO = { emAndamento: false, minha: false, atendimentoId: null };
const ACOES_PADRAO = ["anamnese", "whatsapp", "reagendar", "cancelar"];

function consulta(status, anfitriao = MEU, atendimentoId = "at-1") {
  return {
    atendimentoId,
    atendimentoStatusCodigo: status,
    atendimentoAnfitriaoRoleUserId: anfitriao,
  };
}

describe("getConsultaEmAndamento", () => {
  it("status aberto do meu usuário vira andamento meu, com o id do atendimento", () => {
    expect(getConsultaEmAndamento([consulta("aberto")], MEU)).toEqual({
      emAndamento: true,
      minha: true,
      atendimentoId: "at-1",
    });
  });

  it("status desconhecido, como pausado, não conta como andamento", () => {
    expect(getConsultaEmAndamento([consulta("pausado")], MEU)).toEqual(
      SEM_ANDAMENTO,
    );
  });

  it.each(["abandonado", "finalizado"])(
    "status %s não é andamento",
    (status) => {
      expect(getConsultaEmAndamento([consulta(status)], MEU).emAndamento).toBe(
        false,
      );
    },
  );

  it("lista vazia, linha vazia, nulo e indefinido não são andamento", () => {
    expect(getConsultaEmAndamento([], MEU)).toEqual(SEM_ANDAMENTO);
    expect(getConsultaEmAndamento([{}], MEU)).toEqual(SEM_ANDAMENTO);
    expect(getConsultaEmAndamento(null, MEU)).toEqual(SEM_ANDAMENTO);
    expect(getConsultaEmAndamento(undefined, MEU)).toEqual(SEM_ANDAMENTO);
  });

  it("o código do status não diferencia maiúsculas", () => {
    expect(getConsultaEmAndamento([consulta("ABERTO")], MEU).emAndamento).toBe(
      true,
    );
  });

  it("anfitrião diferente de mim deixa em andamento mas não minha", () => {
    const r = getConsultaEmAndamento([consulta("aberto", COLEGA)], MEU);
    expect(r.emAndamento).toBe(true);
    expect(r.minha).toBe(false);
  });

  it("sem meu id, ou com id vazio, nunca é minha", () => {
    expect(
      getConsultaEmAndamento([consulta("aberto", COLEGA)], null).minha,
    ).toBe(false);
    expect(
      getConsultaEmAndamento([consulta("aberto", COLEGA)], undefined).minha,
    ).toBe(false);
    expect(getConsultaEmAndamento([consulta("aberto", "")], "").minha).toBe(
      false,
    );
  });

  it("em grupo basta uma linha aberta, e o id vem dela", () => {
    const r = getConsultaEmAndamento(
      [{ atendimentoStatusCodigo: null }, consulta("aberto", MEU, "at-9")],
      MEU,
    );
    expect(r).toEqual({
      emAndamento: true,
      minha: true,
      atendimentoId: "at-9",
    });
  });

  it("ids numéricos são comparados como texto e o atendimentoId volta como texto", () => {
    const r = getConsultaEmAndamento([consulta("aberto", 7, 42)], 7);
    expect(r).toEqual({ emAndamento: true, minha: true, atendimentoId: "42" });
  });

  it("linha aberta sem atendimentoId devolve atendimentoId nulo", () => {
    const r = getConsultaEmAndamento(
      [{ atendimentoStatusCodigo: "aberto" }],
      MEU,
    );
    expect(r.emAndamento).toBe(true);
    expect(r.atendimentoId).toBeNull();
  });
});

describe("getRailCardActions", () => {
  it("confirmado com permissão inicia; sem permissão fica sem principal", () => {
    expect(getRailCardActions("confirmado", true, true)).toEqual({
      primary: "iniciar",
      secondary: ACOES_PADRAO,
      emAndamento: false,
    });
    expect(getRailCardActions("confirmado", false, true).primary).toBeNull();
  });

  it.each(["pendente", "aguardando_confirmacao"])(
    "%s oferece confirmar",
    (status) => {
      expect(getRailCardActions(status, true, true, SEM_ANDAMENTO)).toEqual({
        primary: "confirmar",
        secondary: ACOES_PADRAO,
        emAndamento: false,
      });
    },
  );

  it("realizado não tem principal nem cancelar", () => {
    expect(getRailCardActions("realizado", true, true, SEM_ANDAMENTO)).toEqual({
      primary: null,
      secondary: ["anamnese", "whatsapp", "reagendar"],
      emAndamento: false,
    });
  });

  it("status vazio ou ausente cai no caso sem principal", () => {
    expect(getRailCardActions(undefined, true, true).primary).toBeNull();
    expect(getRailCardActions("", true, true).secondary).not.toContain(
      "cancelar",
    );
  });

  it("sem permissão de cancelar tira cancelar; só false tira, indefinido mantém", () => {
    expect(
      getRailCardActions("confirmado", true, false).secondary,
    ).not.toContain("cancelar");
    expect(getRailCardActions("pendente", true, false).secondary).toEqual([
      "anamnese",
      "whatsapp",
      "reagendar",
    ]);
    expect(
      getRailCardActions("confirmado", true, undefined).secondary,
    ).toContain("cancelar");
  });

  it("minha consulta aberta vira voltar, carrega o id e tira cancelar e reagendar", () => {
    const andamento = getConsultaEmAndamento([consulta("aberto")], MEU);
    const r = getRailCardActions("confirmado", true, true, andamento);
    expect(r.primary).toBe("voltar");
    expect(r.emAndamento).toBe(true);
    expect(r.atendimentoId).toBe("at-1");
    expect(r.secondary).toEqual(["anamnese", "whatsapp"]);
  });

  it("consulta aberta de outra pessoa deixa o principal nulo, sem iniciar", () => {
    const andamento = getConsultaEmAndamento([consulta("aberto", COLEGA)], MEU);
    const r = getRailCardActions("confirmado", true, true, andamento);
    expect(r.primary).toBeNull();
    expect(r.emAndamento).toBe(true);
  });

  it("consulta abandonada não muda nada em relação ao normal", () => {
    const andamento = getConsultaEmAndamento([consulta("abandonado")], MEU);
    const r = getRailCardActions("confirmado", true, true, andamento);
    expect(r.primary).toBe("iniciar");
    expect(r.emAndamento).toBe(false);
    expect(r.secondary).toEqual(ACOES_PADRAO);
  });

  it("o quarto parâmetro ausente equivale a sem andamento e não inclui atendimentoId", () => {
    const r = getRailCardActions("confirmado", true, true);
    expect(r).toEqual(
      getRailCardActions("confirmado", true, true, SEM_ANDAMENTO),
    );
    expect(r).not.toHaveProperty("atendimentoId");
  });

  it("quem não é titular continua com iniciar habilitado e sem transferir", () => {
    const r = getRailCardActions("confirmado", true, true, SEM_ANDAMENTO);
    expect(r.primary).toBe("iniciar");
    expect(r.primaryDisabled).toBeUndefined();
    expect(r.primaryDisabledReason).toBeUndefined();
    expect(r.secondary).not.toContain("transferir");
  });
});

describe("getGroupedRailCardActions", () => {
  it("todos confirmados iniciam; com permissão de anamnese negada fica sem principal", () => {
    expect(
      getGroupedRailCardActions(
        ["confirmado", "confirmado"],
        true,
        true,
        SEM_ANDAMENTO,
      ),
    ).toEqual({
      primary: "iniciar",
      secondary: ACOES_PADRAO,
      emAndamento: false,
    });
    expect(
      getGroupedRailCardActions(["confirmado", "confirmado"], false, true)
        .primary,
    ).toBeNull();
  });

  it("qualquer pendente no grupo manda confirmar", () => {
    expect(
      getGroupedRailCardActions(["confirmado", "pendente"], true, true).primary,
    ).toBe("confirmar");
    expect(
      getGroupedRailCardActions(["aguardando_confirmacao"], true, true).primary,
    ).toBe("confirmar");
  });

  it("grupo misto sem pendente não inicia", () => {
    expect(
      getGroupedRailCardActions(["confirmado", "realizado"], true, true)
        .primary,
    ).toBeNull();
  });

  it("grupo vazio ou ausente não tem principal nem cancelar", () => {
    expect(getGroupedRailCardActions([], true, true)).toEqual({
      primary: null,
      secondary: ["anamnese", "whatsapp", "reagendar"],
      emAndamento: false,
    });
    expect(getGroupedRailCardActions(undefined, true, true).primary).toBeNull();
  });

  it("só há cancelar se existir pelo menos uma agenda ativa e a permissão", () => {
    expect(
      getGroupedRailCardActions(["realizado", "cancelado"], true, true)
        .secondary,
    ).not.toContain("cancelar");
    expect(
      getGroupedRailCardActions(["realizado", "pendente"], true, true)
        .secondary,
    ).toContain("cancelar");
    expect(
      getGroupedRailCardActions(["pendente"], true, false).secondary,
    ).not.toContain("cancelar");
  });

  it("uma agenda aberta minha no grupo vira voltar com o id dela", () => {
    const andamento = getConsultaEmAndamento(
      [consulta(null), consulta("aberto", MEU, "at-2")],
      MEU,
    );
    const r = getGroupedRailCardActions(
      ["confirmado", "confirmado"],
      true,
      true,
      andamento,
    );
    expect(r.primary).toBe("voltar");
    expect(r.emAndamento).toBe(true);
    expect(r.atendimentoId).toBe("at-2");
  });

  it("andamento de outra pessoa zera o principal, seja pendente ou confirmado", () => {
    const andamento = getConsultaEmAndamento([consulta("aberto", COLEGA)], MEU);
    expect(
      getGroupedRailCardActions(["pendente"], true, true, andamento).primary,
    ).toBeNull();
    expect(
      getGroupedRailCardActions(["confirmado"], true, true, andamento).primary,
    ).toBeNull();
  });

  it("não titular em grupo continua com iniciar habilitado e sem transferir", () => {
    const g = getGroupedRailCardActions(
      ["confirmado", "confirmado"],
      true,
      true,
      SEM_ANDAMENTO,
    );
    expect(g.primary).toBe("iniciar");
    expect(g.primaryDisabled).toBeUndefined();
    expect(g.secondary).not.toContain("transferir");
  });
});

describe("com consulta em andamento", () => {
  it("cancelar e reagendar saem das secundárias; whatsapp e anamnese ficam", () => {
    const andamento = getConsultaEmAndamento([consulta("aberto")], MEU);
    const resultados = [
      getRailCardActions("confirmado", true, true, andamento),
      getRailCardActions("pendente", true, true, andamento),
      getGroupedRailCardActions(
        ["pendente", "confirmado"],
        true,
        true,
        andamento,
      ),
    ];
    for (const r of resultados) {
      expect(r.secondary).toEqual(["anamnese", "whatsapp"]);
    }
  });
});

describe("getRailPrimaryLabel", () => {
  it.each([
    ["confirmar", "Confirmar"],
    ["iniciar", "Iniciar atendimento"],
    ["voltar", "Voltar à consulta"],
  ])("%s vira o rótulo %s", (primary, rotulo) => {
    expect(getRailPrimaryLabel(primary)).toBe(rotulo);
  });

  it("principal nulo ou desconhecido não tem rótulo", () => {
    expect(getRailPrimaryLabel(null)).toBeNull();
    expect(getRailPrimaryLabel("transferir")).toBeNull();
  });
});
