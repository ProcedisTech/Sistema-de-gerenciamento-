import { describe, expect, it } from 'vitest';
import { normalizarPedidoTermo } from './pedidoDoTermo.js';

describe('pedidoDoTermo — adaptador único das 3 origens', () => {
  it('normaliza DocumentoAssinadoPacienteDTO + perfilInfo.nomeCompleto mantendo dados de assinatura e selfie', () => {
    const res = normalizarPedidoTermo({
      pacienteCtx: { nome: 'Ana Souza', cpf: '111.222.333-44', rg: 'MG-12.345.678', telefone: '(11) 99999-0000' },
      clinicaInfo: { nome: 'Clínica Sol', endereco: 'Rua A, 10', telefone: '1133334444' },
      perfilInfo: { nomeCompleto: 'Dra. Beatriz Lima', crm: 'CRM 12345' },
      fuso: 'America/Sao_Paulo',
      titulo: 'Termo de Toxina',
      conteudoSnapshot: '<p>Autorizo [NOME DO PROFISSIONAL]</p>',
      assinaturaBase64: 'data:image/png;base64,' + 'A'.repeat(64),
      assinaturaProfissionalBase64: 'data:image/png;base64,' + 'B'.repeat(64),
      selfieUrl: 'https://cdn.procedi.test/selfie.jpg',
      dataAssinatura: '2026-11-25T15:00:00Z',
      ipOrigem: '187.10.20.30',
      statusCodigo: 'ASSINADO',
      conteudoHash: 'abc123hash',
      procedimentoNome: 'Toxina Botulínica',
    });

    expect(res.somentePaciente).toBe(false);
    expect(res.clinicaCtx.nome).toBe('Clínica Sol');
    expect(res.profissionalCtx.nome).toBe('Dra. Beatriz Lima');
    expect(res.profissionalCtx.crm).toBe('CRM 12345');
    expect(res.nomeProcedimento).toBe('Toxina Botulínica');
    expect(res.dataHora).toMatch(/25\/11\/2026/);
    expect(res.ipAddress).toBe('187.10.20.30');
    expect(res.conteudoHash).toBe('abc123hash');
    expect(res.situacao).toBe('Assinado');
    expect(res.assinaturaPacienteBruta).toContain('AAAA');
    expect(res.assinaturaProfissionalBruta).toContain('BBBB');
    expect(res.selfieBruta).toBe('https://cdn.procedi.test/selfie.jpg');
  });

  it('DJ-06: nome do profissional vindo do servidor/metadados prevalece sobre perfilInfo logado', () => {
    const res = normalizarPedidoTermo({
      perfilInfo: { nomeCompleto: 'Secretária Logada' },
      metadados: {
        pacienteNome: 'Carlos Silva',
        profissionalNome: 'Dr. Marcos Signatário',
        dataHora: '01/12/2026 10:30',
        ipAddress: '10.0.0.5',
      },
      titulo: 'Termo',
      conteudo: '<p>Texto</p>',
    });

    expect(res.pacienteCtx.nome).toBe('Carlos Silva');
    expect(res.profissionalCtx.nome).toBe('Dr. Marcos Signatário');
    expect(res.situacao).toBe('Assinado');
  });

  it('DJ-05: sessão pública com campos planos de StatusSessaoExternaResponse oculta assinatura do profissional', () => {
    const res = normalizarPedidoTermo({
      sessao: {
        titulo: 'Termo Externo',
        conteudoSnapshot: '<p>Olá [NOME DO PACIENTE] — [NOME DA CLÍNICA] — [NOME DO PROFISSIONAL]</p>',
        clinicaNome: 'Clínica Luz',
        clinicaCnpj: '12.345.678/0001-99',
        clinicaEndereco: 'Av. Paulista, 100',
        clinicaContato: '11988887777',
        profissionalNome: 'Dra. Carla',
        profissionalDoc: 'CRM 99',
        pacienteNome: 'Maria Oliveira',
        pacienteCpf: '123.456.789-01',
        pacienteContato: '11977776666',
        procedimentoNome: 'Bioestimulador',
        fusoHorario: 'America/Manaus',
        assinaturaProfissional: 'data:image/png;base64,' + 'P'.repeat(64),
      },
      assinaturaPaciente: 'data:image/png;base64,' + 'A'.repeat(64),
      assinaturaProfissional: 'data:image/png;base64,' + 'P'.repeat(64),
      selfieUrl: 'data:image/jpeg;base64,' + 'S'.repeat(64),
      metadados: { dataHora: '02/12/2026 14:00:00', origem: 'publico' },
    });

    expect(res.somentePaciente).toBe(true);
    expect(res.assinaturaProfissionalBruta).toBe('');
    expect(res.assinaturaPacienteBruta).toContain('AAAA');
    expect(res.clinicaCtx).toMatchObject({
      nome: 'Clínica Luz',
      cnpj: '12.345.678/0001-99',
      endereco: 'Av. Paulista, 100',
      telefone: '11988887777',
    });
    expect(res.pacienteCtx).toMatchObject({
      nome: 'Maria Oliveira',
      cpf: '123.456.789-01',
      telefone: '11977776666',
    });
    expect(res.profissionalCtx).toMatchObject({
      nome: 'Dra. Carla',
      crm: 'CRM 99',
    });
    expect(res.nomeProcedimento).toBe('Bioestimulador');
  });

  it('termo em branco não marca situação Assinado nem carrega assinatura', () => {
    const res = normalizarPedidoTermo({
      titulo: 'Termo em branco',
      conteudo: '<p>Texto</p>',
      pacienteCtx: { nome: 'João' },
      clinicaCtx: { nome: 'Clínica' },
      profissionalCtx: { nome: 'Dra. Ana' },
    });

    expect(res.somentePaciente).toBe(false);
    expect(res.situacao).toBe('');
    expect(res.assinaturaPacienteBruta).toBe('');
    expect(res.assinaturaProfissionalBruta).toBe('');
  });

  it('termo recusado limpa assinatura do paciente e marca situação Recusado pelo paciente', () => {
    const res = normalizarPedidoTermo({
      titulo: 'Termo',
      conteudo: 'Corpo',
      assinaturaBase64: 'data:image/png;base64,' + 'A'.repeat(64),
      statusCodigo: 'RECUSADO',
      recusadoEm: '2026-11-25T12:00:00Z',
    });

    expect(res.recusado).toBe(true);
    expect(res.situacao).toBe('Recusado pelo paciente');
    expect(res.assinaturaPacienteBruta).toBe('');
    expect(res.recusadoEm).toMatch(/25\/11\/2026/);
  });
});
