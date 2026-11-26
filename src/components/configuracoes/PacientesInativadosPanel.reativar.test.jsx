import React from "react";
import * as tela from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PacientesInativadosPanel } from "./PacientesInativadosPanel";

const duplo = vi.hoisted(() => ({
  podeReativar: true,
  listInativos: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
}));

vi.mock("../../services/api.js", () => ({
  pacientesApi: {
    listInativos: (...args) => duplo.listInativos(...args),
  },
  getApiErrorDetail: (erro) => erro?.message || "",
}));

vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: duplo.success, error: duplo.error }),
}));

vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ canReativarPacientes: duplo.podeReativar }),
}));

vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo", pronto: true }),
}));

const pagina = {
  content: [
    {
      id: "p-1",
      nomeCompleto: "Maria Oliveira",
      cpf: "12345678909",
      dataInativacao: "2026-11-03T12:00:00Z",
      motivoInativacao: "Mudou de cidade",
      inativadoPorNome: "Dra. Ana Souza",
    },
  ],
  first: true,
  last: true,
  totalPages: 1,
  number: 0,
};

function montar() {
  return tela.render(
    <React.StrictMode>
      <PacientesInativadosPanel />
    </React.StrictMode>,
  );
}

beforeEach(() => {
  duplo.podeReativar = true;
  duplo.listInativos.mockReset().mockResolvedValue(pagina);
  duplo.error.mockReset();
  duplo.success.mockReset();
});

describe("Pacientes inativados: Reativar segue a permissão", () => {
  it("flag falsa deixa Reativar desabilitado", async () => {
    duplo.podeReativar = false;
    montar();
    const botao = await tela.screen.findByRole("button", { name: "Reativar" });
    await tela.waitFor(() => expect(botao).toBeDisabled());
    expect(duplo.listInativos.mock.calls.length).toBeGreaterThan(0);
    expect(duplo.listInativos).toHaveBeenCalledWith({ page: 0, size: 20 });
  });

  it("flag verdadeira deixa Reativar habilitado", async () => {
    montar();
    const botao = await tela.screen.findByRole("button", { name: "Reativar" });
    await tela.waitFor(() => expect(botao).toBeEnabled());
    expect(duplo.listInativos.mock.calls.length).toBeGreaterThan(0);
  });
});
