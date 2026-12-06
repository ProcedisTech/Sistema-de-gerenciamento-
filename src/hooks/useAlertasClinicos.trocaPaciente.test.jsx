import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { clearResumoClinicoCache, useAlertasClinicos } from "./useAlertasClinicos.js";

vi.mock("../services/api", () => ({
  perfilClinicoApi: { resumo: vi.fn() },
}));

import { perfilClinicoApi } from "../services/api";

const resumoDeA = {
  temVigente: true,
  alergiasAlimentares: [{ id: "a1", nome: "Camarao" }],
};

const montar = (inicial) =>
  renderHook(({ id, refreshKey }) => useAlertasClinicos(id, { refreshKey }), {
    initialProps: inicial,
  });

describe("useAlertasClinicos: troca de paciente", () => {
  beforeEach(() => {
    clearResumoClinicoCache();
    perfilClinicoApi.resumo.mockReset();
  });

  it("enquanto a busca de B nao volta, nao mostra os alertas de A", async () => {
    perfilClinicoApi.resumo.mockResolvedValueOnce(resumoDeA);
    const h = montar({ id: "A" });
    await waitFor(() => expect(h.result.current.totalCount).toBe(1));

    perfilClinicoApi.resumo.mockReturnValueOnce(new Promise(() => {}));
    h.rerender({ id: "B" });

    expect(h.result.current.alertasPerfil).toEqual([]);
    expect(h.result.current.totalCount).toBe(0);
  });

  // B com cache guardado + refreshKey != 0: a falha nao reaproveita nada, e o bug mantinha A
  it("busca de B falha (refreshKey diferente de 0, B com cache): nunca mostra os de A", async () => {
    perfilClinicoApi.resumo.mockResolvedValueOnce({ temVigente: true });
    const h = montar({ id: "B", refreshKey: 0 });
    await waitFor(() => expect(perfilClinicoApi.resumo).toHaveBeenCalledTimes(1));
    perfilClinicoApi.resumo.mockResolvedValueOnce(resumoDeA);
    h.rerender({ id: "A", refreshKey: 0 });
    await waitFor(() => expect(h.result.current.totalCount).toBe(1));

    perfilClinicoApi.resumo.mockRejectedValueOnce(new Error("rede"));
    h.rerender({ id: "B", refreshKey: 1 });
    await act(async () => {});

    expect(h.result.current.isLoading).toBe(false);
    expect(h.result.current.totalCount).toBe(0);
  });
});
