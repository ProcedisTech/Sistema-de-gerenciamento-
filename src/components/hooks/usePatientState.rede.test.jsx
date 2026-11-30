import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { usePatientState } from "./usePatientState.js";
import { criarAvisosFalsos } from "../../test/avisosFalsos.jsx";

const state = vi.hoisted(() => ({ list: vi.fn(), search: vi.fn() }));

vi.mock("../../contexts/OrgContext", () => ({
  useOrg: () => ({
    fusoHorario: "America/Sao_Paulo",
    recarregarContextoOrg: () => {},
  }),
}));
vi.mock("../../services/api", () => ({
  pacientesApi: {
    list: (...a) => state.list(...a),
    search: (...a) => state.search(...a),
  },
  patientListSortToApiParam: () => "nome_asc",
}));

function Wrapper({ children }) {
  const canal = useState(() => criarAvisosFalsos())[0];
  const [roteador] = useState(() =>
    createMemoryRouter(
      [{ path: "*", element: createElement(canal.Wrapper, null, children) }],
      {
        initialEntries: ["/pacientes"],
      },
    ),
  );
  return createElement(RouterProvider, { router: roteador });
}

const montar = async () => {
  const r = renderHook(() => usePatientState({ authEnabled: true }), {
    wrapper: Wrapper,
  });
  await act(async () => {
    await new Promise((x) => setTimeout(x, 20));
  });
  return r;
};

describe("rede · usePatientState", () => {
  beforeEach(() => {
    state.list.mockReset();
    state.search.mockReset();
    state.list.mockResolvedValue({
      content: [],
      first: true,
      last: true,
      totalPages: 0,
      number: 0,
      totalElements: 0,
    });
    state.search.mockResolvedValue({ content: [] });
  });

  it("devolve exatamente estes campos", async () => {
    const { result } = await montar();
    expect(Object.keys(result.current).sort()).toMatchInlineSnapshot(`
      [
        "anamneseDesatualizadaFilter",
        "bumpPatientList",
        "captureProfileNavSnapshot",
        "clearProfileNavSnapshot",
        "ehAniversarianteFilter",
        "ehNovoFilter",
        "mergePatientById",
        "navigateProfilePatient",
        "patientListBump",
        "patientListItems",
        "patientListLoading",
        "patientListMeta",
        "patientListPage",
        "patientListSortBy",
        "patientQuickFilter",
        "patientSearchQuery",
        "patients",
        "patientsListOrder",
        "profileNav",
        "profileNavSnapshot",
        "refreshPatients",
        "selectedPatientCpf",
        "semAgendamentoFuturoFilter",
        "semRetornoFilter",
        "setAnamneseDesatualizadaFilter",
        "setEhAniversarianteFilter",
        "setEhNovoFilter",
        "setPatientListPage",
        "setPatientListSortBy",
        "setPatientQuickFilter",
        "setPatientSearchQuery",
        "setPatients",
        "setPatientsListOrder",
        "setSelectedPatientCpf",
        "setSemAgendamentoFuturoFilter",
        "setSemRetornoFilter",
        "setStatusPlanoFilter",
        "statusPlanoFilter",
      ]
    `);
  });

  it("filtro sem agendamento futuro: campo, setter e pedido ao servidor", async () => {
    const { result } = await montar();
    expect(result.current.semAgendamentoFuturoFilter).toBeFalsy();
    expect(
      state.list.mock.calls.at(-1)[0].semAgendamentoFuturo,
    ).toBeUndefined();
    act(() => result.current.setSemAgendamentoFuturoFilter(true));
    await act(async () => {
      await new Promise((x) => setTimeout(x, 20));
    });
    expect(result.current.semAgendamentoFuturoFilter).toBe(true);
    expect(state.list.mock.calls.at(-1)[0].semAgendamentoFuturo).toBe(true);
    expect(state.list.mock.calls.at(-1)[0].semRetorno).toBeUndefined();
    act(() => result.current.setPatientListSortBy("birthday-asc"));
    await act(async () => {
      await new Promise((x) => setTimeout(x, 20));
    });
    expect(result.current.semAgendamentoFuturoFilter).toBeFalsy();
    expect(
      state.list.mock.calls.at(-1)[0].semAgendamentoFuturo,
    ).toBeUndefined();
  });

  it("filtro sem retorno vai ao servidor e setPatients/setSelectedPatientCpf funcionam", async () => {
    const { result } = await montar();
    act(() => result.current.setSemRetornoFilter(true));
    await act(async () => {
      await new Promise((x) => setTimeout(x, 20));
    });
    expect(state.list.mock.calls.at(-1)[0].semRetorno).toBe(true);
    act(() => result.current.setPatients([{ id: "1" }]));
    expect(result.current.patients).toEqual([{ id: "1" }]);
    act(() => result.current.setSelectedPatientCpf(123));
    expect(result.current.selectedPatientCpf).toBe("123");
    act(() => result.current.setSelectedPatientCpf(null));
    expect(result.current.selectedPatientCpf).toBeNull();
    act(() => result.current.setPatientSearchQuery("ana"));
    expect(result.current.patientSearchQuery).toBe("ana");
  });
});
