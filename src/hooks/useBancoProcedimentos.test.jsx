import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useBancoProcedimentos } from "./useBancoProcedimentos";

const api = vi.hoisted(() => ({
  listarCatalogo: vi.fn(),
  listarVinculos: vi.fn(),
  vincular: vi.fn(),
  desvincular: vi.fn(),
}));
const avisos = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("../services/api.js", () => ({
  catalogoApi: { listar: (...args) => api.listarCatalogo(...args) },
  clinicaProcedimentoApi: {
    listar: (...args) => api.listarVinculos(...args),
    vincular: (...args) => api.vincular(...args),
    desvincular: (...args) => api.desvincular(...args),
  },
  getApiErrorToastMessage: (erro, reserva) => erro?.message || reserva,
}));

vi.mock("../contexts/OrgContext.jsx", () => ({
  useOrg: () => ({ orgId: "org-1" }),
}));

vi.mock("../contexts/useToast.js", () => ({
  useToast: () => ({ success: avisos.success, error: avisos.error }),
}));

function Painel() {
  const banco = useBancoProcedimentos();
  return (
    <div>
      <p>{banco.loading ? "carregando" : "pronto"}</p>
      <ul>
        {banco.vinculos.map((item) => (
          <li
            key={item.id}
          >{`${item.id}|${item.catalogoProcedimentoId}|${item.nome}`}</li>
        ))}
      </ul>
      <button type="button" onClick={() => banco.vincular("p1")}>
        ligar
      </button>
      <button type="button" onClick={() => banco.desvincular("v1")}>
        desligar
      </button>
    </div>
  );
}

beforeEach(() => {
  api.listarCatalogo.mockReset().mockResolvedValue([
    {
      id: "p1",
      nomeProcedimento: "Botox",
      tipoCodigo: "estetico_facial",
      tipoNome: "Facial",
    },
  ]);
  api.listarVinculos.mockReset().mockResolvedValue([
    {
      id: "v1",
      procedimento: {
        id: "p1",
        nomeProcedimento: "Botox",
        tipoNome: "Facial",
      },
    },
  ]);
  api.vincular.mockReset().mockResolvedValue({
    id: "v9",
    procedimento: { id: "p1", nome: "Botox", tipoNome: "Facial" },
  });
  api.desvincular.mockReset().mockResolvedValue(undefined);
  avisos.success.mockReset();
  avisos.error.mockReset();
});

describe("banco de procedimentos", () => {
  it("mapeia o id do procedimento aninhado", async () => {
    render(
      <React.StrictMode>
        <Painel />
      </React.StrictMode>,
    );
    await waitFor(() => expect(api.listarCatalogo).toHaveBeenCalled());
    expect(await screen.findByText("v1|p1|Botox")).toBeTruthy();
  });

  it("vincula com aviso e tira o provisório quando a clínica responde 409", async () => {
    api.listarVinculos.mockResolvedValue([]);
    api.vincular.mockRejectedValueOnce(
      new Error("Procedimento já vinculado a esta clínica"),
    );
    render(<Painel />);
    await screen.findByText("pronto");
    fireEvent.click(screen.getByRole("button", { name: "ligar" }));
    await waitFor(() =>
      expect(avisos.error).toHaveBeenCalledWith(
        "Procedimento já vinculado a esta clínica",
      ),
    );
    expect(screen.queryByText(/prov-p1/)).toBeNull();
    api.vincular.mockResolvedValueOnce({
      id: "v9",
      procedimento: { id: "p1", nome: "Botox", tipoNome: "Facial" },
    });
    fireEvent.click(screen.getByRole("button", { name: "ligar" }));
    await waitFor(() =>
      expect(avisos.success).toHaveBeenCalledWith(
        "Procedimento vinculado com sucesso.",
      ),
    );
    expect(await screen.findByText("v9|p1|Botox")).toBeTruthy();
  });

  it("erro ao desvincular devolve o vínculo para a lista", async () => {
    api.desvincular.mockRejectedValueOnce(new Error("falha de rede"));
    render(<Painel />);
    expect(await screen.findByText("v1|p1|Botox")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "desligar" }));
    await waitFor(() =>
      expect(avisos.error).toHaveBeenCalledWith("falha de rede"),
    );
    expect(screen.getByText("v1|p1|Botox")).toBeTruthy();
  });
});
