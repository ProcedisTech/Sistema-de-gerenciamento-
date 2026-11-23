import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import React from "react";
import * as P from "./permissoes";
import { resolverPapel } from "../utils/authPayload";
import { RoleGuard } from "../components/auth/RoleGuard";
import * as OrgContextModule from "../contexts/OrgContext";
import fixture from "./__fixtures__/permissoesCaptura.json";

vi.mock("../contexts/OrgContext", () => ({ useOrg: vi.fn() }));

// Saídas do código ANTIGO (captura L0), guardadas no repositório.
const constantes = fixture.constantes;
const authPayload = { resolverPapel: fixture.authPayloadResolverPapel };
const roleGuard = fixture.roleGuard;

const canon = (v) => P.PERMISSOES[v] ?? v;
const unico = (a) => [...new Set(a.map(canon))].sort();

describe("captura do código antigo: constantes", () => {
  it("PERMISSOES: 92 chaves e valores iguais", () => {
    const cap = constantes.PERMISSOES.entradas;
    expect(Object.keys(cap)).toHaveLength(92);
    expect(Object.keys(P.PERMISSOES)).toHaveLength(92);
    expect(P.PERMISSOES).toEqual(cap);
    expect(Object.isFrozen(P.PERMISSOES)).toBe(true);
  });

  it("MODULOS_SISTEMA igual", () => {
    expect(P.MODULOS_SISTEMA).toEqual(constantes.MODULOS_SISTEMA.entradas);
  });

  it("PERFIS_ACESSO e PESOS_PERFIL iguais à captura menos RECEPCIONISTA (D8)", () => {
    for (const k of ["PERFIS_ACESSO", "PESOS_PERFIL"]) {
      const esperado = { ...constantes[k].entradas };
      delete esperado.RECEPCIONISTA;
      expect(P[k]).toEqual(esperado);
      expect(P[k]).not.toHaveProperty("RECEPCIONISTA");
    }
  });

  it("listas exportadas iguais depois de apelido→canônico e sem duplicata (D9)", () => {
    for (const k of ["PERMISSOES_EXIGE_SENHA", "PERMISSOES_ESCOPO_PROPRIO"]) {
      expect(P[k]).toBeInstanceOf(Set);
      expect(unico([...P[k]])).toEqual(unico(constantes[k].valores));
    }
    expect(unico(Object.values(P.PERMISSOES))).toHaveLength(
      constantes._distintos_PERMISSOES,
    );
  });

  it("isPermissaoValida igual à amostra", () => {
    const amostra = constantes.isPermissaoValida.amostra;
    for (const [k, v] of Object.entries(amostra)) {
      const entrada = k === "undefined" ? undefined : k === "null" ? null : k;
      expect(P.isPermissaoValida(entrada)).toBe(v);
    }
  });
});

describe("captura do código antigo: resolverPapel", () => {
  it("igual em todas as entradas, salvo recepcionista (D8)", () => {
    expect(authPayload.resolverPapel.length).toBeGreaterThan(20);
    for (const [entrada, saida] of authPayload.resolverPapel) {
      const arg = entrada === "undefined" ? undefined : JSON.parse(entrada);
      const esperado = entrada === '"recepcionista"' ? "RECEPCIONISTA" : saida;
      expect(resolverPapel(arg), entrada).toBe(esperado);
    }
  });
  it("recepcionista em qualquer caixa devolve RECEPCIONISTA", () => {
    for (const s of ["recepcionista", "Recepcionista", " RECEPCIONISTA "]) {
      expect(resolverPapel(s)).toBe("RECEPCIONISTA");
    }
  });
});

describe("captura do código antigo: RoleGuard", () => {
  it.each(roleGuard.map((c) => [c.caso, c]))("%s", (_n, c) => {
    const m = c.caso
      .replace(/^(teste\d+|extra): /, "")
      .match(/^(sem papel|[A-Z_0-9]+)(?:,| )\s*(?:\[([^\]]*)\])?/);
    const papel = m[1] === "sem papel" ? undefined : m[1];
    const permissoes = m[2] ? m[2].split(",").map((s) => s.trim()) : [];
    vi.mocked(OrgContextModule.useOrg).mockReturnValue({ papel, permissoes });
    const props = { ...c.props };
    if (props.fallback)
      props.fallback = React.createElement("span", null, c.texto);
    const { container } = render(
      React.createElement(
        RoleGuard,
        props,
        React.createElement("span", null, "FILHOS"),
      ),
    );
    expect(container.textContent.includes("FILHOS")).toBe(c.mostraFilhos);
    expect(container.textContent).toBe(c.texto);
  });
});
