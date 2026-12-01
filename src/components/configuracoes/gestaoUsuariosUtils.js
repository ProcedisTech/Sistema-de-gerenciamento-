// Apoio da gestão de usuários: ordem e rótulo de cargos e chamadas de perfil de acesso (usado pelo convite e pela ficha).
import { resolveApiUrl } from "../../config/apiEnv";
// Posição = índice na lista + 1; código que não está aqui fica sem posição (quem consome joga para o fim).
const SEQUENCIA_CODIGOS = [
  "DONO",
  "ADMINISTRADOR",
  "SOCIO",
  "PROFISSIONAL_CLINICO",
  "MEDICO",
  "ENFERMEIRO",
  "BIOMEDICO",
  "SECRETARIA",
  "APOIO",
];
export const CODIGO_ORDER = Object.fromEntries(
  SEQUENCIA_CODIGOS.map((codigo, i) => [codigo, i + 1]),
);
// Posições com folga de propósito (9 livre); sem RECEPCIONISTA nem PROFISSIONAL_CLINICO.
export const ROLE_DISPLAY_ORDER = Object.fromEntries(
  [
    [1, "ADMINISTRADOR"],
    [2, "GERENTE"],
    [3, "SOCIO"],
    [4, "MEDICO"],
    [5, "DENTISTA"],
    [6, "BIOMEDICO"],
    [7, "ESTETICISTA"],
    [8, "ENFERMEIRO"],
    [10, "SECRETARIA"],
    [11, "APOIO"],
  ].map(([posicao, cargo]) => [cargo, posicao]),
);
const ACENTUADOS = new Map([
  ["BIOMEDICO", "Biomédico"],
  ["MEDICO", "Médico"],
  ["SOCIO", "Sócio"],
]);
/** Nome do cargo pronto para a tela. Vazio para valor inválido e para códigos de sistema (CST_...). */
export function formatCargoLabel(nome) {
  const texto = typeof nome === "string" ? nome.trim() : "";
  const chave = texto.toUpperCase();
  if (!texto || chave.startsWith("CST_")) return "";
  return (
    ACENTUADOS.get(chave) ??
    texto[0].toUpperCase() + texto.slice(1).toLowerCase()
  );
}
const enviarPermissoes = (url, metodo, cabecalhos, corpo) =>
  fetch(resolveApiUrl(url), {
    method: metodo,
    credentials: "include",
    headers: { ...cabecalhos, "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });

async function falhar(res, padrao) {
  const { message } = await res.json().catch(() => ({}));
  throw new Error(message || padrao);
}

/**
 * Cria um perfil de acesso e, em seguida, grava as permissões dele (duas chamadas, sem transação:
 * se a segunda falhar o perfil já existe). Devolve o perfil criado.
 */
export async function criarPerfilComPermissoes({
  nome,
  descricao,
  permissoes,
  fetchHeaders,
}) {
  const resCriar = await enviarPermissoes(
    "/api/v1/perfis-acesso",
    "POST",
    await fetchHeaders(),
    { nome, descricao: descricao || "" },
  );
  if (!resCriar.ok)
    await falhar(resCriar, "Erro ao criar o novo perfil de acesso.");

  const perfil = await resCriar.json();
  const resGravar = await enviarPermissoes(
    `/api/v1/perfis-acesso/${perfil.id}/permissoes`,
    "PUT",
    await fetchHeaders(),
    permissoes || [],
  );
  if (!resGravar.ok)
    throw new Error("Perfil criado, mas houve erro ao atribuir as permissões.");
  return perfil;
}

/** Substitui as permissões de um perfil existente. fetchHeaders pode ser função ou objeto de cabeçalhos. */
export async function atualizarPermissoesDoPerfil({
  perfilId,
  permissoes,
  fetchHeaders,
}) {
  const res = await enviarPermissoes(
    `/api/v1/perfis-acesso/${perfilId}/permissoes`,
    "PUT",
    typeof fetchHeaders === "function" ? await fetchHeaders() : fetchHeaders,
    permissoes || [],
  );
  if (!res.ok) await falhar(res, "Erro ao atualizar as permissões do perfil.");
  return res.ok; // falhar() sempre lança, então aqui é true
}
