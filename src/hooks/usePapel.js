import { useOrg } from "../contexts/OrgContext";
import { identidadePapel } from "./papel/identidadePapel";
import { capacidadesPapel } from "./papel/capacidadesPapel";
import {
  PERMISSOES,
  PERFIS_ACESSO,
  PESOS_PERFIL,
} from "../constants/permissoes";

export { PERFIS_ACESSO, PERMISSOES, PESOS_PERFIL };

/** Cálculo puro (sem hooks): usePapel e navGrupos.menuParaFuncoes usam a mesma regra. */
export function papelDe({ papel, permissoes = [], roleUserId = "" } = {}) {
  const identidade = identidadePapel(papel);
  const capacidades = capacidadesPapel({
    permissoes: permissoes,
    roleUserId,
    papel,
    identidade,
  });
  return Object.assign(
    { papel, roleUserId, permissoes, PERMISSOES, PERFIS_ACESSO },
    identidade,
    capacidades,
  );
}

export const usePapel = () => papelDe(useOrg());
