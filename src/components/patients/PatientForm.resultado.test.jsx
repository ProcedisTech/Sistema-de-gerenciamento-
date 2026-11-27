import React from "react";
import { render } from "@testing-library/react";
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

describe("ficha do paciente", () => {
  it("cria com o rótulo de cadastro e a idade vazia", () => {
    const tela = ficha();
    expect(tela.container.textContent).toContain("Cadastrar Paciente");
    expect(tela.container.textContent).toContain("Nome Completo");
    expect(tela.container.textContent).toContain("CPF");
    const idade = tela.container.querySelector(
      'input[placeholder="Calculada automaticamente"]',
    );
    expect(idade.value).toBe("");
    expect(tela.container.querySelector("form").getAttribute("aria-busy")).toBe(
      null,
    );
  });

  it("edita com salvar, idade com anos e aria-busy enquanto salva", () => {
    const tela = ficha({
      mode: "edit",
      idade: 32,
      salvando: true,
      submitLabel: undefined,
    });
    expect(tela.container.textContent).toContain("Salvar Alterações");
    const idade = tela.container.querySelector(
      'input[placeholder="Calculada automaticamente"]',
    );
    expect(idade.value).toBe("32 anos");
    expect(tela.container.querySelector("form").getAttribute("aria-busy")).toBe(
      "true",
    );
  });

  it("não repete a palavra anos", () => {
    const tela = ficha({ idade: "41 anos" });
    const idade = tela.container.querySelector(
      'input[placeholder="Calculada automaticamente"]',
    );
    expect(idade.value).toBe("41 anos");
  });
});
