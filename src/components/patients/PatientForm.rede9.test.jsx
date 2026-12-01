import React from "react";
import { createHash } from "node:crypto";
import process from "node:process";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PatientForm } from "./PatientForm.jsx";

vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({
    fuso: "America/Sao_Paulo",
    hojeIso: "2026-11-27",
  }),
}));
vi.mock("./ProfissaoSelect", () => ({ default: () => <div /> }));
vi.mock("./EstadoCivilSelect", () => ({ EstadoCivilSelect: () => <div /> }));
vi.mock("../common/EnderecoFields.jsx", () => ({
  EnderecoFields: () => <div />,
}));

const CALENDARIO = 'input[aria-label="Calendário da data de nascimento"]';

function tela(extra = {}) {
  const f = {
    onDataNascimentoDisplayChange: vi.fn(),
    clearError: vi.fn(),
    onSubmit: vi.fn((e) => e.preventDefault()),
  };
  const r = render(
    <PatientForm
      mode="create"
      variant="modal"
      showPhotoUpload
      nome=""
      dataNascimentoDisplay=""
      cpf=""
      telefoneCountryCode="BR"
      telefoneNumero=""
      {...f}
      {...extra}
    />,
  );
  const q = (sel) => r.container.querySelector(sel);
  return { f, q };
}

const digital = (el) =>
  createHash("sha1")
    .update(
      [el, ...el.querySelectorAll("*")]
        .map(
          (n) =>
            n.tagName +
            [...n.attributes]
              .map((a) =>
                a.name === "class"
                  ? `class=${a.value.split(/\s+/).filter(Boolean).sort().join(" ")}`
                  : `${a.name}=${a.value}`,
              )
              .sort()
              .join(";"),
        )
        .join("|"),
    )
    .digest("hex")
    .slice(0, 12);

function confere(nome, obtido, esperado) {
  if (process.env.RECORD) console.log(`REC ${nome} ${JSON.stringify(obtido)}`);
  else expect(obtido).toEqual(esperado);
}

describe("PatientForm - rede9: calendário e formulário", () => {
  it("rótulo do calendário: atributos por estado", () => {
    const d = (extra) => digital(tela(extra).q(CALENDARIO).parentElement);
    confere(
      "dom",
      [
        d(),
        d({ dataNascimentoDisplay: "15/05/1990" }),
        d({ salvando: true }),
        d({ readOnly: true }),
        d({ dataNascimentoIso: "1990-05-15" }),
      ],
      [
        "6b283a080795",
        "6b283a080795",
        "6b283a080795",
        "f83c31b1e03e",
        "6b283a080795",
      ],
    );
  });

  it("valor do calendário segue o texto digitado", () => {
    const entradas = [undefined, null, "", "1990-05-15", "2090-01-01"];
    confere(
      "valores",
      entradas.map(
        (iso) => tela({ dataNascimentoIso: iso }).q(CALENDARIO).value,
      ),
      ["", "", "", "", ""],
    );
  });

  it("escolher e limpar no calendário", () => {
    const { f, q } = tela({ dataNascimentoDisplay: "15/05/1990" });
    fireEvent.change(q(CALENDARIO), { target: { value: "2001-02-03" } });
    const escolher = [
      f.onDataNascimentoDisplayChange.mock.calls,
      f.clearError.mock.calls,
    ].map((c) => JSON.stringify(c));
    const campo = q(CALENDARIO);
    escolher.push(campo.value, String(campo.getAttribute("value")));
    f.onDataNascimentoDisplayChange.mockClear();
    f.clearError.mockClear();
    fireEvent.change(q(CALENDARIO), { target: { value: "" } });
    confere(
      "eventos",
      [
        ...escolher,
        JSON.stringify(f.onDataNascimentoDisplayChange.mock.calls),
        JSON.stringify(f.clearError.mock.calls),
      ],
      [
        '[["03/02/2001"]]',
        '[["dataNascimento"]]',
        "2001-02-03",
        "null",
        "[]",
        "[]",
      ],
    );
  });

  it("sem clearError o calendário ainda preenche", () => {
    const { f, q } = tela({ clearError: undefined });
    fireEvent.change(q(CALENDARIO), { target: { value: "2001-02-03" } });
    expect(f.onDataNascimentoDisplayChange).toHaveBeenCalledTimes(1);
  });

  it("formulário: atributos próprios e envio", () => {
    const estados = [
      {},
      { variant: "page" },
      { salvando: true },
      { readOnly: true },
    ].map((extra) => {
      const { f, q } = tela(extra);
      const form = q("form");
      const proprio = digital(form.cloneNode(false));
      const evento = fireEvent.submit(form);
      return [proprio, f.onSubmit.mock.calls.length, evento];
    });
    confere("form", estados, [
      ["ed5e5c4f8eb6", 1, false],
      ["ed5e5c4f8eb6", 1, false],
      ["0c264450a94e", 1, false],
      ["ed5e5c4f8eb6", 1, false],
    ]);
  });
});
