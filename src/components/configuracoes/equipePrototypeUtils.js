// Fachada: os importadores continuam usando este arquivo; dados e regras moraram em perfis/.
import * as catalogo from "./perfis/catalogoModulos";
import * as regras from "./perfis/regrasPerfil";

export const PROTOTYPE_MODULES = catalogo.PROTOTYPE_MODULES;
export const MODULE_PRIMARY_ROOTS = catalogo.MODULE_PRIMARY_ROOTS;
export const PROTOTYPE_ROOT_CODES = catalogo.PROTOTYPE_ROOT_CODES;
export const PROTOTYPE_OPERATIONAL_CODES = catalogo.PROTOTYPE_OPERATIONAL_CODES;
export const SPECIFIC_PREREQUISITES = catalogo.SPECIFIC_PREREQUISITES;
export const PRESETS_PERFIS = catalogo.PRESETS_PERFIS;

export const moduleKey = regras.moduleKey;
export const getVisualModuleKey = regras.getVisualModuleKey;
export const summarizeModules = regras.summarizeModules;
export const profileType = regras.profileType;
export const permissionLevel = regras.permissionLevel;
export const effectiveProfilePermissions = regras.effectiveProfilePermissions;
export const getPermissionHierarchyRank = regras.getPermissionHierarchyRank;
export const sortPermissionsByHierarchy = regras.sortPermissionsByHierarchy;
export const getActiveDependentPermissions =
  regras.getActiveDependentPermissions;
export const getPrerequisitesForPermission =
  regras.getPrerequisitesForPermission;
export const isProfileNameDuplicate = regras.isProfileNameDuplicate;
export const generateUniqueProfileName = regras.generateUniqueProfileName;
export const sortPrototypeProfiles = regras.sortPrototypeProfiles;

// ---- Onda 1: contagem de funcoes, hierarquia e pendencias da equipe ----
const contaNaAgenda = (perm) => perm?.codigo !== "AGENDA_APARECER";
const pedeSenha = ["ACESSO_COLABORADORES_INATIVAR", "PACIENTE_INATIVAR"];
export const FUNCOES_PEDEM_SENHA = new Set(pedeSenha);

export function catalogFunctionTotal(catalog) {
  return (catalog ?? []).filter(contaNaAgenda).length;
}

export function profileFunctionCount(ids, catalog, isOwner = false) {
  if (isOwner) return catalogFunctionTotal(catalog);
  const permitidos = new Set(
    (catalog ?? []).filter(contaNaAgenda).map((x) => x.permissaoId),
  );
  let total = 0;
  for (const id of ids ?? []) if (permitidos.has(id)) total += 1;
  return total;
}

const compararNomes = (x, y) =>
  String(x || "").localeCompare(String(y || ""), "pt-BR", {
    sensitivity: "base",
  });

export function sortProfilesByHierarchy(profiles, idsByProfile, catalog) {
  const tamanho = (perfil) => {
    if (perfil.codigo === "DONO") return Infinity;
    const ids = idsByProfile?.[perfil.id];
    return ids ? profileFunctionCount(ids, catalog) : -1;
  };
  return [...profiles].sort((a, b) => {
    const ta = tamanho(a);
    const tb = tamanho(b);
    if (ta !== tb) return tb > ta ? 1 : -1;
    return compararNomes(a.nome, b.nome);
  });
}

export function compareMembersByHierarchy(orderedProfiles, nameOf) {
  const rank = (membro) => {
    if (membro.perfilAcessoId == null) return Infinity;
    const alvo = String(membro.perfilAcessoId);
    const achado = orderedProfiles.findIndex(
      (perfil) => String(perfil.id) === alvo,
    );
    return achado === -1 ? Infinity : achado;
  };
  return (a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra < rb ? -1 : 1;
    return compararNomes(nameOf(a), nameOf(b));
  };
}

export function prunePinnedProfileIds(saved, profiles) {
  if (!Array.isArray(saved) || !profiles || profiles.length === 0) return saved;
  const vivos = new Set(profiles.map((perfil) => String(perfil.id)));
  return saved.filter((id) => vivos.has(String(id)));
}

// Mesmos campos da tela: ativo = `ativo !== false`; sem perfil = sem `perfilAcessoId`.
export function contarPrecisamDeVoce(equipe) {
  let pendentes = 0;
  for (const u of equipe ?? [])
    if (u.ativo !== false && !u.perfilAcessoId) pendentes += 1;
  return pendentes;
}
