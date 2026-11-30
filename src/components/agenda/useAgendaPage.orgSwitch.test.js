import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAgendaPage } from "./useAgendaPage";

const ambiente = vi.hoisted(() => ({
  org: null,
  listarEquipe: null,
}));

vi.mock("../../contexts/OrgContext", () => ({ useOrg: () => ambiente.org }));
vi.mock("../../contexts/useDisponibilidadeRevision.js", () => {
  const revisao = { bumpRevision: () => {} };
  return { useDisponibilidadeRevision: () => revisao };
});
vi.mock("../../contexts/useToast.js", () => {
  const avisos = { success: () => {}, error: () => {} };
  return { useToast: () => avisos };
});
vi.mock("../../hooks/usePapel", () => {
  const papel = Object.fromEntries([
    ...["canSeeAgendaMulti", "canSeeAgendaPropria", "canAparecerNaAgenda"].map(
      (k) => [k, true],
    ),
    ...["isNivel1", "canEncaixarForaDisp", "canDeleteAgenda"].map((k) => [
      k,
      false,
    ]),
  ]);
  return { usePapel: () => papel };
});
vi.mock("../../hooks/useProcedimentosOptions", () => {
  const vazio = { options: [], loading: false, refetch: () => {} };
  return { useProcedimentosOptions: () => vazio };
});
vi.mock("../../services/api", () => {
  const pendente = () => new Promise(() => {});
  return {
    equipeApi: { list: (...args) => ambiente.listarEquipe(...args) },
    organizacoesHorariosApi: { buscar: pendente },
    agendasApi: { listar: pendente, listarPorPeriodo: pendente },
    disponibilidadeApi: { listar: pendente, listarMes: pendente },
    pacientesApi: { listar: pendente },
    procedimentosApi: { listar: pendente },
    getApiErrorToastMessage: () => "",
    isAbortError: () => false,
  };
});
vi.mock("./ConfirmacaoForaDispModal", () => {
  const confirmacao = { modal: null, abrirConfirmacao: async () => true };
  return { useConfirmacaoForaDisp: () => confirmacao };
});

const equipeDaClinicaA = [
  { roleUserId: "prof-a1", nomeCompleto: "Ana da Clinica A" },
];
const equipeDaClinicaB = [
  { roleUserId: "prof-b1", nomeCompleto: "Bruno da Clinica B" },
];

function definirOrg(orgId) {
  ambiente.org = {
    orgId,
    roleUserId: "",
    roleNome: "",
    apareceNaAgenda: false,
    fusoHorario: "America/Sao_Paulo",
  };
}

describe("useAgendaPage: troca de clinica", () => {
  function preparar() {
    definirOrg("clinica-a");
    ambiente.listarEquipe = vi.fn().mockResolvedValue(equipeDaClinicaA);
  }
  beforeEach(preparar);

  it("esvazia a equipe antiga enquanto carrega a da nova clinica e depois mostra a nova", async () => {
    const { result, rerender: renderizarDeNovo } = renderHook(() =>
      useAgendaPage({ patients: [], authEnabled: true }),
    );

    await waitFor(() =>
      expect(result.current.equipeList.map((p) => p.roleUserId)).toEqual([
        "prof-a1",
      ]),
    );
    expect(ambiente.listarEquipe).toHaveBeenCalledTimes(1);

    let liberarEquipeB;
    ambiente.listarEquipe = vi.fn(
      () =>
        new Promise((resolve) => {
          liberarEquipeB = resolve;
        }),
    );
    definirOrg("clinica-b");
    renderizarDeNovo();

    await waitFor(() => expect(result.current.equipeLoading).toBe(true));
    expect(result.current.equipeList).toEqual([]);
    expect(ambiente.listarEquipe).toHaveBeenCalledTimes(1);

    await act(async () => liberarEquipeB(equipeDaClinicaB));

    expect(result.current.equipeLoading).toBe(false);
    expect(result.current.equipeList.map((p) => p.roleUserId)).toEqual([
      "prof-b1",
    ]);
  });

  it("resposta atrasada da clinica antiga nao sobrescreve a equipe da nova", async () => {
    let liberarEquipeA;
    ambiente.listarEquipe = vi.fn(
      () =>
        new Promise((resolve) => {
          liberarEquipeA = resolve;
        }),
    );
    const { result, rerender: renderizarDeNovo } = renderHook(() =>
      useAgendaPage({ patients: [], authEnabled: true }),
    );
    await waitFor(() => expect(result.current.equipeLoading).toBe(true));

    ambiente.listarEquipe = vi.fn().mockResolvedValue(equipeDaClinicaB);
    definirOrg("clinica-b");
    renderizarDeNovo();
    await waitFor(() =>
      expect(result.current.equipeList.map((p) => p.roleUserId)).toEqual([
        "prof-b1",
      ]),
    );

    await act(async () => liberarEquipeA(equipeDaClinicaA));

    expect(result.current.equipeList.map((p) => p.roleUserId)).toEqual([
      "prof-b1",
    ]);
  });

  it("sem autenticacao nao busca a equipe", async () => {
    renderHook(() => useAgendaPage({ patients: [], authEnabled: false }));
    await act(async () => {});
    expect(ambiente.listarEquipe).not.toHaveBeenCalled();
  });
});
