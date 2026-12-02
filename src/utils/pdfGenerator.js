import { FUSO_PADRAO, formatarInstante, hojeDaClinica } from './datasClinica';
import jsPDF from 'jspdf';
import { replaceTermVariables } from './replaceTermVariables';
import { desenharFicha } from './pdf/fichaPacientePdf';
import { desenharTermo } from './pdf/termoPdf';
import {
  htmlParaParagrafos,
  opcoesDeInstanteComHora,
  resolverImagemParaPdf,
} from './pdf/pdfLeiaute';
import { normalizarPedidoTermo } from './pdf/pedidoDoTermo';

function linhaDaClinica(clinica) {
  const pedacos = [clinica?.nome, clinica?.endereco].filter((parte) => String(parte || '').trim());
  if (clinica?.telefone) pedacos.push(`Contato: ${clinica.telefone}`);
  return pedacos.join(' — ');
}

function subtituloDaClinicaTermo(clinica) {
  return [
    clinica?.endereco,
    clinica?.telefone ? `Contato: ${clinica.telefone}` : '',
  ]
    .filter((parte) => String(parte || '').trim())
    .join(' · ');
}

function linhaDoProfissional(profissional) {
  const registro = profissional?.cpf || profissional?.crm || '';
  if (!profissional?.nome) return registro ? `Registro/CPF: ${registro}` : '';
  return registro ? `${profissional.nome} — Registro/CPF: ${registro}` : profissional.nome;
}

function linhaDoPaciente(paciente) {
  const pedacos = [paciente?.nome].filter((parte) => String(parte || '').trim());
  if (paciente?.cpf) pedacos.push(`CPF: ${paciente.cpf}`);
  if (paciente?.telefone) pedacos.push(`Contato: ${paciente.telefone}`);
  return pedacos.join(' — ');
}

export async function generateTermoPdf(entrada = {}, contextoExtra = {}) {
  const combinado =
    contextoExtra && typeof contextoExtra === 'object' && Object.keys(contextoExtra).length > 0
      ? {
          ...entrada,
          ...contextoExtra,
          metadados: {
            ...(entrada?.metadados && typeof entrada.metadados === 'object' ? entrada.metadados : {}),
            ...(contextoExtra.metadados && typeof contextoExtra.metadados === 'object'
              ? contextoExtra.metadados
              : {}),
          },
        }
      : entrada;
  const pedido = normalizarPedidoTermo(combinado);
  const doc = new jsPDF({ orientation: 'portrait', format: 'a4' });
  const atoOuNome = pedido.procedimentoCtx || pedido.nomeProcedimento;
  const html = replaceTermVariables(String(pedido.conteudo || ''), {
    pac: pedido.pacienteCtx,
    clinica: pedido.clinicaCtx,
    prof: pedido.profissionalCtx,
    procedimento: atoOuNome,
    nomeProcedimento: pedido.nomeProcedimento,
    procedimentos: pedido.procedimentos,
  });

  const paragrafos = htmlParaParagrafos(html);
  const [assinaturaPacienteImagem, assinaturaProfissionalImagem, selfieImagem] = await Promise.all([
    resolverImagemParaPdf(pedido.assinaturaPacienteBruta),
    resolverImagemParaPdf(pedido.assinaturaProfissionalBruta),
    resolverImagemParaPdf(pedido.selfieBruta),
  ]);

  let faixaRecusa = '';
  if (pedido.recusado) {
    faixaRecusa = pedido.recusadoEm
      ? `RECUSADO PELO PACIENTE — ${pedido.recusadoEm}`
      : 'RECUSADO PELO PACIENTE';
  }

  desenharTermo(doc, {
    clinicaNome: String(pedido.clinicaCtx?.nome || '').trim(),
    clinicaSubtitulo: subtituloDaClinicaTermo(pedido.clinicaCtx),
    linhaClinica: linhaDaClinica(pedido.clinicaCtx),
    linhaProfissional: linhaDoProfissional(pedido.profissionalCtx),
    linhaPaciente: linhaDoPaciente(pedido.pacienteCtx),
    linhaProcedimento: pedido.nomeProcedimento,
    tituloMiolo: String(pedido.titulo || '').trim() || 'Termo de Consentimento LGPD',
    tituloOriginal: pedido.titulo,
    corpo: paragrafos.join('\n\n'),
    paragrafos,
    nomePaciente: pedido.pacienteCtx?.nome || '',
    nomeProfissional: pedido.profissionalCtx?.nome || '',
    linhaCpfPaciente: `Paciente · CPF: ${pedido.pacienteCtx?.cpf || ''}`,
    linhaRegistroProfissional: `Profissional · Registro/CPF: ${pedido.profissionalCtx?.cpf || pedido.profissionalCtx?.crm || ''}`,
    carimbo: faixaRecusa,
    origem: pedido.origem,
    somentePaciente: pedido.somentePaciente,
    assinaturaPacienteImagem,
    assinaturaProfissionalImagem,
    selfieImagem,
    dataHora: pedido.dataHora,
    ipAddress: pedido.ipAddress,
    situacao: pedido.situacao,
    conteudoHash: pedido.conteudoHash,
  });
  doc.save(pedido.fileName);
  return doc;
}

function buildFichaFileName(nomePaciente, fuso) {
  const dataStr = hojeDaClinica(fuso); // YYYY-MM-DD
  const bruto = String(nomePaciente || '').trim();
  const semReservados = bruto.replace(/[\\/:*?"<>|]/g, '');
  const comSublinhado = (semReservados || 'paciente').replace(/\s+/g, '_');
  return `ficha_${comSublinhado}_${dataStr}.pdf`;
}

export function generateFichaPacientePdf({
  fileName: nomeSolicitado,
  clinicaCtx: dadosDaClinica,
  pacienteCtx: pessoaDaFicha,
  numeroProntuario: numeroDaFicha,
  dataCadastroDisplay: desdeQuando,
  statusLabel,
  estatisticas: resumo,
  canSeeProntuario: podeVerProntuario,
  canSeeDocumentos: podeVerDocumentos,
  canSeeGaleria: podeVerGaleria,
  perfilClinico: perfil,
  anamneseEstetica,
  historico: atendimentos,
  documentos,
  fotos,
  fuso = FUSO_PADRAO,
}) {
  const agoraMs = Date.now();
  const doc = new jsPDF({ orientation: 'portrait', format: 'a4' });
  const pac = {
    ...(pessoaDaFicha || {}),
    nome: pessoaDaFicha?.nome || pessoaDaFicha?.nomeCompleto || '',
    pacienteDesde: pessoaDaFicha?.pacienteDesde || desdeQuando || '',
  };
  const emitidaEm = formatarInstante(agoraMs, fuso, 'data');
  const geradoEm = formatarInstante(agoraMs, fuso, opcoesDeInstanteComHora());
  const planoAtivo = atendimentos?.planoAtivo || resumo?.planoAtivo || null;

  desenharFicha(doc, {
    clinica: dadosDaClinica,
    paciente: pac,
    numeroProntuario: numeroDaFicha,
    statusLabel,
    emitidaEm,
    geradoEm,
    estatisticas: resumo,
    canSeeProntuario: podeVerProntuario,
    canSeeDocumentos: podeVerDocumentos,
    canSeeGaleria: podeVerGaleria,
    perfilClinico: perfil,
    anamneseEstetica,
    historico: atendimentos,
    planoAtivo,
    documentos,
    fotos,
    profissional: {
      nome: dadosDaClinica?.responsavelTecnicoNome || resumo?.responsavelTecnicoNome,
      registro: dadosDaClinica?.responsavelTecnicoRegistro || resumo?.responsavelTecnicoRegistro,
    },
  });
  doc.save(nomeSolicitado || buildFichaFileName(pac.nome, fuso));
  return doc;
}
