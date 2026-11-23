import { PERFIS_ACESSO, PESOS_PERFIL } from "../../constants/permissoes";

const ADMINS = [
  PERFIS_ACESSO.DONO,
  PERFIS_ACESSO.NIVEL_5,
  PERFIS_ACESSO.ADMINISTRADOR,
  PERFIS_ACESSO.ADMIN,
];
const CLINICOS = [
  PERFIS_ACESSO.PROFISSIONAL_CLINICO,
  PERFIS_ACESSO.MEDICO,
  PERFIS_ACESSO.ENFERMEIRO,
  PERFIS_ACESSO.BIOMEDICO,
];

// Papel ausente, desconhecido ou personalizado (CST_) não está na tabela: peso 0.
function pesoDe(nome) {
  return Object.hasOwn(PESOS_PERFIL, nome) ? PESOS_PERFIL[nome] : 0;
}

// Só olha o texto do papel e o peso; permissões ficam em capacidadesPapel.
export function identidadePapel(papel) {
  const peso = pesoDe(papel);
  const personalizado = typeof papel === "string" && papel.startsWith("CST_");

  return {
    isAtLeast: (nivel) => peso >= pesoDe(nivel),
    isAdmin: ADMINS.includes(papel),
    isSocio: papel === PERFIS_ACESSO.SOCIO,
    isProfissionalClinico: papel === PERFIS_ACESSO.PROFISSIONAL_CLINICO,
    isMedico: papel === PERFIS_ACESSO.MEDICO,
    isEnfermeiro: papel === PERFIS_ACESSO.ENFERMEIRO,
    isBiomedico: papel === PERFIS_ACESSO.BIOMEDICO,
    isProfissional:
      papel === PERFIS_ACESSO.PROFISSIONAL ||
      CLINICOS.includes(papel) ||
      peso >= PESOS_PERFIL.NIVEL_3,
    isDono: papel === PERFIS_ACESSO.DONO,
    // Sem perfil conhecido também cai aqui; só o perfil personalizado escapa.
    isNivel1:
      papel === PERFIS_ACESSO.NIVEL_1 ||
      papel === PERFIS_ACESSO.APOIO ||
      (!personalizado && peso <= PESOS_PERFIL.NIVEL_1),
  };
}
