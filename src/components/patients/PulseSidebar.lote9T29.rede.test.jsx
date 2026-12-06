import React from "react";
import { fireEvent, render } from "@testing-library/react";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PulseSidebar } from "./PulseSidebar.jsx";
import { agruparAgendamentosHojePulse } from "../../utils/sortAgendamentosHojePulse.js";

// Caixa-preta: DOM canonico e props entregues aos filhos, so como impressao digital.
const { h, serial } = vi.hoisted(() => {
  const nome = (v) =>
    v?.displayName || v?.render?.displayName || v?.render?.name || v?.name;
  return {
    h: { papel: {}, filhos: [] },
    serial: (props) =>
      JSON.stringify(
        Object.keys(props)
          .filter((k) => k !== "children" && k !== "headerExtra")
          .sort()
          .map((k) => {
            const v = props[k];
            if (k === "icon") return [k, nome(v)];
            if (typeof v === "function") return [k, "fn"];
            return [k, v === undefined ? "indef" : v];
          }),
      ),
  };
});

vi.mock("../../hooks/usePapel.js", () => ({ usePapel: () => h.papel }));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: () => {}, error: () => {} }),
}));
vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({
    fuso: "America/Sao_Paulo",
    pronto: true,
    recarregarFuso: () => {},
  }),
}));
vi.mock("../agenda/AgendaRailCardActions.jsx", () => ({
  AgendaRailCardActions: (props) => {
    h.filhos.push(props);
    return <i data-rail={serial(props)} />;
  },
  ConsultaEmAndamentoChip: () => null,
  ProfissionalSubstituidoBadge: () => null,
}));
vi.mock("./PatientAvatar.jsx", () => ({
  PatientAvatar: (props) => <i data-avatar={serial(props)} />,
}));
vi.mock("../shared/CollapsibleSection.jsx", () => ({
  CollapsibleSection: (props) => (
    <section data-secao={serial(props)}>
      {props.headerExtra}
      {props.children}
    </section>
  ),
}));

const digital = (v) =>
  createHash("sha1").update(String(v)).digest("hex").slice(0, 10);

function canon(no) {
  if (no.nodeType === 3) return no.textContent;
  const attrs = [...no.attributes]
    .map((a) => `${a.name}=${JSON.stringify(a.value)}`)
    .sort();
  // texto vizinho junto: a divisao em nos nao e comportamento
  return `<${no.tagName} ${attrs.join(" ")}>${[...no.childNodes].map(canon).join("")}</>`;
}

const ag = (id, o = {}) => ({
  id,
  agendaId: id,
  data: "2026-10-02",
  tipo: "atendimento",
  pacienteId: `p-${id}`,
  pacienteNome: "Maria Silva",
  profissionalRoleUserId: "ru-eu",
  status: "pendente",
  procedimentoNome: "Botox",
  horaInicio: "10:00",
  horaFim: "10:30",
  ...o,
});
const entradas = (rows) =>
  agruparAgendamentosHojePulse(rows, "America/Sao_Paulo", new Date());

function foto(kpi, props = {}) {
  h.filhos.length = 0;
  const t = render(
    <PulseSidebar
      kpi={kpi}
      loading={false}
      nomeUsuario="Bia"
      getPatientInitials={() => "X"}
      agendaSchedule={{}}
      {...props}
    />,
  );
  const saida = digital(canon(t.container.firstChild));
  t.unmount();
  return saida;
}

beforeEach(() => {
  h.papel = {
    isNivel1: false,
    canStartAnamnese: true,
    canDeleteAgenda: true,
    roleUserId: "ru-eu",
  };
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-02T12:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("rede 9T-29 - painel lateral", () => {
  it("cards: simples, grupo, passado, status variados e papeis", () => {
    const grupo = [
      ag("g1", { pacienteId: "pg" }),
      ag("g2", {
        pacienteId: "pg",
        horaInicio: "10:30",
        horaFim: "11:00",
        status: "confirmado",
      }),
    ];
    const status = [
      "pendente",
      "aguardando_confirmacao",
      "confirmado",
      "cancelado",
      "concluido",
      "faltou",
    ].map((s) => foto({ entradasHoje: entradas([ag("s", { status: s })]) }));
    const saida = {
      status: digital(status.join()),
      grupo: foto(
        { entradasHoje: entradas(grupo) },
        { onSlotCancelar: () => {}, onVoltarConsulta: () => {} },
      ),
    };
    saida.semAgenda = foto(
      { entradasHoje: entradas([ag("n")]) },
      { agendaSchedule: undefined },
    );
    saida.semAgendaRail = h.filhos.length;
    saida.vazia = foto({
      entradasHoje: [
        { kind: "single", appointment: undefined, id: "v" },
        { kind: "group", id: "w", appointments: [], horaInicio: "" },
      ],
    });
    saida.vaziaRail = h.filhos.length;
    h.papel = { isNivel1: true, canStartAnamnese: false, roleUserId: "outro" };
    saida.outroPapel = foto({
      entradasHoje: entradas([ag("o", { status: "confirmado" })]),
    });
    vi.setSystemTime(new Date("2026-10-02T22:00:00Z"));
    saida.passado = foto({
      entradasHoje: entradas([ag("z", { status: "confirmado" })]),
    });
    // status/grupo/vazia: prévia passou a usar compact={false} (palavra embaixo do ícone).
    expect(saida).toEqual({
      status: "c2cac64246",
      grupo: "52c9d40d62",
      semAgenda: "ce4282856b",
      semAgendaRail: 0,
      vazia: "c0798290c0",
      vaziaRail: 2,
      outroPapel: "435756d830",
      passado: "941c957b55",
    });
  });

  it("whatsapp: o que cada formato de linha entrega a agenda", () => {
    const saida = [{ id: "i1", agendaId: "a1" }, { id: "i2" }, undefined].map(
      (appointment) => {
        h.filhos.length = 0;
        const chamadas = [];
        const t = render(
          <PulseSidebar
            kpi={{ entradasHoje: [{ kind: "single", appointment }] }}
            agendaSchedule={{
              handleEnviarWhatsApp: (...args) => chamadas.push(args),
            }}
            getPatientInitials={() => "X"}
          />,
        );
        let erro = null;
        try {
          h.filhos.at(-1).onWhatsApp({ tag: 1 });
        } catch (e) {
          erro = e.name;
        }
        t.unmount();
        return { chamadas, erro };
      },
    );
    expect(saida).toEqual([
      { chamadas: [["a1"]], erro: null },
      { chamadas: [[undefined]], erro: null },
      { chamadas: [], erro: "TypeError" },
    ]);
  });

  it("sem plano e resumo: total ausente, zero e maior que a lista", () => {
    const lista = [{ id: "a", nome: "Ana" }];
    expect({
      semTotal: foto({ semPlanoList: lista }),
      zero: foto({ semPlanoList: lista, totalSemPlano: 0 }),
      um: foto({ semPlanoList: lista, totalSemPlano: 1 }),
      muitos: foto({ semPlanoList: lista, totalSemPlano: 9 }),
      soTotal: foto({ totalSemPlano: 4 }),
      carregando: foto({ totalSemPlano: 4 }, { loading: true }),
      semKpi: foto(undefined),
    }).toEqual({
      semTotal: "80b7c690dc",
      zero: "80b7c690dc",
      um: "a7d121ad41",
      muitos: "f80e98303a",
      soTotal: "5787094e49",
      carregando: "9bc1c1794b",
      semKpi: "838c3b5e05",
    });
  });

  it("clique no botao de mais cards nao quebra sem destino", () => {
    const rows = [1, 2, 3, 4, 5, 6].map((i) =>
      ag(`m${i}`, { horaInicio: `1${i}:00`, horaFim: `1${i}:30` }),
    );
    const t = render(
      <PulseSidebar
        kpi={{ entradasHoje: entradas(rows) }}
        agendaSchedule={{}}
        getPatientInitials={() => "X"}
      />,
    );
    expect(() =>
      fireEvent.click(t.container.querySelector("button")),
    ).not.toThrow();
  });
});
