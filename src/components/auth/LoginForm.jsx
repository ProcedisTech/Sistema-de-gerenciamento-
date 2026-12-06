import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarCheck,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient.js';
import {
  emailValido,
  erroDeCadastro,
  regrasDaSenha,
  TENTATIVAS_PARA_SUGERIR,
} from './loginRegras.js';

// Campo em 16px: abaixo disso o iPhone dá zoom ao tocar.
const CLASSE_CAMPO =
  'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-[16px] text-[#0f172a] outline-none transition-all placeholder:text-slate-400 focus:border-[#00a88e] focus:ring-4 focus:ring-[#00a88e]/15 disabled:bg-slate-50';
// Rótulo escuro: o verde #00a88e no branco não passa no contraste AA para texto pequeno.
const CLASSE_ROTULO = 'mb-2 block text-[14px] font-semibold text-[#0f172a]';
const CLASSE_ENVIAR =
  'mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-transparent bg-[#00a88e] px-4 py-3 text-[16px] font-bold text-white shadow-md transition-all hover:bg-[#00967f] disabled:cursor-not-allowed disabled:opacity-60';
const CLASSE_LINK = 'font-semibold text-[#0f766e] underline-offset-2 hover:underline disabled:opacity-60';

function Marca({ className = 'h-9 w-9' }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <line x1="16" y1="8" x2="16" y2="24" stroke="#ffffff" strokeWidth="2.6" />
      <circle cx="16" cy="8" r="5" fill="none" stroke="#ffffff" strokeWidth="2.6" />
      <circle cx="16" cy="16" r="6" fill="#5eead4" />
      <circle cx="16" cy="24" r="5" fill="#ffffff" />
    </svg>
  );
}

const DESTAQUES = [
  { Icone: CalendarCheck, texto: 'Agenda com confirmação pelo paciente' },
  { Icone: Camera, texto: 'Avaliação com fotos e mapa de aplicação' },
  { Icone: ShieldCheck, texto: 'Dados dos pacientes protegidos, como pede a LGPD' },
];

function PainelMarca() {
  return (
    <section className="flex flex-col gap-4 bg-gradient-to-br from-[#004130] via-[#005740] to-[#008360] px-6 py-6 text-white sm:px-10 sm:py-8 lg:justify-center lg:gap-8 lg:px-14 lg:py-12">
      <div className="flex items-center gap-2.5">
        <Marca />
        <span className="text-[24px] font-extrabold tracking-tight">Procedi</span>
      </div>
      <div>
        <h2 className="hidden text-[30px] font-bold leading-tight tracking-tight lg:block">
          A rotina da clínica estética, do agendamento ao retorno.
        </h2>
        <p className="text-[15px] text-[#d1fae5] lg:mt-3">
          Agenda, ficha, fotos e procedimentos dos seus pacientes em um só lugar.
        </p>
      </div>
      <ul className="hidden flex-col gap-2.5 text-[15px] text-[#ecfdf5] sm:flex">
        {DESTAQUES.map((destaque) => {
          const Icone = destaque.Icone;
          return (
            <li key={destaque.texto} className="flex items-start gap-2.5">
              <Icone className="mt-0.5 h-5 w-5 shrink-0 text-[#5eead4]" strokeWidth={2} aria-hidden />
              <span>{destaque.texto}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Aviso({ tipo = 'erro', titulo, children }) {
  const erro = tipo === 'erro';
  const Icone = erro ? AlertCircle : tipo === 'espera' ? Clock : Mail;
  const cor = erro
    ? 'border-red-200 bg-red-50 text-red-800'
    : tipo === 'espera'
      ? 'border-amber-200 bg-amber-50 text-amber-900'
      : 'border-sky-200 bg-sky-50 text-sky-900';
  return (
    <div role={erro ? 'alert' : 'status'} className={`mb-5 flex gap-2.5 rounded-xl border p-3.5 text-[14px] ${cor}`}>
      <Icone className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={2} aria-hidden />
      <div>
        {titulo ? <b className="block font-semibold">{titulo}</b> : null}
        {children}
      </div>
    </div>
  );
}

function CampoSenha({ id, rotulo, visivel, aoAlternar, desabilitado, ...entrada }) {
  return (
    <div>
      <label htmlFor={id} className={CLASSE_ROTULO}>
        {rotulo}
      </label>
      <div className="relative">
        <input
          {...entrada}
          id={id}
          type={visivel ? 'text' : 'password'}
          className={`${CLASSE_CAMPO} pr-28`}
          disabled={desabilitado}
          autoCapitalize="none"
          spellCheck={false}
          required
        />
        <button
          type="button"
          onClick={aoAlternar}
          disabled={desabilitado}
          aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'}
          aria-pressed={visivel}
          className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-semibold text-[#475569] transition-colors hover:text-[#0f766e]"
        >
          {visivel ? <EyeOff className="h-5 w-5" strokeWidth={2} aria-hidden /> : <Eye className="h-5 w-5" strokeWidth={2} aria-hidden />}
          <span>{visivel ? 'Ocultar' : 'Mostrar'}</span>
        </button>
      </div>
    </div>
  );
}

function RegrasSenha({ senha, email }) {
  const vazia = !senha;
  return (
    <ul className="mt-2 space-y-1 text-[13px]" aria-live="polite">
      {regrasDaSenha(senha, email).map((r) => {
        const Icone = vazia ? ChevronRight : r.ok ? Check : X;
        const cor = vazia ? 'text-[#64748b]' : r.ok ? 'text-[#047857]' : 'text-red-700';
        return (
          <li key={r.texto} className={`flex items-start gap-1.5 ${cor}`}>
            <Icone className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden />
            <span>{r.texto}</span>
          </li>
        );
      })}
    </ul>
  );
}

const formatarEspera = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Relógio da espera depois da 5ª tentativa errada. */
function useAgoraEnquanto(ate) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (!ate || ate <= Date.now()) return undefined;
    const id = setInterval(() => {
      const t = Date.now();
      setAgora(t);
      if (t >= ate) clearInterval(id);
    }, 500);
    return () => clearInterval(id);
  }, [ate]);
  return agora;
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
  loginTentativas = 0,
  loginBloqueadoAte = 0,
}) {
  const [mode, setMode] = useState('login');
  const [nome, setNome] = useState('');
  const [signUpSubmitting, setSignUpSubmitting] = useState(false);
  const [signUpError, setSignUpError] = useState('');
  const [contaCriadaPara, setContaCriadaPara] = useState('');
  const agora = useAgoraEnquanto(loginBloqueadoAte);
  const bloqueado = loginBloqueadoAte > agora;

  const irPara = (proximo) => {
    setMode(proximo);
    setSignUpError('');
    setContaCriadaPara('');
    setPassword('');
  };

  const onSubmitLogin = (e) => {
    setSignUpError('');
    handleLogin(e);
  };

  const onSubmitRegister = async (e) => {
    e.preventDefault();
    setSignUpError('');
    const nomeLimpo = nome.trim().replace(/\s+/g, ' ');
    const email = String(username).trim();
    if (!nomeLimpo) {
      setSignUpError('Digite seu nome completo.');
      return;
    }
    if (!emailValido(email)) {
      setSignUpError('Confira o e-mail. Ele precisa ter @ e o domínio, como nome@clinica.com.br.');
      return;
    }
    if (!regrasDaSenha(password, email).every((r) => r.ok)) {
      setSignUpError('A senha ainda não cumpre as regras abaixo dela.');
      return;
    }

    setSignUpSubmitting(true);
    try {
      // O nome vai junto (como no convite), para o perfil já nascer com ele.
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { nome_completo: nomeLimpo } },
      });
      if (error) {
        setSignUpError(erroDeCadastro(error));
        return;
      }
      setPassword('');
      setContaCriadaPara(email);
    } catch (err) {
      setSignUpError(erroDeCadastro(err));
    } finally {
      setSignUpSubmitting(false);
    }
  };

  const isRegister = mode === 'register';
  const submitting = isRegister ? signUpSubmitting : loginSubmitting;
  const desabilitado = Boolean(submitting);

  let corpo;
  if (isRegister && contaCriadaPara) {
    corpo = (
      <>
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e6f7f5] text-[#0f766e]">
          <Mail className="h-7 w-7" strokeWidth={2} aria-hidden />
        </div>
        <h1 className="mb-1.5 text-[28px] font-bold leading-tight tracking-tight text-[#0f172a]">Confirme seu e-mail</h1>
        <p className="mb-6 text-[15px] text-[#475569]">
          Mandamos um link para <b className="break-all text-[#0f172a]">{contaCriadaPara}</b>. Assim que confirmar,
          entre com o seu e-mail e a senha que acabou de criar.
        </p>
        <Aviso tipo="info" titulo="Não chegou?">
          Olhe a caixa de spam ou lixo eletrônico. O remetente é o Procedi.
        </Aviso>
        <button type="button" onClick={() => irPara('login')} className={`flex items-center gap-1.5 text-[15px] ${CLASSE_LINK}`}>
          <ArrowLeft className="h-4 w-4" strokeWidth={2.5} aria-hidden />
          Voltar para entrar
        </button>
      </>
    );
  } else if (isRegister) {
    corpo = (
      <>
        <button
          type="button"
          onClick={() => irPara('login')}
          disabled={desabilitado}
          className={`mb-5 flex items-center gap-1.5 text-[14px] ${CLASSE_LINK}`}
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.5} aria-hidden />
          Voltar para entrar
        </button>
        <h1 className="mb-1.5 text-[28px] font-bold leading-tight tracking-tight text-[#0f172a]">Crie sua conta</h1>
        <p className="mb-6 text-[15px] text-[#475569]">
          Depois de confirmar o e-mail, você configura a sua clínica. Se ela já usa o Procedi, peça o convite ao
          responsável.
        </p>
        {signUpError ? <Aviso>{signUpError}</Aviso> : null}
        <form onSubmit={onSubmitRegister} className="space-y-4" noValidate>
          <div>
            <label htmlFor="cad-nome" className={CLASSE_ROTULO}>
              Nome completo
            </label>
            <input
              id="cad-nome"
              type="text"
              autoComplete="name"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className={CLASSE_CAMPO}
              disabled={desabilitado}
              required
            />
          </div>
          <div>
            <label htmlFor="cad-email" className={CLASSE_ROTULO}>
              E-mail
            </label>
            <input
              id="cad-email"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="nome@clinica.com.br"
              className={CLASSE_CAMPO}
              disabled={desabilitado}
              required
            />
          </div>
          <div>
            <CampoSenha
              id="cad-senha"
              rotulo="Senha"
              visivel={showPassword === true}
              aoAlternar={() => setShowPassword((aberto) => !aberto)}
              desabilitado={desabilitado}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <RegrasSenha senha={password} email={username} />
          </div>
          <button type="submit" disabled={desabilitado} className={CLASSE_ENVIAR}>
            {signUpSubmitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
            {signUpSubmitting ? 'Criando…' : 'Criar conta'}
          </button>
        </form>
      </>
    );
  } else {
    const sugerirRedefinir = !bloqueado && loginError && loginTentativas >= TENTATIVAS_PARA_SUGERIR;
    corpo = (
      <>
        <h1 className="mb-1.5 text-[28px] font-bold leading-tight tracking-tight text-[#0f172a]">Entrar</h1>
        <p className="mb-6 text-[15px] text-[#475569]">Use o e-mail e a senha da sua conta no Procedi.</p>
        {loginError ? (
          <Aviso tipo={bloqueado ? 'espera' : 'erro'}>
            {loginError}
            {sugerirRedefinir ? (
              <span className="mt-1.5 block">Se esqueceu a senha, peça ajuda ao responsável pela clínica ou ao suporte do Procedi.</span>
            ) : null}
          </Aviso>
        ) : null}
        <form onSubmit={onSubmitLogin} className="space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className={CLASSE_ROTULO}>
              E-mail
            </label>
            <input
              id="login-email"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={String(username)}
              onChange={(evento) => setUsername(evento.target.value)}
              placeholder="nome@clinica.com.br"
              className={CLASSE_CAMPO}
              disabled={desabilitado}
              required
            />
          </div>
          <CampoSenha
            id="login-senha"
            rotulo="Senha"
            visivel={showPassword === true}
            aoAlternar={() => setShowPassword((aberto) => !aberto)}
            desabilitado={desabilitado}
            autoComplete="current-password"
            value={String(password)}
            onChange={(evento) => setPassword(evento.target.value)}
          />
          <button type="submit" disabled={desabilitado || bloqueado} className={CLASSE_ENVIAR}>
            {loginSubmitting === true ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
            {bloqueado ? <Clock className="h-5 w-5" aria-hidden /> : null}
            {loginSubmitting === true
              ? 'Entrando…'
              : bloqueado
                ? `Tente de novo em ${formatarEspera(loginBloqueadoAte - agora)}`
                : 'Entrar'}
          </button>
        </form>
        <p className="mt-6 text-center text-[15px] text-[#475569]">
          Não tem conta?{' '}
          <button type="button" onClick={() => irPara('register')} disabled={desabilitado} className={CLASSE_LINK}>
            Cadastre-se
          </button>
        </p>
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-white lg:grid lg:grid-cols-[44fr_56fr]">
      <PainelMarca />
      <main className="flex flex-1 flex-col px-5 py-8 sm:px-8 sm:py-10">
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col sm:justify-center">{corpo}</div>
      </main>
    </div>
  );
}
