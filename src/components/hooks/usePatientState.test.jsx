import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { usePatientState } from './usePatientState';

vi.mock('./useFusoClinica.js', () => ({
  useFusoClinica: () => ({ fuso: 'America/Sao_Paulo', pronto: true, recarregarFuso: () => {} }),
}));

const wrapper = ({ children }) => <MemoryRouter initialEntries={['/pacientes']}>{children}</MemoryRouter>;
const montar = () => renderHook(() => usePatientState(), { wrapper });

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe('usePatientState: sub-tela e aba ficam no endereço', () => {
  it('o retorno não traz estado de sub-tela nem de aba do perfil', () => {
    const { result } = montar();
    ['patientView', 'setPatientView', 'patientDetailTab', 'setPatientDetailTab'].forEach((chave) => {
      expect(result.current).not.toHaveProperty(chave);
    });
  });

  it('o CPF selecionado nasce nulo mesmo com valores soltos no sessionStorage', () => {
    sessionStorage.setItem('selectedPatientCpf', '111');
    sessionStorage.setItem('activePatientCpf', '222');
    expect(montar().result.current.selectedPatientCpf).toBeNull();
  });

  it('escolher o CPF vale só em memória, sem escrever no storage', () => {
    const gravar = vi.spyOn(Storage.prototype, 'setItem');
    const { result } = montar();
    act(() => result.current.setSelectedPatientCpf('12345678900'));
    expect(result.current.selectedPatientCpf).toBe('12345678900');
    expect(gravar).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('selectedPatientCpf')).toBeNull();
  });

  it('CPF só com espaços ou vazio volta a nulo', () => {
    const { result } = montar();
    act(() => result.current.setSelectedPatientCpf('12345678900'));
    act(() => result.current.setSelectedPatientCpf('  '));
    expect(result.current.selectedPatientCpf).toBeNull();
    act(() => result.current.setSelectedPatientCpf('98765432100'));
    act(() => result.current.setSelectedPatientCpf(''));
    expect(result.current.selectedPatientCpf).toBeNull();
  });
});
