import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ id: "", set: null, get: null }));
vi.mock("../services/api", () => {
  api.set = vi.fn((v) => {
    api.id = v;
  });
  api.get = vi.fn(() => api.id);
  return { getOrgId: api.get, setOrgId: api.set };
});
const probe = vi.hoisted(() => ({ inv: null }));
vi.mock("../utils/authMeProbe", () => {
  probe.inv = vi.fn();
  return { invalidateAuthMeCache: probe.inv };
});

import { OrgProvider, useOrg } from "./OrgContext";

const K_ORG = "procedi_org_id";
const K_SLUG = "procedi_org_slug";
const K_PAPEL = "procedi_papel";
const K_VINCULO = "procedi_role_user_id_v2";
const NOMES = [
  "apareceNaAgenda",
  "clearOrgSession",
  "contextStatus",
  "contextoNonce",
  "fusoHorario",
  "orgId",
  "orgSlug",
  "papel",
  "perfilNome",
  "permissoes",
  "recarregarContextoOrg",
  "roleNome",
  "roleUserId",
  "setApareceNaAgenda",
  "setContextStatus",
  "setFusoHorario",
  "setOrgId",
  "setPapel",
  "setPerfilNome",
  "setPermissoes",
  "setRoleNome",
  "setRoleUserId",
];
const ZERO = {
  orgId: "",
  orgSlug: "",
  papel: null,
  roleUserId: "",
  roleNome: "",
  perfilNome: "",
  permissoes: [],
  apareceNaAgenda: null,
  fusoHorario: null,
  contextStatus: "idle",
  contextoNonce: 0,
};
// ids no formato de UUID: o original ignora id fora desse formato.
const P1 = "00000000-0000-4000-8000-0000000000a1";
const O1 = "00000000-0000-4000-8000-0000000000b1";
const O2 = "00000000-0000-4000-8000-0000000000b2";
const O3 = "00000000-0000-4000-8000-0000000000b3";
const ZZ = "00000000-0000-4000-8000-0000000000c1";
const SEM_CHAVES = {
  [K_ORG]: null,
  [K_SLUG]: null,
  [K_PAPEL]: null,
  [K_VINCULO]: null,
};

const montar = () => {
  const h = renderHook(() => useOrg(), { wrapper: OrgProvider });
  return {
    get c() {
      return h.result.current;
    },
    rerender: h.rerender,
    unmount: h.unmount,
  };
};
// So os campos de ZERO entram na prova de "dados"; defaultOrgId e altOrgId tem teste proprio abaixo.
const nomes = (v) =>
  Object.keys(v)
    .filter((k) => NOMES.includes(k))
    .sort();
const dados = (v) =>
  Object.fromEntries(Object.keys(ZERO).map((k) => [k, v[k]]));
const guarda = () =>
  Object.fromEntries(
    [K_ORG, K_SLUG, K_PAPEL, K_VINCULO].map((k) => [
      k,
      localStorage.getItem(k),
    ]),
  );
// repetidos seguidos contam uma vez: so a ordem dos valores pedidos ao cliente importa.
const pedidos = () =>
  api.set.mock.calls
    .map((c) => c[0])
    .filter((v, i, a) => i === 0 || v !== a[i - 1]);
const agir = (fn) => act(fn);
const TUDO = (c) => {
  c.setPapel("DONO");
  c.setRoleUserId("u1");
  c.setRoleNome("rn");
  c.setPerfilNome("pn");
  c.setPermissoes(["A"]);
  c.setApareceNaAgenda(true);
  c.setFusoHorario("America/Rio_Branco");
  c.setContextStatus("ready");
};

beforeEach(() => {
  localStorage.clear();
  api.id = "";
  api.set.mockClear();
  api.get.mockClear();
  probe.inv.mockClear();
});

describe("OrgContext (rede cs, caixa-preta)", () => {
  it("valor inicial vazio: campos, chaves e pedido ao servidor", () => {
    const r = montar();
    expect(nomes(r.c)).toEqual(NOMES);
    expect(dados(r.c)).toEqual(ZERO);
    expect(guarda()).toEqual(SEM_CHAVES);
    expect(pedidos()).toEqual([""]);
    expect(probe.inv).not.toHaveBeenCalled();
  });

  it("valor inicial: o id da org vem do armazenamento e as chaves ficam como estavam", () => {
    localStorage.setItem(K_ORG, P1);
    localStorage.setItem(K_SLUG, "ps");
    localStorage.setItem(K_PAPEL, "ADM");
    localStorage.setItem(K_VINCULO, "vv");
    const r = montar();
    expect(dados(r.c)).toMatchObject({ orgId: P1, contextStatus: "idle" });
    expect(guarda()).toEqual({
      [K_ORG]: P1,
      [K_SLUG]: "ps",
      [K_PAPEL]: "ADM",
      [K_VINCULO]: "vv",
    });
    expect(pedidos()).toEqual([P1]);
  });

  it("setOrgId novo grava, avisa o cliente, invalida o cache e entra em loading", () => {
    const r = montar();
    agir(() => r.c.setOrgId(O1, "s1"));
    expect(dados(r.c)).toEqual({
      ...ZERO,
      orgId: O1,
      orgSlug: "s1",
      contextStatus: "loading",
    });
    expect(guarda()).toEqual({ ...SEM_CHAVES, [K_ORG]: O1, [K_SLUG]: "s1" });
    expect(pedidos()).toEqual(["", O1]);
    expect(probe.inv).toHaveBeenCalledTimes(1);
  });

  it("setters simples gravam so o que tem chave", () => {
    const r = montar();
    agir(() => r.c.setOrgId(O1, "s1"));
    agir(() => TUDO(r.c));
    expect(dados(r.c)).toEqual({
      ...ZERO,
      orgId: O1,
      orgSlug: "s1",
      papel: "DONO",
      roleUserId: "u1",
      roleNome: "rn",
      perfilNome: "pn",
      permissoes: ["A"],
      apareceNaAgenda: true,
      fusoHorario: "America/Rio_Branco",
      contextStatus: "ready",
    });
    expect(guarda()).toEqual({
      [K_ORG]: O1,
      [K_SLUG]: "s1",
      [K_PAPEL]: "DONO",
      [K_VINCULO]: "u1",
    });
    expect(probe.inv).toHaveBeenCalledTimes(1);
  });

  it("setOrgId igual nao zera a autorizacao nem invalida, mas repete o pedido", () => {
    const r = montar();
    agir(() => r.c.setOrgId(O1, "s1"));
    agir(() => TUDO(r.c));
    agir(() => r.c.setOrgId(O1));
    expect(dados(r.c)).toMatchObject({
      orgId: O1,
      orgSlug: "s1",
      papel: "DONO",
      roleNome: "rn",
      contextStatus: "ready",
    });
    expect(pedidos()).toEqual(["", O1]);
    expect(probe.inv).toHaveBeenCalledTimes(1);
  });

  it("setOrgId outro zera a autorizacao na tela, deixa papel e vinculo guardados; slug so muda se vier", () => {
    const r = montar();
    agir(() => r.c.setOrgId(O1, "s1"));
    agir(() => TUDO(r.c));
    agir(() => r.c.setOrgId(O2));
    expect(dados(r.c)).toEqual({
      ...ZERO,
      orgId: O2,
      orgSlug: "s1",
      contextStatus: "loading",
    });
    expect(guarda()).toMatchObject({
      [K_ORG]: O2,
      [K_PAPEL]: "DONO",
      [K_VINCULO]: "u1",
    });
    expect(pedidos()).toEqual(["", O1, O2]);
    expect(probe.inv).toHaveBeenCalledTimes(2);
    agir(() => r.c.setOrgId(O2, ""));
    expect(pedidos()).toEqual(["", O1, O2]);
    expect(probe.inv).toHaveBeenCalledTimes(2);
  });

  it("setOrgId vazio ou indefinido, vindo de vazio, nada muda", () => {
    const r = montar();
    agir(() => r.c.setOrgId(""));
    agir(() => r.c.setOrgId(undefined, undefined));
    expect(dados(r.c)).toEqual(ZERO);
    expect(guarda()).toEqual(SEM_CHAVES);
  });

  it("recarregarContextoOrg soma o nonce, invalida o cache e mexe em mais nada", () => {
    const r = montar();
    agir(() => r.c.setOrgId(O2, "s2"));
    agir(() => r.c.setContextStatus("ready"));
    agir(() => r.c.recarregarContextoOrg());
    expect(dados(r.c)).toEqual({
      ...ZERO,
      orgId: O2,
      orgSlug: "s2",
      contextStatus: "ready",
      contextoNonce: 1,
    });
    expect(probe.inv).toHaveBeenCalledTimes(2);
    agir(() => r.c.recarregarContextoOrg());
    expect(r.c.contextoNonce).toBe(2);
  });

  it("setPapel e setRoleUserId com null, indefinido ou vazio tiram a chave", () => {
    const r = montar();
    agir(() => {
      r.c.setPapel("DONO");
      r.c.setRoleUserId("u1");
    });
    expect(guarda()).toEqual({
      ...SEM_CHAVES,
      [K_PAPEL]: "DONO",
      [K_VINCULO]: "u1",
    });
    agir(() => {
      r.c.setPapel(null);
      r.c.setRoleUserId(null);
    });
    expect(guarda()).toEqual(SEM_CHAVES);
    expect(r.c.papel).toBeNull();
    expect(r.c.roleUserId).toBe("");
    agir(() => {
      r.c.setPapel("X");
      r.c.setRoleUserId("y");
    });
    agir(() => {
      r.c.setPapel(undefined);
      r.c.setRoleUserId("");
    });
    expect(guarda()).toEqual(SEM_CHAVES);
    expect(r.c.papel == null).toBe(true);
  });

  it("clearOrgSession apaga as quatro chaves, zera tudo, volta a idle e avisa o cliente", () => {
    const r = montar();
    agir(() => r.c.setOrgId(O3, "s3"));
    agir(() => TUDO(r.c));
    agir(() => r.c.recarregarContextoOrg());
    agir(() => r.c.clearOrgSession());
    expect(dados(r.c)).toEqual({ ...ZERO, contextoNonce: 1 });
    expect(guarda()).toEqual(SEM_CHAVES);
    expect(pedidos()).toEqual(["", O3, ""]);
    expect(probe.inv).toHaveBeenCalledTimes(3);
  });

  it("sem Provider, useOrg devolve o valor vazio com fuso padrao e setters que nao fazem nada", () => {
    const h = renderHook(() => useOrg());
    expect(nomes(h.result.current)).toEqual(NOMES);
    expect(dados(h.result.current)).toEqual({
      ...ZERO,
      fusoHorario: "America/Sao_Paulo",
    });
    const fns = Object.entries(h.result.current).filter(
      ([, x]) => typeof x === "function",
    );
    expect(fns).toHaveLength(11);
    for (const [, f] of fns) expect(f()).toBeUndefined();
  });

  it("armazenamento recusando leitura e gravacao nao derruba o provider", () => {
    const espioes = ["getItem", "setItem", "removeItem"].map((m) =>
      vi.spyOn(Storage.prototype, m).mockImplementation(() => {
        throw new Error("recusado");
      }),
    );
    try {
      const r = montar();
      expect(dados(r.c)).toEqual(ZERO);
      expect(r.c.papel).toBeNull();
      agir(() => r.c.setOrgId(O1, "w"));
      agir(() => r.c.setPapel("P"));
      agir(() => r.c.setRoleUserId("v"));
      expect(dados(r.c)).toMatchObject({ papel: "P", roleUserId: "v" });
      agir(() => r.c.clearOrgSession());
      expect(dados(r.c)).toEqual(ZERO);
    } finally {
      espioes.forEach((e) => e.mockRestore());
    }
  });

  it("o valor e os setters sao estaveis entre renders", () => {
    const r = montar();
    const a = r.c;
    r.rerender();
    expect(r.c).toBe(a);
    agir(() => r.c.setRoleNome("n"));
    expect(r.c).not.toBe(a);
    for (const k of [
      "setOrgId",
      "setPapel",
      "setRoleUserId",
      "clearOrgSession",
      "recarregarContextoOrg",
      "setRoleNome",
    ])
      expect(r.c[k]).toBe(a[k]);
  });
});

// Casos gravados rodando o original (originais/lote-03): E2, igual por fora.
describe("OrgContext (rede cs, E2: comportamento do original)", () => {
  it("ao montar le so a org do armazenamento; slug, papel e vinculo nao", () => {
    localStorage.setItem(K_ORG, P1);
    localStorage.setItem(K_SLUG, "ps");
    localStorage.setItem(K_PAPEL, "ADM");
    localStorage.setItem(K_VINCULO, "vv");
    const r = montar();
    expect(dados(r.c)).toEqual({ ...ZERO, orgId: P1 });
    expect(pedidos()).toEqual([P1]);
    expect(api.set).toHaveBeenCalledTimes(2);
  });

  it("org guardada fora do formato de UUID (ou com espaco) nao vale; o cliente recebe vazio", () => {
    for (const ruim of ["abc", ` ${O1} `]) {
      localStorage.setItem(K_ORG, ruim);
      api.set.mockClear();
      expect(montar().c.orgId).toBe("");
      expect(pedidos()).toEqual([""]);
    }
    localStorage.setItem(
      K_ORG,
      "00000000-0000-4000-8000-0000000000B3".toUpperCase(),
    );
    expect(montar().c.orgId).toBe("00000000-0000-4000-8000-0000000000B3");
  });

  it("sem org guardada o cliente recebe vazio, nao o id que ele ja tinha", () => {
    api.id = ZZ;
    montar();
    expect(pedidos()).toEqual([""]);
    expect(api.get).not.toHaveBeenCalled();
  });

  it("setPapel indefinido fica indefinido; vazio some da chave; papel guardado vazio vira null", () => {
    localStorage.setItem(K_PAPEL, "");
    const r = montar();
    expect(r.c.papel).toBeNull();
    agir(() => r.c.setPapel("X"));
    agir(() => r.c.setPapel(undefined));
    expect(r.c.papel).toBeUndefined();
    agir(() => r.c.setPapel(""));
    expect(r.c.papel).toBe("");
    expect(localStorage.getItem(K_PAPEL)).toBeNull();
  });

  it("troca de org sem slug novo apaga a chave do slug e mantem o slug no estado", () => {
    const r = montar();
    agir(() => r.c.setOrgId(O1, "s1"));
    agir(() => r.c.setOrgId(O2));
    expect(localStorage.getItem(K_SLUG)).toBeNull();
    expect(r.c.orgSlug).toBe("s1");
    agir(() => r.c.setOrgId(O3, ""));
    expect(r.c.orgSlug).toBe("s1");
  });

  it("slug vazio na mesma org e ignorado", () => {
    const r = montar();
    agir(() => r.c.setOrgId(O1, "s1"));
    agir(() => r.c.setOrgId(O1, ""));
    agir(() => r.c.setOrgId(O1, null));
    expect(r.c.orgSlug).toBe("s1");
    expect(localStorage.getItem(K_SLUG)).toBe("s1");
    agir(() => r.c.setOrgId(O1, "s2"));
    expect(r.c.orgSlug).toBe("s2");
  });

  it("cada troca de org avisa o cliente 3 vezes; a mesma org nao avisa", () => {
    const r = montar();
    api.set.mockClear();
    agir(() => r.c.setOrgId(O1, "s1"));
    expect(api.set.mock.calls.map((c) => c[0])).toEqual([O1, O1, O1]);
    agir(() => r.c.setOrgId(O1, "s2"));
    expect(api.set).toHaveBeenCalledTimes(3);
  });

  it("id fora do formato, vazio, indefinido ou numero esvazia a org e invalida o cache a cada chamada", () => {
    const r = montar();
    agir(() => r.c.setOrgId(O1, "s1"));
    agir(() => r.c.setPapel("P"));
    agir(() => r.c.setRoleUserId("rr"));
    api.set.mockClear();
    probe.inv.mockClear();
    for (const ruim of ["o1", "", undefined, 5]) {
      agir(() => r.c.setOrgId(ruim, "s9"));
      expect(dados(r.c)).toEqual(ZERO);
    }
    expect(probe.inv).toHaveBeenCalledTimes(4);
    // 3 avisos na primeira (havia org), 2 nas seguintes
    expect(api.set).toHaveBeenCalledTimes(3 + 2 + 2 + 2);
    expect(guarda()).toEqual({
      ...SEM_CHAVES,
      [K_PAPEL]: "P",
      [K_VINCULO]: "rr",
    });
  });

  it("aceita id em maiusculas e com espacos nas pontas (grava aparado)", () => {
    const r = montar();
    agir(() => r.c.setOrgId(` ${O1} `, "s"));
    expect(r.c.orgId).toBe(O1);
    expect(localStorage.getItem(K_ORG)).toBe(O1);
    const MAI = "ABCDEF00-0000-4000-8000-0000000000B3";
    agir(() => r.c.setOrgId(MAI));
    expect(r.c.orgId).toBe(MAI);
  });

  it("com armazenamento recusado a org valida entra; a fora do formato nao", () => {
    const espioes = ["getItem", "setItem", "removeItem"].map((m) =>
      vi.spyOn(Storage.prototype, m).mockImplementation(() => {
        throw new Error("recusado");
      }),
    );
    try {
      const r = montar();
      agir(() => r.c.setOrgId("q", "w"));
      expect(dados(r.c)).toEqual(ZERO);
      agir(() => r.c.setOrgId(O1, "w"));
      expect(dados(r.c)).toMatchObject({
        orgId: O1,
        orgSlug: "w",
        contextStatus: "loading",
      });
    } finally {
      espioes.forEach((e) => e.mockRestore());
    }
  });

  it("o valor expoe defaultOrgId vazio e altOrgId nulo, com e sem Provider", () => {
    expect(montar().c).toMatchObject({ defaultOrgId: "", altOrgId: null });
    const h = renderHook(() => useOrg());
    expect(h.result.current).toMatchObject({
      defaultOrgId: "",
      altOrgId: null,
    });
  });

  it("sem Provider: orgId vem do cliente, setOrgId repassa o id e os outros setters nao tocam o cliente", () => {
    api.id = ZZ;
    const h = renderHook(() => useOrg());
    expect(h.result.current.orgId).toBe(ZZ);
    h.result.current.setOrgId("X1", "X2");
    expect(api.set.mock.calls).toEqual([["X1"]]);
    api.set.mockClear();
    h.result.current.setOrgId();
    expect(api.set.mock.calls).toEqual([[undefined]]);
    api.set.mockClear();
    for (const [k, f] of Object.entries(h.result.current))
      if (typeof f === "function" && k !== "setOrgId") f();
    expect(api.set).not.toHaveBeenCalled();
  });

  it("sem Provider, com cliente sem getOrgId (mock parcial): nao quebra e orgId fica indefinido", async () => {
    vi.resetModules();
    vi.doMock("../services/api", () => ({ setOrgId: vi.fn() }));
    vi.doMock("../utils/authMeProbe", () => ({
      invalidateAuthMeCache: vi.fn(),
    }));
    const M = await import("./OrgContext");
    const h = renderHook(() => M.useOrg());
    expect(h.result.current.orgId).toBeUndefined();
    expect(h.result.current.papel).toBeNull();
    const c = renderHook(() => M.useOrg(), { wrapper: M.OrgProvider });
    expect(c.result.current.orgId).toBe("");
    vi.doUnmock("../services/api");
    vi.doUnmock("../utils/authMeProbe");
    vi.resetModules();
  });
});
