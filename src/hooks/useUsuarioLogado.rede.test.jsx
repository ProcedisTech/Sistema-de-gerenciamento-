import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

const estado = { org: {} };
vi.mock("../contexts/OrgContext.jsx", () => ({
  useOrg: () => estado.org,
}));

import { useUsuarioLogado } from "./useUsuarioLogado.js";

function ler(org) {
  estado.org = org;
  return renderHook(() => useUsuarioLogado()).result.current;
}

describe("useUsuarioLogado (rede)", () => {
  it("sem dados devolve tudo vazio e falso", () => {
    expect(ler({})).toEqual({
      roleUserId: "",
      role: "",
      roleNome: "",
      ehProfissionalClinico: false,
      apareceNaAgenda: false,
    });
  });

  it("converte o id para texto e mantem o nome original", () => {
    expect(ler({ roleUserId: 7, roleNome: "Dentista" })).toMatchObject({
      roleUserId: "7",
      role: "dentista",
      roleNome: "Dentista",
    });
  });

  it.each([
    [" Médica ", "medica"],
    ["Recepção", "recepcao"],
    ["Secretária", "secretaria"],
    ["Podólogo", "podologo"],
    ["ADMINISTRADOR", "administrador"],
  ])(
    "normaliza o papel %j para %j sem acento e em minusculas",
    (nome, role) => {
      const r = ler({ roleNome: nome });
      expect(r.role).toBe(role);
      expect(r.roleNome).toBe(nome);
    },
  );

  it.each([
    [true, true],
    [1, true],
    ["sim", true],
    [false, false],
    [0, false],
    ["", false],
    [null, false],
    [undefined, false],
  ])(
    "apareceNaAgenda %j vira %j e acompanha ehProfissionalClinico",
    (valor, esperado) => {
      const r = ler({ apareceNaAgenda: valor });
      expect(r.apareceNaAgenda).toBe(esperado);
      expect(r.ehProfissionalClinico).toBe(esperado);
    },
  );

  it("o papel nao decide se e profissional clinico", () => {
    expect(
      ler({ apareceNaAgenda: true, roleNome: "Administrador", roleUserId: 3 }),
    ).toMatchObject({ ehProfissionalClinico: true, roleUserId: "3" });
    expect(
      ler({ apareceNaAgenda: null, roleNome: "Dentista" })
        .ehProfissionalClinico,
    ).toBe(false);
  });

  it("mantem o mesmo objeto enquanto os dados nao mudam e troca quando mudam", () => {
    estado.org = {
      roleUserId: "a",
      roleNome: "Dentista",
      apareceNaAgenda: true,
    };
    const { result, rerender } = renderHook(() => useUsuarioLogado());
    const primeiro = result.current;
    rerender();
    expect(result.current).toBe(primeiro);
    estado.org = {
      roleUserId: "b",
      roleNome: "Dentista",
      apareceNaAgenda: true,
    };
    rerender();
    expect(result.current).not.toBe(primeiro);
    expect(result.current.roleUserId).toBe("b");
  });
});
