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
  const vindoDoTexto = typeof bruto === "string" ? bruto.trim() : "";
  const vindoDoObjeto =
    bruto && typeof bruto === "object" ? nomeEmObjeto(bruto) : "";
  return primeiroPreenchido([
    vindoDoTexto,
    vindoDoObjeto,
    ctx?.nomeProcedimento,
    nomeVindoDaLista(ctx?.procedimentos),
  ]);
}

function montarValores(ctx) {
  const origem = ctx || {};
  const pac = origem.pac || {};
  const clinica = origem.clinica || {};
  const prof = origem.prof || {};
  const valores = {
    "NOME DO PACIENTE": primeiroPreenchido([pac.nome, pac.nomeCompleto]),
    "CPF DO PACIENTE": primeiroPreenchido([pac.cpf]),
    "RG DO PACIENTE": primeiroPreenchido([pac.rg]),
    "DATA DE NASCIMENTO DO PACIENTE": formatDateBR(pac.dataNascimento),
    "TELEFONE DO PACIENTE": primeiroPreenchido([pac.telefone]),
    "NOME DA CLÍNICA": primeiroPreenchido([clinica.nome]),
    "CNPJ DA CLÍNICA": primeiroPreenchido([clinica.cnpj]),
    "NOME DO PROFISSIONAL": primeiroPreenchido([prof.nome]),
  };
  const procedimento = resolverProcedimento(origem);
  for (const chave of CHAVES_PROCEDIMENTO) {
    valores[chave] = procedimento;
  }
  return valores;
}

function indiceDoAbre(html, desde) {
  const busca = /\[|&#91;/gi;
  busca.lastIndex = desde;
  const achado = busca.exec(html);
  return achado ? achado.index : -1;
}

function lerColchete(html, inicio) {
  const largura = html[inicio] === "[" ? 1 : 5;
  let cursor = inicio + largura;
  let miolo = "";
  while (cursor < html.length) {
    if (html[cursor] === "]") {
      return { miolo, fim: cursor + 1 };
    }
    if (html.slice(cursor, cursor + 5).toLowerCase() === "&#93;") {
      return { miolo, fim: cursor + 5 };
    }
    if (html[cursor] === "<") {
      const fechaTag = html.indexOf(">", cursor);
      if (fechaTag === -1) return null;
      miolo += html.slice(cursor, fechaTag + 1);
      cursor = fechaTag + 1;
      continue;
    }
    miolo += html[cursor];
    cursor += 1;
  }
  return null;
}

function semInvisivel(texto) {
  return Array.from(texto)
    .filter((caractere) => !ESPACOS_INVISIVEIS.has(caractere))
    .join("");
}

function chaveCanonico(miolo) {
  return semInvisivel(miolo.replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, ""))
    .replace(/\s+/g, "")
    .toUpperCase();
}

function indiceSemEspaco(valores) {
  const indice = new Map();
  for (const [chave, valor] of Object.entries(valores)) {
    indice.set(chave.replace(/\s+/g, ""), valor);
  }
  return indice;
}

function trocarColchetes(html, valores) {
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
      continue;
    }
    const chave = chaveCanonico(lido.miolo);
    const conhecido = indice.has(chave);
    const valor = conhecido ? indice.get(chave) : "";
    if (conhecido && PROCEDIMENTO_SEM_ESPACO.has(chave) && !valor) {
      saida += LINHA_VAZIA_PROCEDIMENTO;
    } else if (valor) {
      saida += valor;
    } else {
      saida += html.slice(abre, lido.fim);
    }
    cursor = lido.fim;
  }
  return saida;
}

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

function negritoCaixaAlta(html) {
  const visivel = textoSemTag(html).replace(/\s+/g, " ").trim();
  if (visivel.length <= 6) return html;
  const letras = Array.from(visivel)
    .filter((caractere) => caractere.toLowerCase() !== caractere.toUpperCase())
    .join("");
  if (!letras || letras !== letras.toUpperCase()) return html;
  return `<strong>${html}</strong>`;
}

export function formatDateBR(isoDate) {
  if (isoDate == null || String(isoDate).trim() === "") return "";
  const bruto = String(isoDate).trim();
  if (/^\d{2}\/\d{2}\/\d{4}/.test(bruto)) return bruto;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(bruto);
  if (!iso) return bruto;
  return `${iso[3]}/${iso[2]}/${iso[1]}${bruto.slice(iso[0].length)}`;
}

export function normalizeTermHtml(inputHtml) {
  if (inputHtml == null || inputHtml === "") return "";
  const juntas = juntarLinhas(linhasDeHtml(inputHtml)).map(marcadorSolto);
  return negritoCaixaAlta(juntas.join("\n"));
}

export function replaceTermVariables(html, ctx) {
  if (html == null || html === "") return "";
  const valores = montarValores(ctx);
  let trabalho = String(html);
  if (!valores["RG DO PACIENTE"]) {
    trabalho = omitirRgAusente(trabalho);
  }
  return normalizeTermHtml(trocarColchetes(trabalho, valores));
}
