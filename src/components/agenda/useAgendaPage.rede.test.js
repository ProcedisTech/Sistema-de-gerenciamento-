import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAgendaPage } from "./useAgendaPage";

const state = vi.hoisted(() => ({
  org: {
    orgId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    roleUserId: "prof-1",
    roleNome: "Dra. Ana",
    apareceNaAgenda: true,
    fusoHorario: "America/Sao_Paulo",
  },
  equipeList: vi.fn(),
  bloqueio: null,
}));

vi.mock("../../contexts/OrgContext", () => ({ useOrg: () => state.org }));
vi.mock("../../contexts/useDisponibilidadeRevision.js", () => ({
  useDisponibilidadeRevision: () => ({ bumpRevision: vi.fn() }),
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));
vi.mock("../../hooks/usePapel", () => ({
  usePapel: () => ({
    isNivel1: false,
    canSeeAgendaMulti: true,
    canSeeAgendaPropria: true,
    canEncaixarForaDisp: false,
    canDeleteAgenda: false,
    canAparecerNaAgenda: true,
    ...state.papel,
  }),
}));
vi.mock("../../hooks/useProcedimentosOptions", () => ({
  useProcedimentosOptions: () => ({ options: [] }),
}));
vi.mock("./ConfirmacaoForaDispModal", () => ({
  useConfirmacaoForaDisp: () => ({ modal: null, abrirConfirmacao: vi.fn() }),
}));
vi.mock("../../services/api", () => {
  const compromissos = [
    {
      id: "c1",
      dataAgendamento: "2026-10-25",
      horaInicio: "10:00",
      horaFim: "10:30",
      statusCodigo: "CONFIRMADO",
    },
    {
      id: "c2",
      dataAgendamento: "2026-10-25",
      horaInicio: "10:15",
      horaFim: "10:45",
      statusCodigo: "PENDENTE",
    },
    {
      id: "c3",
      dataAgendamento: "2026-10-25",
      horaInicio: "18:00",
      horaFim: "18:30",
      statusCodigo: "CONFIRMADO",
    },
    {
      id: "c4",
      dataAgendamento: "2026-10-25",
      horaInicio: "10:00",
      horaFim: "10:20",
      statusCodigo: "CANCELADO",
    },
  ];
  const service = new Proxy(
    {},
    {
      get: (_alvo, nome) => (...args) => {
        if (nome === "bloquearPeriodo") {
          state.bloqueio = args[0];
          return Promise.resolve({ quantidadeCancelada: 0 });
        }
        if (nome === "byProfissional") return Promise.resolve(compromissos);
        if (nome === "buscar") {
          return Promise.resolve([
            { diaSemana: 1, ativo: true, horaInicio: "08:00", horaFim: "12:00" },
            { diaSemana: 1, ativo: true, horaInicio: "13:30", horaFim: "18:45" },
          ]);
        }
        return Promise.resolve([]);
      },
    },
  );
  return {
    agendasApi: service,
    anamneseApi: service,
    catalogosApi: service,
    confirmacaoApi: service,
    disponibilidadeApi: service,
    equipeApi: { list: (...args) => state.equipeList(...args) },
    getApiErrorToastMessage: () => "Erro",
    isAbortError: () => false,
    organizacoesHorariosApi: service,
    pacientesApi: service,
    planejamentosApi: service,
    procedimentosApi: service,
  };
});

const EQUIPE_BRUTA = [
  { id: "r1", nome: "Ana Costa", apareceNaAgenda: true, especialidade: "Dermato" },
  { roleUserId: "r2", name: "Bia" },
  { id: "r3", nomeCompleto: "Cia Dias", apareceNaAgenda: false },
];

describe("rede · agenda", () => {
  beforeEach(() => {
    state.bloqueio = null;
    state.papel = {};
    state.org = {
      orgId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      roleUserId: "prof-1",
      roleNome: "Dra. Ana",
      apareceNaAgenda: true,
      fusoHorario: "America/Sao_Paulo",
    };
    state.equipeList.mockReset();
    state.equipeList.mockResolvedValue(EQUIPE_BRUTA);
  });

  it("normaliza a equipe vinda da clínica", async () => {
    const { result } = renderHook(() => useAgendaPage({ authEnabled: true }));
    await waitFor(() => expect(result.current.equipeList).toHaveLength(3));
    expect(result.current.equipeList.map((pessoa) => pessoa.nome)).toEqual([
      "Ana Costa",
      "Bia",
      "Cia Dias",
    ]);
    expect(result.current.equipeList.map((pessoa) => pessoa.roleUserId)).toEqual(["r1", "r2", "r3"]);
    expect(result.current.equipeList.map((pessoa) => pessoa.apareceNaAgenda)).toEqual([
      true,
      true,
      false,
    ]);
    expect(result.current.equipeList[0].especialidade).toBe("Dermato");
  });

  it("conta só os compromissos ativos que cruzam o intervalo", async () => {
    const { result } = renderHook(() => useAgendaPage({ authEnabled: true }));
    await waitFor(() => expect(result.current.equipeList).toHaveLength(3));
    act(() => {
      result.current.openBloqueioModal("2026-10-25", "10:00");
      result.current.setRoleUserIdAgenda("r1");
      result.current.updateBloqueioForm("duracaoMin", 30);
    });
    await waitFor(() => expect(result.current.bloqueioConflitosCount).toBe(2));
    expect(result.current.bloqueioForm.horaFim).toBe("10:30");
  });

  it("bloqueio de dia inteiro usa o expediente da disponibilidade (08:00 a 18:45)", async () => {
    const { result } = renderHook(() => useAgendaPage({ authEnabled: true }));
    await waitFor(() => expect(result.current.equipeList).toHaveLength(3));
    act(() => {
      result.current.openBloqueioModal("2026-10-26", "10:00");
      result.current.setRoleUserIdAgenda("r1");
    });
    await waitFor(() => expect(result.current.bloqueioConflitosCount).not.toBeNull());
    // a disponibilidade chega por rede; remarca o dia inteiro até o expediente aparecer
    for (let i = 0; i < 20 && result.current.bloqueioForm.horaInicio !== "08:00"; i += 1) {
      await act(async () => {
        result.current.updateBloqueioForm("diaInteiro", true);
        await new Promise((r) => setTimeout(r, 50));
      });
    }
    expect(result.current.bloqueioForm.horaInicio).toBe("08:00");
    expect(result.current.bloqueioForm.horaFim).toBe("18:45");
  });

  it.each(["canSeeAgendaPropria", "canEncaixarForaDisp", "canDeleteAgenda", null])(
    "devolve as permissões do papel (só %s ligada)",
    async (ligada) => {
      state.papel = {
        canSeeAgendaPropria: false,
        canEncaixarForaDisp: false,
        canDeleteAgenda: false,
        canAparecerNaAgenda: false,
      };
      if (ligada) state.papel[ligada] = true;
      const { result } = renderHook(() => useAgendaPage({ authEnabled: true }));
      await waitFor(() => expect(result.current.equipeList).toHaveLength(3));
      const vistos = Object.entries(result.current).filter(([k]) => /^(can[A-Z]|isNivel)/.test(k));
      expect(Object.fromEntries(vistos)).toEqual(state.papel);
    },
  );

  it("trocar a clínica zera a equipe anterior", async () => {
    state.equipeList
      .mockResolvedValueOnce(EQUIPE_BRUTA)
      .mockResolvedValueOnce([{ id: "r9", nome: "Duda", apareceNaAgenda: true }]);
    const { result, rerender } = renderHook(() => useAgendaPage({ authEnabled: true }));
    await waitFor(() => expect(result.current.equipeList.map((p) => p.nome)).toEqual([
      "Ana Costa",
      "Bia",
      "Cia Dias",
    ]));
    act(() => {
      state.org = { ...state.org, orgId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" };
    });
    rerender();
    await waitFor(() =>
      expect(result.current.equipeList.map((p) => p.nome)).toEqual(["Duda"]),
    );
  });
});
