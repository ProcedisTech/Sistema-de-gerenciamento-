import { act, renderHook } from "@testing-library/react";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Rede do sessionStorage do hook: grava toda chamada (get/set/remove/key/length) por cenário.
const MODS = import.meta.glob("./useJourneyState{,.orig.sonda}.js", {
  eager: true,
});
const ALVO =
  globalThis.process.env.E4_ALVO === "orig"
    ? "./useJourneyState.orig.sonda.js"
    : "./useJourneyState.js";
const { useJourneyState } = MODS[ALVO];

const CPF = "12345678901";
const sha = (s) =>
  createHash("sha1").update(String(s)).digest("hex").slice(0, 10);
const forma = (v) => {
  if (typeof v === "string" && v.length > 60)
    return { len: v.length, sha1: sha(v) };
  if (Array.isArray(v)) return v.map(forma);
  if (v && typeof v === "object")
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, forma(x)]));
  return v;
};
const parseia = (v) => {
  if (v == null) return v;
  try {
    return { json: forma(JSON.parse(v)) };
  } catch {
    return { texto: forma(v) };
  }
};

const proto = Storage.prototype;
const orig = {
  getItem: proto.getItem,
  setItem: proto.setItem,
  removeItem: proto.removeItem,
  key: proto.key,
  clear: proto.clear,
};
const lenDesc = Object.getOwnPropertyDescriptor(proto, "length");
let log = [];

function instalaEspiao() {
  proto.getItem = function (k) {
    log.push(["get", String(k)]);
    return orig.getItem.call(this, k);
  };
  proto.setItem = function (k, v) {
    log.push(["set", String(k), parseia(String(v))]);
    return orig.setItem.call(this, k, v);
  };
  proto.removeItem = function (k) {
    log.push(["remove", String(k)]);
    return orig.removeItem.call(this, k);
  };
  proto.key = function (i) {
    log.push(["key", i]);
    return orig.key.call(this, i);
  };
  proto.clear = function () {
    log.push(["clear"]);
    return orig.clear.call(this);
  };
  Object.defineProperty(proto, "length", {
    ...lenDesc,
    get() {
      log.push(["length"]);
      return lenDesc.get.call(this);
    },
  });
}
function tiraEspiao() {
  Object.assign(proto, orig);
  Object.defineProperty(proto, "length", lenDesc);
}
const conteudo = () => {
  const o = {};
  for (
    let i = 0;
    i < orig.key.length + 1000 && i < lenDesc.get.call(sessionStorage);
    i += 1
  ) {
    const k = orig.key.call(sessionStorage, i);
    o[k] = parseia(orig.getItem.call(sessionStorage, k));
  }
  return Object.fromEntries(Object.entries(o).sort());
};
const resumo = (r) => {
  const c = r.current;
  return forma({
    currentStep: c.currentStep,
    journeyId: c.journeyId,
    agendaId: c.agendaId,
    tipo: c.tipoAtendimento,
    inicio: c.attendanceStartTime,
    ativo: c.activeProcedureIndex,
    nome: c.nomeProcedimento,
    n: c.procedimentosSessao.length,
    queixa: c.queixa,
    paths: c.paths.length,
  });
};

const OBS = {};
const CENARIOS = {
  vazio: {},
  valido: {
    [`procedis_start_time_${CPF}`]: JSON.stringify({
      time: "2026-09-30T20:00:00Z",
      date: "2026-09-30",
    }),
    procedis_start_time_98765432100: JSON.stringify({ time: "x", date: "y" }),
    procedis_journey: JSON.stringify({
      currentStep: 4,
      journeyId: "J1",
      agendaId: "A1",
      queixa: "dor",
    }),
    journey_state: JSON.stringify({ currentStep: 3, journeyId: "J2" }),
    journeyState: JSON.stringify({ currentStep: 3, journeyId: "J3" }),
    procedi_journey_state: JSON.stringify({ currentStep: 3, journeyId: "J4" }),
    outra: "valor",
  },
  corrompido: {
    [`procedis_start_time_${CPF}`]: "{nao-json",
    procedis_journey: "{quebrado",
    journey_state: "[[",
    journeyState: "undefined",
    procedi_journey_state: "null",
  },
};

async function roda(nome, pre) {
  sessionStorage.clear();
  Object.entries(pre).forEach(([k, v]) => sessionStorage.setItem(k, v));
  log = [];
  instalaEspiao();
  const etapas = {};
  const marca = (rotulo, r) => {
    etapas[rotulo] = {
      log: log.splice(0),
      estado: r ? resumo(r) : null,
      storage: conteudo(),
    };
  };
  const { result, unmount } = renderHook(() => useJourneyState());
  marca("montar", result);
  act(() => result.current.setCurrentStep(2));
  marca("avanca2", result);
  act(() => result.current.setCurrentStep(3));
  act(() => result.current.setQueixa("dor de cabeca ".repeat(10)));
  marca("avanca3+queixa", result);
  act(() => result.current.setCurrentStep(2));
  marca("volta2", result);
  act(() => result.current.setJourneyId("J-99"));
  act(() => result.current.setAgendaId("AG-7"));
  marca("consulta", result);
  act(() => result.current.setAttendanceStartTime("2026-09-30T20:00:00Z"));
  act(() => result.current.setProcedimentoDoCatalogo("Botox", "cat-1"));
  act(() => result.current.setTipoAtendimento("retorno"));
  marca("paciente-proc", result);
  act(() =>
    result.current.setProcedimentosSessao([
      { nomeProcedimento: "X" },
      { nomeProcedimento: "Y" },
    ]),
  );
  act(() => result.current.setActiveProcedureIndex(1));
  act(() => result.current.setObservacoesExecucao("obs"));
  marca("procs", result);
  act(() => {
    result.current.setCurrentStep(1);
    result.current.setJourneyId(null);
    result.current.setAgendaId(null);
    result.current.setAttendanceStartTime(null);
    result.current.setProcedimentosSessao([]);
    result.current.setPaths([]);
    result.current.setQueixa("");
    result.current.setTipoAtendimento("consulta");
    result.current.setActiveProcedureIndex(0);
  });
  marca("reset", result);
  unmount();
  marca("desmontar", null);
  // remonta com o que ficou no storage
  const seg = renderHook(() => useJourneyState());
  marca("remontar", seg.result);
  seg.unmount();
  marca("desmontar2", null);
  tiraEspiao();
  OBS[nome] = etapas;
}

describe("E4 rede do sessionStorage do useJourneyState", () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    tiraEspiao();
    sessionStorage.clear();
  });

  for (const nome of Object.keys(CENARIOS)) {
    it(`cenario ${nome}`, async () => {
      await roda(nome, CENARIOS[nome]);
      if (globalThis.process.env.E4_GRAVAR)
        writeFileSync(
          `${globalThis.process.env.E4_GRAVAR}.${nome}.json`,
          JSON.stringify(OBS[nome], null, 1),
        );
      else expect(OBS[nome]).toEqual(ESPERADO[nome]);
    });
  }
});

// Gravado rodando o hook original (caixa-preta).
const ESPERADO = {
  vazio: {
    montar: {
      log: [["length"]],
      estado: {
        currentStep: 1,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: "",
        paths: 0,
      },
      storage: {},
    },
    avanca2: {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: "",
        paths: 0,
      },
      storage: {},
    },
    "avanca3+queixa": {
      log: [],
      estado: {
        currentStep: 3,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {},
    },
    volta2: {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {},
    },
    consulta: {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: "J-99",
        agendaId: "AG-7",
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {},
    },
    "paciente-proc": {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: "J-99",
        agendaId: "AG-7",
        tipo: "retorno",
        inicio: "2026-09-30T20:00:00Z",
        ativo: 0,
        nome: "Botox",
        n: 1,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {},
    },
    procs: {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: "J-99",
        agendaId: "AG-7",
        tipo: "retorno",
        inicio: "2026-09-30T20:00:00Z",
        ativo: 1,
        nome: "Y",
        n: 2,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {},
    },
    reset: {
      log: [],
      estado: {
        currentStep: 1,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: "",
        paths: 0,
      },
      storage: {},
    },
    desmontar: { log: [], estado: null, storage: {} },
    remontar: {
      log: [["length"]],
      estado: {
        currentStep: 1,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: "",
        paths: 0,
      },
      storage: {},
    },
    desmontar2: { log: [], estado: null, storage: {} },
  },
  valido: {
    montar: {
      log: [
        ["length"],
        ["key", 0],
        ["length"],
        ["key", 1],
        ["length"],
        ["key", 2],
        ["length"],
        ["key", 3],
        ["length"],
        ["key", 4],
        ["length"],
        ["key", 5],
        ["length"],
        ["key", 6],
        ["length"],
        ["remove", "procedis_start_time_12345678901"],
        ["remove", "procedis_start_time_98765432100"],
      ],
      estado: {
        currentStep: 1,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: "",
        paths: 0,
      },
      storage: {
        journeyState: { json: { currentStep: 3, journeyId: "J3" } },
        journey_state: { json: { currentStep: 3, journeyId: "J2" } },
        outra: { texto: "valor" },
        procedi_journey_state: { json: { currentStep: 3, journeyId: "J4" } },
        procedis_journey: {
          json: {
            currentStep: 4,
            journeyId: "J1",
            agendaId: "A1",
            queixa: "dor",
          },
        },
      },
    },
    avanca2: {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: "",
        paths: 0,
      },
      storage: {
        journeyState: { json: { currentStep: 3, journeyId: "J3" } },
        journey_state: { json: { currentStep: 3, journeyId: "J2" } },
        outra: { texto: "valor" },
        procedi_journey_state: { json: { currentStep: 3, journeyId: "J4" } },
        procedis_journey: {
          json: {
            currentStep: 4,
            journeyId: "J1",
            agendaId: "A1",
            queixa: "dor",
          },
        },
      },
    },
    "avanca3+queixa": {
      log: [],
      estado: {
        currentStep: 3,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {
        journeyState: { json: { currentStep: 3, journeyId: "J3" } },
        journey_state: { json: { currentStep: 3, journeyId: "J2" } },
        outra: { texto: "valor" },
        procedi_journey_state: { json: { currentStep: 3, journeyId: "J4" } },
        procedis_journey: {
          json: {
            currentStep: 4,
            journeyId: "J1",
            agendaId: "A1",
            queixa: "dor",
          },
        },
      },
    },
    volta2: {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {
        journeyState: { json: { currentStep: 3, journeyId: "J3" } },
        journey_state: { json: { currentStep: 3, journeyId: "J2" } },
        outra: { texto: "valor" },
        procedi_journey_state: { json: { currentStep: 3, journeyId: "J4" } },
        procedis_journey: {
          json: {
            currentStep: 4,
            journeyId: "J1",
            agendaId: "A1",
            queixa: "dor",
          },
        },
      },
    },
    consulta: {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: "J-99",
        agendaId: "AG-7",
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {
        journeyState: { json: { currentStep: 3, journeyId: "J3" } },
        journey_state: { json: { currentStep: 3, journeyId: "J2" } },
        outra: { texto: "valor" },
        procedi_journey_state: { json: { currentStep: 3, journeyId: "J4" } },
        procedis_journey: {
          json: {
            currentStep: 4,
            journeyId: "J1",
            agendaId: "A1",
            queixa: "dor",
          },
        },
      },
    },
    "paciente-proc": {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: "J-99",
        agendaId: "AG-7",
        tipo: "retorno",
        inicio: "2026-09-30T20:00:00Z",
        ativo: 0,
        nome: "Botox",
        n: 1,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {
        journeyState: { json: { currentStep: 3, journeyId: "J3" } },
        journey_state: { json: { currentStep: 3, journeyId: "J2" } },
        outra: { texto: "valor" },
        procedi_journey_state: { json: { currentStep: 3, journeyId: "J4" } },
        procedis_journey: {
          json: {
            currentStep: 4,
            journeyId: "J1",
            agendaId: "A1",
            queixa: "dor",
          },
        },
      },
    },
    procs: {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: "J-99",
        agendaId: "AG-7",
        tipo: "retorno",
        inicio: "2026-09-30T20:00:00Z",
        ativo: 1,
        nome: "Y",
        n: 2,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {
        journeyState: { json: { currentStep: 3, journeyId: "J3" } },
        journey_state: { json: { currentStep: 3, journeyId: "J2" } },
        outra: { texto: "valor" },
        procedi_journey_state: { json: { currentStep: 3, journeyId: "J4" } },
        procedis_journey: {
          json: {
            currentStep: 4,
            journeyId: "J1",
            agendaId: "A1",
            queixa: "dor",
          },
        },
      },
    },
    reset: {
      log: [],
      estado: {
        currentStep: 1,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: "",
        paths: 0,
      },
      storage: {
        journeyState: { json: { currentStep: 3, journeyId: "J3" } },
        journey_state: { json: { currentStep: 3, journeyId: "J2" } },
        outra: { texto: "valor" },
        procedi_journey_state: { json: { currentStep: 3, journeyId: "J4" } },
        procedis_journey: {
          json: {
            currentStep: 4,
            journeyId: "J1",
            agendaId: "A1",
            queixa: "dor",
          },
        },
      },
    },
    desmontar: {
      log: [],
      estado: null,
      storage: {
        journeyState: { json: { currentStep: 3, journeyId: "J3" } },
        journey_state: { json: { currentStep: 3, journeyId: "J2" } },
        outra: { texto: "valor" },
        procedi_journey_state: { json: { currentStep: 3, journeyId: "J4" } },
        procedis_journey: {
          json: {
            currentStep: 4,
            journeyId: "J1",
            agendaId: "A1",
            queixa: "dor",
          },
        },
      },
    },
    remontar: {
      log: [
        ["length"],
        ["key", 0],
        ["length"],
        ["key", 1],
        ["length"],
        ["key", 2],
        ["length"],
        ["key", 3],
        ["length"],
        ["key", 4],
        ["length"],
      ],
      estado: {
        currentStep: 1,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: "",
        paths: 0,
      },
      storage: {
        journeyState: { json: { currentStep: 3, journeyId: "J3" } },
        journey_state: { json: { currentStep: 3, journeyId: "J2" } },
        outra: { texto: "valor" },
        procedi_journey_state: { json: { currentStep: 3, journeyId: "J4" } },
        procedis_journey: {
          json: {
            currentStep: 4,
            journeyId: "J1",
            agendaId: "A1",
            queixa: "dor",
          },
        },
      },
    },
    desmontar2: {
      log: [],
      estado: null,
      storage: {
        journeyState: { json: { currentStep: 3, journeyId: "J3" } },
        journey_state: { json: { currentStep: 3, journeyId: "J2" } },
        outra: { texto: "valor" },
        procedi_journey_state: { json: { currentStep: 3, journeyId: "J4" } },
        procedis_journey: {
          json: {
            currentStep: 4,
            journeyId: "J1",
            agendaId: "A1",
            queixa: "dor",
          },
        },
      },
    },
  },
  corrompido: {
    montar: {
      log: [
        ["length"],
        ["key", 0],
        ["length"],
        ["key", 1],
        ["length"],
        ["key", 2],
        ["length"],
        ["key", 3],
        ["length"],
        ["key", 4],
        ["length"],
        ["remove", "procedis_start_time_12345678901"],
      ],
      estado: {
        currentStep: 1,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: "",
        paths: 0,
      },
      storage: {
        journeyState: { texto: "undefined" },
        journey_state: { texto: "[[" },
        procedi_journey_state: { json: null },
        procedis_journey: { texto: "{quebrado" },
      },
    },
    avanca2: {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: "",
        paths: 0,
      },
      storage: {
        journeyState: { texto: "undefined" },
        journey_state: { texto: "[[" },
        procedi_journey_state: { json: null },
        procedis_journey: { texto: "{quebrado" },
      },
    },
    "avanca3+queixa": {
      log: [],
      estado: {
        currentStep: 3,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {
        journeyState: { texto: "undefined" },
        journey_state: { texto: "[[" },
        procedi_journey_state: { json: null },
        procedis_journey: { texto: "{quebrado" },
      },
    },
    volta2: {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {
        journeyState: { texto: "undefined" },
        journey_state: { texto: "[[" },
        procedi_journey_state: { json: null },
        procedis_journey: { texto: "{quebrado" },
      },
    },
    consulta: {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: "J-99",
        agendaId: "AG-7",
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {
        journeyState: { texto: "undefined" },
        journey_state: { texto: "[[" },
        procedi_journey_state: { json: null },
        procedis_journey: { texto: "{quebrado" },
      },
    },
    "paciente-proc": {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: "J-99",
        agendaId: "AG-7",
        tipo: "retorno",
        inicio: "2026-09-30T20:00:00Z",
        ativo: 0,
        nome: "Botox",
        n: 1,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {
        journeyState: { texto: "undefined" },
        journey_state: { texto: "[[" },
        procedi_journey_state: { json: null },
        procedis_journey: { texto: "{quebrado" },
      },
    },
    procs: {
      log: [],
      estado: {
        currentStep: 2,
        journeyId: "J-99",
        agendaId: "AG-7",
        tipo: "retorno",
        inicio: "2026-09-30T20:00:00Z",
        ativo: 1,
        nome: "Y",
        n: 2,
        queixa: { len: 140, sha1: "be0b81a9f8" },
        paths: 0,
      },
      storage: {
        journeyState: { texto: "undefined" },
        journey_state: { texto: "[[" },
        procedi_journey_state: { json: null },
        procedis_journey: { texto: "{quebrado" },
      },
    },
    reset: {
      log: [],
      estado: {
        currentStep: 1,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: "",
        paths: 0,
      },
      storage: {
        journeyState: { texto: "undefined" },
        journey_state: { texto: "[[" },
        procedi_journey_state: { json: null },
        procedis_journey: { texto: "{quebrado" },
      },
    },
    desmontar: {
      log: [],
      estado: null,
      storage: {
        journeyState: { texto: "undefined" },
        journey_state: { texto: "[[" },
        procedi_journey_state: { json: null },
        procedis_journey: { texto: "{quebrado" },
      },
    },
    remontar: {
      log: [
        ["length"],
        ["key", 0],
        ["length"],
        ["key", 1],
        ["length"],
        ["key", 2],
        ["length"],
        ["key", 3],
        ["length"],
      ],
      estado: {
        currentStep: 1,
        journeyId: null,
        agendaId: null,
        tipo: "consulta",
        inicio: null,
        ativo: 0,
        nome: "",
        n: 0,
        queixa: "",
        paths: 0,
      },
      storage: {
        journeyState: { texto: "undefined" },
        journey_state: { texto: "[[" },
        procedi_journey_state: { json: null },
        procedis_journey: { texto: "{quebrado" },
      },
    },
    desmontar2: {
      log: [],
      estado: null,
      storage: {
        journeyState: { texto: "undefined" },
        journey_state: { texto: "[[" },
        procedi_journey_state: { json: null },
        procedis_journey: { texto: "{quebrado" },
      },
    },
  },
};
