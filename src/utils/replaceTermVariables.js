const CHAVES_PROCEDIMENTO = [
  "NOME DO PROCEDIMENTO",
  "PROCEDIMENTO",
  "DESCRICAO DO PROCEDIMENTO",
  "DESCRIÇÃO DO PROCEDIMENTO",
  "DESCRICAO DO TRATAMENTO",
  "DESCRIÇÃO DO TRATAMENTO",
  "TRATAMENTO",
];
const PROCEDIMENTO_SEM_ESPACO = new Set(
  CHAVES_PROCEDIMENTO.map((chave) => chave.replace(/\s+/g, "")),
);
const LINHA_VAZIA_PROCEDIMENTO = "_".repeat(45);
const PEDACOS_COLADOS = [
  "hipertrofiad",
  "sangrame",
  "responsa",
  "suas i",
  "da p",
  "e d",
  "respons",
  "hiper",
  "aplic",
  "san",
  "dep",
  "po",
  "um",
];
const ESPACOS_INVISIVEIS = new Set([
  "\u00a0",
  "\u200b",
  "\u200c",
  "\u200d",
  "\ufeff",
  "\u2060",
]);
/** Primeiro candidato que sobra com texto depois do trim (nulos são pulados). */
function primeiroPreenchido(candidatos) {
  for (const candidato of candidatos) {
    if (candidato == null) continue;
    const limpo = String(candidato).trim();
    if (limpo) return limpo;
  }
  return "";
}
function nomeEmObjeto(valor) {
  if (typeof valor === "string") return valor.trim();
  if (!valor || typeof valor !== "object") return "";
  return primeiroPreenchido([
    valor.nome,
    valor.nomeProcedimento,
    valor.procedimentoNome,
  ]);
}
function nomeVindoDaLista(lista) {
  if (!Array.isArray(lista)) return "";
  return lista.map(nomeEmObjeto).filter(Boolean).join(", ");
}
function resolverProcedimento(ctx) {
  const bruto = ctx?.procedimento;
  const ehTexto = typeof bruto === "string";
  const ehObjeto = Boolean(bruto) && typeof bruto === "object";
  return primeiroPreenchido([
    ehTexto ? bruto.trim() : "",
    ehObjeto ? nomeEmObjeto(bruto) : "",
    ctx?.nomeProcedimento,
    nomeVindoDaLista(ctx?.procedimentos),
  ]);
}
function montarValores(ctx) {
  const { pac = {}, clinica = {}, prof = {} } = ctx || {};
  const doPac = pac || {};
  const daClinica = clinica || {};
  const doProf = prof || {};
  const procedimento = resolverProcedimento(ctx || {});
  const valores = {
    "NOME DO PACIENTE": primeiroPreenchido([doPac.nome, doPac.nomeCompleto]),
    "CPF DO PACIENTE": primeiroPreenchido([doPac.cpf]),
    "RG DO PACIENTE": primeiroPreenchido([doPac.rg]),
    "DATA DE NASCIMENTO DO PACIENTE": formatDateBR(doPac.dataNascimento),
    "TELEFONE DO PACIENTE": primeiroPreenchido([doPac.telefone]),
    "NOME DA CLÍNICA": primeiroPreenchido([daClinica.nome]),
    "CNPJ DA CLÍNICA": primeiroPreenchido([daClinica.cnpj]),
    "NOME DO PROFISSIONAL": primeiroPreenchido([doProf.nome]),
  };
  CHAVES_PROCEDIMENTO.forEach((chave) => {
    valores[chave] = procedimento;
  });
  return valores;
}
/** Posição do próximo "[" (ou da entidade &#91;) a partir de `desde`, ou -1. */
function indiceDoAbre(html, desde) {
  const busca = /\[|&#91;/gi;
  busca.lastIndex = desde;
  const achado = busca.exec(html);
  return achado ? achado.index : -1;
}
/**
 * Lê o que há entre o colchete que abre em `inicio` e o que fecha (também como
 * entidade). Tags no meio entram no miolo. Sem fechamento: null.
 */
function lerColchete(html, inicio) {
  let cursor = inicio + (html[inicio] === "[" ? 1 : 5);
  let miolo = "";
  while (cursor < html.length) {
    const atual = html[cursor];
    if (atual === "]") return { miolo, fim: cursor + 1 };
    if (html.slice(cursor, cursor + 5).toLowerCase() === "&#93;") {
      return { miolo, fim: cursor + 5 };
    }
    if (atual === "<") {
      const fechaTag = html.indexOf(">", cursor);
      if (fechaTag === -1) return null;
      miolo += html.slice(cursor, fechaTag + 1);
      cursor = fechaTag + 1;
    } else {
      miolo += atual;
      cursor += 1;
    }
  }
  return null;
}
function semInvisivel(texto) {
  return Array.from(texto)
    .filter((caractere) => !ESPACOS_INVISIVEIS.has(caractere))
    .join("");
}
/** Nome da variável sem tag, nbsp, invisíveis nem espaço, em caixa alta. */
function chaveCanonico(miolo) {
  const semMarcacao = miolo.replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, "");
  return semInvisivel(semMarcacao).replace(/\s+/g, "").toUpperCase();
}
function indiceSemEspaco(valores) {
  const indice = new Map();
  for (const [chave, valor] of Object.entries(valores)) {
    indice.set(chave.replace(/\s+/g, ""), valor);
  }
  return indice;
}

function escaparHtml(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const MARCA_PREENCHIDO =
  '<span class="rounded-[3px] border-b-[1.5px] border-dashed border-[#5eead4] bg-[#f0fdfa] px-[3px] font-semibold text-[#0f172a]" title="Preenchido com o cadastro">';

function inserirValor(valor, original, emBranco, opcoes) {
  if (emBranco) return LINHA_VAZIA_PROCEDIMENTO;
  if (!valor) return original;
  if (!opcoes?.marcar && !opcoes?.escapar) return valor;
  const seguro = escaparHtml(valor);
  if (!opcoes.marcar) return seguro;
  return `${MARCA_PREENCHIDO}${seguro}</span>`;
}

function trocarColchetes(html, valores, opcoes) {
  const indice = indiceSemEspaco(valores);
  let cursor = 0;
  let saida = "";
  while (cursor < html.length) {
    const abre = indiceDoAbre(html, cursor);
    if (abre === -1) {
      saida += html.slice(cursor);
      break;
    }
    saida += html.slice(cursor, abre);
    const lido = lerColchete(html, abre);
    if (!lido) {
      saida += html[abre];
      cursor = abre + 1;
    } else {
      const chave = chaveCanonico(lido.miolo);
      const valor = indice.has(chave) ? indice.get(chave) : "";
      const emBranco =
        !valor && indice.has(chave) && PROCEDIMENTO_SEM_ESPACO.has(chave);
      // Sem valor (ou variável desconhecida), o trecho original fica como estava.
      const original = html.slice(abre, lido.fim);
      saida += inserirValor(valor, original, emBranco, opcoes);
      cursor = lido.fim;
    }
  }
  return saida;
}
/** Sem RG, a frase "portador do RG [..] e" perde o RG e o "e". */
function omitirRgAusente(html) {
  return html.replace(
    /portador do\s+RG\s*(?:\[|&#91;)[\s\S]*?(?:\]|&#93;)\s*e/gi,
    "portador do",
  );
}
function linhasDeHtml(html) {
  return String(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>\s*<p[^>]*>/gi, "\n")
    .split("\n");
}
function textoSemTag(linha) {
  return linha.replace(/<[^>]*>/g, "");
}
function pedacoFinal(linha) {
  const visivel = textoSemTag(linha).replace(/\s+$/g, "").toLowerCase();
  for (const pedaco of PEDACOS_COLADOS) {
    if (visivel.endsWith(pedaco)) return true;
  }
  return /(^|\s)d$/i.test(visivel);
}
function juntarLinhas(linhas) {
  const acumulado = [];
  for (const linha of linhas) {
    if (acumulado.length === 0) {
      acumulado.push(linha);
      continue;
    }
    const anterior = acumulado[acumulado.length - 1];
    const fimAnterior = textoSemTag(anterior).replace(/\s+$/g, "");
    const inicioAtual = textoSemTag(linha).replace(/^\s+/, "");
    if (fimAnterior.endsWith("-")) {
      acumulado[acumulado.length - 1] =
        `${anterior.replace(/-\s*$/, "")}${linha.replace(/^\s+/, "")}`;
      continue;
    }
    if (pedacoFinal(anterior)) {
      acumulado[acumulado.length - 1] =
        `${anterior.replace(/\s+$/, "")}${linha.replace(/^\s+/, "")}`;
      continue;
    }
    if (inicioAtual && /^[.,;:!?)]/.test(inicioAtual)) {
      acumulado[acumulado.length - 1] =
        `${anterior.replace(/\s+$/, "")}${linha.replace(/^\s+/, "")}`;
      continue;
    }
    if (inicioAtual && letraMinuscula(inicioAtual)) {
      acumulado[acumulado.length - 1] =
        `${anterior.replace(/\s+$/, "")} ${linha.replace(/^\s+/, "")}`;
      continue;
    }
    acumulado.push(linha);
  }
  return acumulado;
}
function marcadorSolto(linha) {
  const visivel = textoSemTag(linha).trim();
  if (/^[-*•]$/.test(visivel)) return "<li></li>";
  const item = visivel.match(/^([-*•]|\d+[.)])\s+([\s\S]+)$/);
  if (!item) return linha;
  return `<li>${item[2]}</li>`;
}
function letraMinuscula(texto) {
  const caractere = Array.from(texto)[0] || "";
  return (
    caractere !== "" &&
    caractere.toLowerCase() === caractere &&
    caractere.toUpperCase() !== caractere
  );
}
/** Texto todo em caixa alta (mais de 6 caracteres) vira negrito. */
function negritoCaixaAlta(html) {
  const visivel = textoSemTag(html).replace(/\s+/g, " ").trim();
  if (visivel.length <= 6) return html;
  const letras = Array.from(visivel)
    .filter((caractere) => caractere.toLowerCase() !== caractere.toUpperCase())
    .join("");
  const todasMaiusculas = letras !== "" && letras === letras.toUpperCase();
  return todasMaiusculas ? `<strong>${html}</strong>` : html;
}
export function formatDateBR(isoDate) {
  if (isoDate == null || String(isoDate).trim() === "") return "";
  const bruto = String(isoDate).trim();
  if (/^\d{2}\/\d{2}\/\d{4}/.test(bruto)) return bruto;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(bruto);
  if (!iso) return bruto;
  const [prefixo, ano, mes, dia] = iso;
  return `${dia}/${mes}/${ano}${bruto.slice(prefixo.length)}`;
}
export function normalizeTermHtml(inputHtml) {
  if (inputHtml == null || inputHtml === "") return "";
  const juntas = juntarLinhas(linhasDeHtml(inputHtml)).map(marcadorSolto);
  return negritoCaixaAlta(juntas.join("\n"));
}
export function replaceTermVariables(html, ctx, opcoes) {
  if (html == null || html === "") return "";
  const valores = montarValores(ctx);
  let trabalho = String(html);
  if (!valores["RG DO PACIENTE"]) trabalho = omitirRgAusente(trabalho);
  const trocado = trocarColchetes(trabalho, valores, opcoes);
  if (opcoes?.preservarHtml) return trocado;
  return normalizeTermHtml(trocado);
}
