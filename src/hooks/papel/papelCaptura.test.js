import { describe, it, expect } from "vitest";
import fixture from "./__fixtures__/tPapel.json";
import { papelDe } from "../usePapel";

// Fixture = saídas capturadas do código antigo (T-papel, 56 entradas; 7 delas reconstruídas pela descrição).
// Exceções decididas (D8): isRecepcionista não existe mais e o papel
// RECEPCIONISTA (entrada 12) vale o mesmo que papel desconhecido (entrada 27).
const NIVEIS = ["DONO", "NIVEL_5", "NIVEL_4", "NIVEL_3", "NIVEL_2", "NIVEL_1"];
const ETAPAS = [
  "anamnese",
  "avaliacao",
  "planejamento",
  "termos",
  "procedimento",
  "retorno",
  "retorno-avulso",
  "xxx",
];
const ENTRADA_RECEPCIONISTA = 12;
const ENTRADA_DESCONHECIDO = 27;

const capturadas = fixture.filter((e) => !e.reconstruida);
const reconstruidas = fixture.filter((e) => e.reconstruida);

let celulasConferidas = 0;

function conferir(linha) {
  const base =
    linha.n === ENTRADA_RECEPCIONISTA
      ? fixture[ENTRADA_DESCONHECIDO - 1].esperado
      : linha.esperado;
  const { isAtLeast, etapa, ...valores } = base;
  const h = papelDe(linha.entradaHook);

  expect("isRecepcionista" in h).toBe(false);
  for (const [chave, valor] of Object.entries(valores)) {
    expect(h[chave], chave).toBe(valor);
    celulasConferidas += 1;
  }
  for (const nivel of NIVEIS) {
    expect(h.isAtLeast(nivel), `isAtLeast(${nivel})`).toBe(isAtLeast[nivel]);
    celulasConferidas += 1;
  }
  for (const e of ETAPAS) {
    expect(h.getEstadoEtapaAtendimento(e), `etapa ${e}`).toBe(etapa[e]);
    celulasConferidas += 1;
  }
}

describe("papelDe contra a captura T-papel (entradas capturadas)", () => {
  it("o fixture tem as 56 entradas", () => {
    expect(fixture).toHaveLength(56);
    expect(fixture.map((e) => e.n)).toEqual(
      Array.from({ length: 56 }, (_, i) => i + 1),
    );
  });

  it.each(capturadas)("entrada $n: $entrada", conferir);

  it("conferiu as 49 entradas capturadas x 100 células", () => {
    expect(capturadas).toHaveLength(49);
    expect(celulasConferidas).toBe(49 * 100);
  });
});

describe("papelDe contra entradas reconstruídas pela descrição (não capturadas)", () => {
  it("são 7 entradas marcadas como reconstruídas", () => {
    expect(reconstruidas).toHaveLength(7);
  });

  it.each(reconstruidas)("entrada $n: $entrada", conferir);
});
