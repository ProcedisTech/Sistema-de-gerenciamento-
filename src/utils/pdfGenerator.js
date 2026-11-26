import { FUSO_PADRAO, formatarInstante, hojeDaClinica } from './datasClinica';
import jsPDF from 'jspdf';
import { replaceTermVariables } from './replaceTermVariables';
import { desenharFicha } from './pdf/fichaPacientePdf';
import { desenharTermo } from './pdf/termoPdf';
import { opcoesDeInstanteComHora } from './pdf/pdfLeiaute';

function textoPlano(html) {
  return String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function linhaDaClinica(clinica) {
  const pedacos = [clinica?.nome, clinica?.endereco].filter((parte) => String(parte || '').trim());
  if (clinica?.telefone) pedacos.push(`Contato: ${clinica.telefone}`);
  return pedacos.join(' — ');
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

export async function generateTermoPdf({
  titulo: tituloInformado,
  conteudo: htmlInformado,
  assinaturaPaciente: imagemDoPaciente,
  assinaturaProfissional: imagemDoProfissional,
  metadados: dadosDaAssinatura,
  fileName: nomePedido = 'termo_de_consentimento.pdf',
  pacienteCtx: pessoa,
  clinicaCtx: casa,
  profissionalCtx: quemAssina,
  procedimentoCtx: ato,
  nomeProcedimento: nomeDoAto,
  procedimentos: listaDeAtos,
}) {
  const doc = new jsPDF({ orientation: 'portrait', format: 'a4' });
  const atoOuNome = ato || nomeDoAto;
  const html = replaceTermVariables(String(htmlInformado || ''), {
    pac: pessoa,
    clinica: casa,
    prof: quemAssina,
    procedimento: atoOuNome,
    nomeProcedimento: nomeDoAto,
    procedimentos: listaDeAtos,
  });
  const metadados = dadosDaAssinatura;
  const recusadoPeloPaciente = Boolean(
    metadados?.statusCodigo === 'RECUSADO' || metadados?.recusado || metadados?.recusadoEm,
  );
  let faixaRecusa = '';
  if (!recusadoPeloPaciente) {
    faixaRecusa = '';
  } else if (metadados?.statusCodigo === 'RECUSADO' || metadados?.recusado || metadados?.recusadoEm) {
    const carimbo = metadados?.recusadoEm
      ? `RECUSADO PELO PACIENTE — ${metadados.recusadoEm}`
      : 'RECUSADO PELO PACIENTE';
    faixaRecusa = carimbo;
  }
  desenharTermo(doc, {
    linhaClinica: linhaDaClinica(casa),
    linhaProfissional: linhaDoProfissional(quemAssina),
    linhaPaciente: linhaDoPaciente(pessoa),
    tituloMiolo: String(tituloInformado || '').trim() || 'Termo de Consentimento LGPD',
    tituloOriginal: tituloInformado,
    corpo: textoPlano(html),
    nomePaciente: pessoa?.nome || '',
    nomeProfissional: quemAssina?.nome || '',
    linhaCpfPaciente: `Paciente · CPF: ${pessoa?.cpf || ''}`,
    linhaRegistroProfissional: `Profissional · Registro/CPF: ${quemAssina?.cpf || quemAssina?.crm || ''}`,
    carimbo: faixaRecusa,
    assinaturaPaciente: imagemDoPaciente,
    assinaturaProfissional: imagemDoProfissional,
  });
  doc.save(nomePedido);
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
  estatisticas: resumo,
  canSeeProntuario: podeVerProntuario,
  perfilClinico: perfil,
  historico: atendimentos,
  fuso = FUSO_PADRAO,
}) {
  const fileName = nomeSolicitado;
  const agoraMs = Date.now();
  const doc = new jsPDF({ orientation: 'portrait', format: 'a4' });
  const pac = {
    ...(pessoaDaFicha || {}),
    nome: pessoaDaFicha?.nome || pessoaDaFicha?.nomeCompleto || '',
    pacienteDesde: pessoaDaFicha?.pacienteDesde || desdeQuando || '',
  };
  const emitidaEm = formatarInstante(agoraMs, fuso, 'data');
  const geradoEm = formatarInstante(agoraMs, fuso, {
    ...opcoesDeInstanteComHora(),
  });
  desenharFicha(doc, {
    clinica: dadosDaClinica,
    paciente: pac,
    numeroProntuario: numeroDaFicha,
    emitidaEm,
    geradoEm,
    estatisticas: resumo,
    canSeeProntuario: podeVerProntuario,
    perfilClinico: perfil,
    historico: atendimentos,
    profissional: {
      nome: dadosDaClinica?.responsavelTecnicoNome,
      registro: dadosDaClinica?.responsavelTecnicoRegistro,
    },
  });
  doc.save(fileName || buildFichaFileName(pac.nome, fuso));
  return doc;
}
