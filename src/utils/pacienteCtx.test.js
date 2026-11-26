import { describe, expect, it } from "vitest";
import { buildPacienteCtx } from "./pacienteCtx";

describe("buildPacienteCtx", () => {
  it("prefere o nome completo e o telefone principal quando os anteriores faltam", () => {
    expect(
      buildPacienteCtx({
        nomeCompleto: "Ana",
        cpf: "1",
        rg: "2",
        dataNascimento: "2000-01-01",
        telefonePrincipal: "9",
      }),
    ).toEqual({
      nome: "Ana",
      cpf: "1",
      rg: "2",
      dataNascimento: "2000-01-01",
      telefone: "9",
    });
  });

  it("devolve as cinco chaves vazias quando o paciente não vem", () => {
    expect(buildPacienteCtx(null)).toEqual({
      nome: "",
      cpf: "",
      rg: "",
      dataNascimento: "",
      telefone: "",
    });
  });

  it("escolhe o telefone na ordem telefone, phone, telefoneNumero, telefonePrincipal", () => {
    expect(
      buildPacienteCtx({
        telefone: "a",
        phone: "b",
        telefoneNumero: "c",
        telefonePrincipal: "d",
      }).telefone,
    ).toBe("a");
    expect(
      buildPacienteCtx({
        phone: "b",
        telefoneNumero: "c",
        telefonePrincipal: "d",
      }).telefone,
    ).toBe("b");
    expect(
      buildPacienteCtx({ telefoneNumero: "c", telefonePrincipal: "d" })
        .telefone,
    ).toBe("c");
    expect(buildPacienteCtx({ nome: "Bia" }).nome).toBe("Bia");
  });
});
