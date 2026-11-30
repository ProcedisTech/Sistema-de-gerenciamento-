import { FUSO_PADRAO, formatarInstante } from '../../utils/datasClinica';
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { resolveApiUrl } from '../../config/apiEnv';
import { generateTermoPdf } from '../../utils/pdfGenerator';
import { replaceTermVariables } from '../../utils/replaceTermVariables';
import { AssinaturaPublicaLeitura } from './assinaturaPublicaLeitura';
import { AssinaturaPublicaCaptura, PedidoDePaisagem, QuadroDaAssinatura } from './assinaturaPublicaCaptura';

const CABECALHOS_JSON = { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' };

const ESTILO = {
  telaCheia: 'flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-center',
  pagina: 'flex min-h-screen flex-col items-center bg-slate-100 font-sans sm:pb-10 print:bg-white print:pb-0 print:color-adjust-exact',
  topo: 'w-full bg-teal-700 p-4 text-center text-white shadow-md shrink-0',
  cartao: 'rounded-2xl bg-white p-6 shadow-sm',
  campoCodigo: 'mt-6 w-full rounded-xl border-2 border-slate-200 p-4 text-center text-2xl font-bold tracking-widest outline-none focus:border-teal-700',
  botaoPrimario: 'mt-6 w-full rounded-xl bg-teal-700 py-4 text-center font-bold text-white transition hover:bg-teal-800 disabled:opacity-50',
  recusar: 'mt-3 w-full rounded-xl border border-red-200 bg-red-50 py-3 text-center font-bold text-red-700 transition hover:bg-red-100',
  avisoRecusa: 'mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-left',
  voltarRecusa: 'flex-1 rounded-lg border border-slate-200 bg-white py-2 text-sm font-bold text-slate-600',
  confirmaRecusa: 'flex-1 rounded-lg bg-red-600 py-2 text-sm font-bold text-white disabled:opacity-50',
  areaAssinar: 'fixed inset-0 z-50 bg-white p-2 sm:p-6 text-center flex-col hidden sm:flex sm:portrait:flex landscape:flex',
  rodapeAssinar: 'mt-2 flex gap-3 shrink-0 pb-[max(16px,env(safe-area-inset-bottom))] px-2',
  voltarAssinar: 'w-1/3 rounded-xl border-2 border-slate-200 py-2 sm:py-3 text-center font-bold text-slate-600 transition hover:bg-slate-50',
  confirmarAssinar: 'w-2/3 rounded-xl bg-teal-700 py-2 sm:py-3 text-center font-bold text-white transition hover:bg-teal-800',
  sucesso: 'rounded-2xl bg-white p-8 text-center shadow-sm animate-in zoom-in duration-500 print:hidden',
};

function urlDaSessao(sessaoId, acao) {
  return resolveApiUrl(`/api/v1/assinaturas/externa/${sessaoId}/${acao}`);
}

function variaveisDoTermo(sessao) {
  return {
    pac: sessao?.paciente || {
      nome: sessao?.pacienteNome,
      cpf: sessao?.pacienteCpf,
      dataNascimento: sessao?.pacienteNascimento,
      telefone: sessao?.pacienteTelefone,
    },
    clinica: sessao?.clinica || { nome: sessao?.clinicaNome, cnpj: sessao?.clinicaCnpj },
    prof: sessao?.profissional || { nome: sessao?.profissionalNome },
    nomeProcedimento: sessao?.nomeProcedimento,
    procedimentos: sessao?.procedimentos,
  };
}

function TelaCheia({ children }) {
  return <div className={ESTILO.telaCheia}>{children}</div>;
}

function PassoCodigo({ otp, aoDigitar, validando, aoConfirmar }) {
  return (
    <section className={ESTILO.cartao}>
      <h2 className="text-xl font-bold text-slate-800">Confirme o código</h2>
      <p className="mt-2 text-sm text-slate-500">Digite o código de 6 dígitos enviado para o seu celular.</p>
      <input
        value={otp}
        inputMode="numeric"
        autoComplete="one-time-code"
        onChange={(e) => aoDigitar(e.target.value.replace(/\D/g, '').slice(0, 6))}
        placeholder="000000"
        className={ESTILO.campoCodigo}
      />
      <button type="button" onClick={aoConfirmar} disabled={validando || otp.length !== 6} className={ESTILO.botaoPrimario}>
        Confirmar
      </button>
    </section>
  );
}

function BlocoRecusa({ aberto, registrando, aoAbrir, aoFechar, aoConfirmar }) {
  return (
    <>
      <button type="button" onClick={aoAbrir} className={ESTILO.recusar}>
        Recusar
      </button>
      {aberto ? (
        <div className={ESTILO.avisoRecusa}>
          <p className="text-sm font-semibold text-red-800">Confirma recusar a assinatura deste documento?</p>
          <p className="mt-1 text-xs text-red-700">Sem o consentimento, o procedimento não poderá ser realizado.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={aoFechar} className={ESTILO.voltarRecusa}>
              Voltar
            </button>
            <button type="button" onClick={aoConfirmar} disabled={registrando} className={ESTILO.confirmaRecusa}>
              {registrando ? 'Registrando…' : 'Confirmar recusa'}
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function PassoAssinatura({ canvasRef, aoMarcar, aoLimpar, aoVoltar, aoConfirmar }) {
  return (
    <>
      <PedidoDePaisagem />
      <div className={ESTILO.areaAssinar}>
        <div className="flex shrink-0 items-center justify-between mb-2 px-2">
          <h2 className="text-lg font-bold text-slate-800">Assine abaixo</h2>
          <button onClick={aoLimpar} className="text-sm font-semibold text-teal-700 underline">
            Limpar
          </button>
        </div>
        <QuadroDaAssinatura canvasRef={canvasRef} aoPonteiro={aoMarcar} />
        <div className={ESTILO.rodapeAssinar}>
          <button type="button" onClick={aoVoltar} className={ESTILO.voltarAssinar}>
            Voltar
          </button>
          <button type="button" onClick={aoConfirmar} className={ESTILO.confirmarAssinar}>
            Confirmar Assinatura
          </button>
        </div>
      </div>
    </>
  );
}

function PassoSucesso({ dataHora, aoBaixar }) {
  return (
    <section className={ESTILO.sucesso}>
      <CheckCircle2 className="mx-auto h-16 w-16 text-teal-600" aria-hidden />
      <h2 className="mt-4 text-2xl font-bold text-slate-900">Tudo Certo!</h2>
      <p className="mt-2 text-slate-600">Sua assinatura foi recebida com segurança.</p>
      <p className="mt-2 max-w-md text-slate-600">Você já pode devolver o dispositivo ao profissional ou fechar esta página.</p>
      <p className="mt-6 text-sm font-medium text-slate-400">Data/Hora: {dataHora}</p>
      <button
        type="button"
        onClick={aoBaixar}
        className="mt-6 w-full rounded-xl bg-teal-700 py-3 text-center font-bold text-white transition hover:bg-teal-800"
      >
        Baixar PDF com Assinatura
      </button>
    </section>
  );
}

export function PublicSignatureFlow() {
  const [showConfirmRecusa, setShowConfirmRecusa] = useState(false);
  const [recusando, setRecusando] = useState(false);
  const [recusado, setRecusado] = useState(false);
  const [sessaoData, setSessaoData] = useState(null);
  const [erro, setErro] = useState('');
  const [passo, setPasso] = useState('carregando');
  const [otp, setOtp] = useState('');
  const [otpValidando, setOtpValidando] = useState(false);
  const [aceitou, setAceitou] = useState(false);
  const [foto, setFoto] = useState('');
  const [erroCamera, setErroCamera] = useState('');
  const [assinaturaDataHora, setAssinaturaDataHora] = useState('');
  const [assinaturaImagem, setAssinaturaImagem] = useState('');
  const canvasRef = useRef(null);
  const hasStrokeRef = useRef(false);
  const sessaoId = String(window.location.pathname || '').split('/').filter(Boolean).pop() || '';

  function redesenharAssinatura() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const rect = canvas?.getBoundingClientRect();
    try {
      let snap = '';
      try {
        if (hasStrokeRef.current && canvas.width) snap = canvas.toDataURL('image/png');
      } catch {
        snap = '';
      }
      if (!snap) return;
      const image = new Image();
      image.onload = () => ctx.drawImage(image, 0, 0, rect.width, rect.height);
      image.src = snap;
    } catch (e) {
      console.warn('Erro benigno no resize do canvas:', e);
    }
  }

  useEffect(() => {
    const alvo = canvasRef.current;
    if (!alvo || typeof ResizeObserver === 'undefined') return undefined;
    const observador = new ResizeObserver(() => redesenharAssinatura());
    observador.observe(alvo);
    return () => observador.disconnect();
  }, [passo]);

  useEffect(() => {
    let vivo = true;
    const buscarStatus = async () => {
      try {
        const resposta = await fetch(urlDaSessao(sessaoId, 'status'));
        if (!resposta.ok) throw new Error('Sessão inválida ou expirada');
        const dados = await resposta.json();
        if (!vivo) return;
        if (dados.status !== 'PENDENTE') {
          setErro(`Sessão indisponível (${dados.status})`);
          setPasso('erro');
          return;
        }
        setSessaoData(dados);
        setPasso(dados.precisaOtp && !dados.otpValidado ? 'codigo' : 'documento');
      } catch (falha) {
        if (!vivo) return;
        setErro(falha.message || 'Sessão inválida ou expirada');
        setPasso('erro');
      }
    };
    buscarStatus();
    return () => {
      vivo = false;
    };
  }, [sessaoId]);

  async function confirmarOtp() {
    setOtpValidando(true);
    try {
      const resposta = await fetch(urlDaSessao(sessaoId, 'validar-otp'), {
        method: 'POST',
        headers: CABECALHOS_JSON,
        body: JSON.stringify({ otpCode: String(otp) }),
      });
      const corpo = await resposta.json().catch(() => null);
      if (!resposta.ok || !corpo) {
        alert('Código incorreto');
        return;
      }
      const status = await fetch(urlDaSessao(sessaoId, 'status'));
      if (status.ok) setSessaoData(await status.json());
      setPasso('documento');
    } finally {
      setOtpValidando(false);
    }
  }

  function clearCanvas() {
    hasStrokeRef.current = false;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function marcarTraco() {
    hasStrokeRef.current = true;
  }

  async function tirarFoto() {
    try {
      const midia = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      midia.getTracks().forEach((trilha) => trilha.stop());
      setFoto('data:image/jpeg;base64,selfie');
      setErroCamera('');
    } catch {
      setErroCamera('Não foi possível acessar a câmera. Verifique as permissões do seu navegador.');
      setFoto('data:image/jpeg;base64,sem-camera');
    }
  }

  async function localizar() {
    try {
      if (!navigator.geolocation) return null;
      return await new Promise((resolver) => {
        navigator.geolocation.getCurrentPosition(
          (posicao) => resolver({ latitude: posicao.coords.latitude, longitude: posicao.coords.longitude }),
          () => resolver(null),
          { timeout: 3000 },
        );
      });
    } catch {
      return null;
    }
  }

  async function descobrirIp() {
    try {
      const origem = await fetch('https://api.ipify.org?format=json');
      return origem.ok ? (await origem.json())?.ip || '' : '';
    } catch {
      return '';
    }
  }

  async function confirmarAssinatura() {
    if (!hasStrokeRef.current) {
      alert('Por favor, assine no campo indicado.');
      return;
    }
    const geolocalizacao = await localizar();
    const ip = await descobrirIp();
    const imagem = canvasRef.current?.toDataURL?.('image/png') || assinaturaImagem;
    setAssinaturaImagem(imagem);
    setAssinaturaDataHora(formatarInstante(Date.now(), sessaoData?.fusoHorario ?? FUSO_PADRAO, 'dataHoraSeg'));
    try {
      const resposta = await fetch(urlDaSessao(sessaoId, 'assinar'), {
        method: 'POST',
        headers: CABECALHOS_JSON,
        body: JSON.stringify({ assinatura: imagem, selfie: foto, geolocalizacao, ip }),
      });
      if (!resposta.ok) throw new Error('falha');
      setPasso('sucesso');
    } catch {
      alert('Erro ao salvar assinatura');
    }
  }

  async function baixarPdf() {
    try {
      await generateTermoPdf({
        titulo: sessaoData?.titulo,
        conteudo: sessaoData?.conteudoSnapshot,
        assinaturaPaciente: assinaturaImagem,
        assinaturaProfissional: sessaoData?.assinaturaProfissional,
        pacienteCtx: sessaoData?.paciente,
        clinicaCtx: sessaoData?.clinica,
        profissionalCtx: sessaoData?.profissional,
      });
    } catch {
      alert('Não foi possível gerar o PDF. Tente novamente.');
    }
  }

  const handleRecusar = async () => {
    setRecusando(true);
    try {
      const res = await fetch(urlDaSessao(sessaoId, 'recusar'), { method: 'POST', headers: CABECALHOS_JSON });
      if (!res.ok) throw new Error('Não foi possível registrar a recusa.');
      setRecusado(true);
      setShowConfirmRecusa(false);
    } catch (err) {
      alert(err.message);
    } finally {
      setRecusando(false);
    }
  };

  if (recusado) {
    return (
      <TelaCheia>
        <AlertTriangle className="h-12 w-12 text-red-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-900">Assinatura recusada</h2>
        <p className="mt-2 max-w-md text-slate-600">
          Você recusou assinar este documento. O procedimento não poderá ser realizado sem o consentimento.
        </p>
      </TelaCheia>
    );
  }

  if (passo === 'carregando' && !erro) {
    return (
      <TelaCheia>
        <Loader2 className="h-10 w-10 animate-spin text-teal-700" aria-hidden />
        <p className="mt-3 text-slate-600">Carregando...</p>
      </TelaCheia>
    );
  }

  if (erro && passo === 'erro') {
    return (
      <TelaCheia>
        <AlertTriangle className="h-12 w-12 text-red-500 mb-4" aria-hidden />
        <h2 className="text-xl font-bold text-slate-900">Ops!</h2>
        <p className="mt-2 text-slate-600">{erro}</p>
      </TelaCheia>
    );
  }

  const html = replaceTermVariables(String(sessaoData?.conteudoSnapshot || ''), variaveisDoTermo(sessaoData));

  const voltarParaSelfie = () => setPasso('selfie');
  const limparSelfie = () => {
    setFoto('');
    setErroCamera('');
  };

  return (
    <div className={ESTILO.pagina}>
      <header className={ESTILO.topo}>
        <p className="text-lg font-bold">Assinatura Segura</p>
      </header>
      <main className="w-full max-w-2xl flex-1 p-4">
        {passo === 'codigo' ? (
          <PassoCodigo otp={otp} aoDigitar={setOtp} validando={otpValidando} aoConfirmar={confirmarOtp} />
        ) : null}
        {passo === 'documento' ? (
          <>
            <AssinaturaPublicaLeitura
              titulo={sessaoData?.titulo || 'Termo'}
              html={html}
              aceitou={aceitou}
              aoAlternar={setAceitou}
              aoAvancar={voltarParaSelfie}
            />
            <BlocoRecusa
              aberto={showConfirmRecusa}
              registrando={recusando}
              aoAbrir={() => setShowConfirmRecusa(true)}
              aoFechar={() => setShowConfirmRecusa(false)}
              aoConfirmar={handleRecusar}
            />
          </>
        ) : null}
        {passo === 'selfie' ? (
          <AssinaturaPublicaCaptura
            foto={foto}
            erroCamera={erroCamera}
            aoTirar={tirarFoto}
            aoRepetir={limparSelfie}
            aoAvancar={() => setPasso('assinatura')}
          />
        ) : null}
        {passo === 'assinatura' ? (
          <PassoAssinatura
            canvasRef={canvasRef}
            aoMarcar={marcarTraco}
            aoLimpar={clearCanvas}
            aoVoltar={voltarParaSelfie}
            aoConfirmar={confirmarAssinatura}
          />
        ) : null}
        {passo === 'sucesso' ? <PassoSucesso dataHora={assinaturaDataHora} aoBaixar={baixarPdf} /> : null}
      </main>
    </div>
  );
}
