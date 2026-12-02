import { FUSO_PADRAO, formatarInstante } from '../datasClinica';
import { formatarDataIsoSeNecessario } from './pdfLeiaute';

function primeiroTexto(candidatos) {
  for (const valor of candidatos) {
    if (valor == null) continue;
    const texto = String(valor).trim();
    if (texto) return texto;
  }
  return '';
}

/**
 * Adaptador único para geração de PDF de termos a partir de 3 origens:
 * 1) Documento assinado / Prontuário (`DocumentoAssinadoPacienteDTO`, `TermoAssinaturaDTO`, `DocumentosAssinadosTab`, `pedidoTermoPdf`);
 * 2) Sessão pública de assinatura (`StatusSessaoExternaResponse` plana ou aninhada — DJ-05: somente assinatura do paciente);
 * 3) Termo em branco (`Step4LGPD.exportarTermoEmBranco`).
 */
export function normalizarPedidoTermo(entrada = {}) {
  const src = entrada && typeof entrada === 'object' ? entrada : {};
  const sessao = src.sessao && typeof src.sessao === 'object' ? src.sessao : null;
  const docDto = src.documento && typeof src.documento === 'object' ? src.documento : null;
  const meta = src.metadados && typeof src.metadados === 'object' ? src.metadados : {};

  const origem = src.origem || meta.origem || (sessao ? 'publico' : 'interno');
  const somentePaciente = origem === 'publico';
  const fuso = primeiroTexto([src.fuso, src.fusoHorario, sessao?.fusoHorario]) || FUSO_PADRAO;

  const titulo = primeiroTexto([
    src.titulo,
    src.termoTitulo,
    docDto?.titulo,
    sessao?.titulo,
  ]);

  const conteudo = primeiroTexto([
    src.conteudo,
    src.conteudoSnapshot,
    docDto?.conteudoSnapshot,
    sessao?.conteudoSnapshot,
  ]);

  const clinicaBase = src.clinicaCtx || src.clinicaInfo || sessao?.clinica || {};
  const clinicaCtx = {
    ...clinicaBase,
    nome: primeiroTexto([clinicaBase.nome, sessao?.clinicaNome]),
    cnpj: primeiroTexto([clinicaBase.cnpj, sessao?.clinicaCnpj]),
    endereco: primeiroTexto([clinicaBase.endereco, sessao?.clinicaEndereco]),
    telefone: primeiroTexto([clinicaBase.telefone, clinicaBase.contato, sessao?.clinicaContato]),
  };

  const pacBase = src.pacienteCtx || sessao?.paciente || {};
  const pacienteCtx = {
    ...pacBase,
    nome: primeiroTexto([pacBase.nome, pacBase.nomeCompleto, sessao?.pacienteNome, meta.pacienteNome]),
    cpf: primeiroTexto([pacBase.cpf, pacBase.cpfDisplay, sessao?.pacienteCpf]),
    rg: primeiroTexto([pacBase.rg, pacBase.rgDisplay]),
    dataNascimento: pacBase.dataNascimento ?? sessao?.pacienteDataNascimento ?? null,
    telefone: primeiroTexto([pacBase.telefone, pacBase.telefoneDisplay, sessao?.pacienteContato]),
  };

  // DJ-06: nome do profissional que assinou (servidor/metadados) prevalece sobre usuário logado (perfilInfo).
  const profBase = src.profissionalCtx || src.perfilInfo || sessao?.profissional || {};
  const nomeProfissional = primeiroTexto([
    src.profissionalNome,
    meta.profissionalNome,
    sessao?.profissionalNome,
    profBase.nome,
    profBase.nomeCompleto,
  ]);
  const registroProf = primeiroTexto([
    profBase.crm,
    profBase.registro,
    profBase.profissionalDoc,
    sessao?.profissionalDoc,
  ]);
  const profissionalCtx = {
    ...profBase,
    nome: nomeProfissional,
    cpf: primeiroTexto([profBase.cpf]),
    crm: registroProf,
  };

  const nomeProcedimento = primeiroTexto([
    src.nomeProcedimento,
    src.procedimentoNome,
    docDto?.procedimentoNome,
    sessao?.procedimentoNome,
  ]);

  const statusCodigo = primeiroTexto([
    meta.statusCodigo,
    src.statusCodigo,
    docDto?.statusCodigo,
  ]).toUpperCase();

  const recusadoEmRaw = meta.recusadoEm ?? src.recusadoEm ?? docDto?.recusadoEm ?? '';
  const recusadoEm = formatarDataIsoSeNecessario(recusadoEmRaw, fuso, formatarInstante);
  const recusado = Boolean(statusCodigo === 'RECUSADO' || meta.recusado || recusadoEmRaw);

  const dataHoraRaw =
    meta.dataHora ??
    src.dataAssinatura ??
    docDto?.dataAssinatura ??
    src.pacienteAssinouEm ??
    src.profissionalAssinouEm ??
    '';
  const dataHora = formatarDataIsoSeNecessario(dataHoraRaw, fuso, formatarInstante);

  const ipAddress = primeiroTexto([
    meta.ipAddress,
    src.ipOrigem,
    src.ipAddress,
    docDto?.ipOrigem,
  ]);

  const conteudoHash = primeiroTexto([
    meta.conteudoHash,
    src.conteudoHash,
    docDto?.conteudoHash,
  ]);

  const assinaturaPacienteBruta = recusado
    ? ''
    : (src.assinaturaPaciente ?? src.assinaturaBase64 ?? docDto?.assinaturaBase64 ?? '');

  // DJ-05: link público não leva assinatura do profissional
  const assinaturaProfissionalBruta = somentePaciente
    ? ''
    : (src.assinaturaProfissional ?? src.assinaturaProfissionalBase64 ?? docDto?.assinaturaProfissionalBase64 ?? '');

  const selfieBruta = src.selfieUrl ?? src.selfie ?? docDto?.selfieUrl ?? '';

  const temAssinaturaOuConclusao = Boolean(
    assinaturaPacienteBruta || assinaturaProfissionalBruta || dataHora || ipAddress || statusCodigo === 'ASSINADO' || statusCodigo === 'CONCLUIDO',
  );
  let situacao = '';
  if (recusado) situacao = 'Recusado pelo paciente';
  else if (temAssinaturaOuConclusao) situacao = 'Assinado';

  return {
    origem,
    somentePaciente,
    fuso,
    titulo,
    conteudo,
    clinicaCtx,
    pacienteCtx,
    profissionalCtx,
    procedimentoCtx: src.procedimentoCtx,
    nomeProcedimento,
    procedimentos: src.procedimentos,
    statusCodigo,
    recusado,
    recusadoEm,
    dataHora,
    ipAddress,
    conteudoHash,
    situacao,
    assinaturaPacienteBruta,
    assinaturaProfissionalBruta,
    selfieBruta,
    fileName: primeiroTexto([src.fileName]) || 'termo_de_consentimento.pdf',
  };
}
