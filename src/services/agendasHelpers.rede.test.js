import { describe, expect, it, vi } from "vitest";
import { executarComBypassDisp } from "./agendasHelpers";

function fora(extra = {}) {
  return Object.assign(new Error("FORA_DA_DISPONIBILIDADE: h"), {
    status: 409,
    body: { detail: "FORA_DA_DISPONIBILIDADE: h" },
    ...extra,
  });
}
const falha = (e) =>
  vi.fn(async () => {
    throw e;
  });

describe("executarComBypassDisp (rede)", () => {
  it("o 4o argumento tem valor padrao: a funcao declara 3 parametros", () => {
    expect(executarComBypassDisp.length).toBe(3);
  });

  it.each([false, null, 0])(
    "permissao %s lanca a frase sem perguntar",
    async (perm) => {
      const forcada = vi.fn();
      const confirmar = vi.fn();
      await expect(
        executarComBypassDisp(falha(fora()), forcada, confirmar, perm),
      ).rejects.toThrow("FORA_DA_DISPONIBILIDADE_SEM_PERMISSAO");
      expect(forcada).not.toHaveBeenCalled();
      expect(confirmar).not.toHaveBeenCalled();
    },
  );

  it.each([[undefined], [true], ["x"]])(
    "permissao %s confirma e refaz",
    async (perm) => {
      const forcada = vi.fn(async () => "F");
      const confirmar = vi.fn(async () => true);
      const normal = falha(fora());
      await expect(
        executarComBypassDisp(normal, forcada, confirmar, perm),
      ).resolves.toBe("F");
      expect(normal).toHaveBeenCalledTimes(1);
      expect(confirmar).toHaveBeenCalledTimes(1);
      expect(forcada).toHaveBeenCalledTimes(1);
    },
  );

  it("sem 4o argumento se comporta como permitido", async () => {
    await expect(
      executarComBypassDisp(
        falha(fora()),
        async () => "F",
        async () => true,
      ),
    ).resolves.toBe("F");
  });

  it("sucesso devolve o resultado sem chamar mais nada", async () => {
    const forcada = vi.fn();
    const confirmar = vi.fn();
    for (const perm of [true, false]) {
      await expect(
        executarComBypassDisp(async () => "N", forcada, confirmar, perm),
      ).resolves.toBe("N");
    }
    expect(forcada).not.toHaveBeenCalled();
    expect(confirmar).not.toHaveBeenCalled();
  });

  it("outro erro volta o mesmo objeto, sem perguntar", async () => {
    const outro = new Error("outro");
    const confirmar = vi.fn();
    await expect(
      executarComBypassDisp(falha(outro), vi.fn(), confirmar, true),
    ).rejects.toBe(outro);
    const c409 = Object.assign(new Error("conflito"), {
      status: 409,
      body: { detail: "x" },
    });
    await expect(
      executarComBypassDisp(falha(c409), vi.fn(), confirmar, true),
    ).rejects.toBe(c409);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it("valores lancados que nao sao erro tambem sobem como estao", async () => {
    await expect(
      executarComBypassDisp(falha("texto"), vi.fn(), vi.fn(), true),
    ).rejects.toBe("texto");
    await expect(
      executarComBypassDisp(falha(null), vi.fn(), vi.fn(), true),
    ).rejects.toBeNull();
  });

  it("cancelar (falso ou 0) devolve nulo; texto conta como confirmacao", async () => {
    for (const resp of [false, 0]) {
      const forcada = vi.fn();
      await expect(
        executarComBypassDisp(falha(fora()), forcada, async () => resp, true),
      ).resolves.toBeNull();
      expect(forcada).not.toHaveBeenCalled();
    }
    await expect(
      executarComBypassDisp(
        falha(fora()),
        async () => "F",
        async () => "sim",
        true,
      ),
    ).resolves.toBe("F");
  });

  it("erro na confirmacao ou na chamada forcada sobe; forcada sem retorno da undefined", async () => {
    const forcada = vi.fn();
    await expect(
      executarComBypassDisp(
        falha(fora()),
        forcada,
        falha(new Error("cf")),
        true,
      ),
    ).rejects.toThrow("cf");
    expect(forcada).not.toHaveBeenCalled();
    await expect(
      executarComBypassDisp(
        falha(fora()),
        falha(new Error("ff")),
        async () => true,
        true,
      ),
    ).rejects.toThrow("ff");
    await expect(
      executarComBypassDisp(
        falha(fora()),
        async () => undefined,
        async () => true,
        true,
      ),
    ).resolves.toBeUndefined();
  });

  it("reconhece o aviso na mensagem ou na lista de erros do corpo", async () => {
    const naMensagem = new Error("x fora_da_disponibilidade y");
    const naLista = Object.assign(new Error("m"), {
      body: { errors: [{ defaultMessage: "FORA_DA_DISPONIBILIDADE" }] },
    });
    for (const e of [naMensagem, naLista]) {
      await expect(
        executarComBypassDisp(
          falha(e),
          async () => "F",
          async () => true,
          true,
        ),
      ).resolves.toBe("F");
    }
  });
});
