// Classificação das linhas da auditoria (onda 1 da auditoria refeita, protótipo de 03/12):
// tipo da ação (ícone e cor) e área (onde aconteceu), lidos só do código da ação e da
// entidade que o servidor já manda. Nada aqui depende de campo novo no servidor.
import { ACOES_MAP } from "./AuditoriaUtils";

export const TIPOS = {
  cri: { rotulo: "Criou ou registrou", curto: "Criou", cor: "#059669" },
  alt: { rotulo: "Alterou", curto: "Alterou", cor: "#2563eb" },
  exc: { rotulo: "Excluiu ou cancelou", curto: "Excluiu", cor: "#dc2626" },
  ver: { rotulo: "Abriu prontuário ou fotos", curto: "Abriu", cor: "#7c3aed" },
  bai: { rotulo: "Baixou ou exportou", curto: "Baixou", cor: "#9333ea" },
  ass: { rotulo: "Assinou", curto: "Assinou", cor: "#0f766e" },
  ent: { rotulo: "Entrou no sistema", curto: "Entrou", cor: "#475569" },
  blq: { rotulo: "Tentativa bloqueada", curto: "Bloqueada", cor: "#b45309" },
  leg: { rotulo: "Registro antigo", curto: "Antigo", cor: "#94a3b8" },
};
// Entrada e bloqueio ainda não são gravados pelo servidor (onda 4): ficam fora dos filtros.
export const TIPOS_FILTRO = ["cri", "alt", "exc", "ver", "bai", "ass"];

export const AREAS = {
  pac: "Pacientes",
  age: "Agenda",
  ate: "Atendimento",
  ana: "Anamnese",
  ter: "Termos",
  pla: "Planos",
  eqp: "Equipe e acesso",
  cli: "Clínica",
  est: "Estoque e catálogo",
  aud: "Auditoria",
  sis: "Sistema",
};
export const AREAS_FILTRO = [
  "pac",
  "age",
  "ate",
  "ana",
  "ter",
  "pla",
  "eqp",
  "cli",
  "est",
  "aud",
];

// Verbo -> tipo. A primeira palavra do código que for verbo decide.
const VERBOS = new Map([
  ...[
    "CRIAR",
    "ADICIONAR",
    "GERAR",
    "PREENCHER",
    "INICIAR",
    "REGISTRAR",
    "DUPLICAR",
    "UPLOAD",
    "BLOQUEAR",
    "CONVIDAR",
  ].map((v) => [v, "cri"]),
  ...[
    "EDITAR",
    "ALTERAR",
    "ATUALIZAR",
    "REAGENDAR",
    "TROCAR",
    "CONFIRMAR",
    "REALIZAR",
    "FINALIZAR",
    "SALVAR",
    "REORDENAR",
    "DESTACAR",
    "SINCRONIZAR",
    "ESPELHAR",
    "VINCULAR",
    "ATRIBUIR",
    "REATIVAR",
    "ATIVAR",
    "VALIDAR",
    "ADIANTADA",
  ].map((v) => [v, "alt"]),
  ...[
    "CANCELAR",
    "REMOVER",
    "EXCLUIR",
    "DESATIVAR",
    "INATIVAR",
    "RECUSAR",
  ].map((v) => [v, "exc"]),
  ...["LISTAR", "VER", "ABRIR"].map((v) => [v, "ver"]),
  ...["BAIXAR", "EXPORTAR"].map((v) => [v, "bai"]),
  ...["ASSINAR"].map((v) => [v, "ass"]),
]);

// Códigos cujo verbo engana (a permissão "ver termos" é usada para assinar).
const TIPO_FIXO = {
  HUB_TERMOS_VER: "ass",
  DOCUMENTO_ASSINATURA_CRIAR: "ass",
  ASSINAR_TERMO: "ass",
};
const AREA_FIXA = { EDITAR_ASSINATURA_PERFIL: "eqp" };

const palavras = (codigo) => String(codigo || "").toUpperCase().split("_");

/** Tipo da ação pelo código; sem código ou "SISTEMA" é registro antigo. */
export function tipoDaAcao(codigo) {
  if (!codigo || codigo === "SISTEMA") return "leg";
  if (TIPO_FIXO[codigo]) return TIPO_FIXO[codigo];
  for (const p of palavras(codigo)) {
    const tipo = VERBOS.get(p);
    if (tipo) return tipo;
  }
  return "alt";
}

// Ordem importa: o mais específico primeiro (anamnese antes de paciente, perfil clínico antes de perfil).
const REGRAS_AREA = [
  ["aud", /AUDITORIA/],
  ["ana", /ANAMNESE/],
  ["ter", /TERMO|ASSINATURA|DOCUMENTO|DOC_MODELO/],
  ["pla", /PLANO|ORCAMENTO/],
  [
    "ate",
    /PROCEDIMENTO_FEITO|PERFIL_CLINICO|MAPA|ATENDIMENTO|CONSULTA|PRONTUARIO|RELATO|EVOLUCAO|INICIAR_PROCEDIMENTO|FINALIZAR_PROCEDIMENTO|REMOVER_PROCEDIMENTO|^CRIAR_PROCEDIMENTO$/,
  ],
  ["est", /ESTOQUE|LOTE|CATALOGO/],
  ["age", /AGENDA|BLOQUEIO|BLOQUEAR/],
  [
    "eqp",
    /USUARIO|PROFISSIONAL|PERFIL|CONVITE|MEMBRO|EQUIPE|PERMISSO|FOTO_PERFIL/,
  ],
  [
    "cli",
    /CLINICA|HORARIO|FERIADO|TEMPLATE|CONFIGURACO|LOGO|ACESSO_PUBLICO|DISPONIBILIDADE/,
  ],
  ["pac", /PACIENTE|NOTA|GALERIA|FICHA/],
];

const semAcento = (t) =>
  String(t || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

/** Área da ação: pelo código; se o código não disser, pela entidade e pelo módulo da permissão. */
export function areaDoRegistro(reg) {
  if (AREA_FIXA[reg?.acao]) return AREA_FIXA[reg.acao];
  const fontes = [reg?.acao, reg?.entidade, reg?.permissaoModulo]
    .filter(Boolean)
    .map(semAcento);
  for (const fonte of fontes) {
    for (const [area, padrao] of REGRAS_AREA) {
      if (padrao.test(fonte)) return area;
    }
  }
  return "sis";
}

const PASSADO = {
  CRIAR: "Criou",
  ADICIONAR: "Adicionou",
  GERAR: "Gerou",
  PREENCHER: "Preencheu",
  INICIAR: "Iniciou",
  REGISTRAR: "Registrou",
  DUPLICAR: "Duplicou",
  UPLOAD: "Enviou",
  BLOQUEAR: "Bloqueou",
  EDITAR: "Editou",
  ALTERAR: "Alterou",
  ATUALIZAR: "Atualizou",
  REAGENDAR: "Reagendou",
  TROCAR: "Trocou",
  CONFIRMAR: "Confirmou",
  REALIZAR: "Realizou",
  FINALIZAR: "Finalizou",
  SALVAR: "Salvou",
  REORDENAR: "Reordenou",
  DESTACAR: "Destacou",
  SINCRONIZAR: "Sincronizou",
  ESPELHAR: "Espelhou",
  VINCULAR: "Vinculou",
  ATRIBUIR: "Atribuiu",
  REATIVAR: "Reativou",
  ATIVAR: "Ativou",
  VALIDAR: "Validou",
  CANCELAR: "Cancelou",
  REMOVER: "Removeu",
  EXCLUIR: "Excluiu",
  DESATIVAR: "Desativou",
  INATIVAR: "Inativou",
  RECUSAR: "Recusou",
  LISTAR: "Abriu",
  BAIXAR: "Baixou",
  EXPORTAR: "Exportou",
  ASSINAR: "Assinou",
};

/**
 * Nome da ação para gente: o do mapa; fora do mapa, monta "Verbo no passado + resto"
 * (CRIAR_LOTE_ESTOQUE -> "Criou lote estoque"), nunca o código cru com sublinhado.
 */
export function nomeDaAcao(codigo) {
  if (!codigo) return "Ação no sistema";
  const doMapa = ACOES_MAP[codigo]?.label;
  if (doMapa) return doMapa;
  const partes = palavras(codigo);
  const i = partes.findIndex((p) => PASSADO[p]);
  const resto = partes
    .filter((_, k) => k !== i)
    .join(" ")
    .toLowerCase();
  if (i < 0) return resto.charAt(0).toUpperCase() + resto.slice(1);
  return resto ? `${PASSADO[partes[i]]} ${resto}` : PASSADO[partes[i]];
}

export const marcadoSuspeito = (reg) =>
  (reg?.suspeito ?? reg?.isSuspeito) === true;

/** "Chrome no Windows", "Safari no iPhone"... a partir do user agent. */
export function aparelhoDe(userAgent) {
  const ua = String(userAgent || "");
  if (!ua) return { texto: "Aparelho não registrado", celular: false };
  const celular = /iPhone|Android|Mobile/i.test(ua);
  const navegador = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Navegador";
  const sistema = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X|Macintosh/.test(ua)
            ? "Mac"
            : /Linux/.test(ua)
              ? "Linux"
              : "";
  return {
    texto: sistema ? `${navegador} no ${sistema}` : navegador,
    celular,
  };
}
