// Regras da tela de entrar e do cadastre-se (protótipo aprovado em 03/12/2026).

export const SENHA_MINIMA = 6;
export const TENTATIVAS_PARA_SUGERIR = 3;
export const TENTATIVAS_PARA_ESPERAR = 5;
export const ESPERA_MS = 30000;

const SENHAS_COMUNS = [
  '123456', '654321', '111111', '000000', '123123', 'abc123', 'senha1', 'qwerty', 'senha12',
  '12345678', '123456789', '1234567890', 'senha123', 'senha1234', 'procedi123', 'abc12345',
  'qwerty123', '11111111', '00000000', 'password', '12341234', 'mudar123',
];

export const emailValido = (valor) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(valor || '').trim());

export function regrasDaSenha(senha, email) {
  const s = String(senha || '');
  const usuario = String(email || '').split('@')[0].toLowerCase();
  return [
    { ok: s.length >= SENHA_MINIMA, texto: `Pelo menos ${SENHA_MINIMA} caracteres` },
    { ok: s.length > 0 && !SENHAS_COMUNS.includes(s.toLowerCase()), texto: 'Não é uma senha muito usada (como 123456 ou senha123)' },
    { ok: s.length > 0 && !(usuario.length > 2 && s.toLowerCase().includes(usuario)), texto: 'Não repete o seu e-mail' },
  ];
}

export const MENSAGEM_CREDENCIAIS = 'E-mail ou senha incorretos. Confira e tente de novo.';
export const MENSAGEM_SEM_CONEXAO = 'Não conseguimos entrar agora. Confira a conexão e tente de novo.';
export const MENSAGEM_EMAIL_NAO_CONFIRMADO = 'Confirme seu e-mail antes de entrar. O link está na sua caixa de entrada (olhe também o spam).';
export const MENSAGEM_MUITAS_TENTATIVAS = 'Muitas tentativas. Por segurança, espere 30 segundos para tentar de novo.';

const ehFalhaDeRede = (erro) => {
  const nome = String(erro?.name || '');
  const msg = String(erro?.message || '').toLowerCase();
  return nome === 'AuthRetryableFetchError' || erro?.status === 0 || msg.includes('fetch') || msg.includes('network');
};

/**
 * Uma frase em português para o erro do Supabase no entrar. A mesma frase para e-mail
 * inexistente e senha errada (não revela quem tem conta).
 * @returns {{ mensagem: string, contaTentativa: boolean }}
 */
export function erroDeEntrada(erro) {
  if (ehFalhaDeRede(erro)) return { mensagem: MENSAGEM_SEM_CONEXAO, contaTentativa: false };
  const codigo = String(erro?.code || '');
  const msg = String(erro?.message || '').toLowerCase();
  if (codigo === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return { mensagem: MENSAGEM_EMAIL_NAO_CONFIRMADO, contaTentativa: false };
  }
  if (erro?.status === 429 || codigo === 'over_request_rate_limit') {
    return { mensagem: MENSAGEM_MUITAS_TENTATIVAS, contaTentativa: false };
  }
  return { mensagem: MENSAGEM_CREDENCIAIS, contaTentativa: true };
}

/** Uma frase em português para o erro do Supabase no cadastre-se. */
export function erroDeCadastro(erro) {
  if (ehFalhaDeRede(erro)) return 'Não conseguimos criar a conta agora. Confira a conexão e tente de novo.';
  const codigo = String(erro?.code || '');
  const msg = String(erro?.message || '').toLowerCase();
  if (codigo === 'weak_password' || msg.includes('password')) {
    return 'Essa senha não foi aceita. Escolha outra, mais difícil de adivinhar.';
  }
  if (codigo === 'user_already_exists' || msg.includes('already registered')) {
    return 'Já existe uma conta com esse e-mail. Volte e entre com ela.';
  }
  if (erro?.status === 429 || codigo.includes('rate_limit')) {
    return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
  }
  if (codigo === 'email_address_invalid' || (msg.includes('invalid') && msg.includes('email'))) {
    return 'Confira o e-mail. Ele precisa ter @ e o domínio, como nome@clinica.com.br.';
  }
  return 'Não foi possível criar a conta agora. Tente de novo em alguns minutos.';
}
