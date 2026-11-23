import { useOrg } from "../contexts/OrgContext";
import { identidadePapel } from "./papel/identidadePapel";
import { capacidadesPapel } from "./papel/capacidadesPapel";
import {
  PERMISSOES,
  PERFIS_ACESSO,
  PESOS_PERFIL,
} from "../constants/permissoes";

export { PERMISSOES, PERFIS_ACESSO, PESOS_PERFIL };

/** Cálculo puro (sem hooks): usePapel e navGrupos.menuParaFuncoes usam a mesma regra. */
export function papelDe({ papel, permissoes = [], roleUserId = '' } = {}) {
  const identidade = identidadePapel(papel);
  const { isAtLeast, ...flags } = identidade;
  return {
    papel,
    roleUserId,
    permissoes,
    PERMISSOES,
    PERFIS_ACESSO,
    isAtLeast,
    ...flags,
    ...capacidadesPapel({ permissoes, roleUserId, papel, identidade }),
  };
}
export function usePapel() {
  return papelDe(useOrg());
}
