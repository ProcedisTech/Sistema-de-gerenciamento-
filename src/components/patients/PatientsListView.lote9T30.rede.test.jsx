// Rede de caixa-preta (lote 9T-30): animação de entrada do topo e filtros que mudam depois de montar.
import React from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PatientsListView } from "./PatientsListView.jsx";
import { agendaEnterClass } from "../agenda/agendaEnterClasses.js";

const h = vi.hoisted(() => ({ pop: null, strip: null, trilhos: [] }));

vi.mock("../../hooks/usePapel.js", () => ({ usePapel: () => ({}) }));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => ({}) }));
vi.mock("../../services/api", () => ({
  anamneseApi: { listPaciente: async () => [] },
  procedimentosApi: { byPaciente: async () => [] },
}));
vi.mock("../planos/usePlanosPaciente.js", () => ({
  usePlanosPaciente: () => ({ planos: [], loading: false }),
}));
vi.mock("../../hooks/useAlertasClinicos.js", () => ({
  useAlertasClinicos: () => ({ alertasPerfil: [], alertasAnamnese: [] }),
}));
vi.mock("./KpiCards.jsx", () => ({ KpiCards: () => <b id="kpi" /> }));
vi.mock("./PatientsTodayStrip.jsx", () => ({
  PatientsTodayStrip: (props) => {
    h.strip = props;
    return <b id="strip" />;
  },
}));
vi.mock("../agenda/AgendaRailCardActions.jsx", () => ({
  AgendaRailCardActions: (props) => {
    h.trilhos.push(props);
    return null;
  },
  ConsultaEmAndamentoChip: () => null,
  ProfissionalSubstituidoBadge: () => null,
}));
vi.mock("./PulseSidebar.jsx", () => ({ PulseSidebar: () => null }));
vi.mock("./PatientFiltersPopover.jsx", () => ({
  PatientFiltersPopover: (props) => {
    h.pop = props;
    return null;
  },
}));

const base = {
  irPara: () => {},
  rota: { query: {} },
  setPatientSearchQuery: () => {},
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("PatientsListView · lote 9T-30", () => {
  it("o bloco de KPIs e a tira de hoje entram animados e depois ficam sem classe", async () => {
    vi.useFakeTimers();
    render(<PatientsListView {...base} />);
    const bloco = document.getElementById("kpi").parentElement;
    expect(document.getElementById("strip").parentElement).toBe(bloco);
    expect(bloco.className).toBe(agendaEnterClass(true, "agenda-delay-100"));
    await act(() => vi.advanceTimersByTimeAsync(1799));
    expect(bloco.className).not.toBe("");
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(bloco.className).toBe("");
  });

  it("filtro sem agendamento futuro e seu setter novos chegam à contagem e ao contexto", () => {
    const a = () => {};
    const b = () => {};
    const tela = render(
      <PatientsListView {...base} setSemAgendamentoFuturoFilter={a} />,
    );
    const botao = () => tela.getAllByRole("button", { name: /Filtrar/ })[0];
    const antes = botao().textContent;
    expect(h.pop.ctx.setSemAgendamentoFuturoFilter).toBe(a);
    tela.rerender(
      <PatientsListView {...base} setSemAgendamentoFuturoFilter={b} />,
    );
    expect(h.pop.ctx.setSemAgendamentoFuturoFilter).toBe(b);
    tela.rerender(
      <PatientsListView
        {...base}
        setSemAgendamentoFuturoFilter={b}
        semAgendamentoFuturoFilter
      />,
    );
    expect(h.pop.ctx.semAgendamentoFuturoFilter).toBe(true);
    expect(botao().textContent).toBe(`${antes}1`);
  });

  it("os dois painéis do resumo recebem o agendamento escolhido e a agenda", () => {
    const agendado = { agendaId: "ag-1", pacienteId: "p1" };
    const chamadas = [];
    const agenda = { handleEnviarWhatsApp: (id) => chamadas.push(id) };
    const props = {
      ...base,
      setSelectedPatientCpf: () => {},
      patients: [{ id: "p1", nome: "Maria", cpf: "111" }],
      agendaSchedule: agenda,
    };
    const tela = render(<PatientsListView {...props} />);
    act(() => h.strip.onSelectPatient(agendado));
    h.trilhos = [];
    tela.rerender(
      <PatientsListView {...props} rota={{ query: { resumoId: "p1" } }} />,
    );
    const ultimos = h.trilhos.slice(-2);
    expect(ultimos).toHaveLength(2);
    ultimos.forEach((t) => t.onWhatsApp());
    expect(chamadas).toEqual(["ag-1", "ag-1"]);
  });
});
