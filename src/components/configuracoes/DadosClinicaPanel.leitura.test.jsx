import React from "react";
import * as tela from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DadosClinicaPanel } from "./DadosClinicaPanel";

const duplo = vi.hoisted(() => ({
  getMinhas: vi.fn(),
  atualizar: vi.fn(),
  listar: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
}));

vi.mock("../../services/api.js", () => ({
  organizacaoApi: {
    getMinhas: (...args) => duplo.getMinhas(...args),
    atualizar: (...args) => duplo.atualizar(...args),
  },
  ufApi: { listar: (...args) => duplo.listar(...args) },
  getApiErrorToastMessage: (erro, reserva) => erro?.message || reserva,
  authHeadersForFetch: async () => ({}),
}));

vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ error: duplo.error, success: duplo.success }),
}));

vi.mock("../../contexts/OrgContext.jsx", () => ({
  useOrg: () => ({
    orgId: "org-1",
    fusoHorario: "America/Sao_Paulo",
    recarregarContextoOrg: vi.fn(),
  }),
}));

vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ isAdmin: false }),
}));

beforeEach(() => {
  duplo.getMinhas.mockReset().mockResolvedValue([
    {
      id: "org-1",
      razaoSocial: "Clinica Leitura LTDA",
      nomeFantasia: "Clinica Leitura",
      cnpj: "11222333000181",
    },
  ]);
  duplo.listar.mockReset().mockResolvedValue([]);
});

describe("dados da clínica sem permissão de admin", () => {
  it("mostra a faixa, esconde os três botões e deixa o campo desabilitado", async () => {
    tela.render(
      <React.StrictMode>
        <DadosClinicaPanel getAuthHeaders={() => ({})} />
      </React.StrictMode>,
    );
    expect(await tela.screen.findByRole("status")).toHaveTextContent(
      "Você não tem permissão para editar os dados da clínica. Entre em contato com um administrador.",
    );
    expect(tela.screen.queryByRole("button", { name: "Buscar" })).toBeNull();
    expect(tela.screen.queryByRole("button", { name: "Cancelar" })).toBeNull();
    expect(
      tela.screen.queryByRole("button", { name: "Salvar alterações" }),
    ).toBeNull();
    expect(tela.screen.getByLabelText(/Razão social/)).toBeDisabled();
  });
});
