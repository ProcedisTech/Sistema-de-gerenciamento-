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

  function preencher(rotulo, valor) {
    fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
  }

  async function enviar() {
    fireEvent.click(screen.getByRole("button", { name: /Continuar/i }));
    await waitFor(() =>
      expect(apiModule.organizacaoApi.criar).toHaveBeenCalledTimes(1),
    );
    return vi.mocked(apiModule.organizacaoApi.criar).mock.calls[0][0];
  }

  it("o corpo leva todos os campos aparados, sem arroba no Instagram, so digitos no CEP", async () => {
    render(<CadastrarClinica onComplete={vi.fn()} />);
    await screen.findByRole("option", { name: "Esteticista" });
    preencher(/Raz.o social/i, "  Razao X  ");
    preencher(/Nome fantasia/i, "  Fantasia X  ");
    preencher(/CNPJ/i, "11.222.333/0001-81");
    preencher(/Inscri..o estadual/i, " IE1 ");
    preencher(/Inscri..o municipal/i, " IM1 ");
    preencher(/Telefone principal/i, " 6133334444 ");
    preencher(/WhatsApp/i, " 61999998888 ");
    preencher(/E-mail/i, " a@b.com ");
    preencher(/^Site/i, " https://x.com ");
    preencher(/Instagram/i, "@@minha_x");
    preencher("CEP", "70040010");
    preencher(/Logradouro/i, " Rua A ");
    preencher(/^N.mero/i, " 10 ");
    preencher(/Complemento/i, " sala 2 ");
    preencher(/Bairro/i, " Centro ");
    preencher(/Cidade/i, " Brasilia ");
    preencher(/Estado/i, "DF");
    preencher(/^Pa.s/i, " Chile ");
    preencher(/Nome do respons.vel/i, " Resp A ");
    preencher(/Registro profissional/i, " CRBM 1 ");
    preencher("Sua profiss\u00e3o / cargo na cl\u00ednica", "medico");
    expect(await enviar()).toEqual({
      razaoSocial: "Razao X",
      nome: "Fantasia X",
      cnpj: "11222333000181",
      cargo: "medico",
      inscricaoEstadual: "IE1",
      inscricaoMunicipal: "IM1",
      telefonePrincipal: "6133334444",
      whatsapp: "61999998888",
      email: "a@b.com",
      siteUrl: "https://x.com",
      instagramHandle: "minha_x",
      cep: "70040010",
      enderecoLogradouro: "Rua A",
      enderecoNumero: "10",
      enderecoComplemento: "sala 2",
      enderecoBairro: "Centro",
      enderecoCidade: "Brasilia",
      enderecoEstado: "DF",
      enderecoPais: "Chile",
      responsavelTecnicoNome: "Resp A",
      responsavelTecnicoRegistro: "CRBM 1",
    });
  });

  it("o corpo com so o obrigatorio manda null nos opcionais, Brasil no pais e esteticista no cargo", async () => {
    render(<CadastrarClinica onComplete={vi.fn()} />);
    await screen.findByRole("option", { name: "Esteticista" });
    preencher(/Raz.o social/i, "R");
    preencher(/Nome fantasia/i, "F");
    preencher(/CNPJ/i, "11222333000181");
    preencher(/^Pa.s/i, "   ");
    const corpo = await enviar();
    expect(corpo).toMatchObject({
      razaoSocial: "R",
      nome: "F",
      cnpj: "11222333000181",
      cargo: "esteticista",
      enderecoPais: "Brasil",
    });
    const opcionais = Object.keys(corpo).filter(
      (k) => !["razaoSocial", "nome", "cnpj", "cargo", "enderecoPais"].includes(k),
    );
    expect(opcionais).toHaveLength(16);
    for (const k of opcionais) expect(corpo[k]).toBeNull();
  });

  it("o CEP vai so com digitos, mascarado ou parcial", async () => {
    render(<CadastrarClinica onComplete={vi.fn()} />);
    await screen.findByRole("option", { name: "Esteticista" });
    preencher(/Raz.o social/i, "R");
    preencher(/Nome fantasia/i, "F");
    preencher(/CNPJ/i, "11222333000181");
    preencher("CEP", "70040-010");
    expect((await enviar()).cep).toBe("70040010");
  });

  it("o CEP parcial vai como digitado", async () => {
    render(<CadastrarClinica onComplete={vi.fn()} />);
    await screen.findByRole("option", { name: "Esteticista" });
    preencher(/Raz.o social/i, "R");
    preencher(/Nome fantasia/i, "F");
    preencher(/CNPJ/i, "11222333000181");
    preencher("CEP", "12345");
    expect((await enviar()).cep).toBe("12345");
  });

  it("o cargo fica num cartao com titulo, rotulo ligado ao select, ajuda e 6 opcoes", async () => {
    render(<CadastrarClinica onComplete={vi.fn()} />);
    const select = screen.getByLabelText("Sua profissão / cargo na clínica");
    expect(select.tagName).toBe("SELECT");
    expect(select.options).toHaveLength(6);
    expect(select.value).toBe("esteticista");
    const cartao = select.parentElement.parentElement;
    expect(cartao.querySelector("h3").textContent).toHaveLength(19);
    expect(cartao.querySelector("p").textContent).toHaveLength(64);
    expect(cartao.parentElement.tagName).toBe("FORM");
  });
});
