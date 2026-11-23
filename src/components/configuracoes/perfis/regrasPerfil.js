// Regras do editor de perfis: tipo, permissões efetivas, dependências, nível,
// resumo por módulo e nomes. Os dados ficam em catalogoModulos.js.
import { PERMISSOES } from "../../../constants/permissoes";
import {
  MODULE_PRIMARY_ROOTS,
  PROTOTYPE_MODULES,
  PROTOTYPE_OPERATIONAL_CODES,
  PRESETS_PERFIS,
  PROTOTYPE_ROOT_CODES,
  SPECIFIC_PREREQUISITES,
} from "./catalogoModulos";

// Ordem dos modelos do sistema e apelidos antigos de nível (nomes de perfil, não de permissão).
const ORDEM_MODELOS = [
  "ADMINISTRADOR",
  "SOCIO",
  "PROFISSIONAL_CLINICO",
  "SECRETARIA",
  "APOIO",
];
export const APELIDOS_NIVEL = {
  NIVEL_5: "ADMINISTRADOR",
  NIVEL_4: "SOCIO",
  NIVEL_3: "PROFISSIONAL_CLINICO",
  NIVEL_2: "SECRETARIA",
  NIVEL_1: "APOIO",
};

// Sensibilidade padrão de propósito: estas ordenações foram capturadas assim.
const porNome = (a, b) =>
  String(a || "").localeCompare(String(b || ""), "pt-BR");

const minusculo = (v) =>
  String(v || "")
    .trim()
    .toLowerCase();

export function moduleKey(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

export function profileType(perfil) {
  if (perfil?.codigo === "DONO") return "dono";
  if (!perfil) return "none";
  return perfil.organizacaoSaudeId ||
    perfil.organizacaoSaudeDona ||
    perfil.organizacaoSaudeDonaId
    ? "cli"
    : "tpl";
}

// O Dono recebe todo o catálogo; estas duas só entram se já estiverem marcadas.
const SO_SE_MARCADA = new Set(["AGENDA_APARECER", "AGENDA_MULTI_VER"]);

export function effectiveProfilePermissions(perfil, ids, catalogo) {
  if (perfil?.codigo !== "DONO") return ids;
  return (catalogo || [])
    .filter((p) => !SO_SE_MARCADA.has(p.codigo) || ids.includes(p.permissaoId))
    .map((p) => p.permissaoId);
}

const chaveModulo = (modulo) => String(modulo?.key || "").toLowerCase();

const ehRaiz = (permissao, modulo) =>
  PROTOTYPE_ROOT_CODES.has(permissao.codigo) ||
  (modulo?.raizes || []).some((r) => r.permissaoId === permissao.permissaoId);

export function getActiveDependentPermissions(permissao, modulo, ids) {
  if (!permissao || !ehRaiz(permissao, modulo)) return [];
  const lista = modulo?.permissions || modulo?.funcoes || [];
  const primaria = (MODULE_PRIMARY_ROOTS[chaveModulo(modulo)] || []).includes(
    permissao.codigo,
  );
  return lista.filter(
    (p) =>
      (ids || []).includes(p.permissaoId) &&
      p.permissaoId !== permissao.permissaoId &&
      (primaria ||
        (SPECIFIC_PREREQUISITES[p.codigo] || []).includes(permissao.codigo)),
  );
}

export function getPrerequisitesForPermission(permissao, modulo, catalogo) {
  if (!permissao) return [];
  const busca = Array.isArray(catalogo) ? catalogo : modulo?.permissions || [];
  const doModulo = modulo?.permissions || busca;
  const ids = new Set();
  const somar = (lista, codigo) => {
    const achada = lista.find((p) => p.codigo === codigo);
    if (achada) ids.add(achada.permissaoId);
  };
  (SPECIFIC_PREREQUISITES[permissao.codigo] || []).forEach((c) =>
    somar(busca, c),
  );
  (MODULE_PRIMARY_ROOTS[chaveModulo(modulo)] || [])
    .filter((c) => c !== permissao.codigo)
    .forEach((c) => somar(doModulo, c));
  return [...ids];
}

// 1 ver, 2 criar, 4 destrutivo, 3 o resto; testado nessa ordem.
export function getPermissionHierarchyRank(permissao) {
  const codigo = String(permissao?.codigo || "").toUpperCase();
  const nome = String(permissao?.nome || "")
    .trim()
    .toLowerCase();
  const nomeComeca = (...ps) => ps.some((p) => nome.startsWith(p));
  const termina = (...ss) => ss.some((s) => codigo.endsWith(s));
  if (
    termina("_VER") ||
    codigo.includes("_VER_") ||
    codigo.startsWith("VER_") ||
    nomeComeca("acessar aba", "visualizar", "ver ")
  )
    return 1;
  if (
    termina("_CRIAR", "_CONVIDAR", "_CADASTRAR") ||
    codigo.includes("_CRIAR_") ||
    nomeComeca("criar", "cadastrar", "convidar")
  )
    return 2;
  if (
    termina("_EXCLUIR", "_INATIVAR", "_CANCELAR", "_DELETAR", "_DESATIVAR") ||
    nomeComeca("excluir", "inativar", "cancel", "desativar")
  )
    return 4;
  return 3;
}

export function sortPermissionsByHierarchy(permissoes) {
  if (!Array.isArray(permissoes)) return [];
  const raiz = (p) => (PROTOTYPE_ROOT_CODES.has(p.codigo) ? 0 : 1);
  return [...permissoes].sort(
    (a, b) =>
      raiz(a) - raiz(b) ||
      getPermissionHierarchyRank(a) - getPermissionHierarchyRank(b) ||
      porNome(a.nome, b.nome) ||
      (a.permissaoId || 0) - (b.permissaoId || 0),
  );
}

// Traduz apelido antes de consultar, para o código legado manter o mesmo nível.
export function permissionLevel(permissao) {
  const bruto = String(permissao?.codigo || "");
  const codigo = Object.hasOwn(PERMISSOES, bruto) ? PERMISSOES[bruto] : bruto;
  if (codigo.endsWith("_VER")) return 1;
  return PROTOTYPE_OPERATIONAL_CODES.has(codigo) ? 2 : 3;
}

export function getVisualModuleKey(permissao) {
  if (!permissao) return "";
  const codigo = String(permissao.codigo || "").toUpperCase();
  if (codigo.startsWith("ATENDIMENTO_")) return "atendimento";
  if (codigo.startsWith("PACIENTE_") || codigo === "PDF_EXPORTAR")
    return "pacientes";
  return "";
}

const pertenceAoModulo = (p, modulo) => {
  if (p.codigo === "AGENDA_APARECER") return false;
  const chave =
    getVisualModuleKey(p) ||
    moduleKey(p.moduloCodigo !== undefined ? p.moduloCodigo : p.modulo);
  return modulo.key === chave || modulo.matchModulos.includes(chave);
};

// "Só ver" vem antes de "Tudo": módulo só de ver, todo marcado, é "Só ver".
function estadoModulo(permissions, selected) {
  if (selected.length === 0) return ["0", "Sem acesso"];
  if (selected.every((p) => permissionLevel(p) === 1)) return ["1", "Só ver"];
  if (selected.length === permissions.length) return ["3", "Tudo"];
  const nivel = (n) => permissions.filter((p) => permissionLevel(p) === n);
  const marcada = (p) => selected.includes(p);
  const editar = nivel(2);
  if (
    nivel(1).some(marcada) &&
    editar.length > 0 &&
    editar.every(marcada) &&
    !nivel(3).some(marcada)
  )
    return ["2", "Ver e editar"];
  return ["c", "Personalizado"];
}

export function summarizeModules(catalogo, ids) {
  const marcados = ids || [];
  return PROTOTYPE_MODULES.map((modulo) => {
    const permissions = sortPermissionsByHierarchy(
      (catalogo || []).filter((p) => pertenceAoModulo(p, modulo)),
    );
    const selected = permissions.filter((p) =>
      marcados.includes(p.permissaoId),
    );
    const [k, t] = estadoModulo(permissions, selected);
    const doNivel = (n) => permissions.filter((p) => permissionLevel(p) === n);
    return {
      ...modulo,
      permissions,
      selected,
      viewing: doNivel(1),
      editing: doNivel(2),
      managing: doNivel(3),
      has: selected.length,
      tot: permissions.length,
      k,
      t,
    };
  });
}

const postoDoPerfil = (perfil) => {
  const tipo = profileType(perfil);
  if (tipo === "dono") return -2;
  if (tipo === "cli") return -1;
  const codigo = String(perfil?.codigo || "").toUpperCase();
  const i = ORDEM_MODELOS.indexOf(APELIDOS_NIVEL[codigo] || codigo);
  return i < 0 ? 5 : i;
};

export function sortPrototypeProfiles(perfis) {
  return [...perfis].sort(
    (a, b) => postoDoPerfil(a) - postoDoPerfil(b) || porNome(a.nome, b.nome),
  );
}

// As telas passam a lista de perfis (objetos); aceita também nomes soltos.
const nomeDe = (e) => (typeof e === "string" ? e : e?.nome);

export function generateUniqueProfileName(
  base,
  existentes,
  sufixo = " (Personalizado)",
) {
  const texto = String(base || "Perfil").trim();
  const usados = new Set((existentes || []).map((e) => minusculo(nomeDe(e))));
  const livre = (nome) => !usados.has(minusculo(nome));
  if (livre(texto + sufixo)) return texto + sufixo;
  let n = 2;
  while (!livre(`${texto} (Personalizado ${n})`)) n += 1;
  return `${texto} (Personalizado ${n})`;
}

export function isProfileNameDuplicate(nome, existentes, ignorarId = null) {
  const alvo = minusculo(nome);
  if (!alvo) return false;
  return (existentes || []).some(
    (e) =>
      minusculo(nomeDe(e)) === alvo &&
      !(ignorarId && String(e?.id) === String(ignorarId)),
  );
}

// Nome fixo por código (SOCIO, DONO e apelidos NIVEL_x incluídos); outro código usa o nome salvo.
const NOME_FIXO = {
  SOCIO: "Sócio",
  DONO: "Dono",
  SECRETARIA: PRESETS_PERFIS.SECRETARIA.nome,
  NIVEL_2: PRESETS_PERFIS.SECRETARIA.nome,
  PROFISSIONAL_CLINICO: PRESETS_PERFIS.PROFISSIONAL_CLINICO.nome,
  NIVEL_3: PRESETS_PERFIS.PROFISSIONAL_CLINICO.nome,
  NIVEL_4: PRESETS_PERFIS.PROFISSIONAL_CLINICO.nome,
  ADMINISTRADOR: PRESETS_PERFIS.ADMINISTRADOR.nome,
  NIVEL_5: PRESETS_PERFIS.ADMINISTRADOR.nome,
  APOIO: PRESETS_PERFIS.APOIO.nome,
  NIVEL_1: PRESETS_PERFIS.APOIO.nome,
};
export const nomeFixoDoPerfil = (perfil) =>
  NOME_FIXO[String(perfil?.codigo || "").toUpperCase()] || perfil?.nome || "";
