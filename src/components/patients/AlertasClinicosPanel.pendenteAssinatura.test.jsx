import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AlertasClinicosPanel } from './AlertasClinicosPanel.jsx';

const TEXTO = 'Há anamnese respondida e ainda não assinada. Não vale como ficha até a assinatura.';
const ID = '3f1c2a9e-5b7d-4c1a-9e0f-1a2b3c4d5e6f';

const base = {
  temVigente: false,
  vigenteEm: null,
  vigenteAssinada: false,
  alergiasAlimentares: [],
  alergiasPrincipioAtivo: [],
  medicamentosEmUso: [],
  condicoesSaude: [],
  declaracoesCriticas: [],
  declaracoesDemais: [],
  historicoFamiliar: [],
  historico: [],
};
const vigente = {
  ...base,
  temVigente: true,
  vigenteEm: '2026-08-18T12:00:00Z',
  vigenteAssinada: true,
  medicamentosEmUso: [{ id: '8', nome: 'Losartana' }],
};

const renderHub = (resumo) => render(<AlertasClinicosPanel variant="hub" resumo={resumo} />);

describe('AlertasClinicosPanel: linha de anamnese pendente de assinatura', () => {
  it('regra 1: sem vigente, com pendente, mostra a linha junto de "Nenhuma anamnese preenchida."', () => {
    renderHub({ ...base, pendenteAssinaturaId: ID });
    expect(screen.getByText('Nenhuma anamnese preenchida.')).toBeInTheDocument();
    expect(screen.getByText(TEXTO)).toBeInTheDocument();
  });

  it('regra 2: com vigente, com pendente, mostra a linha', () => {
    renderHub({ ...vigente, pendenteAssinaturaId: ID });
    expect(screen.getByRole('button', { name: /1 Medicamento em uso/i })).toBeInTheDocument();
    expect(screen.getByText(TEXTO)).toBeInTheDocument();
  });

  it.each([
    ['sem vigente, null', { ...base, pendenteAssinaturaId: null }],
    ['sem vigente, ausente', { ...base }],
    ['com vigente, null', { ...vigente, pendenteAssinaturaId: null }],
    ['com vigente, ausente', { ...vigente }],
  ])('regra 3: %s, a linha NÃO aparece', (_nome, resumo) => {
    renderHub(resumo);
    expect(screen.queryByText(/ainda não assinada/)).not.toBeInTheDocument();
    expect(screen.queryByText(TEXTO)).not.toBeInTheDocument();
  });

  it.each([
    ['sem vigente', { ...base, pendenteAssinaturaId: ID }],
    ['com vigente', { ...vigente, pendenteAssinaturaId: ID }],
  ])('regra 4: %s, a linha é só texto (sem botão, link nem role=alert)', (_nome, resumo) => {
    renderHub(resumo);
    const linha = screen.getByText(TEXTO);
    expect(linha.tagName).toBe('P');
    expect(linha.querySelector('button, a, [role="button"], [role="link"]')).toBeNull();
    expect(linha.closest('button, a')).toBeNull();
    expect(linha).not.toHaveAttribute('role');
    expect(linha.closest('[role="alert"]')).toBeNull();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('regra 6: a variante lateral não mostra a linha', () => {
    render(
      <AlertasClinicosPanel
        variant="sidebar"
        resumo={{ ...vigente, pendenteAssinaturaId: ID }}
        alertasPerfil={[]}
        alertasAnamnese={[]}
      />,
    );
    expect(screen.queryByText(/ainda não assinada/)).not.toBeInTheDocument();
  });
});

