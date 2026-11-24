// Apoio da gestão de usuários: ordem e rótulo de cargos e chamadas de perfil de acesso (usado pelo convite e pela ficha).
import { resolveApiUrl } from '../../config/apiEnv';

// Posição de cada perfil de acesso (por código) nas listas; código fora daqui vai para o fim.
export const CODIGO_ORDER = {
  DONO: 1,
  ADMINISTRADOR: 2,
  SOCIO: 3,
  PROFISSIONAL_CLINICO: 4,
  MEDICO: 5,
  ENFERMEIRO: 6,
  BIOMEDICO: 7,
  SECRETARIA: 8,
  APOIO: 9,
};

// Posição de cada cargo (nome em maiúsculas) na lista do convite; cargo fora daqui vai para o fim.
export const ROLE_DISPLAY_ORDER = {
  ADMINISTRADOR: 1,
  GERENTE: 2,
  SOCIO: 3,
  MEDICO: 4,
  DENTISTA: 5,
  BIOMEDICO: 6,
  ESTETICISTA: 7,
  ENFERMEIRO: 8,
  SECRETARIA: 10,
  APOIO: 11,
};

// Só os nomes que precisam de acento; os demais usam a primeira maiúscula.
const CARGO_DISPLAY_LABELS = {
  BIOMEDICO: 'Biomédico',
  MEDICO: 'Médico',
  SOCIO: 'Sócio',
};

/** Nome do cargo pronto para a tela. Vazio para valor inválido e para códigos de sistema (CST_...). */
export function formatCargoLabel(nome) {
  if (typeof nome !== 'string') return '';
  const limpo = nome.trim();
  if (!limpo || limpo.toUpperCase().startsWith('CST_')) return '';
  const rotulo = CARGO_DISPLAY_LABELS[limpo.toUpperCase()];
  if (rotulo) return rotulo;
  return limpo.charAt(0).toUpperCase() + limpo.slice(1).toLowerCase();
}

/**
 * Cria um perfil de acesso e, em seguida, grava as permissões dele (duas chamadas, sem transação:
 * se a segunda falhar o perfil já existe). Devolve o perfil criado.
 */
export async function criarPerfilComPermissoes({ nome, descricao, permissoes, fetchHeaders }) {
  const criar = await fetch(resolveApiUrl('/api/v1/perfis-acesso'), {
    method: 'POST',
    credentials: 'include',
    headers: { ...(await fetchHeaders()), 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome, descricao: descricao || '' }),
  });
  if (!criar.ok) {
    const corpo = await criar.json().catch(() => ({}));
    throw new Error(corpo.message || 'Erro ao criar o novo perfil de acesso.');
  }
  const perfil = await criar.json();

  const gravar = await fetch(resolveApiUrl(`/api/v1/perfis-acesso/${perfil.id}/permissoes`), {
    method: 'PUT',
    credentials: 'include',
    headers: { ...(await fetchHeaders()), 'Content-Type': 'application/json' },
    body: JSON.stringify(permissoes || []),
  });
  if (!gravar.ok) {
    throw new Error('Perfil criado, mas houve erro ao atribuir as permissões.');
  }
  return perfil;
}

/** Substitui as permissões de um perfil existente. fetchHeaders pode ser função ou objeto de cabeçalhos. */
export async function atualizarPermissoesDoPerfil({ perfilId, permissoes, fetchHeaders }) {
  const cabecalhos = typeof fetchHeaders === 'function' ? await fetchHeaders() : fetchHeaders;
  const resposta = await fetch(resolveApiUrl(`/api/v1/perfis-acesso/${perfilId}/permissoes`), {
    method: 'PUT',
    credentials: 'include',
    headers: { ...cabecalhos, 'Content-Type': 'application/json' },
    body: JSON.stringify(permissoes || []),
  });
  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => ({}));
    throw new Error(corpo.message || 'Erro ao atualizar as permissões do perfil.');
  }
  return true;
}
