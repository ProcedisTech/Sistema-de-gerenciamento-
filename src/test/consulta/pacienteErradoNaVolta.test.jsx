/**
 * Paciente errado ao voltar para a consulta: com o perfil de B aberto e a consulta de A no servidor, "Voltar à consulta"
 * tem de abrir a consulta de A. Sem flushSync no navigate de entrarNaConsulta, o React desenha o CPF de A com a rota
 * ainda /pacientes/B, e o efeito da rota devolve o CPF de B.
 */
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ultimoRoteador } from '../rotas/montarComRoteador.jsx';
import { caminhos } from '../../rotas/caminhos.js';
import { limparAmbienteSnapshot } from '../snapshotConsulta.jsx';
import { pacienteDto } from '../encerrar/cenariosEncerrar.js';
import { TIMEOUT, assentarMuito, clicarBotao, consultaDto, emConsulta, montarApp, resumoDto } from './appConsulta.jsx';

vi.mock('../../lib/supabaseClient.js', async () => (await import('../encerrar/servidorEncerrarFalso.js')).supabaseFalso());
vi.mock('../../contexts/AvisosProvider.jsx', async () => (await import('./canalAvisosTeste.jsx')).avisosProviderFalso());

const ID_B = '33333333-3333-4333-8333-3333333333bb';
const pacienteB = { ...pacienteDto, id: ID_B, nomeCompleto: 'Beatriz Lima', cpf: '11144477735' };

describe('Voltar à consulta com o perfil de outro paciente aberto', () => {
  afterEach(() => {
    limparAmbienteSnapshot();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('abre a consulta de A, não a de B', async () => {
    const consultaA = consultaDto();
    await montarApp({
      caminho: caminhos.paciente(ID_B),
      rotas: [
        ['GET', /^\/api\/v1\/atendimentos\/minhas$/, () => [resumoDto(consultaA)]],
        ['GET', new RegExp(`^/api/v1/atendimentos/${consultaA.id}$`), () => consultaA],
        ['GET', /^\/api\/v1\/pacientes(\/search)?$/, () => ({ content: [pacienteDto, pacienteB], totalElements: 2, totalPages: 1, number: 0, size: 20 })],
        ['GET', new RegExp(`^/api/v1/pacientes/${ID_B}$`), () => pacienteB],
      ],
    });
    await assentarMuito(4);
    clicarBotao('Voltar à consulta de Maria Souza');
    await assentarMuito(6);

    expect(ultimoRoteador().state.location.pathname).toBe(caminhos.consulta());
    expect(emConsulta()).toBe(true);
    expect(screen.queryAllByText(/Maria Souza/).length).toBeGreaterThan(0);
    expect(screen.queryAllByText(/Beatriz Lima/)).toHaveLength(0);
  }, TIMEOUT);
});
