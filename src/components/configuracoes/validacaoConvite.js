// Validação do convite: função pura. Devolve, por campo, a mensagem do erro (ou nada, se está certo).
import { isCpfValidCheckDigits, normalizeCpf } from "../utils/formatters";
import { isPacienteEmailFormatValid } from "../../utils/patientFormValidation";
import { isPhoneValid } from "../../utils/phoneUtils";

// Os 9 campos obrigatórios, já na ordem em que o foco vai ao primeiro com erro.
export const CAMPOS_OBRIGATORIOS = [
  "roleId",
  "perfilAcessoId",
  "nome",
  "email",
  "cpf",
  "senha",
  "dataNascimento",
  "estadoCivil",
  "telefone",
];

// Id do elemento que recebe o foco por campo. Perfil não tem id fixo: a tela procura o botão do perfil.
export const ID_DO_CAMPO = {
  roleId: "invite-cargo",
  perfilAcessoId: null,
  nome: "invite-nome",
  email: "invite-email",
  cpf: "invite-cpf",
  senha: "invite-senha",
  dataNascimento: "invite-data-nascimento",
  estadoCivil: "invite-estado-civil",
  telefone: "invite-telefone",
};

export const SENHA_MINIMA = 6;
const NASCIMENTO_MINIMO = "1900-01-01";

function erroDoCpf({ cpf, equipeMembros, erroCpfServidor }) {
  const digitos = normalizeCpf(cpf);
  if (!digitos) return "O CPF é obrigatório.";
  if (digitos.length !== 11) return "O CPF deve conter exatamente 11 dígitos.";
  if (!isCpfValidCheckDigits(digitos))
    return "CPF inválido. Verifique os números digitados.";
  const repetido = equipeMembros.some(
    (m) => normalizeCpf(m?.cpf ?? m?.usuarioCpf) === digitos,
  );
  if (repetido) return "Já existe um usuário cadastrado com este CPF.";
  return erroCpfServidor || "";
}

function erroDoNascimento(valor, hojeIso) {
  if (!valor) return "A data de nascimento é obrigatória.";
  if (valor < NASCIMENTO_MINIMO)
    return "Data de nascimento inválida (ano anterior a 1900).";
  // Sem o dia da clínica ainda não dá para dizer que é futuro.
  if (hojeIso && valor > hojeIso)
    return "A data de nascimento não pode ser no futuro.";
  return "";
}

function erroDoTelefone(pais, numero) {
  if (!String(numero ?? "").trim()) return "O telefone celular é obrigatório.";
  if (!isPhoneValid(pais, numero))
    return "Informe um número de telefone celular completo e válido.";
  return "";
}

/**
 * @returns {Record<string, string>} só os campos com erro, pelas chaves de CAMPOS_OBRIGATORIOS.
 */
export function validarConvite({
  form,
  telefonePais,
  telefoneNumero,
  hojeIso,
  equipeMembros = [],
  erroCpfServidor = "",
}) {
  const nome = form.nome.trim();
  const email = form.email.trim();
  const candidatos = {
    roleId: form.roleId ? "" : "Selecione um papel.",
    perfilAcessoId: form.perfilAcessoId ? "" : "Selecione um nível de permissão.",
    nome: !nome
      ? "O nome completo é obrigatório."
      : nome.length < 2
        ? "O nome deve ter no mínimo 2 caracteres."
        : "",
    email: !email
      ? "O e-mail profissional é obrigatório."
      : !isPacienteEmailFormatValid(email)
        ? "Informe um e-mail profissional válido."
        : "",
    cpf: erroDoCpf({ cpf: form.cpf, equipeMembros, erroCpfServidor }),
    // A senha não é aparada: espaço conta como caractere.
    senha: !form.senha
      ? "A senha inicial de acesso é obrigatória."
      : form.senha.length < SENHA_MINIMA
        ? "A senha deve ter no mínimo 6 caracteres."
        : "",
    dataNascimento: erroDoNascimento(form.dataNascimento, hojeIso),
    estadoCivil: form.estadoCivilId ? "" : "Selecione o estado civil.",
    telefone: erroDoTelefone(telefonePais, telefoneNumero),
  };
  return Object.fromEntries(
    CAMPOS_OBRIGATORIOS.filter((c) => candidatos[c]).map((c) => [c, candidatos[c]]),
  );
}

/** Quantos dos 9 campos estão certos (sem erro). */
export function contarPreenchidos(erros) {
  return CAMPOS_OBRIGATORIOS.filter((c) => !erros[c]).length;
}
