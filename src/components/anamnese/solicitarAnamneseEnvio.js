export function montarUrlWhatsAppAnamnese({ telefonePaciente, pacienteNome, urlPublica, otpCode }) {
  const phone = (telefonePaciente || '').replace(/\D/g, '');
  const finalPhone = phone.startsWith('55') ? phone : `55${phone}`;
  const nome = pacienteNome || 'Paciente';
  const linhaCodigo = otpCode ? `\nCódigo de confirmação: ${otpCode}` : '';
  const text = `Olá ${nome}, segue o link da sua ficha de anamnese: ${urlPublica || ''}${linhaCodigo}\n\nPor favor, preencha a ficha antes da sua consulta.`;
  return `https://wa.me/${finalPhone}?text=${encodeURIComponent(text)}`;
}
