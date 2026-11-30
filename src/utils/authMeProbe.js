import { resolveApiUrl } from '../config/apiEnv.js';
import { authHeadersForFetch, getOrgId } from '../services/api.js';

const AUTH_ME_PATH = '/api/auth/me';
const TTL_MS = 5000;

/** @typedef {{ status: number, payload: object | null, ok: boolean }} AuthMeSnapshot */

// Um único espaço de cache, valendo para uma organização por vez (chave = org do momento).
const cache = {
  /** @type {string | null} */
  chave: null,
  /** @type {Promise<AuthMeSnapshot> | null} */
  inFlight: null,
  /** @type {number} */
  expiresAt: 0,
  /** @type {AuthMeSnapshot | null} */
  snapshot: null,
};

export function invalidateAuthMeCache() {
  cache.chave = null;
  cache.inFlight = null;
  cache.expiresAt = 0;
  cache.snapshot = null;
}

async function buscar(url, headers) {
  const res = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
    headers,
  });
  const payload = res.ok ? await res.json().catch(() => ({})) : null;
  return { status: res.status, payload, ok: res.ok };
}

/**
 * Um único GET /api/auth/me por janela de TTL — BackendGate + useAuthState + StrictMode
 * compartilham o mesmo resultado (menos 401 repetidos no console quando não há sessão).
 *
 * 401 aqui = sem cookie jwt (não logado ou sessão expirada). O DevTools pode mostrar
 * "ERR_ABORTED" junto em alguns casos; o ping do BackendGate ainda considera a API "online".
 * Se você está logado e vê 401 em /auth/me e em /api/v1/*, confira VITE_API_BASE_URL vazio em dev (proxy :5173).
 */
export async function fetchAuthMeSnapshot() {
  const headers = authHeadersForFetch({ needsOrg: false });
  const chave = String(getOrgId());
  const mesmaOrg = cache.chave === chave;

  if (mesmaOrg && cache.snapshot && Date.now() < cache.expiresAt) {
    return cache.snapshot;
  }
  if (mesmaOrg && cache.inFlight) {
    return cache.inFlight;
  }

  const url = resolveApiUrl(AUTH_ME_PATH);
  cache.chave = chave;
  const voo = buscar(url, headers)
    .then((data) => {
      // só guarda se a org não mudou nem o cache foi invalidado durante o pedido
      if (cache.chave === chave) {
        cache.snapshot = data;
        cache.expiresAt = Date.now() + TTL_MS;
      }
      return data;
    })
    .finally(() => {
      cache.inFlight = null;
    });
  cache.inFlight = voo;
  return voo;
}
