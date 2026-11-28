import { resolveApiUrl } from "../../config/apiEnv.js";
import {
  FUSO_PADRAO,
  aniversarioNoAno,
  hojeDaClinica,
  idadeEm,
  isoDeParts,
  parseDataCalendario,
} from "../../utils/datasClinica.js";

export function maskCPF(value) {
  const digitos = value.replace(/\D/g, "").slice(0, 11);
  if (digitos.length <= 3) return digitos;
  if (digitos.length <= 6) return `${digitos.slice(0, 3)}.${digitos.slice(3)}`;
  if (digitos.length <= 9)
    return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6)}`;
  return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`;
}
export function maskRG(value) {
  const digitos = value.replace(/\D/g, "").slice(0, 9);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 5) return `${digitos.slice(0, 2)}.${digitos.slice(2)}`;
  if (digitos.length <= 8)
    return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5)}`;
  return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}-${digitos.slice(8)}`;
}
export function normalizeCpf(value) {
  return String(value ?? "").replace(/\D/g, "");
}
/** CPF parcial para exibição em listas: 123.***.***-12 */
export function maskCpfPartial(cpf) {
  const d = normalizeCpf(cpf);
  if (d.length < 5) return d.length >= 3 ? `${d.slice(0, 3)}.***.***-**` : d;
  return `${d.slice(0, 3)}.***.***-${d.slice(-2)}`;
}

/** Quantidade esperada de dígitos numéricos do CPF. */
export const CPF_DIGIT_COUNT = 11;

export function cpfDigitCount(value) {
  return normalizeCpf(value).length;
}

/** Pelo menos um dígito e menos de 11 — entrada incompleta (blur / validação incremental). */
export function isCpfIncomplete(value) {
  const n = cpfDigitCount(value);
  return n > 0 && n < CPF_DIGIT_COUNT;
}

/**
 * CPF com 11 dígitos e dígitos verificadores corretos (rejeita sequências repetidas).
 * @param {string} digits Apenas números
 * @returns {boolean}
 */
export function isCpfValidCheckDigits(digits) {
  const s = normalizeCpf(digits);
  if (s.length !== CPF_DIGIT_COUNT) return false;
  if (/^(\d)\1{10}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += parseInt(s[i], 10) * (10 - i);
  }
  let d1 = 11 - (sum % 11);
  if (d1 > 9) d1 = 0;
  if (d1 !== parseInt(s[9], 10)) return false;
  sum = 0;
  for (let i = 0; i < 10; i += 1) {
    sum += parseInt(s[i], 10) * (11 - i);
  }
  let d2 = 11 - (sum % 11);
  if (d2 > 9) d2 = 0;
  return d2 === parseInt(s[10], 10);
}

export function normalizeTelefone(value) {
  return String(value ?? "").replace(/\D/g, "");
}
/** Hoje da clínica para chamadores que ainda não passam `hojeIso` (cai no fuso padrão). */
function hojeIsoOuPadrao(hojeIso) {
  return parseDataCalendario(hojeIso) ? hojeIso : hojeDaClinica(FUSO_PADRAO);
}

/**
 * Idade completa em `hojeIso` (calendário da clínica); '' se a data for inválida.
 * @param {string} iso "AAAA-MM-DD"
 * @param {string} [hojeIso] hoje no calendário da clínica (useAgoraDaClinica().hojeIso)
 */
export const calculateAgeFromISODate = (iso, hojeIso) => {
  if (!iso) return "";
  const idade = idadeEm(iso, hojeIsoOuPadrao(hojeIso));
  return idade == null ? "" : idade;
};
export function getPatientInitials(nome) {
  const partes = String(nome ?? "")
    .trim()
    .split(/\s+/)
    .filter((pedaco) => pedaco.length > 0);
  if (partes.length === 0) return "P";
  return partes
    .slice(0, 2)
    .map((parte) => parte[0].toUpperCase())
    .join("");
}
export function generateJourneyId() {
  const criar = globalThis.crypto && globalThis.crypto.randomUUID;
  if (typeof criar !== "function") return `journey_${Date.now()}`;
  let id = null;
  try {
    id = criar.call(globalThis.crypto);
  } catch {
    return `journey_${Date.now()}`;
  }
  if (id != null) return id;
  return `journey_${Date.now()}`;
}
/** Idade máxima aceita no cadastro (anos). */
export const MAX_BIRTH_AGE_YEARS = 130;

/** Ano mínimo de nascimento (inclusive). */
export const MIN_BIRTH_YEAR = 1900;

/** Apenas dígitos, no máximo 8 (DDMMYYYY). Não altera valores digitados. */
export function sanitizeBirthDateDigits(raw) {
  return String(raw || "")
    .replace(/\D/g, "")
    .slice(0, 8);
}

/**
 * @typedef {'incomplete' | 'invalid_calendar' | 'year_range' | 'future' | 'max_age'} BirthDateInvalidReason
 */

/**
 * @param {string} iso "AAAA-MM-DD" válida no calendário
 * @param {string} [hojeIso] hoje no calendário da clínica
 */
function birthDateRulesCheck(iso, hojeIso) {
  const hoje = hojeIsoOuPadrao(hojeIso);
  const h = parseDataCalendario(hoje);
  const y = parseDataCalendario(iso).ano;
  if (y < MIN_BIRTH_YEAR || y > h.ano) {
    return { ok: false, reason: /** @type {const} */ ("year_range") };
  }
  if (iso > hoje) {
    return { ok: false, reason: /** @type {const} */ ("future") };
  }
  const minByAge = aniversarioNoAno(h.mes, h.dia, h.ano - MAX_BIRTH_AGE_YEARS);
  const minByYear = isoDeParts(MIN_BIRTH_YEAR, 1, 1);
  const minDate = minByAge > minByYear ? minByAge : minByYear;
  if (iso < minDate) {
    return { ok: false, reason: /** @type {const} */ ("max_age") };
  }
  return { ok: true };
}

/**
 * Valida exatamente 8 dígitos DDMMYYYY. Não corrige entrada.
 * @param {string} digits
 * @param {string} [hojeIso] hoje no calendário da clínica
 * @returns {{ ok: true, iso: string } | { ok: false, reason: BirthDateInvalidReason }}
 */
export function validateBirthDateDigits8(digits, hojeIso) {
  const cal = validateCalendarDateDigits8(digits);
  if (!cal.ok) return cal;
  const rules = birthDateRulesCheck(cal.iso, hojeIso);
  if (!rules.ok) return rules;
  return cal;
}

/**
 * Valida exatamente 8 dígitos DDMMYYYY como data de calendário (sem regras de nascimento).
 * @returns {{ ok: true, iso: string } | { ok: false, reason: 'incomplete' | 'invalid_calendar' }}
 */
export function validateCalendarDateDigits8(digits) {
  if (digits.length !== 8) {
    return { ok: false, reason: "incomplete" };
  }
  const d = Number(digits.slice(0, 2));
  const m = Number(digits.slice(2, 4));
  const y = Number(digits.slice(4, 8));
  if (!Number.isFinite(d) || !Number.isFinite(m) || !Number.isFinite(y)) {
    return { ok: false, reason: "invalid_calendar" };
  }
  if (!parseDataCalendario(isoDeParts(y, m, d))) {
    return { ok: false, reason: "invalid_calendar" };
  }
  const iso = birthDigitsToISO(digits);
  return { ok: true, iso: iso || "" };
}

/** Mensagens para campo de data genérico (ex.: retorno) — mesmo texto base do nascimento onde aplicável. */
export function calendarDateValidationUserMessage(reason) {
  switch (reason) {
    case "incomplete":
      return "Informe a data completa no formato DD/MM/AAAA.";
    case "invalid_calendar":
      return "Esta data não existe no calendário (ex.: 31/02 ou 29/02 em ano que não é bissexto).";
    default:
      return "Data inválida.";
  }
}

/** Mensagem em português para exibição abaixo do campo ou no submit. */
export function birthDateValidationUserMessage(
  reason,
  currentYear = parseDataCalendario(hojeIsoOuPadrao()).ano,
) {
  switch (reason) {
    case "incomplete":
      return "Informe a data completa no formato DD/MM/AAAA.";
    case "invalid_calendar":
      return "Esta data não existe no calendário (ex.: 31/02 ou 29/02 em ano que não é bissexto).";
    case "year_range":
      return `O ano deve estar entre ${MIN_BIRTH_YEAR} e ${currentYear}.`;
    case "future":
      return "A data de nascimento não pode ser futura.";
    case "max_age":
      return `Data muito antiga: idade máxima permitida é ${MAX_BIRTH_AGE_YEARS} anos.`;
    default:
      return "Data de nascimento inválida.";
  }
}

export function formatBirthDigitsBR(digits) {
  const d = digits.slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

export function birthDigitsToISO(digits) {
  if (digits.length !== 8) return null;
  const dd = digits.slice(0, 2);
  const mm = digits.slice(2, 4);
  const yyyy = digits.slice(4, 8);
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Data real, não futura, não anterior a 01/01/MIN_BIRTH_YEAR nem ao limite de idade máxima.
 * @param {string} iso "AAAA-MM-DD"
 * @param {string} [hojeIso] hoje no calendário da clínica
 */
export function isPlausibleBirthISODate(iso, hojeIso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return false;
  if (!parseDataCalendario(iso)) return false;
  return birthDateRulesCheck(iso, hojeIso).ok;
}

export const api = (path) => resolveApiUrl(path);
