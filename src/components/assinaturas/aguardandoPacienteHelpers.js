export function montarMensagemWhatsapp(urlPublica, otpCode) {
  if (!urlPublica) return "";
  const linhas = [
    "Olá! Segue o link seguro para ler e assinar seu termo de consentimento:",
    String(urlPublica).trim(),
  ];
  if (otpCode) {
    linhas.push(`Código de verificação: ${String(otpCode).trim()}`);
  }
  return linhas.join("\n");
}
