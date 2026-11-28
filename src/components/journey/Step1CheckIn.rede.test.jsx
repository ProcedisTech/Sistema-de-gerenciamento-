import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Step1CheckIn } from './Step1CheckIn.jsx';

function montar(extra = {}) {
  const atual = {
    activeTab: 'existente',
    searchQuery: '',
    selectedPatientCpf: '',
    patients: [{ id: 'p1', nome: 'Ana Costa', cpf: '52998224725', telefone: '11999990000' }],
    nome: '',
    dataNascimento: '',
    idade: '',
    sexo: '',
    estadoCivilId: '',
    profissaoId: '',
    endereco: {},
    cpf: '',
    rg: '',
    email: '',
    step1Errors: {},
    setActiveTab: vi.fn(),
    setSearchQuery: vi.fn(),
    setSelectedPatientCpf: vi.fn(),
    setNome: vi.fn(),
    setDataNascimento: vi.fn(),
    setIdade: vi.fn(),
    setSexo: vi.fn(),
    setEstadoCivilId: vi.fn(),
    setProfissaoId: vi.fn(),
    setEndereco: vi.fn(),
    setCpf: vi.fn(),
    setRg: vi.fn(),
    setTelefone: vi.fn(),
    setEmail: vi.fn(),
    setStep1Errors: vi.fn(),
    selectPatient: vi.fn(),
  };
  return { ...atual, ...extra };
}

describe('rede do check-in', () => {
  it('caminho existente mostra o título, o subtítulo e o paciente', () => {
    const props = montar();
    render(<Step1CheckIn {...props} />);
    expect(screen.getByRole('heading', { name: 'Check-in do Paciente' })).toBeTruthy();
    expect(screen.getByText('Identificação e dados pessoais')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Paciente Existente' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Novo Paciente' })).toBeTruthy();
    fireEvent.click(screen.getByText('Ana Costa'));
    expect(props.selectPatient).toHaveBeenCalled();
  });

  it('caminho novo mostra os blocos e o CPF digitado chega com os mesmos dígitos', () => {
    const props = montar({ activeTab: 'novo' });
    render(<Step1CheckIn {...props} />);
    expect(screen.getByRole('heading', { name: 'Dados Pessoais' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Documentos' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Contato' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Endereço' })).toBeTruthy();
    const cpf = screen.getByPlaceholderText('000.000.000-00');
    fireEvent.change(cpf, { target: { value: '529.982.247-25' } });
    const enviado = String(props.setCpf.mock.calls.at(-1)[0]);
    expect(enviado.replace(/\D/g, '')).toBe('52998224725');
  });

  it('trocar de caminho pede a aba nova e a existente', () => {
    const props = montar();
    render(<Step1CheckIn {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Novo Paciente' }));
    fireEvent.click(screen.getByRole('button', { name: 'Paciente Existente' }));
    const abas = props.setActiveTab.mock.calls.map((c) => c[0]);
    expect(abas).toContain('novo');
    expect(abas).toContain('existente');
  });
});
