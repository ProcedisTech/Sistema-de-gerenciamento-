import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MODELOS_TERMO } from "./modelosTermo.js";

const sha1 = (texto) => createHash("sha1").update(texto).digest("hex");

// Valores fixos do corpo do modelo no TermosManager original (lote 06).
const ESPERADO = {
  0: { caracteres: 613, sha1: "9a09d743269e83846d6a0b331e639d326d81d516" }, // LGPD
  1: { caracteres: 2516, sha1: "2d7eb57675411acf5a048ccead01633c7e4bc5ef" }, // Toxina
  2: { caracteres: 2456, sha1: "2c2106321c61e66ec5c3010a1d2978bad6d2fe86" }, // Preenchimento
  3: { caracteres: 654, sha1: "9a32da78df37238c2aceced376fda6f6837e2a2e" }, // Imagem
};

describe("modelosTermo: corpo dos 4 modelos igual ao original", () => {
  it("LGPD: contagem de caracteres e sha1 do corpo", () => {
    const corpo = MODELOS_TERMO[0].corpo;
    expect(typeof corpo).toBe("string");
    expect(corpo.length).toBe(ESPERADO[0].caracteres);
    expect(sha1(corpo)).toBe(ESPERADO[0].sha1);
  });

  it("Toxina: contagem de caracteres e sha1 do corpo", () => {
    const corpo = MODELOS_TERMO[1].corpo;
    expect(typeof corpo).toBe("string");
    expect(corpo.length).toBe(ESPERADO[1].caracteres);
    expect(sha1(corpo)).toBe(ESPERADO[1].sha1);
  });

  it("Preenchimento: contagem de caracteres e sha1 do corpo", () => {
    const corpo = MODELOS_TERMO[2].corpo;
    expect(typeof corpo).toBe("string");
    expect(corpo.length).toBe(ESPERADO[2].caracteres);
    expect(sha1(corpo)).toBe(ESPERADO[2].sha1);
  });

  it("Imagem: contagem de caracteres e sha1 do corpo", () => {
    const corpo = MODELOS_TERMO[3].corpo;
    expect(typeof corpo).toBe("string");
    expect(corpo.length).toBe(ESPERADO[3].caracteres);
    expect(sha1(corpo)).toBe(ESPERADO[3].sha1);
  });
});
