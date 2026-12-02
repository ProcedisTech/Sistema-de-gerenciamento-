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
vi.mock("./ProfissaoSelect", () => ({
  default: () => <div data-testid="prof" />,
}));
vi.mock("./EstadoCivilSelect", () => ({
  EstadoCivilSelect: () => <div data-testid="civil" />,
}));
vi.mock("../common/EnderecoFields.jsx", () => ({
  EnderecoFields: () => <div data-testid="end" />,
}));

const base = {
  mode: "create",
  nome: "",
  dataNascimentoDisplay: "",
  idade: "",
  sexo: "",
  estadoCivilId: "",
  profissaoId: "",
  cpf: "",
  rg: "",
  telefoneCountryCode: "BR",
  telefoneNumero: "",
  telefoneTouched: false,
  email: "",
  instagram: "",
  tiktok: "",
  nomeMae: "",
  nomePai: "",
  indicacao: "",
};

function tela(extra = {}) {
  const f = {};
  for (const k of [
    "onNomeChange",
    "onDataNascimentoDisplayChange",
    "onSexoChange",
    "onCpfChange",
    "onCpfBlur",
    "onRgChange",
    "onTelefoneCountryChange",
    "onTelefoneNumeroChange",
    "onTelefoneBlur",
    "onEmailChange",
    "onInstagramChange",
    "onTiktokChange",
    "onNomeMaeChange",
    "onNomePaiChange",
    "onIndicacaoChange",
    "clearError",
    "onCancel",
    "onSubmit",
  ])
    f[k] = vi.fn();
  const r = render(<PatientForm {...base} {...f} {...extra} />);
  const q = (sel) => r.container.querySelector(sel);
  return { r, f, q };
}

describe("PatientForm — rede cs (caixa-preta)", () => {
  it("máscaras de CPF e RG e telefone chegam mascaradas ao pai", () => {
    const { f, q } = tela();
    fireEvent.change(q("input[name=cpf]"), {
      target: { value: "52998224725" },
    });
    expect(f.onCpfChange).toHaveBeenCalledWith("529.982.247-25");
    expect(f.clearError).toHaveBeenCalledWith("cpf");
    fireEvent.change(q('input[placeholder="Ex.: 3.456.789 ou 12.345.678-X"]'), {
      target: { value: "123456789" },
    });
    expect(f.onRgChange).toHaveBeenCalledWith("12.345.678-9");
    fireEvent.change(q("input[type=tel]"), {
      target: { value: "11999990000" },
    });
    expect(f.onTelefoneNumeroChange).toHaveBeenCalledWith("(11) 99999-0000");
    expect(f.clearError).toHaveBeenCalledWith("telefone");
  });

  it("nome tira dígitos; blur capitaliza e avisa; Desfazer restaura sem reajustar", () => {
    const { f, r, q } = tela({ nome: "ana silva" });
    fireEvent.change(q('input[placeholder="Nome completo do paciente"]'), {
      target: { value: "ana 12" },
    });
    expect(f.onNomeChange).toHaveBeenLastCalledWith("ana ");
    fireEvent.blur(q('input[placeholder="Nome completo do paciente"]'));
    expect(f.onNomeChange).toHaveBeenLastCalledWith("Ana Silva");
    expect(r.container.textContent).toContain(
      "Nome ajustado. Digitado: «ana silva»",
    );
    fireEvent.click(r.getByText("Desfazer"));
    expect(f.onNomeChange).toHaveBeenLastCalledWith("ana silva");
    expect(r.container.textContent).not.toContain("Nome ajustado");
    f.onNomeChange.mockClear();
    fireEvent.blur(q('input[placeholder="Nome completo do paciente"]'));
    expect(f.onNomeChange).not.toHaveBeenCalled();
  });

  it("CPF travado na edição; leitura só mostra Fechar", () => {
    const { f, q, r } = tela({ mode: "edit", cpf: "529.982.247-25" });
    fireEvent.change(q("input[name=cpf]"), { target: { value: "1" } });
    expect(f.onCpfChange).not.toHaveBeenCalled();
    expect(q("input[name=cpf]").readOnly).toBe(true);
    expect(r.container.textContent).toContain(
      "O CPF não pode ser alterado após o cadastro.",
    );
    const ro = tela({ readOnly: true });
    expect(ro.r.container.querySelector("button[type=submit]")).toBeNull();
    expect(ro.r.getAllByText("Fechar").length).toBe(1);
    expect(ro.q("input[placeholder='email@exemplo.com']").disabled).toBe(true);
  });

  it("erros: banner, aria do CPF, data inválida e telefone inválido", () => {
    const { r, q } = tela({
      errors: { cpf: "x" },
      cpfErrorText: "CPF inválido",
      dataNascimentoDisplay: "01012090",
      telefoneTouched: true,
      telefoneNumero: "1",
    });
    const t = r.container.textContent;
    expect(t).toContain(
      "Por favor, preencha todos os campos obrigatórios (*).",
    );
    expect(t).toContain("O ano deve estar entre 1900 e 2026.");
    expect(t).toContain("Número inválido para este país");
    expect(q("input[name=cpf]").getAttribute("aria-invalid")).toBe("true");
    expect(q("input[name=cpf]").getAttribute("aria-describedby")).toBe(
      "patient-form-cpf-error",
    );
    expect(q("#patient-form-cpf-error").getAttribute("role")).toBe("alert");
    expect(q("form").getAttribute("data-obrigatorios-preenchidos")).toBe("2");
    expect(q("form").getAttribute("data-obrigatorios-total")).toBe("7");
  });

  it("modal: calendário preenche a data; campos de texto repassam o valor", () => {
    const { f, q } = tela({ variant: "modal", showPhotoUpload: true });
    expect(
      q('input[aria-label="Calendário da data de nascimento"]').getAttribute(
        "max",
      ),
    ).toBe("2026-11-27");
    fireEvent.change(
      q('input[aria-label="Calendário da data de nascimento"]'),
      { target: { value: "1990-05-15" } },
    );
    expect(f.onDataNascimentoDisplayChange).toHaveBeenCalledWith("15/05/1990");
    expect(q("input[type=file]")).not.toBeNull();
    fireEvent.change(q('input[placeholder="email@exemplo.com"]'), {
      target: { value: "a@b.c" },
    });
    expect(f.onEmailChange).toHaveBeenCalledWith("a@b.c");
    expect(f.clearError).toHaveBeenCalledWith("email");
    fireEvent.change(q('input[placeholder="Quem indicou o paciente?"]'), {
      target: { value: "Zé" },
    });
    expect(f.onIndicacaoChange).toHaveBeenCalledWith("Zé");
  });
});
