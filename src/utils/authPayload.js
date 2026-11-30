/**
 * JWT no JSON (LoginResponseDTO / MeResponseDTO) — Jackson serializa como accessToken (camelCase).
 * Raiz ou dentro de `user`; pode ser null no /me se não houver roleUserId no JWT.
 */
const ACCESS_TOKEN_JSON_KEYS = ['accessToken'];

function pickAccessTokenFromObject(o) {
  if (!o || typeof o !== 'object') return null;
  for (const k of ACCESS_TOKEN_JSON_KEYS) {
    const t = o[k];
    if (typeof t === 'string' && t.trim()) return t.trim();
  }
  return null;
}

export function extractAccessTokenFromAuthResponse(data) {
  if (!data || typeof data !== 'object') return null;
  return pickAccessTokenFromObject(data) || pickAccessTokenFromObject(data.user);
}

/**
 * Extrai UUID da organização devolvido pelo Spring após login, register ou GET /api/auth/me.
 * O backend pode enviar no objeto raiz ou dentro de `user` (alinhar um dos nomes abaixo).
 */
export function extractOrganizacaoIdFromAuthResponse(data) {
  if (!data || typeof data !== 'object') return null;
  const candidates = [
    data.organizacaoSaudeId,
    data.organizationId,
    data.orgId,
    data.organizacaoId,
  ];
  for (const c of candidates) {
    if (c && /^[0-9a-f-]{36}$/i.test(String(c))) return String(c).trim();
  }
  const u = data.user;
  if (u && typeof u === 'object') {
    const inner = [
      u.organizacaoSaudeId,
      u.organizationId,
      u.orgId,
      u.organizacaoId,
    ];
    for (const c of inner) {
      if (c && /^[0-9a-f-]{36}$/i.test(String(c))) return String(c).trim();
    }
  }
  return null;
}
// Aliases legados e níveis antigos convergem para os níveis; o resto segue em maiúsculas.
// Map (não objeto) para que papéis como "constructor" não casem com o protótipo.
const PAPEL_PARA_NIVEL = new Map([
  ["NIVEL_5", "NIVEL_5"],
  ["ADMINISTRADOR", "NIVEL_5"],
  ["ADMIN", "NIVEL_5"],
  ["NIVEL_4", "NIVEL_4"],
  ["NIVEL_3", "NIVEL_3"],
  ["PROFISSIONAL", "NIVEL_3"],
  ["NIVEL_2", "NIVEL_2"],
  ["NIVEL_1", "NIVEL_1"],
]);
// RECEPCIONISTA não é mais nível: vira papel sem peso, como qualquer desconhecido.
export function resolverPapel(nome) {
  if (!nome) return null;
  const chave = String(nome).trim().toUpperCase();
  return PAPEL_PARA_NIVEL.has(chave) ? PAPEL_PARA_NIVEL.get(chave) : chave;
}
