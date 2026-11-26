const LIMITE_CONTINUACAO = 50;
const FATIA = 900;

export function tracoSeVazio(valor) {
  if (valor == null) return "—";
  const texto = String(valor).trim();
  return texto || "—";
}

export function tituloDaContinuacao(titulo) {
  const base = String(titulo || "").trim() || "Termo de Consentimento";
  return base.slice(0, LIMITE_CONTINUACAO);
}

export function rotuloDaPagina(indice, total) {
  return `Página ${indice} de ${total}`;
}

export function fatiar(texto) {
  const limpo = String(texto || "").trim();
  if (!limpo) return [""];
  const fatias = [];
  for (let cursor = 0; cursor < limpo.length; cursor += FATIA) {
    fatias.push(limpo.slice(cursor, cursor + FATIA));
  }
  return fatias;
}

export function unirComTraco(partes) {
  return partes.map((parte) => tracoSeVazio(parte)).join(" — ");
}

export function opcoesDeInstanteComHora() {
  const pares = [
    ["day", "2-digit"],
    ["month", "2-digit"],
    ["year", "numeric"],
    ["hour", "2-digit"],
    ["minute", "2-digit"],
  ];
  return Object.fromEntries(pares);
}
