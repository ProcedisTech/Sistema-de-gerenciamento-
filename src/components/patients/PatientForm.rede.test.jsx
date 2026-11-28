import React from "react";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PatientForm } from "./PatientForm.jsx";

vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({
    fuso: "America/Sao_Paulo",
    hojeIso: "2026-11-27",
  }),
}));

function ficha(extra) {
  return render(
    <React.StrictMode>
      <PatientForm
        mode="create"
        nome=""
        dataNascimentoDisplay=""
        idade=""
        sexo=""
        estadoCivilId=""
        profissaoId=""
        cpf=""
        rg=""
        telefoneCountryCode="BR"
        telefoneNumero=""
        telefoneTouched={false}
        email=""
        instagram=""
        tiktok=""
        cep=""
        enderecoRua=""
        enderecoNumero=""
        enderecoComplemento=""
        enderecoBairro=""
        enderecoCidade=""
        enderecoEstado=""
        nomeMae=""
        nomePai=""
        indicacao=""
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        {...extra}
      />
    </React.StrictMode>,
  );
}

describe("PatientForm — obrigatórios e complementares", () => {
  it("marca com asterisco só os obrigatórios e deixa os complementares sem asterisco", () => {
    const tela = ficha();
    const texto = tela.container.textContent;
    for (const rotulo of [
      "Nome Completo *",
      "Data de Nascimento *",
      "Sexo *",
      "Estado Civil *",
      "Profissão *",
      "CPF *",
      "Telefone *",
    ]) {
      expect(texto).toContain(rotulo);
    }
    for (const rotulo of [
      "RG",
      "E-mail",
      "Instagram",
      "TikTok",
      "CEP",
      "Nome da Mãe",
      "Nome do Pai",
      "Indicação",
    ]) {
      expect(texto).toContain(rotulo);
    }
    expect(texto).not.toContain("RG *");
    expect(texto).not.toContain("E-mail *");
    expect(texto).not.toContain("Indicação *");
  });

  it("um clique em Cadastrar conta como um envio no StrictMode", () => {
    const onSubmit = vi.fn((evento) => evento.preventDefault());
    const tela = ficha({ onSubmit, nome: "Ana", cpf: "52998224725" });
    fireEvent.click(tela.getByRole("button", { name: "Cadastrar Paciente" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
