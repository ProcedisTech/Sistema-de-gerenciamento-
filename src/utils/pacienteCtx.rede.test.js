import { describe, expect, it } from "vitest";
import { buildPacienteCtx } from "./pacienteCtx";

describe("buildPacienteCtx: rede de caixa-preta", () => {
  it("sem argumento ou undefined: cinco chaves vazias, nesta ordem", () => {
    const vazio = {
      nome: "",
      cpf: "",
      rg: "",
      dataNascimento: "",
      telefone: "",
    };
    expect(buildPacienteCtx()).toEqual(vazio);
    expect(buildPacienteCtx(undefined)).toEqual(vazio);
    expect(buildPacienteCtx({})).toEqual(vazio);
    expect(Object.keys(buildPacienteCtx({}))).toEqual([
      "nome",
      "cpf",
      "rg",
      "dataNascimento",
      "telefone",
    ]);
  });

  it("nome: completo vence; vazio ou so espacos cai para nome; corta espacos", () => {
    expect(
      buildPacienteCtx({ nomeCompleto: "  Ana Lima  ", nome: "Ana" }).nome,
    ).toBe("Ana Lima");
    expect(buildPacienteCtx({ nomeCompleto: "   ", nome: " Bia " }).nome).toBe(
      "Bia",
    );
    expect(buildPacienteCtx({ nomeCompleto: "", nome: "" }).nome).toBe("");
    expect(buildPacienteCtx({ nomeCompleto: null, nome: undefined }).nome).toBe(
      "",
    );
    expect(buildPacienteCtx({ nomeCompleto: 0 }).nome).toBe("0");
  });

  it("telefone: pula nulos e vazios, corta espacos, converte numero", () => {
    expect(
      buildPacienteCtx({ telefone: null, phone: " 11 ", telefoneNumero: "2" })
        .telefone,
    ).toBe("11");
    expect(
      buildPacienteCtx({ telefone: "  ", phone: "", telefoneNumero: 5 })
        .telefone,
    ).toBe("5");
    expect(
      buildPacienteCtx({ telefone: "", telefonePrincipal: "9" }).telefone,
    ).toBe("9");
    expect(buildPacienteCtx({ telefone: "  " }).telefone).toBe("");
  });

  it("cpf, rg e data: texto cru (nao corta espacos), nulo vira vazio, numero vira texto", () => {
    const r = buildPacienteCtx({ cpf: " 1 ", rg: 22, dataNascimento: null });
    expect(r.cpf).toBe(" 1 ");
    expect(r.rg).toBe("22");
    expect(r.dataNascimento).toBe("");
    expect(buildPacienteCtx({ cpf: 0, rg: false }).cpf).toBe("0");
    expect(buildPacienteCtx({ cpf: 0, rg: false }).rg).toBe("false");
  });

  it("ignora campos extras e nao muda o paciente", () => {
    const p = { nome: "X", id: 7, email: "a@b" };
    expect(buildPacienteCtx(p)).toEqual({
      nome: "X",
      cpf: "",
      rg: "",
      dataNascimento: "",
      telefone: "",
    });
    expect(p).toEqual({ nome: "X", id: 7, email: "a@b" });
  });
});
