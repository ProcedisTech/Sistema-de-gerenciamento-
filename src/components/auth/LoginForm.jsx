import React, { useState } from 'react';
import { Shield, Eye, EyeOff, Wifi } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient.js';

const CLASSE_CAMPO =
  'w-full px-4 py-3 bg-[#f8fbfb] border border-slate-200 rounded-xl text-[14px] font-medium focus:ring-4 outline-none focus:ring-[#00a88e]/10 focus:border-[#00a88e] transition-all';
const CLASSE_ROTULO = 'text-[13px] font-bold text-[#00a88e] block mb-2';
const CLASSE_OLHO =
  'absolute right-3 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#00a88e] transition-colors';
const CLASSE_ENVIAR =
  'w-full bg-[#00a88e] hover:bg-[#00967f] disabled:opacity-60 disabled:cursor-not-allowed text-white py-3 px-4 rounded-xl font-bold text-[14px] transition-all shadow-md border border-transparent mt-6 flex items-center justify-center gap-2';

function Asterisco() {
  return <span className="text-red-500">*</span>;
}

function Cabecalho() {
  return (
    <div className="bg-gradient-to-br from-[#e6f7f5] to-[#f0fdfa] p-10 flex items-center justify-center border-b border-app-border">
      <div className="flex flex-col items-center">
        <div className="bg-[#00a88e] p-4 rounded-2xl shadow-lg">
          <Shield className="h-8 w-8 text-white" strokeWidth={2} aria-hidden="true" />
        </div>
        <h1 className="mb-3 text-[28px] font-bold text-[#0f172a]">Procedi</h1>
        <p className="text-[#64748b] text-[14px] mb-3 font-medium">Sistema de Gerenciamento Premium</p>
        <p className="mb-6 flex items-center gap-2 text-[12px] font-semibold text-[#0f766e]">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00a88e] opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#00a88e]" />
          </span>
          <Wifi className="h-3.5 w-3.5 opacity-90" strokeWidth={2.5} aria-hidden />
          Servidor da API conectado — você pode entrar.
        </p>
      </div>
    </div>
  );
}

function CampoSenha({ rotulo, visivel, aoAlternar, desabilitado, classeIcone, ...entrada }) {
  return (
    <div>
      {rotulo}
      <div className="relative">
        <input
          {...entrada}
          type={visivel ? 'text' : 'password'}
          className={CLASSE_CAMPO}
          disabled={desabilitado}
          required
        />
        <button type="button" onClick={aoAlternar} className={CLASSE_OLHO} disabled={desabilitado}>
          {visivel ? (
            <EyeOff className={classeIcone} strokeWidth={2} />
          ) : (
            <Eye className={classeIcone} strokeWidth={2} />
          )}
        </button>
      </div>
    </div>
  );
}

function BotaoEnviar({ classeIcone, desabilitado, children }) {
  return (
    <button type="submit" disabled={desabilitado} className={CLASSE_ENVIAR}>
      <Shield className={classeIcone} strokeWidth={2.5} />
      {children}
    </button>
  );
}

export function LoginForm({
  username,
  setUsername,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  handleLogin,
  loginSubmitting,
  loginError,
}) {
  const [mode, setMode] = useState('login');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [signUpSubmitting, setSignUpSubmitting] = useState(false);
  const [signUpError, setSignUpError] = useState('');
  const [signUpSuccess, setSignUpSuccess] = useState(false);

  const toggleMode = () => {
    setMode((m) => (m === 'login' ? 'register' : 'login'));
    setSignUpError('');
    setSignUpSuccess(false);
    setConfirmPassword('');
    setPassword('');
  };

  const onSubmitLogin = (e) => {
    setSignUpError('');
    setSignUpSuccess(false);
    handleLogin(e);
  };

  const onSubmitRegister = async (e) => {
    e.preventDefault();
    setSignUpError('');
    setSignUpSuccess(false);

    const email = username.trim();
    if (!email) {
      setSignUpError('Informe o e-mail.');
      return;
    }
    if (!password || password.length < 6) {
      setSignUpError('A senha deve ter no mínimo 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setSignUpError('A confirmação de senha não confere.');
      return;
    }

    setSignUpSubmitting(true);
    try {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setSignUpError(error.message || 'Não foi possível criar a conta.');
        return;
      }
      setSignUpSuccess(true);
    } catch (err) {
      setSignUpError(err?.message || 'Não foi possível criar a conta.');
    } finally {
      setSignUpSubmitting(false);
    }
  };

  const isRegister = mode === 'register';
  const submitting = isRegister ? signUpSubmitting : loginSubmitting;
  const bannerError = isRegister ? signUpError : loginError;
  const disabled = submitting;

  const formulario = isRegister ? (
    <form onSubmit={onSubmitRegister} className="space-y-4">
      <div>
        <label className={CLASSE_ROTULO}>
          E-mail <Asterisco />
        </label>
        <input
          type="email"
          autoComplete="email"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="seu@email.com"
          className={CLASSE_CAMPO}
          disabled={disabled}
          required
        />
      </div>

      <CampoSenha
        rotulo={
          <label className={CLASSE_ROTULO}>
            Senha <Asterisco />{' '}
            <span className="text-[11px] font-medium text-[#64748b]">(mín. 6 caracteres)</span>
          </label>
        }
        visivel={showPassword}
        aoAlternar={() => setShowPassword(!showPassword)}
        desabilitado={disabled}
        classeIcone="w-5 h-5"
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Mínimo 6 caracteres"
        minLength={6}
      />

      <CampoSenha
        rotulo={
          <label className={CLASSE_ROTULO}>
            Confirmar senha <Asterisco />
          </label>
        }
        visivel={showConfirmPassword}
        aoAlternar={() => setShowConfirmPassword(!showConfirmPassword)}
        desabilitado={disabled}
        classeIcone="w-5 h-5"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        placeholder="Repita a senha"
      />

      <BotaoEnviar classeIcone="w-5 h-5" desabilitado={disabled}>
        {signUpSubmitting ? 'Criando conta…' : 'Cadastrar'}
      </BotaoEnviar>
    </form>
  ) : (
    <form onSubmit={onSubmitLogin} className="space-y-4">
      <div>
        <label className={CLASSE_ROTULO}>E-mail ou nome completo</label>
        <input
          type="text"
          autoComplete="username"
          value={String(username)}
          onChange={(evento) => setUsername(evento.target.value)}
          placeholder="E-mail ou nome cadastrado"
          className={CLASSE_CAMPO}
          disabled={Boolean(disabled)}
          required
        />
      </div>

      <CampoSenha
        rotulo={<label className={CLASSE_ROTULO}>Senha</label>}
        visivel={showPassword === true}
        aoAlternar={() => setShowPassword((aberto) => !aberto)}
        desabilitado={Boolean(disabled)}
        classeIcone="h-5 w-5"
        autoComplete="current-password"
        value={String(password)}
        onChange={(evento) => setPassword(evento.target.value)}
        placeholder="Sua senha"
      />

      <BotaoEnviar classeIcone="h-5 w-5" desabilitado={Boolean(disabled)}>
        {loginSubmitting === true ? 'Entrando…' : 'Entrar no Sistema'}
      </BotaoEnviar>
    </form>
  );

  return (
    <div className="flex min-h-screen items-center justify-center overflow-y-auto bg-gradient-to-br from-[#f0fdfa] to-[#f8fbfb] py-10 px-4">
      <div className="w-full max-w-[420px]">
        <div className="overflow-hidden rounded-2xl border border-app-border bg-white shadow-xl">
          <Cabecalho />
          <div className="p-8">
          <p className="mb-6 text-center text-[13px] font-medium text-[#64748b]">
            {isRegister ? 'Crie sua conta' : 'Acesse com seu e-mail e senha'}
          </p>

          {signUpSuccess ? (
            <div className="mb-6 rounded-xl border border-emerald-200 bg-[#f0fdf4] p-4 text-[13px] font-semibold text-[#166534]">
              Conta criada! Verifique seu e-mail para confirmar o cadastro.
            </div>
          ) : null}

          {bannerError ? (
            <div className="mb-6 bg-red-50 text-red-600 border border-red-200 rounded-xl p-4 text-[13px] font-bold">
              {bannerError}
            </div>
          ) : null}

          {formulario}

          <button
            type="button"
            onClick={toggleMode}
            className="mt-6 w-full text-center text-[13px] font-semibold text-[#00a88e] hover:text-[#00967f] hover:underline transition-colors"
            disabled={submitting}
          >
            {isRegister ? 'Já tem conta? Entrar' : 'Não tem conta? Cadastre-se'}
          </button>
          </div>
        </div>
      </div>
    </div>
  );
}
