import {
  CONSULTA_PHOTO_MAX_SIDE_PX,
  CONSULTA_PHOTO_WEBP_QUALITY,
  MAX_CONCURRENT_IMAGE_CONVERSIONS,
  criarLimitadorConcorrencia,
  mapSettledComConcorrencia,
} from '../constants/fotosConsulta.js';

export { criarLimitadorConcorrencia, mapSettledComConcorrencia };

function nomeComExtensao(fileOrBlob, ext, defaultBase = 'foto-procedimento') {
  const rawName = typeof File !== 'undefined' && fileOrBlob instanceof File ? String(fileOrBlob.name || '').trim() : '';
  if (!rawName) return `${defaultBase}.${ext}`;
  const base = rawName.replace(/\.[^.]+$/, '') || defaultBase;
  return `${base}.${ext}`;
}

function toFallbackFile(fileOrBlob) {
  if (!fileOrBlob) return fileOrBlob;
  if (typeof File !== 'undefined' && fileOrBlob instanceof File) return fileOrBlob;
  return new File([fileOrBlob], 'foto.jpg', { type: fileOrBlob?.type || 'image/jpeg' });
}

function toCanvasBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

async function abrirImageBitmap(fileOrBlob) {
  try {
    return await createImageBitmap(fileOrBlob, { imageOrientation: 'from-image' });
  } catch {
    try {
      return await createImageBitmap(fileOrBlob);
    } catch {
      return null;
    }
  }
}

const limitarConversao = criarLimitadorConcorrencia(MAX_CONCURRENT_IMAGE_CONVERSIONS);

/**
 * Redimensiona pelo maior lado (`maxSide`), exporta em WebP quando o navegador suporta
 * (fallback para JPEG se WebP não for suportado ou se o Safari retornar PNG), evita
 * dupla compressão de WebPs leves e limita conversões simultâneas na RAM.
 * @param {Blob|File} fileOrBlob
 * @param {number} [quality=0.85]
 * @param {number} [maxSide=1920]
 * @returns {Promise<File>}
 */
export async function convertToWebP(
  fileOrBlob,
  quality = CONSULTA_PHOTO_WEBP_QUALITY,
  maxSide = CONSULTA_PHOTO_MAX_SIDE_PX,
) {
  if (!fileOrBlob || typeof createImageBitmap !== 'function') {
    return toFallbackFile(fileOrBlob);
  }

  return limitarConversao(async () => {
    const bmp = await abrirImageBitmap(fileOrBlob);
    if (!bmp) return toFallbackFile(fileOrBlob);

    try {
      const rawW = Number(bmp.width) || 1;
      const rawH = Number(bmp.height) || 1;
      const maxEdge = Math.max(rawW, rawH);

      if (
        String(fileOrBlob.type || '').toLowerCase() === 'image/webp' &&
        maxEdge <= maxSide &&
        (Number(fileOrBlob.size) || 0) <= 600 * 1024
      ) {
        return typeof File !== 'undefined' && fileOrBlob instanceof File
          ? fileOrBlob
          : new File([fileOrBlob], nomeComExtensao(fileOrBlob, 'webp'), { type: 'image/webp' });
      }

      const scale = maxEdge > maxSide ? maxSide / maxEdge : 1;
      const w = Math.max(1, Math.round(rawW * scale));
      const h = Math.max(1, Math.round(rawH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;

      try {
        const ctx = canvas.getContext('2d');
        if (!ctx) return toFallbackFile(fileOrBlob);

        ctx.drawImage(bmp, 0, 0, w, h);

        let blob = await toCanvasBlob(canvas, 'image/webp', quality);
        if (!blob || blob.size === 0 || blob.type !== 'image/webp') {
          blob = await toCanvasBlob(canvas, 'image/jpeg', 0.88);
        }
        if (!blob || blob.size === 0) {
          return toFallbackFile(fileOrBlob);
        }

        const isWebp = blob.type === 'image/webp';
        const ext = isWebp ? 'webp' : 'jpg';
        return new File([blob], nomeComExtensao(fileOrBlob, ext), { type: blob.type || 'image/jpeg' });
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    } finally {
      try {
        bmp.close?.();
      } catch {
        /* ignore */
      }
    }
  });
}
