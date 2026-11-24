// Criar o acesso de quem foi convidado: conta no Supabase, perfil no servidor e vínculo à equipe, nesta ordem.
import { resolveApiUrl } from "../../config/apiEnv";
import { equipeApi, getApiErrorToastMessage } from "../../services/api";

const MENSAGEM_CPF_REPETIDO = "Já existe um usuário cadastrado com este CPF.";

// O 409 do servidor sai do passo 2 por esta classe, para passar pelo mesmo ponto de falha dos outros erros.
class CpfJaCadastrado extends Error {}

const nuloSeVazio = (valor) => valor || null;

// Passo 1. Cliente temporário (sem guardar sessão), para não deslogar quem está convidando.
async function criarConta({ nome, email, senha }) {
  const { createClient } = await import("@supabase/supabase-js");
  const cliente = createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false } },
  );
  const { data, error } = await cliente.auth.signUp({
    email,
    password: senha,
    options: { data: { nome_completo: nome } },
  });
  if (error) throw error;
  const usuarioId = data?.user?.id;
  if (!usuarioId)
    throw new Error("Falha ao obter ID do novo usuário no Supabase.");
  // Com confirmação de e-mail ligada o cadastro pode vir sem sessão, logo sem token.
  return { usuarioId, token: data?.session?.access_token || null };
}

// Passo 2. Só o 409 (CPF já existe) tem tratamento próprio.
async function completarPerfil(conta, dados) {
  const cabecalhos = { "Content-Type": "application/json" };
  if (conta.token) cabecalhos.Authorization = `Bearer ${conta.token}`;
  const resposta = await fetch(resolveApiUrl("/api/auth/completar-perfil"), {
    method: "POST",
    credentials: "include",
    headers: cabecalhos,
    body: JSON.stringify({
      nomeCompleto: dados.nome,
      email: dados.email,
      telefone: nuloSeVazio(dados.telefone),
      cpf: dados.cpf,
      dataNascimento: dados.dataNascimento,
      estadoCivilId: dados.estadoCivilId,
      cep: nuloSeVazio(dados.cep),
      logradouro: nuloSeVazio(dados.logradouro),
      numero: nuloSeVazio(dados.numero),
      complemento: nuloSeVazio(dados.complemento),
      bairro: nuloSeVazio(dados.bairro),
      cidade: nuloSeVazio(dados.cidade),
      uf: nuloSeVazio(dados.uf),
      especialidades: dados.especialidades,
    }),
  });
  if (resposta.ok) return;
  const corpo = await resposta.json().catch(() => ({}));
  if (resposta.status === 409)
    throw new CpfJaCadastrado(corpo.message || MENSAGEM_CPF_REPETIDO);
  throw new Error(
    corpo.message ||
      "Usuário criado no Supabase, mas erro ao completar perfil no backend.",
  );
}

// Passo 3.
async function vincularEquipe(conta, { roleId }, perfilAcessoId) {
  try {
    await equipeApi.create({
      usuarioId: conta.usuarioId,
      roleId,
      perfilAcessoId,
    });
  } catch (err) {
    throw new Error(
      getApiErrorToastMessage(err) ||
        "Perfil completado, mas erro ao vincular à equipe.",
    );
  }
}

const MENSAGEM_EMAIL_RESERVADO =
  "Não foi possível concluir o convite, e este e-mail ficou reservado. Peça ao suporte do Procedi para liberá-lo antes de tentar de novo.";

/**
 * Toda falha depois do passo 1 passa por aqui, uma vez (409 do CPF, erro do passo 2, erro do passo 3).
 * Apaga a conta recém-criada pelo servidor, com o token DELA (não o da sessão de quem convida).
 * Devolve true se não há mais nada a limpar (sem conta, ou 204); false se o e-mail ficou reservado.
 */
async function desfazerContaCriada(conta) {
  if (!conta) return true;
  if (!conta.token) return false;
  try {
    const resposta = await fetch(
      resolveApiUrl("/api/auth/desfazer-conta-convite"),
      {
        method: "POST",
        credentials: "include",
        headers: { Authorization: `Bearer ${conta.token}` },
      },
    );
    return resposta.status === 204;
  } catch {
    return false;
  }
}

/**
 * @param {object} args
 * @param {object} args.dados campos do formulário já limpos (nome, email, senha, cpf, telefone, roleId...)
 * @param {string} args.perfilAcessoId perfil que o novo usuário vai receber
 * @param {{ error: Function }} args.toast
 * @returns {Promise<{ cpfRepetido?: string }>} vazio se deu certo; `cpfRepetido` com a mensagem do servidor no 409.
 *   Qualquer outra falha mostra o toast e relança o erro (quem chama decide se captura).
 */
export async function criarAcessoConvite({ dados, perfilAcessoId, toast }) {
  let conta = null;
  try {
    conta = await criarConta(dados);
    await completarPerfil(conta, dados);
    await vincularEquipe(conta, dados, perfilAcessoId);
    return {};
  } catch (err) {
    const desfeito = await desfazerContaCriada(conta);
    if (err instanceof CpfJaCadastrado) {
      if (!desfeito) toast.error(MENSAGEM_EMAIL_RESERVADO);
      return { cpfRepetido: err.message };
    }
    toast.error(
      desfeito
        ? err?.message || "Falha ao criar acesso."
        : MENSAGEM_EMAIL_RESERVADO,
    );
    throw err;
  }
}
