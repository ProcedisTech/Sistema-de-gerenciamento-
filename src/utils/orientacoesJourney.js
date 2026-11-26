export function newOrientacaoId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    /* ignore */
  }
  return `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

/** Normaliza resposta do GET template (array ou objeto com `itens`). */
export function normalizeOrientacoesTemplateResponse(raw) {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : raw.itens || raw.items || raw.orientacoes || [];
  return list
    .map((row, idx) => ({
      id: newOrientacaoId(),
      descricao: String(row.descricao ?? row.texto ?? row.nome ?? '').trim(),
      ordem: Number.isFinite(Number(row.ordem)) ? Number(row.ordem) : idx,
      checado: Boolean(row.checado),
    }))
    .filter((x) => x.descricao);
}

/** Compara listas de orientações pelo par (ordem, descrição), ignorando checado e id. */
export function orientacoesTemplateSignature(itens) {
  if (!Array.isArray(itens)) return '';
  return [...itens]
    .map((i, idx) => ({
      ordem: Number.isFinite(Number(i.ordem)) ? Number(i.ordem) : idx,
      desc: String(i.descricao || '').trim().toLowerCase(),
    }))
    .filter((x) => x.desc)
    .sort((a, b) => a.ordem - b.ordem || a.desc.localeCompare(b.desc))
    .map((x) => `${x.ordem}:${x.desc}`)
    .join('|');
}

/** Dígitos com DDI 55 para wa.me */
export function normalizeWaPhoneDigits(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('55')) return d;
  return `55${d}`;
}
export const PREENCHIMENTO_ORIENTACOES = [
  "Nas primeiras uma ou duas noites, aplique frio no local.",
  "Não mexa na região por dois dias.",
  "Fique longe de sol e de calor por sete dias.",
  "Evite esforço físico por um ou dois dias.",
  "Não durma com o rosto pressionado.",
  "No primeiro dia, fique sem maquiagem.",
  "Passe protetor e hidrate a pele.",
  "Se a dor for forte ou a pele empalidecer, procure a clínica.",
];

export const TOXINA_ORIENTACOES = [
  "Nas primeiras quatro horas, não deite e não abaixe a cabeça.",
  "Não massageie a região por um dia.",
  "Evite esforço e sol por um ou dois dias.",
  "Não faça outro procedimento no rosto por três dias.",
  "No primeiro dia, não beba álcool.",
  "O efeito começa em dois ou três dias e se completa perto de quinze dias.",
  "Use protetor e avise a clínica se aparecer reação.",
];

export const BIOESTIMULADOR_ORIENTACOES = [
  "Faça a massagem indicada: cinco minutos, cinco vezes ao dia, por cinco dias.",
  "Se houver inchaço, aplique frio.",
  "Evite sol e calor por sete dias.",
  "Evite esforço por um ou dois dias.",
  "Passe protetor e hidrate a pele.",
  "Avise a clínica se aparecer reação.",
];

export const FIOS_ORIENTACOES = [
  "Por dois dias, evite careta, alimento duro e falar em excesso.",
  "Por cinco dias, durma de barriga para cima, com a cabeça elevada.",
  "Não massageie por quinze dias.",
  "Evite esforço por sete a dez dias.",
  "Evite calor e sol por sete dias.",
  "Use protetor e avise se a dor for forte ou um lado ficar diferente.",
];

export const PEELING_LASER_ORIENTACOES = [
  "Não puxe a pele que estiver descamando.",
  "Evite sol por no mínimo quinze dias.",
  "Reaplique o protetor de três em três horas.",
  "Use somente o hidratante que foi indicado.",
  "Por dois dias, evite banho quente, sauna e suor.",
  "Não use ácido até o profissional liberar.",
];

export const DEFAULT_ORIENTACOES = [
  "Evite sol por dois dias.",
  "Nas primeiras seis horas, não toque a área.",
  "Hidrate a pele.",
  "Use protetor por sete dias.",
  "Evite esforço por um dia.",
  "Avise a clínica se aparecer reação.",
];

function textoDaBusca(nomes) {
  const lista = Array.isArray(nomes) ? nomes : [nomes];
  return lista
    .filter((nome) => nome != null && String(nome).trim())
    .join(" ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function contemTrecho(texto, trecho) {
  return texto.includes(trecho);
}

const CATALOGOS = [
  {
    lista: PREENCHIMENTO_ORIENTACOES,
    trechos: ["preench", "hialur", "labial", "malar", "mandibula", "olheira", "rinomodela", "acido hialur"],
    mento: true,
  },
  {
    lista: TOXINA_ORIENTACOES,
    trechos: ["toxina", "botul", "botox", "dysport", "xeomin", "botulift"],
  },
  {
    lista: BIOESTIMULADOR_ORIENTACOES,
    trechos: ["bioestimula", "sculptra", "radiesse", "elleva", "harmonyca", "hidroxiapatita", "poli-l-l", "plla"],
  },
  {
    lista: FIOS_ORIENTACOES,
    trechos: ["fio", "pdo", "sustenta"],
  },
  {
    lista: PEELING_LASER_ORIENTACOES,
    trechos: ["peeling", "laser", "microagulh", "lavieen", "ipl"],
  },
];

export function getPresetOrientacoesByProcedimento(nomesProcedimentos = []) {
  const texto = textoDaBusca(nomesProcedimentos);
  const achado = CATALOGOS.find((regra) => {
    if (regra.trechos.some((trecho) => contemTrecho(texto, trecho))) return true;
    return regra.mento === true && /(^|[^a-z])mento([^a-z]|$)/.test(texto);
  });
  return achado ? achado.lista : DEFAULT_ORIENTACOES;
}
