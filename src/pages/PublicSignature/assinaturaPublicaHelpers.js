const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function extrairSessaoUuid(pathname) {
  const bruto = String(pathname || '');
  let decodificado = bruto;
  try {
    decodificado = decodeURIComponent(bruto);
  } catch {
    return null;
  }
  const ultimo = decodificado.split('/').filter(Boolean).pop() || '';
  const limpo = ultimo.trim();
  if (!limpo || limpo !== ultimo) return null;
  return UUID_REGEX.test(limpo) ? limpo : null;
}

export function normalizarSessaoPublica(dados) {
  if (!dados || typeof dados !== 'object') return dados;
  return {
    ...dados,
    pacienteDataNascimento: dados.pacienteDataNascimento ?? dados.pacienteNascimento ?? null,
    pacienteContato: dados.pacienteContato ?? dados.pacienteTelefone ?? '',
    procedimentoNome: dados.procedimentoNome ?? dados.nomeProcedimento ?? '',
    clinicaNome: dados.clinicaNome ?? dados.clinica?.nome ?? '',
    clinicaCnpj: dados.clinicaCnpj ?? dados.clinica?.cnpj ?? '',
    clinicaEndereco: dados.clinicaEndereco ?? dados.clinica?.endereco ?? '',
    clinicaContato: dados.clinicaContato ?? dados.clinica?.telefone ?? '',
    profissionalNome: dados.profissionalNome ?? dados.profissional?.nome ?? '',
    profissionalDoc: dados.profissionalDoc ?? dados.profissional?.crm ?? dados.profissional?.registro ?? '',
  };
}

export function traduzirErroSessaoPublica({
  statusHttp = 0,
  statusSessao = '',
  erroRede = false,
  mensagemServidor = '',
} = {}) {
  const status = String(statusSessao || '').trim().toUpperCase();
  if (status === 'CONCLUIDO') {
    return 'Este documento já foi assinado.';
  }
  if (status === 'CANCELADO') {
    return 'Este link de assinatura foi cancelado pela clínica.';
  }
  if (status === 'EXPIRADO' || statusHttp === 410) {
    return 'Este link de assinatura expirou. Solicite um novo link à clínica.';
  }
  if (statusHttp === 404) {
    return 'Sessão de assinatura não encontrada ou link inválido.';
  }
  if (statusHttp === 429) {
    return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
  }
  if (erroRede) {
    return 'Sem conexão com a internet. Verifique sua rede e tente novamente.';
  }
  if (statusHttp === 403) {
    return 'Código de verificação ainda não validado para esta sessão.';
  }
  if (statusHttp === 400) {
    return mensagemServidor || 'Os dados enviados não são válidos. Confira e tente novamente.';
  }
  return mensagemServidor || 'Não foi possível carregar a sessão de assinatura.';
}

export function possuiTracoValido(sigCanvas) {
  if (!sigCanvas) return false;
  const grupos = typeof sigCanvas.toData === 'function' ? sigCanvas.toData() : null;
  if (!Array.isArray(grupos) || grupos.length === 0) return false;
  let distanciaTotal = 0;
  for (const grupo of grupos) {
    const pontos = Array.isArray(grupo?.points)
      ? grupo.points
      : Array.isArray(grupo)
        ? grupo
        : [];
    if (pontos.length < 2) continue;
    for (let i = 1; i < pontos.length; i += 1) {
      const dx = (pontos[i]?.x ?? 0) - (pontos[i - 1]?.x ?? 0);
      const dy = (pontos[i]?.y ?? 0) - (pontos[i - 1]?.y ?? 0);
      distanciaTotal += Math.hypot(dx, dy);
      if (distanciaTotal > 5) return true;
    }
  }
  return false;
}
