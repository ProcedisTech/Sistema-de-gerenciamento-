// Apoio da rede do lote 67 (AppRefactored): helpers sem teste dentro.
import { ATENDIMENTO_ID } from "../test/consulta/appConsulta.jsx";

/** Impressão digital curta de uma lista de textos: "<quantidade>:<hash>". */
export function impressao(lista) {
  const texto = [...lista].join("\n");
  let h = 5381;
  for (let i = 0; i < texto.length; i += 1)
    h = ((h * 33) ^ texto.charCodeAt(i)) >>> 0;
  return `${lista.length}:${h.toString(16)}`;
}

export const unicos = (leituras) =>
  [...new Set(leituras.map((l) => l.path))].sort();

export const ENCERRAR = new RegExp(
  `^/api/v1/atendimentos/${ATENDIMENTO_ID}/encerrar$`,
);
export const TOAST_SUCESSO = "Jornada finalizada com sucesso.";

export function botoesVisiveis() {
  return Array.from(document.querySelectorAll("button"))
    .map((b) => (b.getAttribute("aria-label") || b.textContent || "").trim())
    .filter(Boolean);
}

/** AtendimentoItemDTO do servidor. */
export function itemDto({
  id,
  ordem,
  catalogoProcedimentoSaudeId = null,
  procedimentoNome = null,
  nomeLivre = null,
  orientacoes = null,
}) {
  return {
    id,
    ordem,
    agendaId: null,
    agendaTipoProcedimentoCodigo: null,
    agendaProcedimentoFeitoOrigemId: null,
    catalogoProcedimentoSaudeId,
    procedimentoNome,
    planejamentoItemId: null,
    nomeLivre,
    observacaoExecucao: null,
    orientacoes,
  };
}

export function resultado({
  procedimentos = [],
  orientacoes = [],
  itensSemRegistro,
} = {}) {
  return {
    atendimentoId: ATENDIMENTO_ID,
    status: "encerrado",
    encerradoEm: "2026-10-06T13:10:00Z",
    procedimentos,
    orientacoes,
    ...(itensSemRegistro ? { itensSemRegistro } : {}),
  };
}

export function procedimentoDto({
  procedimentoFeitoId,
  atendimentoItemId,
  catalogoProcedimentoSaudeId,
  nome,
  orientacoes = [],
}) {
  return {
    procedimentoFeitoId,
    atendimentoItemId,
    catalogoProcedimentoSaudeId,
    nome,
    planoConcluidoNesteFinalizar: false,
    orientacoes,
  };
}

export function rotasDaConsulta(estado, respostaEncerrar) {
  return [
    ["POST", ENCERRAR, () => respostaEncerrar()],
    ["POST", /^\/api\/v1\/atendimentos$/, () => estado.dto],
    [
      "GET",
      new RegExp(`^/api/v1/atendimentos/${ATENDIMENTO_ID}$`),
      () => estado.dto,
    ],
  ];
}
