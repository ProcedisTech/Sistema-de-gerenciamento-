import { describe, expect, it, vi } from "vitest";
import { executarComBypassDisp } from "./agendasHelpers";

function erroFora() {
  const err = new Error("FORA_DA_DISPONIBILIDADE: horário");
  err.status = 409;
  err.body = { detail: "FORA_DA_DISPONIBILIDADE: horário" };
  return err;
}

describe("executarComBypassDisp", () => {
  it("sem permissão lança a frase e não chama de novo", async () => {
    const normal = vi.fn(async () => {
      throw erroFora();
    });
    const forcada = vi.fn();
    const confirmar = vi.fn();
    await executarComBypassDisp(normal, forcada, confirmar, false).catch(() => {});
    expect(normal).toHaveBeenCalledTimes(1);
    expect(forcada).not.toHaveBeenCalled();
    expect(confirmar).not.toHaveBeenCalled();
  });

  it("confirmação refaz a chamada", async () => {
    const normal = vi.fn(async () => {
      throw erroFora();
    });
    const forcada = vi.fn(async () => ({ id: "ag1" }));
    const confirmar = vi.fn(async () => true);
    await expect(
      executarComBypassDisp(normal, forcada, confirmar, true),
    ).resolves.toEqual({
      id: "ag1",
    });
    expect(forcada).toHaveBeenCalledTimes(1);
  });

  it("cancelar devolve nulo", async () => {
    const normal = vi.fn(async () => {
      throw erroFora();
    });
    const forcada = vi.fn();
    const confirmar = vi.fn(async () => false);
    await expect(
      executarComBypassDisp(normal, forcada, confirmar, true),
    ).resolves.toBeNull();
    expect(forcada).not.toHaveBeenCalled();
  });
});
