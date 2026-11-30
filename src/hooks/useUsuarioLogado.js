import { useMemo } from 'react';
import { useOrg } from '../contexts/OrgContext.jsx';

function normalizeRoleCodigo(roleNome) {
  return String(roleNome || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function useUsuarioLogado() {
  const org = useOrg();
  const { roleUserId, roleNome } = org;
  const naAgenda = Boolean(org.apareceNaAgenda);

  return useMemo(
    () => ({
      roleUserId: roleUserId ? String(roleUserId) : '',
      role: normalizeRoleCodigo(roleNome),
      roleNome: roleNome ? String(roleNome) : '',
      ehProfissionalClinico: naAgenda,
      apareceNaAgenda: naAgenda,
    }),
    [roleUserId, roleNome, naAgenda],
  );
}
