import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { usePatientsKpi } from "./usePatientsKpi.js";

const state = vi.hoisted(() => ({
  byRange: vi.fn(),
  list: vi.fn(),
}));

vi.mock("../../contexts/OrgContext", () => ({
  useOrg: () => ({
    fusoHorario: "America/Sao_Paulo",
    recarregarContextoOrg: () => {},
  }),
}));
vi.mock("../../services/api", () => ({
  pacientesApi: { list: (...args) => state.list(...args) },
  agendasApi: { byRange: (...args) => state.byRange(...args) },
}));
vi.mock("../../contexts/useAviso.js", () => ({ useAviso: () => {} }));

describe("indicadores da lista", () => {
  it("sem agenda entra em risco e o total sem plano volta no gancho", async () => {
    state.byRange.mockResolvedValue([]);
    state.list.mockImplementation(async (opts) => {
      if (opts?.semAgendamentoFuturo === true)
        return { totalElements: 4, content: [] };
      if (opts?.statusPlano === "sem_plano" && opts.size === 1)
        return { totalElements: 2, content: [] };
      return { totalElements: 0, content: [] };
    });
    const tela = renderHook(() => usePatientsKpi({ authEnabled: true }));
    await waitFor(() => {
      expect(tela.result.current.totalEmRisco).toBe(4);
    });
    expect(tela.result.current.totalSemPlano).toBe(2);
    expect(Array.isArray(tela.result.current.semPlanoList)).toBe(true);
  });
});
