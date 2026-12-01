import React from "react";
import {
  render,
  screen,
  cleanup,
  fireEvent,
  act,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PerfilProfissionalPanel } from "./PerfilProfissionalPanel";

// Rede caixa-preta: quando o campo de CPF vem travado do servidor.
const api = vi.hoisted(() => ({
  aviso: { success: vi.fn(), error: vi.fn() },
  buscar: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  perfilApi: {
    buscar: () => api.buscar(),
    atualizar: async () => ({}),
    buscarAssinatura: async () => ({}),
  },
  getApiErrorToastMessage: (falha, reserva) => falha?.message || reserva,
}));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => api.aviso }));
vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ pronto: true, fuso: "America/Sao_Paulo" }),
}));
vi.mock("../../hooks/useEstadosCivis.js", () => ({
  useEstadosCivis: () => ({
    reload: vi.fn(),
    loading: false,
    estadosCivis: [{ nome: "Solteiro(a)", id: "civil" }],
  }),
}));
vi.mock("../journey/Step4LGPD.jsx", () => ({
  SignatureFullscreenModal: () => null,
}));

const montar = async () => {
  render(<PerfilProfissionalPanel modal />);
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
};
const cpfInput = () =>
  document.querySelector('input[placeholder="000.000.000-00"]');

beforeEach(() => {
  window.matchMedia = () => ({ matches: false });
  api.buscar.mockReset();
});
afterEach(cleanup);

describe("PerfilProfissionalPanel rede: CPF travado", () => {
  it.each([
    ["", false],
    ["abc", true],
    ["123", true],
    ["11111111111", true],
  ])("CPF '%s' do servidor: travado = %s", async (cpf, travado) => {
    api.buscar.mockResolvedValue({ cpf });
    await montar();
    expect(cpfInput().disabled).toBe(travado);
    expect(screen.queryByText("Alterar CPF") !== null).toBe(travado);
  });

  it("cancelar volta a travar um CPF que foi liberado", async () => {
    api.buscar.mockResolvedValue({ cpf: "52998224725" });
    await montar();
    fireEvent.click(screen.getByText("Alterar CPF"));
    expect(cpfInput().disabled).toBe(false);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    });
    expect(cpfInput().disabled).toBe(true);
  });
});
