const LIMITE_CONTINUACAO = 50;
const FATIA = 900;

export const A4_LARGURA = 210;
export const A4_ALTURA = 297;
export const MARGEM_X = 16;
export const MARGEM_TOPO = 16;
export const MARGEM_RODAPE = 18;
export const LARGURA_CONTEUDO = 178;

export const PALETA_PDF = {
  inkPrimary: [15, 23, 42],
  inkBody: [30, 41, 59],
  inkMuted: [100, 116, 139],
  inkSubtle: [148, 163, 184],
  ruleDark: [30, 41, 59],
  ruleMid: [203, 213, 225],
  ruleLight: [226, 232, 240],
  surfaceHeader: [248, 250, 252],
  surfaceZebra: [250, 252, 254],
  brand: [13, 148, 136],
  brandText: [15, 118, 110],
  alertAccent: [180, 83, 9],
  alertBg: [255, 251, 235],
  danger: [185, 28, 28],
  dangerBorder: [252, 165, 165],
  dangerBg: [254, 242, 242],
};

/** Desenha emblema geométrico minimalista da clínica (~6.5mm × 9.5mm). */
export function desenharMarcaClinica(doc, x, y) {
  const cx = x + 3.2;
  doc.setDrawColor?.(...PALETA_PDF.inkPrimary);
  doc.setLineWidth?.(0.65);
  doc.circle?.(cx, y + 2.6, 2.0, 'S');
  doc.setDrawColor?.(...PALETA_PDF.brand);
  doc.setLineWidth?.(0.65);
  doc.circle?.(cx, y + 6.4, 2.0, 'S');
  doc.setFillColor?.(...PALETA_PDF.inkPrimary);
  doc.circle?.(cx, y + 2.6, 0.7, 'F');
}

const ENTIDADES_HTML = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  agrave: 'à',
  aacute: 'á',
  acirc: 'â',
  atilde: 'ã',
  eacute: 'é',
  ecirc: 'ê',
  iacute: 'í',
  oacute: 'ó',
  ocirc: 'ô',
  otilde: 'õ',
  uacute: 'ú',
  uuml: 'ü',
  ccedil: 'ç',
  Agrave: 'À',
  Aacute: 'Á',
  Acirc: 'Â',
  Atilde: 'Ã',
  Eacute: 'É',
  Ecirc: 'Ê',
  Iacute: 'Í',
  Oacute: 'Ó',
  Ocirc: 'Ô',
  Otilde: 'Õ',
  Uacute: 'Ú',
  Uuml: 'Ü',
  Ccedil: 'Ç',
  ordm: 'º',
  ordf: 'ª',
  ndash: '–',
  mdash: '—',
  bull: '•',
  middot: '·',
};

const DATA_URL_RASTER_RE = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i;
const URL_EXTERNA_OU_BLOB_RE = /^(?:https?:\/\/|blob:)/i;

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

/**
 * Preserva acentuação e pontuação WinAnsi (`—`, `–`, `·`, `•`, `º`, `ª`),
 * convertendo glifos fora da fonte padrão do jsPDF (`helvetica`) em ASCII seguro.
 */
export function sanitizarTextoPdf(entrada) {
  if (entrada == null) return '';
  return String(entrada)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u2190-\u21FF\u2794-\u27BF]/g, ' -> ')
    .replace(/✓/g, '[OK]')
    .replace(/⚠/g, '[!]')
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]?/g, '')
    .replace(/[\uDC00-\uDFFF]/g, '');
}

function decodificarEntidadesHtml(texto) {
  return String(texto)
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(/&([a-zA-Z]+);/g, (m, nome) => ENTIDADES_HTML[nome] ?? m);
}

/** Converte HTML do termo em array de parágrafos legíveis preservando quebras e listas. */
export function htmlParaParagrafos(html) {
  const bruto = String(html || '');
  if (!bruto.trim()) return [''];
  const comQuebras = bruto
    .replace(/<li\b[^>]*>/gi, '\n• ')
    .replace(/<(?:\/p|\/div|\/li|\/h[1-6]|\/tr|br\s*\/?)>/gi, '\n')
    .replace(/<[^>]*>/g, ' ');
  const decodificado = decodificarEntidadesHtml(comQuebras);
  const paragrafos = decodificado
    .split('\n')
    .map((linha) => linha.replace(/[^\S\n]+/g, ' ').trim())
    .filter(Boolean);
  return paragrafos.length ? paragrafos : [''];
}

/** Quebra texto usando `doc.splitTextToSize`, com fallback seguro caso o mock retorne valor não-array. */
export function splitSeguro(doc, texto, larguraMm = LARGURA_CONTEUDO) {
  const str = sanitizarTextoPdf(texto);
  if (!str) return [''];
  try {
    const res = doc?.splitTextToSize?.(str, larguraMm);
    if (Array.isArray(res) && res.length > 0) {
      return res.map((linha) => String(linha));
    }
  } catch {
    /* fallback abaixo */
  }
  const maxChars = Math.max(20, Math.floor(Number(larguraMm || LARGURA_CONTEUDO) / 2));
  if (str.length <= maxChars) return [str];
  const linhas = [];
  let resto = str;
  while (resto.length > maxChars) {
    let corte = resto.lastIndexOf(' ', maxChars);
    if (corte <= Math.floor(maxChars * 0.4)) {
      corte = maxChars;
    }
    linhas.push(resto.slice(0, corte).trimEnd());
    resto = resto.slice(corte).trimStart();
  }
  if (resto) linhas.push(resto);
  return linhas.length ? linhas : [''];
}

/** Extrai imagem raster válida (PNG/JPEG/WEBP) rejeitando SVG, vazio e placeholders curtos. */
export function extrairImagemRaster(valor) {
  if (typeof valor !== 'string') return null;
  const trimmed = valor.trim();
  if (!trimmed) return null;
  const match = DATA_URL_RASTER_RE.exec(trimmed);
  if (match) {
    const mime = match[1].toLowerCase();
    const payload = match[2].replace(/\s+/g, '');
    if (payload.length < 32) return null;
    const formato = mime === 'png' ? 'PNG' : mime === 'webp' ? 'WEBP' : 'JPEG';
    return { dataUrl: `data:image/${mime === 'jpg' ? 'jpeg' : mime};base64,${payload}`, formato };
  }
  // Fallback para base64 cru de PNG/JPEG/WEBP sem prefixo data URL
  const cru = trimmed.replace(/\s+/g, '');
  if (cru.length >= 32 && /^[A-Za-z0-9+/=]+$/.test(cru)) {
    if (cru.startsWith('iVBOR')) {
      return { dataUrl: `data:image/png;base64,${cru}`, formato: 'PNG' };
    }
    if (cru.startsWith('/9j/')) {
      return { dataUrl: `data:image/jpeg;base64,${cru}`, formato: 'JPEG' };
    }
    if (cru.startsWith('UklGR')) {
      return { dataUrl: `data:image/webp;base64,${cru}`, formato: 'WEBP' };
    }
  }
  return null;
}

/** Resolve data URL raster imediatamente ou tenta converter URL HTTP/HTTPS/blob via canvas com timeout. */
export async function resolverImagemParaPdf(valor, timeoutMs = 3000) {
  const direta = extrairImagemRaster(valor);
  if (direta) return direta;
  if (typeof valor !== 'string') return null;
  const url = valor.trim();
  if (!URL_EXTERNA_OU_BLOB_RE.test(url)) return null;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null;

  return new Promise((resolve) => {
    let finalizado = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const encerrar = (resultado) => {
      if (finalizado) return;
      finalizado = true;
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(resultado);
    };
    const timer = setTimeout(() => encerrar(null), timeoutMs);
    img.onload = () => {
      if (!img.naturalWidth || !img.naturalHeight) {
        encerrar(null);
        return;
      }
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          encerrar(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const converted = extrairImagemRaster(canvas.toDataURL('image/jpeg', 0.9));
        canvas.width = 0;
        canvas.height = 0;
        encerrar(converted);
      } catch {
        encerrar(null);
      }
    };
    img.onerror = () => encerrar(null);
    img.src = url;
  });
}

export function formatarDataIsoSeNecessario(valor, fuso, formatarInstanteFn) {
  if (valor == null) return '';
  const texto = String(valor).trim();
  if (!texto) return '';
  if (/^\d{4}-\d{2}-\d{2}T/.test(texto) && typeof formatarInstanteFn === 'function') {
    const formatado = formatarInstanteFn(texto, fuso, opcoesDeInstanteComHora());
    return formatado || texto;
  }
  return texto;
}
