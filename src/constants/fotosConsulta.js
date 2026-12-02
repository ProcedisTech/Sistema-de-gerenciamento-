export const CONSULTA_PHOTO_MAX = 100;
export const CONSULTA_PHOTO_WARNING_RATIO = 0.8;
export const CONSULTA_PHOTO_MAX_SIDE_PX = 1920;
export const CONSULTA_PHOTO_WEBP_QUALITY = 0.85;
export const MAX_CONCURRENT_IMAGE_CONVERSIONS = 2;
export const MAX_CONCURRENT_PHOTO_UPLOADS = 3;

const IMAGE_EXTENSION_RE = /\.(jpe?g|png|webp|heic|heif)$/i;

/**
 * Identifica arquivos de imagem por MIME type ou extensão fallback quando `file.type` vem vazio.
 * @param {unknown} file
 * @returns {boolean}
 */
export function isImageFile(file) {
  if (!file || typeof file !== 'object') return false;
  const type = String(file.type || '').trim().toLowerCase();
  if (type.startsWith('image/')) return true;
  if (type === '') {
    return IMAGE_EXTENSION_RE.test(String(file.name || '').trim());
  }
  return false;
}

/**
 * Formata o contador de fotos da consulta de forma limpa abaixo de 80% do teto
 * e com destaque (`count/max`) a partir de 80%.
 * @param {number} count
 * @param {number} [max=CONSULTA_PHOTO_MAX]
 */
export function formatarContadorFotosConsulta(count, max = CONSULTA_PHOTO_MAX) {
  const n = Math.max(0, Number(count) || 0);
  const safeMax = Number(max) > 0 ? Number(max) : CONSULTA_PHOTO_MAX;
  const limiar = Math.ceil(safeMax * CONSULTA_PHOTO_WARNING_RATIO);
  if (n >= limiar) {
    return {
      texto: `${n}/${safeMax}`,
      pertoDoLimite: true,
      noLimite: n >= safeMax,
    };
  }
  return {
    texto: `${n} ${n === 1 ? 'foto' : 'fotos'}`,
    pertoDoLimite: false,
    noLimite: false,
  };
}

/**
 * Semáforo assíncrono que limita quantas operações rodam ao mesmo tempo.
 * Libera a vaga em `finally` para nunca travar a fila em caso de exceção.
 * @param {number} [limit=2]
 */
export function criarLimitadorConcorrencia(limit = 2) {
  const max = Math.max(1, Math.floor(Number(limit) || 1));
  let ativos = 0;
  const fila = [];

  return async function executar(fn) {
    if (ativos >= max) {
      await new Promise((resolve) => fila.push(resolve));
    }
    ativos += 1;
    try {
      return await fn();
    } finally {
      ativos -= 1;
      const proximo = fila.shift();
      if (proximo) proximo();
    }
  };
}

/**
 * Executa `fn(item, idx)` com concorrência máxima controlada, preservando a ordem exata por índice
 * e devolvendo `PromiseSettledResult[]` (drop-in seguro para `Promise.allSettled`).
 * @template T, R
 * @param {T[]} items
 * @param {number} limit
 * @param {(item: T, index: number) => Promise<R>} fn
 * @returns {Promise<Array<PromiseSettledResult<R>>>}
 */
export async function mapSettledComConcorrencia(items, limit, fn) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const results = new Array(items.length);
  const limitar = criarLimitadorConcorrencia(limit);

  await Promise.all(
    items.map((item, idx) =>
      limitar(async () => {
        try {
          const value = await fn(item, idx);
          results[idx] = { status: 'fulfilled', value };
        } catch (reason) {
          results[idx] = { status: 'rejected', reason };
        }
      }),
    ),
  );

  return results;
}
