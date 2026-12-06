// Leitura do "o que mudou" de uma linha da auditoria (antes -> depois), usada no detalhe e no modal.
// Rótulo -> chaves (camelCase e snake_case) que usam esse rótulo.
const CHAVES_POR_ROTULO = {
  Nome: ["nome"],
  "Nome Completo": ["nomeCompleto", "nome_completo"],
  CPF: ["cpf"],
  "E-mail": ["email"],
  Telefone: ["telefone"],
  Celular: ["celular"],
  "Data de Nascimento": ["dataNascimento", "data_nascimento"],
  "Estado Civil": ["estadoCivil", "estadoCivilId", "estado_civil_id"],
  Profissão: ["profissao", "profissaoId", "profissao_id"],
  Cargo: ["role", "roleId", "role_id"],
  "Perfil de Acesso": ["perfilAcesso", "perfilAcessoId", "perfil_acesso_id"],
  Especialidades: ["especialidades"],
  Status: ["ativo"],
  CEP: ["cep"],
  "Endereço / Logradouro": ["logradouro"],
  Rua: ["enderecoRua"],
  Número: ["numero", "enderecoNumero"],
  Complemento: ["complemento"],
  Bairro: ["bairro", "enderecoBairro"],
  Cidade: ["cidade", "enderecoCidade"],
  "UF / Estado": ["uf", "enderecoEstado"],
  Observações: ["observacoes"],
  Observação: ["observacao"],
  "Horário de Início": ["horaInicio"],
  "Horário de Término": ["horaFim"],
  "Data do Agendamento": ["dataAgendamento"],
  Descrição: ["descricao"],
  Título: ["titulo"],
  "Preço / Valor": ["preco"],
  Valor: ["valor"],
};

const ROTULO_POR_CHAVE = new Map(
  Object.entries(CHAVES_POR_ROTULO).flatMap(([rotulo, chaves]) =>
    chaves.map((chave) => [chave, rotulo]),
  ),
);

function nomeLegivel(chave) {
  const conhecido = ROTULO_POR_CHAVE.get(chave);
  if (conhecido) return conhecido;
  const palavras = String(chave)
    .replace(/_/g, " ")
    .replace(/([A-Z])/g, " $1")
    .replace(/^\s+|\s+$/g, "");
  return palavras.charAt(0).toUpperCase() + palavras.slice(1);
}

export function textoDoValor(valor) {
  if (valor === null || valor === undefined || valor === "")
    return "Não informado";
  if (typeof valor === "boolean")
    return valor ? "Sim (Ativo)" : "Não (Inativo)";
  return typeof valor === "object"
    ? JSON.stringify(valor, null, 2)
    : String(valor);
}

export const estruturado = (v) => typeof v === "object" && v !== null;

// Texto que é JSON de objeto/lista vira estrutura; qualquer outra coisa fica como veio.
function desserializar(bruto) {
  if (typeof bruto !== "string") return bruto;
  try {
    const lido = JSON.parse(bruto);
    return estruturado(lido) ? lido : bruto;
  } catch {
    return bruto;
  }
}

const ALTERNATIVAS_SETA = "(?:->|[\\u2190-\\u21FF\\u2790-\\u27BF])";
const PADRAO_COM_SETA = new RegExp(
  `([^(),;]+?)\\s*\\(\\s*'([^']*)'\\s*${ALTERNATIVAS_SETA}\\s*'([^']*)'\\s*\\)`,
  "g",
);
const PADRAO_ALTERADO_DE =
  /([^(),;]+?)\s+alterad[oa]\s+de\s+'([^']*)'\s+para\s+'([^']*)'/gi;

// Descrições antigas trazem a diferença em texto: "Campo ('a' ➔ 'b')" ou "Campo alterado de 'a' para 'b'".
function extrairDiferencas(texto) {
  if (!texto) return [];
  const comSeta = [...texto.matchAll(PADRAO_COM_SETA)].map(
    ([, campo, antes, depois]) => ({
      campo: campo
        .split(/Alterado:/i)
        .pop()
        .trim(),
      antes,
      depois,
    }),
  );
  if (comSeta.length) return comSeta;
  return [...texto.matchAll(PADRAO_ALTERADO_DE)].map(
    ([, campo, antes, depois]) => ({ campo: campo.trim(), antes, depois }),
  );
}
const CORTES_DA_DESCRICAO = [
  " — Alterado:",
  " - Alterado:",
  " (Nome alterado de ",
];

export function semTrechoDeAlteracao(texto) {
  if (!texto) return "";
  // O primeiro marcador da lista que existir ganha, não o mais à esquerda.
  const corte = CORTES_DA_DESCRICAO.map((c) => texto.indexOf(c)).find(
    (p) => p >= 0,
  );
  return (corte === undefined ? texto : texto.slice(0, corte)).trim();
}

// Campos que mudaram entre dois objetos, na ordem: chaves de "antes" e depois as novas de "depois".
function camposQueMudaram(antes, depois) {
  const chaves = new Set([...Object.keys(antes), ...Object.keys(depois)]);
  const mudados = [];
  for (const k of chaves) {
    if (JSON.stringify(antes[k]) !== JSON.stringify(depois[k])) {
      mudados.push({ campo: nomeLegivel(k), antes: antes[k], depois: depois[k] });
    }
  }
  return mudados;
}

export function levantarAlteracoes(registro, textoDescricao) {
  const antes = desserializar(registro.dadosAntigos);
  const depois = desserializar(registro.dadosNovos);
  const mudados =
    estruturado(antes) && estruturado(depois) ? camposQueMudaram(antes, depois) : [];
  return {
    campos: mudados.length > 0 ? mudados : extrairDiferencas(textoDescricao),
    antes,
    depois,
  };
}

