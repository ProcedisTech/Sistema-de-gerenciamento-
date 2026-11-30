// Auxiliares puros do AppRefactored (sem estado e sem react).
export function toLocalISODate(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function normalizeTermosList(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray(raw.content)) return raw.content;
  return [];
}

export function isTermoAtivoRow(row) {
  if (!row || typeof row !== "object") return false;
  if (row.ativo === false || row.active === false) return false;
  if (row.ativo === true || row.active === true) return true;
  const s = String(row.status || "").toUpperCase();
  if (s === "INATIVO" || s === "INACTIVE") return false;
  return true;
}

/** Mapeamento legado initialStep → consultaModule (compat. agenda / call sites antigos). */
export const LEGACY_STEP_TO_MODULE = {
  1: "anamnese",
  2: "avaliacao",
  3: "termos",
  4: "procedimento",
};
export const UUID_REGEX_PROC =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function revokeBlobUrlIfAny(url) {
  if (url == null || typeof url !== "string") return;
  if (!url.startsWith("blob:")) return;
  setTimeout(() => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }, 1000);
}
