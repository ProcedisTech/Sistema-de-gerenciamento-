import React from "react";
import * as tela from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MetodosAssinaturaPanel } from "./MetodosAssinaturaPanel";

const duplo = vi.hoisted(() => ({
  orgId: "org-1",
  podeEditar: true,
  getMinhas: vi.fn(),
  atualizar: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("../../services/api.js", () => ({
  organizacaoApi: {
    getMinhas: (...args) => duplo.getMinhas(...args),
    atualizar: (...args) => duplo.atualizar(...args),
  },
  getApiErrorToastMessage: (erro, reserva) => erro?.message || reserva,
}));

vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: duplo.success, error: duplo.error }),
}));

vi.mock("../../contexts/OrgContext.jsx", () => ({
  useOrg: () => ({ orgId: duplo.orgId }),
}));

vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ canSeeConfigClinica: duplo.podeEditar }),
}));

const clinica = (extra = {}) => [{ id: "org-1", ...extra }];

function montar() {
  return tela.render(
    <React.StrictMode>
      <MetodosAssinaturaPanel />
    </React.StrictMode>,
  );
}

beforeEach(() => {
  duplo.orgId = "org-1";
  duplo.podeEditar = true;
  duplo.getMinhas.mockReset().mockResolvedValue(
    clinica({
      permiteAssinaturaTablet: true,
      permiteAssinaturaQrCode: true,
      permiteAssinaturaLink: false,
    }),
  );
  duplo.atualizar.mockReset().mockResolvedValue({});
  duplo.success.mockReset();
  duplo.error.mockReset();
});

afterEach(tela.cleanup);

describe("MetodosAssinaturaPanel", () => {
  it("sem orgId mostra a frase e não chama a API", async () => {
    duplo.orgId = "";
    montar();
    await tela.waitFor(() =>
      expect(tela.screen.getByText("Organização não definida.")).toBeVisible(),
    );
    expect(duplo.getMinhas).not.toHaveBeenCalled();
  });

  it("salvar manda os três booleanos", async () => {
    montar();
    const botao = await tela.screen.findByRole("button", {
      name: "Salvar configurações",
    });
    await tela.waitFor(() => expect(duplo.getMinhas).toHaveBeenCalled());
    // barra fixa (06/12): Salvar só acende com alteração
    tela.fireEvent.click(tela.screen.getAllByRole("checkbox")[2]);
    tela.fireEvent.click(botao);
    await tela.waitFor(() => expect(duplo.atualizar).toHaveBeenCalled());
    expect(duplo.atualizar).toHaveBeenCalledWith("org-1", {
      permiteAssinaturaTablet: true,
      permiteAssinaturaQrCode: true,
      permiteAssinaturaLink: true,
    });
  });

  it("zero métodos desabilita o salvar e não chama a API", async () => {
    duplo.getMinhas.mockResolvedValue(
      clinica({
        permiteAssinaturaTablet: false,
        permiteAssinaturaQrCode: true,
        permiteAssinaturaLink: false,
      }),
    );
    montar();
    const qr = await tela.screen.findByRole("checkbox", { name: /QR Code/ });
    tela.fireEvent.click(qr);
    const botao = tela.screen.getByRole("button", {
      name: "Salvar configurações",
    });
    expect(botao).toBeDisabled();
    expect(
      tela.screen.getByText("Selecione pelo menos um método de assinatura."),
    ).toBeVisible();
    tela.fireEvent.click(botao);
    expect(duplo.atualizar).not.toHaveBeenCalled();
  });

  it("sem permissão mostra a faixa, esconde o salvar e deixa a caixa clicável", async () => {
    duplo.podeEditar = false;
    montar();
    expect(await tela.screen.findByRole("status")).toHaveTextContent(
      "Você não tem permissão para editar os dados da clínica. Entre em contato com um administrador.",
    );
    expect(
      tela.screen.queryByRole("button", { name: "Salvar configurações" }),
    ).toBeNull();
    const qr = tela.screen.getByRole("checkbox", { name: /QR Code/ });
    expect(qr).toBeEnabled();
    tela.fireEvent.click(qr);
    expect(qr).not.toBeChecked();
  });

  it("campo ausente na carga começa ligado", async () => {
    duplo.getMinhas.mockResolvedValue(clinica({}));
    montar();
    const caixas = await tela.screen.findAllByRole("checkbox");
    await tela.waitFor(() =>
      expect(caixas.every((caixa) => caixa.checked)).toBe(true),
    );
  });
});
