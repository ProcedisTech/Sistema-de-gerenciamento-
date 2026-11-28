import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { CadastrarClinica } from "./CadastrarClinica";
import * as apiModule from "../../services/api.js";
import * as toastModule from "../../contexts/useToast.js";
import { limparCacheUfs } from "../hooks/useUfs.js";
import { UFS_FIXTURE } from "../../test/ufsFixture.js";

vi.mock("../../services/api.js", () => ({
  organizacaoApi: { criar: vi.fn() },
  ufApi: { listar: vi.fn() },
  getApiErrorToastMessage: vi.fn((err, fallback) => fallback),
  authHeadersForFetch: vi.fn(async () => ({})),
}));

vi.mock("../../contexts/useToast.js", () => ({
  useToast: vi.fn(),
}));

vi.mock("../../utils/cepUtils.js", async (importOriginal) => ({
  ...(await importOriginal()),
  fetchAddressByCepBackend: vi.fn(),
}));

const CARGOS = [
  ["Esteticista", "esteticista"],
  ["Biomédico(a)", "biomedico"],
  ["Médico(a)", "medico"],
  ["Cirurgião(ã)-Dentista", "dentista"],
  ["Enfermeiro(a)", "enfermeiro"],
  ["Apenas Administrador / Gestor (Não atende pacientes)", "administrador"],
];

describe("rede · cadastro da clínica", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    limparCacheUfs();
    vi.mocked(toastModule.useToast).mockReturnValue({
      error: vi.fn(),
      success: vi.fn(),
    });
    vi.mocked(apiModule.organizacaoApi.criar).mockResolvedValue({
      id: "org-1",
    });
    vi.mocked(apiModule.ufApi.listar).mockResolvedValue(UFS_FIXTURE);
  });

  it("mostra a atuação do fundador e as seis opções", async () => {
    render(<CadastrarClinica onComplete={vi.fn()} />);
    expect(
      await screen.findByText("Sua profissão / cargo na clínica"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Define sua atuação inicial e exibição na agenda de atendimentos.",
      ),
    ).toBeInTheDocument();
    for (const [rotulo] of CARGOS) {
      expect(screen.getByRole("option", { name: rotulo })).toBeInTheDocument();
    }
  });

  it("o envio leva o cargo escolhido", async () => {
    render(<CadastrarClinica onComplete={vi.fn()} />);
    await screen.findByRole("option", { name: "Esteticista" });
    fireEvent.change(screen.getByLabelText(/Razão social/i), {
      target: { value: "Minha Clinica LTDA" },
    });
    fireEvent.change(screen.getByLabelText(/Nome fantasia/i), {
      target: { value: "Minha Clinica" },
    });
    fireEvent.change(screen.getByLabelText(/CNPJ/i), {
      target: { value: "11.222.333/0001-81" },
    });
    fireEvent.change(
      screen.getByLabelText("Sua profissão / cargo na clínica"),
      {
        target: { value: "esteticista" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: /Continuar/i }));
    await waitFor(() =>
      expect(apiModule.organizacaoApi.criar).toHaveBeenCalled(),
    );
    const corpo = vi.mocked(apiModule.organizacaoApi.criar).mock.calls[0][0];
    expect(JSON.stringify(corpo)).toContain("esteticista");
  });
});
