import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RoleGuard, PERMISSOES } from './RoleGuard';
import * as OrgContextModule from '../../contexts/OrgContext';

vi.mock('../../contexts/OrgContext', () => ({ useOrg: vi.fn() }));

// As 19 combinações capturadas do código antigo estão em constants/permissoesCaptura.test.js.
function guarda(papel, permissoes, props = {}) {
  vi.mocked(OrgContextModule.useOrg).mockReturnValue({ papel, permissoes });
  return render(
    <RoleGuard {...props}>
      <div>conteudo protegido</div>
    </RoleGuard>,
  );
}

describe('RoleGuard', () => {
  it('mostra o conteúdo protegido para quem possui a permissão exigida (requiredPermission)', () => {
    guarda('SECRETARIA', [PERMISSOES.PACIENTE_VER], { requiredPermission: PERMISSOES.PACIENTE_VER });
    expect(screen.getByText('conteudo protegido')).toBeTruthy();
  });

  it('sem a permissão e com showError: some o conteúdo e aparece "Acesso Restrito"', () => {
    guarda('SECRETARIA', [PERMISSOES.PACIENTE_VER], {
      requiredPermission: PERMISSOES.PACIENTE_GALERIA_VER,
      showError: true,
    });
    expect(screen.queryByText('conteudo protegido')).toBeNull();
    expect(screen.getByText('Acesso Restrito')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('sem a permissão e sem showError: não mostra nada', () => {
    const { container } = guarda('SECRETARIA', [], { requiredPermission: PERMISSOES.AGENDA_VER });
    expect(container.textContent).toBe('');
    expect(screen.queryByText('Acesso Restrito')).toBeNull();
  });

  it('anyPermission: basta uma das permissões', () => {
    guarda('SECRETARIA', [PERMISSOES.AGENDA_VER], {
      anyPermission: [PERMISSOES.AGENDA_VER, PERMISSOES.PACIENTE_GALERIA_VER],
    });
    expect(screen.getByText('conteudo protegido')).toBeTruthy();
  });

  it('requiredPermissions: todas precisam estar presentes; faltando uma, mostra o fallback', () => {
    guarda('SECRETARIA', [PERMISSOES.AGENDA_VER], {
      requiredPermissions: [PERMISSOES.AGENDA_VER, PERMISSOES.ACESSO_CONFIGURACOES_VER],
      fallback: <span>Acesso Negado</span>,
    });
    expect(screen.queryByText('conteudo protegido')).toBeNull();
    expect(screen.getByText('Acesso Negado')).toBeTruthy();
  });

  it('Dono aguarda as permissões contextuais: lista vazia não mostra o conteúdo protegido', () => {
    guarda('DONO', [], { requiredPermission: PERMISSOES.ACESSO_PERFIL_EDITAR });
    expect(screen.queryByText('conteudo protegido')).toBeNull();
  });

  it('allowedRoles: papel fora da lista é barrado mesmo com a permissão; lista vazia barra todos', () => {
    const { container, unmount } = guarda('DONO', [PERMISSOES.AGENDA_VER], {
      allowedRoles: ['SECRETARIA'],
      requiredPermission: PERMISSOES.AGENDA_VER,
    });
    expect(container.textContent).toBe('');
    unmount();
    const outro = guarda('SECRETARIA', [PERMISSOES.AGENDA_VER], { allowedRoles: [] });
    expect(outro.container.textContent).toBe('');
  });

  it('condition vence as permissões; falsa barra mesmo com a permissão', () => {
    const { unmount } = guarda('SECRETARIA', [PERMISSOES.AGENDA_VER], {
      condition: true,
      requiredPermission: PERMISSOES.PACIENTE_VER,
    });
    expect(screen.getByText('conteudo protegido')).toBeTruthy();
    unmount();
    const barrado = guarda('SECRETARIA', [PERMISSOES.AGENDA_VER], {
      condition: false,
      requiredPermission: PERMISSOES.AGENDA_VER,
    });
    expect(barrado.container.textContent).toBe('');
  });

  it('minLevel junto de permissão é ignorado; apelido legado não é traduzido', () => {
    const { unmount } = guarda('SECRETARIA', [PERMISSOES.AGENDA_VER], {
      requiredPermission: PERMISSOES.AGENDA_VER,
      minLevel: 'NIVEL_5',
    });
    expect(screen.getByText('conteudo protegido')).toBeTruthy();
    unmount();
    const legado = guarda('SECRETARIA', [PERMISSOES.AGENDA_VER], { requiredPermission: 'CONFIRMACAO_GERENCIAR' });
    expect(legado.container.textContent).toBe('');
  });

  it('minLevel sozinho usa o peso do perfil; sem nenhuma prop, passa', () => {
    const { container, unmount } = guarda('SECRETARIA', [], { minLevel: 'NIVEL_3' });
    expect(container.textContent).toBe('');
    unmount();
    guarda('DONO', [], { minLevel: 'NIVEL_5' });
    expect(screen.getByText('conteudo protegido')).toBeTruthy();
  });
});
