import { beforeEach, describe, expect, it, vi } from 'vitest';

const registro = vi.hoisted(() => ({
  saves: [],
  textCalls: [],
  addImageCalls: [],
}));

vi.mock('jspdf', async (importOriginal) => {
  const atual = await importOriginal();
  const RealJsPDF = atual.jsPDF || atual.default;

  class RealTrackedJsPDF extends RealJsPDF {
    constructor(opts) {
      super(opts);
      const origText = this.text.bind(this);
      const origAddImage = this.addImage.bind(this);

      this.text = (...args) => {
        registro.textCalls.push(args);
        return origText(...args);
      };
      this.addImage = (...args) => {
        registro.addImageCalls.push(args);
        return origAddImage(...args);
      };
      this.save = (nome) => {
        registro.saves.push(nome);
      };
    }
  }

  return {
    ...atual,
    default: RealTrackedJsPDF,
    jsPDF: RealTrackedJsPDF,
  };
});

import { generateFichaPacientePdf, generateTermoPdf } from './pdfGenerator.js';

const PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// 1x1 JPEG válido mínimo para exercitar decodificador JPEG real do jsPDF 4.2.1
const JPEG_VALIDO =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

describe('pdfGenerator com jsPDF@4.2.1 REAL (V-08 / V-09)', () => {
  beforeEach(() => {
    registro.saves.length = 0;
    registro.textCalls.length = 0;
    registro.addImageCalls.length = 0;
  });

  it('generateTermoPdf gera PDF real válido sem lançar erro (assinado, com parágrafos HTML, entidades e selfie)', async () => {
    const doc = await generateTermoPdf({
      titulo: 'Termo de Toxina Botulínica',
      conteudoSnapshot:
        '<p>Eu, [NOME DO PACIENTE], autorizo &amp; concordo com [NOME DO PROFISSIONAL].</p>' +
        Array.from({ length: 45 }, (_v, i) => `<p>Cláusula ${i + 1}: Procedimento [PROCEDIMENTO] &quot;teste&quot;.</p>`).join(''),
      pacienteCtx: { nome: 'Ana Souza', cpf: '123.456.789-01', telefone: '(11) 99999-0000' },
      clinicaInfo: { nome: 'Clínica Procedi', endereco: 'Av. Paulista, 1000', telefone: '1133334444' },
      perfilInfo: { nomeCompleto: 'Dra. Beatriz', crm: 'CRM-SP 12345' },
      assinaturaBase64: PNG_1X1,
      assinaturaProfissionalBase64: PNG_1X1,
      selfieUrl: JPEG_VALIDO,
      dataAssinatura: '2026-12-01T14:30:00Z',
      ipOrigem: '187.10.20.30',
      conteudoHash: 'sha256-abcdef',
      procedimentoNome: 'Toxina Botulínica',
      fileName: 'termo_real.pdf',
    });

    expect(registro.saves).toEqual(['termo_real.pdf']);
    expect(registro.addImageCalls).toHaveLength(3);
    for (const call of registro.textCalls) {
      expect(typeof call[0]).toBe('string');
      expect(Number.isFinite(call[1])).toBe(true);
      expect(Number.isFinite(call[2])).toBe(true);
    }
    const textosEmitidos = registro.textCalls.map((c) => c[0]);
    expect(textosEmitidos.some((t) => t.includes('autorizo & concordo com Dra. Beatriz'))).toBe(true);
    expect(textosEmitidos.some((t) => t.includes('IP do aceite: 187.10.20.30'))).toBe(true);
    expect(textosEmitidos).toContain('REGISTRO DE INTEGRIDADE E AUDITORIA');
    expect(textosEmitidos).toContain('TERMO DE CONSENTIMENTO');
    expect(doc.internal.getNumberOfPages()).toBeGreaterThanOrEqual(2);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(1000);
  });

  it('generateTermoPdf ignora placeholders inválidos (selfie fake, SVG) e mantém apenas assinatura do paciente no link público (DJ-05)', async () => {
    const doc = await generateTermoPdf({
      sessao: {
        titulo: 'Termo Público',
        conteudoSnapshot: '<p>Texto do link público para [NOME DO PACIENTE].</p>',
        clinicaNome: 'Clínica Luz',
        profissionalNome: 'Dr. Lucas',
        pacienteNome: 'Carlos Dias',
        pacienteCpf: '111.222.333-44',
        assinaturaProfissional: PNG_1X1,
      },
      assinaturaPaciente: PNG_1X1,
      selfieUrl: 'data:image/jpeg;base64,selfie',
      metadados: { dataHora: '02/12/2026 10:00:00', origem: 'publico' },
    });

    expect(registro.saves).toHaveLength(1);
    // Só a assinatura do paciente entra: DJ-05 omite assinaturaProfissional e validador rejeita selfie fake
    expect(registro.addImageCalls).toHaveLength(1);
    const textosEmitidos = registro.textCalls.map((c) => c[0]);
    expect(textosEmitidos).toContain('ASSINATURA DO PACIENTE');
    expect(textosEmitidos).not.toContain('PROFISSIONAL');
    expect(textosEmitidos.some((t) => t.includes('Carlos Dias'))).toBe(true);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(500);
  });

  it('generateFichaPacientePdf é síncrona e gera PDF real completo com *Display, RG, estetica, plano, documentos e fotos', () => {
    const doc = generateFichaPacientePdf({
      clinicaCtx: { nome: 'Clínica Procedi' },
      pacienteCtx: {
        nome: 'Maria Clara',
        cpfDisplay: '123.456.789-01',
        rgDisplay: 'MG-12.345.678',
        nascimentoDisplay: '10/05/1990',
        idadeDisplay: '36 anos',
        sexoDisplay: 'Feminino',
        telefoneDisplay: '(11) 98888-7777',
        emailDisplay: 'maria@procedi.test',
        enderecoDisplay: 'Rua das Flores, 100',
        cidadeUfDisplay: 'Belo Horizonte/MG',
        profissaoDisplay: 'Arquiteta',
        origemIndicacaoDisplay: 'Instagram',
      },
      numeroProntuario: '123.456.789-01',
      statusLabel: 'Ativo',
      estatisticas: {
        ultimaVisitaDisplay: '01/12/2026',
        proximoRetornoDisplay: '15/01/2027',
        responsavelTecnicoNome: 'Dra. Helena',
        responsavelTecnicoRegistro: 'CRM 9999',
      },
      canSeeProntuario: true,
      canSeeDocumentos: true,
      canSeeGaleria: true,
      perfilClinico: {
        alergias: [{ nome: 'Dipirona' }],
        medicamentosEmUso: [{ nome: 'Vitamina D' }],
      },
      anamneseEstetica: {
        queixaPrincipal: 'Linhas de expressão',
        fotoprotetor: 'Diário',
      },
      historico: {
        procedimentos: [
          {
            dataDisplay: '01/12/2026',
            nome: 'Toxina Botulínica',
            regiaoDisplay: 'Glabela',
            profissional: 'Dra. Helena',
            intercorrenciaDisplay: 'Nenhuma',
          },
        ],
        planoAtivo: {
          nomeDisplay: 'Plano Facial 2026',
          dataCriacaoDisplay: '10/11/2026',
          sessoesFeitas: 1,
          sessoesTotal: 3,
          percentualDisplay: '33%',
        },
      },
      documentos: [
        { dataDisplay: '01/12/2026', titulo: 'Termo Toxina', situacao: 'Assinado' },
      ],
      fotos: [
        {
          rotulo: 'Toxina Botulínica',
          dataDisplay: '01/12/2026',
          itens: [
            { anguloDisplay: 'Antes — ANTES' },
            { anguloDisplay: 'Antes — ANTES' },
            { anguloDisplay: 'Pós-Imediato — POS IMEDIATO' },
          ],
        },
      ],
    });

    expect(registro.saves).toHaveLength(1);
    for (const call of registro.textCalls) {
      expect(typeof call[0]).toBe('string');
      expect(Number.isFinite(call[1])).toBe(true);
      expect(Number.isFinite(call[2])).toBe(true);
    }
    const textosEmitidos = registro.textCalls.map((c) => c[0]);
    expect(textosEmitidos).toContain('MG-12.345.678');
    expect(textosEmitidos).toContain('123.456.789-01');
    expect(textosEmitidos).toContain('ANAMNESE ESTÉTICA');
    expect(textosEmitidos).toContain('DOCUMENTOS ASSINADOS');
    expect(textosEmitidos).toContain('REGISTROS FOTOGRÁFICOS');
    expect(textosEmitidos).toContain('ATENDIMENTOS');
    expect(textosEmitidos).toContain('Antes (2) · Pós-Imediato');
    expect(textosEmitidos.some((t) => t.includes('— ANTES'))).toBe(false);
    expect(textosEmitidos.some((t) => t.includes('Responsável técnico · Dra. Helena · CRM 9999'))).toBe(true);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(1000);
  });
});
