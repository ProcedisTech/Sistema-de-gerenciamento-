import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlanosTab } from "./PlanosTab.jsx";

const h = vi.hoisted(() => ({ tl: null }));

vi.mock("../../services/api.js", () => ({
  planejamentosApi: {
    listarPorPaciente: vi.fn(),
    detalhe: vi.fn(),
    criar: vi.fn(),
  },
  procedimentosApi: { byPaciente: vi.fn().mockResolvedValue([]) },
  pacientesGaleriaApi: { list: vi.fn().mockResolvedValue([]) },
  pacientesApi: { get: vi.fn().mockResolvedValue({}) },
  termosApi: { resolver: vi.fn().mockResolvedValue({ faltantes: [] }) },
  getApiErrorDetail: () => "",
}));
vi.mock("../../hooks/useProcedimentosOptions.js", () => ({
  useProcedimentosOptions: () => ({ options: [], loading: false }),
}));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => ({}) }));
vi.mock("./PlanoVisitasTimeline.jsx", () => ({
  PlanoVisitasTimeline: (p) => {
    h.tl = p;
    return null;
  },
}));

const { planejamentosApi } = await import("../../services/api.js");

const plano = {
  id: "00000000-0000-0000-0000-000000000001",
  statusCodigo: "ativo",
  itens: [{ id: "a", catalogoNome: "Botox" }],
};

async function esperar() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
}

describe("PlanosTab · lote 9T-17 · permissões por variante e paciente", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.tl = null;
    planejamentosApi.listarPorPaciente.mockResolvedValue([plano]);
    planejamentosApi.detalhe.mockResolvedValue(plano);
    planejamentosApi.criar.mockResolvedValue(plano);
  });

  it("só a consulta edita o plano; inativo perde tudo", async () => {
    for (const variant of [undefined, "profile", "consulta", "outro"]) {
      for (const [paciente, ativo] of [
        [undefined, true],
        [{ status: "ativo", ativo: true }, true],
        [{ status: "inativo" }, false],
        [{ ativo: false }, false],
      ]) {
        h.tl = null;
        render(
          <PlanosTab variant={variant} pacienteId="p1" paciente={paciente} />,
        );
        await esperar();
        expect(
          [h.tl.canCrud, h.tl.canBaixa, h.tl.canReagendar, h.tl.canAgendar],
          `${variant} ${JSON.stringify(paciente)}`,
        ).toEqual([ativo && variant === "consulta", ativo, ativo, ativo]);
        expect(
          screen.queryByRole("button", { name: /novo plano/i }) !== null,
        ).toBe(ativo && variant === "consulta");
        cleanup();
      }
    }
  }, 30000);

  it("reativado o paciente, Novo plano cria", async () => {
    const tela = (paciente) => (
      <PlanosTab variant="consulta" pacienteId="p1" paciente={paciente} />
    );
    const { rerender } = render(tela({ status: "inativo" }));
    await esperar();
    rerender(tela({ status: "ativo" }));
    await esperar();
    fireEvent.click(screen.getByRole("button", { name: /novo plano/i }));
    await esperar();
    expect(planejamentosApi.criar).toHaveBeenCalledTimes(1);
  });
});
