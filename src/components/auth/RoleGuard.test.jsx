import { cleanup, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useOrg } from '../../contexts/OrgContext';
import { PERMISSOES, RoleGuard } from './RoleGuard';

vi.mock('../../contexts/OrgContext', () => ({ useOrg: vi.fn() }));

const { AGENDA_VER, PACIENTE_VER, PACIENTE_GALERIA_VER } = PERMISSOES;
const SEGREDO = 'conteudo protegido';

// Monta o guarda para um perfil e responde se o filho apareceu e o que ficou na tela.
function tentar(props, permissoes = [], papel = 'SECRETARIA') {
  cleanup();
  useOrg.mockReturnValue({ papel, permissoes });
  const { container } = render(
    <RoleGuard {...props}>
      <p>{SEGREDO}</p>
    </RoleGuard>,
  );
  return { entrou: screen.queryByText(SEGREDO) !== null, texto: container.textContent };
}

const BARRADO_MUDO = { entrou: false, texto: '' };
const LIBERADO = { entrou: true, texto: SEGREDO };

describe('guarda por permissão', () => {
  it('requiredPermission que o usuário tem libera os filhos', () => {
    expect(tentar({ requiredPermission: PACIENTE_VER }, [PACIENTE_VER])).toEqual(LIBERADO);
  });

  it('negado com showError troca os filhos pelo alerta de acesso restrito', () => {
    const r = tentar({ requiredPermission: PACIENTE_GALERIA_VER, showError: true }, [PACIENTE_VER]);
    expect(r.entrou).toBe(false);
    expect(screen.getByRole('alert').textContent).toContain('Acesso Restrito');
  });

  it('negado sem showError fica em branco', () => {
    expect(tentar({ requiredPermission: AGENDA_VER })).toEqual(BARRADO_MUDO);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('anyPermission se contenta com uma da lista', () => {
    const lista = [AGENDA_VER, PACIENTE_GALERIA_VER];
    expect(tentar({ anyPermission: lista }, [AGENDA_VER])).toEqual(LIBERADO);
    expect(tentar({ anyPermission: lista }, [PACIENTE_VER])).toEqual(BARRADO_MUDO);
  });

  it('requiredPermissions cobra a lista inteira e usa o fallback na falta', () => {
    const props = {
      requiredPermissions: [AGENDA_VER, PERMISSOES.ACESSO_CONFIGURACOES_VER],
      fallback: <em>Acesso Negado</em>,
    };
    expect(tentar(props, [AGENDA_VER])).toEqual({ entrou: false, texto: 'Acesso Negado' });
    expect(tentar(props, props.requiredPermissions)).toEqual(LIBERADO);
  });

  it('ser Dono não adianta enquanto a lista de permissões está vazia', () => {
    const props = { requiredPermission: PERMISSOES.ACESSO_PERFIL_EDITAR };
    expect(tentar(props, [], 'DONO')).toEqual(BARRADO_MUDO);
  });
});

describe('precedência entre as props', () => {
  it('allowedRoles barra antes de olhar a permissão, inclusive quando vazio', () => {
    const props = { requiredPermission: AGENDA_VER, allowedRoles: ['SECRETARIA'] };
    expect(tentar(props, [AGENDA_VER], 'DONO')).toEqual(BARRADO_MUDO);
    expect(tentar({ allowedRoles: [] }, [AGENDA_VER])).toEqual(BARRADO_MUDO);
    expect(tentar(props, [AGENDA_VER])).toEqual(LIBERADO);
  });

  it('condition decide sozinha, para liberar ou para barrar', () => {
    const libera = { condition: true, requiredPermission: PACIENTE_VER };
    const barra = { condition: false, requiredPermission: AGENDA_VER };
    expect(tentar(libera, [AGENDA_VER])).toEqual(LIBERADO);
    expect(tentar(barra, [AGENDA_VER])).toEqual(BARRADO_MUDO);
  });

  it('com permissão pedida o minLevel não conta, e código antigo não vira o novo', () => {
    const props = { requiredPermission: AGENDA_VER, minLevel: 'NIVEL_5' };
    expect(tentar(props, [AGENDA_VER])).toEqual(LIBERADO);
    const antigo = { requiredPermission: 'CONFIRMACAO_GERENCIAR' };
    expect(tentar(antigo, [AGENDA_VER])).toEqual(BARRADO_MUDO);
  });

  it('só minLevel compara o peso do perfil; sem regra alguma, passa', () => {
    expect(tentar({ minLevel: 'NIVEL_3' })).toEqual(BARRADO_MUDO);
    expect(tentar({ minLevel: 'NIVEL_5' }, [], 'DONO')).toEqual(LIBERADO);
    expect(tentar({})).toEqual(LIBERADO);
  });
});
