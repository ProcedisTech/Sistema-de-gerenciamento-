import { formatRgForDisplay } from '../components/utils/formatters.js';

function primeiroInformado(candidatos) {
  for (const candidato of candidatos) {
    if (candidato == null) continue;
    const texto = String(candidato).trim();
    if (texto) return texto;
  }
  return "";
}

function textoOuVazio(valor) {
  if (valor == null) return "";
  return String(valor);
}

export const buildPacienteCtx = (paciente) => {
  const origem = paciente ?? {};
  const ctx = {
    nome: primeiroInformado([origem.nomeCompleto, origem.nome]),
    cpf: textoOuVazio(origem.cpf),
    rg: origem.rg ? formatRgForDisplay(origem.rg) : textoOuVazio(origem.rg),
    dataNascimento: textoOuVazio(origem.dataNascimento),
    telefone: primeiroInformado([
      origem.telefone,
      origem.phone,
      origem.telefoneNumero,
      origem.telefonePrincipal,
    ]),
  };
  return ctx;
};
