import { FUSO_PADRAO, formatarInstante } from '../../utils/datasClinica';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { resolveApiUrl } from '../../config/apiEnv';
import { generateTermoPdf } from '../../utils/pdfGenerator';
import { replaceTermVariables } from '../../utils/replaceTermVariables';
import { AssinaturaPublicaLeitura } from './assinaturaPublicaLeitura';
import {
  AssinaturaPublicaCaptura,
  PedidoDePaisagem,
  QuadroDaAssinatura,
} from './assinaturaPublicaCaptura';
import {
  extrairSessaoUuid,
  normalizarSessaoPublica,
  possuiTracoValido,
  traduzirErroSessaoPublica,
} from './assinaturaPublicaHelpers';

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
  areaAssinar: 'fixed inset-0 z-50 bg-white p-2 sm:p-6 text-center flex-col flex',
  rodapeAssinar: 'mt-2 flex gap-3 shrink-0 pb-[max(16px,env(safe-area-inset-bottom))] px-2',
  voltarAssinar: 'w-1/3 rounded-xl border-2 border-slate-200 py-2 sm:py-3 text-center font-bold text-slate-600 transition hover:bg-slate-50',
  confirmarAssinar: 'w-2/3 rounded-xl bg-teal-700 py-2 sm:py-3 text-center font-bold text-white transition hover:bg-teal-800 disabled:opacity-50',
  sucesso: 'rounded-2xl bg-white p-8 text-center shadow-sm animate-in zoom-in duration-500 print:hidden',
};

async function lerMensagemErroResposta(resposta) {
  try {
    const corpo = await resposta.json();
    return corpo?.message || corpo?.detail || corpo?.error || '';
  } catch {
    return '';
  }
}

function urlDaSessao(sessaoId, acao) {
  return resolveApiUrl(`/api/v1/assinaturas/externa/${sessaoId}/${acao}`);
}

function variaveisDoTermo(sessao) {
  return {
    pac: sessao?.paciente || {
      nome: sessao?.pacienteNome,
      cpf: sessao?.pacienteCpf,
      dataNascimento: sessao?.pacienteDataNascimento ?? sessao?.pacienteNascimento,
      telefone: sessao?.pacienteContato ?? sessao?.pacienteTelefone,
    },
    clinica: sessao?.clinica || {
      nome: sessao?.clinicaNome,
      cnpj: sessao?.clinicaCnpj,
      endereco: sessao?.clinicaEndereco,
      telefone: sessao?.clinicaContato,
    },
    prof: sessao?.profissional || {
      nome: sessao?.profissionalNome,
      crm: sessao?.profissionalDoc,
    },
    nomeProcedimento: sessao?.procedimentoNome ?? sessao?.nomeProcedimento,
    procedimentos: sessao?.procedimentos,
  };
}

function TelaCheia({ children }) {
  return <div className={ESTILO.telaCheia}>{children}</div>;
}

function PassoCodigo({ otp, aoDigitar, validando, erroOtp, aoConfirmar }) {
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
      {erroOtp ? (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {erroOtp}
        </p>
      ) : null}
      <button type="button" onClick={aoConfirmar} disabled={validando || otp.length !== 6} className={ESTILO.botaoPrimario}>
        {validando ? 'Validando…' : 'Confirmar'}
      </button>
    </section>
  );
}

function BlocoRecusa({ aberto, registrando, erroRecusa, aoAbrir, aoFechar, aoConfirmar }) {
  return (
    <>
      <button type="button" onClick={aoAbrir} className={ESTILO.recusar}>
        Recusar
      </button>
      {aberto ? (
        <div className={ESTILO.avisoRecusa}>
          <p className="text-sm font-semibold text-red-800">Confirma recusar a assinatura deste documento?</p>
          <p className="mt-1 text-xs text-red-700">Sem o consentimento, o procedimento não poderá ser realizado.</p>
          {erroRecusa ? (
            <p role="alert" className="mt-2 text-xs font-semibold text-red-800">
              {erroRecusa}
            </p>
          ) : null}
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

function PassoAssinatura({
  sigCanvasRef,
  temTraco,
  enviando,
  erroAssinatura,
  aoTerminarTraco,
  aoLimpar,
  aoVoltar,
  aoConfirmar,
}) {
  return (
    <>
      <PedidoDePaisagem />
      <div className={ESTILO.areaAssinar}>
        <div className="flex shrink-0 items-center justify-between mb-2 px-2">
          <h2 className="text-lg font-bold text-slate-800">Assine abaixo</h2>
          <button type="button" onClick={aoLimpar} className="text-sm font-semibold text-teal-700 underline">
            Limpar
          </button>
        </div>
        <QuadroDaAssinatura sigCanvasRef={sigCanvasRef} aoTerminarTraco={aoTerminarTraco} />
        {erroAssinatura ? (
          <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {erroAssinatura}
          </p>
        ) : null}
        <div className={ESTILO.rodapeAssinar}>
          <button type="button" onClick={aoVoltar} disabled={enviando} className={ESTILO.voltarAssinar}>
            Voltar
          </button>
          <button
            type="button"
            onClick={aoConfirmar}
            disabled={!temTraco || enviando}
            className={ESTILO.confirmarAssinar}
          >
            {enviando ? 'Enviando…' : 'Confirmar Assinatura'}
          </button>
        </div>
      </div>
    </>
  );
}

function PassoSucesso({ dataHora, erroPdf, aoBaixar }) {
  return (
    <section className={ESTILO.sucesso}>
      <CheckCircle2 className="mx-auto h-16 w-16 text-teal-600" aria-hidden />
      <h2 className="mt-4 text-2xl font-bold text-slate-900">Tudo Certo!</h2>
      <p className="mt-2 text-slate-600">Sua assinatura foi recebida com segurança.</p>
      <p className="mt-2 max-w-md text-slate-600">Você já pode devolver o dispositivo ao profissional ou fechar esta página.</p>
      <p className="mt-6 text-sm font-medium text-slate-400">Data/Hora: {dataHora}</p>
      {erroPdf ? (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {erroPdf}
        </p>
      ) : null}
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
  const [erroAcao, setErroAcao] = useState('');
  const [passo, setPasso] = useState('carregando');
  const [otp, setOtp] = useState('');
  const [otpValidando, setOtpValidando] = useState(false);
  const [aceitou, setAceitou] = useState(false);
  const [foto, setFoto] = useState('');
  const [erroCamera, setErroCamera] = useState('');
  const [cameraPronta, setCameraPronta] = useState(false);
  const [cameraAtiva, setCameraAtiva] = useState(false);
  const [temTraco, setTemTraco] = useState(false);
  const [enviandoAssinatura, setEnviandoAssinatura] = useState(false);
  const [assinaturaDataHora, setAssinaturaDataHora] = useState('');
  const [assinaturaImagem, setAssinaturaImagem] = useState('');
  const sigCanvasRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const montadoRef = useRef(true);
  const sessaoId = extrairSessaoUuid(window.location.pathname);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  const pararCamera = useCallback(() => {
    const stream = streamRef.current;
    if (stream && typeof stream.getTracks === 'function') {
      stream.getTracks().forEach((trilha) => {
        try {
          trilha.stop();
        } catch {
          // ignore
        }
      });
    }
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraAtiva(false);
    setCameraPronta(false);
  }, []);

  const iniciarCamera = useCallback(async () => {
    pararCamera();
    setErroCamera('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setFoto('');
      setErroCamera('Câmera indisponível neste navegador ou conexão. Verifique as permissões.');
      return;
    }
    try {
      const midia = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      if (!montadoRef.current) {
        midia?.getTracks?.().forEach((trilha) => trilha.stop());
        return;
      }
      streamRef.current = midia;
      setCameraAtiva(true);
      const video = videoRef.current;
      if (video) {
        video.srcObject = midia;
        const marcarPronta = () => {
          if (montadoRef.current && video.videoWidth > 0 && video.videoHeight > 0) {
            setCameraPronta(true);
          }
        };
        video.onloadedmetadata = marcarPronta;
        video.oncanplay = marcarPronta;
        if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
          setCameraPronta(true);
        }
      }
    } catch {
      if (!montadoRef.current) return;
      pararCamera();
      setFoto('');
      setErroCamera('Não foi possível acessar a câmera. Verifique as permissões do seu navegador.');
    }
  }, [pararCamera]);

  useEffect(() => {
    if (passo === 'selfie' && !foto) {
      iniciarCamera();
      return () => {
        pararCamera();
      };
    }
    pararCamera();
    return undefined;
  }, [passo, foto, iniciarCamera, pararCamera]);

  useEffect(() => {
    if (!sessaoId) {
      setErro('Link de assinatura inválido. Solicite um novo link à clínica.');
      setPasso('erro');
      return undefined;
    }
    let vivo = true;
    const buscarStatus = async () => {
      try {
        const resposta = await fetch(urlDaSessao(sessaoId, 'status'));
        if (!resposta.ok) {
          const msg = await lerMensagemErroResposta(resposta);
          throw new Error(traduzirErroSessaoPublica({ statusHttp: resposta.status, mensagemServidor: msg }));
        }
        const bruto = await resposta.json();
        const dados = normalizarSessaoPublica(bruto);
        if (!vivo) return;
        if (dados.status !== 'PENDENTE') {
          setErro(traduzirErroSessaoPublica({ statusSessao: dados.status }));
          setPasso('erro');
          return;
        }
        setSessaoData(dados);
        setPasso(dados.precisaOtp && !dados.otpValidado ? 'codigo' : 'documento');
      } catch (falha) {
        if (!vivo) return;
        const ehRede = falha instanceof TypeError;
        setErro(
          ehRede
            ? traduzirErroSessaoPublica({ erroRede: true })
            : falha?.message || traduzirErroSessaoPublica(),
        );
        setPasso('erro');
      }
    };
    buscarStatus();
    return () => {
      vivo = false;
    };
  }, [sessaoId]);

  async function confirmarOtp() {
    if (otpValidando || !sessaoId) return;
    setOtpValidando(true);
    setErroAcao('');
    try {
      const resposta = await fetch(urlDaSessao(sessaoId, 'validar-otp'), {
        method: 'POST',
        headers: CABECALHOS_JSON,
        body: JSON.stringify({ otpCode: String(otp) }),
      });
      if (!resposta.ok) {
        const msg = await lerMensagemErroResposta(resposta);
        setErroAcao(traduzirErroSessaoPublica({ statusHttp: resposta.status, mensagemServidor: msg }));
        return;
      }
      const corpo = await resposta.json().catch(() => null);
      if (corpo !== true) {
        setErroAcao('Código incorreto. Confira os 6 dígitos e tente novamente.');
        return;
      }
      const status = await fetch(urlDaSessao(sessaoId, 'status'));
      if (status.ok) {
        setSessaoData(normalizarSessaoPublica(await status.json()));
      }
      setPasso('documento');
    } catch {
      setErroAcao(traduzirErroSessaoPublica({ erroRede: true }));
    } finally {
      setOtpValidando(false);
    }
  }

  function clearCanvas() {
    sigCanvasRef.current?.clear?.();
    setTemTraco(false);
    setErroAcao('');
  }

  function marcarTraco() {
    setTemTraco(possuiTracoValido(sigCanvasRef.current));
    setErroAcao('');
  }

  function tirarFoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setErroCamera('Aguarde a câmera inicializar antes de capturar a foto.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setErroCamera('Não foi possível capturar a foto neste dispositivo.');
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const jpeg = canvas.toDataURL('image/jpeg', 0.85);
    if (!jpeg || !jpeg.startsWith('data:image/jpeg;base64,')) {
      setErroCamera('Falha ao gerar imagem da câmera. Tente novamente.');
      return;
    }
    setFoto(jpeg);
    setErroCamera('');
    pararCamera();
  }

  async function localizar() {
    try {
      if (!navigator.geolocation) return null;
      return await new Promise((resolver) => {
        navigator.geolocation.getCurrentPosition(
          (posicao) => resolver(`${posicao.coords.latitude},${posicao.coords.longitude}`),
          () => resolver(null),
          { timeout: 3000 },
        );
      });
    } catch {
      return null;
    }
  }

  async function confirmarAssinatura() {
    if (enviandoAssinatura) return;
    if (!possuiTracoValido(sigCanvasRef.current)) {
      setTemTraco(false);
      setErroAcao('Por favor, faça sua assinatura no campo indicado.');
      return;
    }
    if (!foto || !foto.startsWith('data:image/jpeg;base64,')) {
      setErroAcao('Tire a selfie de segurança antes de confirmar.');
      return;
    }
    setEnviandoAssinatura(true);
    setErroAcao('');
    const imagem = sigCanvasRef.current?.toDataURL?.('image/png') || assinaturaImagem;
    setAssinaturaImagem(imagem);
    setAssinaturaDataHora(formatarInstante(Date.now(), sessaoData?.fusoHorario ?? FUSO_PADRAO, 'dataHoraSeg'));
    try {
      const geolocalizacao = await localizar();
      const resposta = await fetch(urlDaSessao(sessaoId, 'assinar'), {
        method: 'POST',
        headers: CABECALHOS_JSON,
        body: JSON.stringify({
          assinaturaBase64: imagem,
          selfieBase64: foto,
          geolocalizacao,
        }),
      });
      if (!resposta.ok) {
        const msg = await lerMensagemErroResposta(resposta);
        setErroAcao(traduzirErroSessaoPublica({ statusHttp: resposta.status, mensagemServidor: msg }));
        return;
      }
      setPasso('sucesso');
    } catch {
      setErroAcao(traduzirErroSessaoPublica({ erroRede: true }));
    } finally {
      setEnviandoAssinatura(false);
    }
  }

  async function baixarPdf() {
    setErroAcao('');
    try {
      await generateTermoPdf({
        sessao: sessaoData,
        titulo: sessaoData?.titulo,
        conteudo: sessaoData?.conteudoSnapshot,
        assinaturaPaciente: assinaturaImagem,
        selfieUrl: foto,
        fuso: sessaoData?.fusoHorario,
        metadados: {
          dataHora: assinaturaDataHora,
          origem: 'publico',
        },
      });
    } catch {
      setErroAcao('Não foi possível gerar o PDF. Tente novamente.');
    }
  }

  const handleRecusar = async () => {
    if (recusando || !sessaoId) return;
    setRecusando(true);
    setErroAcao('');
    try {
      const res = await fetch(urlDaSessao(sessaoId, 'recusar'), { method: 'POST', headers: CABECALHOS_JSON });
      if (!res.ok) {
        const msg = await lerMensagemErroResposta(res);
        setErroAcao(traduzirErroSessaoPublica({ statusHttp: res.status, mensagemServidor: msg }));
        return;
      }
      setRecusado(true);
      setShowConfirmRecusa(false);
    } catch {
      setErroAcao(traduzirErroSessaoPublica({ erroRede: true }));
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

  const irParaSelfie = () => {
    setErroAcao('');
    setPasso('selfie');
  };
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
          <PassoCodigo
            otp={otp}
            aoDigitar={(v) => {
              setOtp(v);
              setErroAcao('');
            }}
            validando={otpValidando}
            erroOtp={erroAcao}
            aoConfirmar={confirmarOtp}
          />
        ) : null}
        {passo === 'documento' ? (
          <>
            <AssinaturaPublicaLeitura
              titulo={sessaoData?.titulo || 'Termo'}
              html={html}
              aceitou={aceitou}
              aoAlternar={setAceitou}
              aoAvancar={irParaSelfie}
            />
            <BlocoRecusa
              aberto={showConfirmRecusa}
              registrando={recusando}
              erroRecusa={erroAcao}
              aoAbrir={() => {
                setErroAcao('');
                setShowConfirmRecusa(true);
              }}
              aoFechar={() => {
                setErroAcao('');
                setShowConfirmRecusa(false);
              }}
              aoConfirmar={handleRecusar}
            />
          </>
        ) : null}
        {passo === 'selfie' ? (
          <AssinaturaPublicaCaptura
            foto={foto}
            erroCamera={erroCamera}
            videoRef={videoRef}
            cameraPronta={cameraPronta}
            cameraAtiva={cameraAtiva}
            aoIniciarCamera={iniciarCamera}
            aoTirar={tirarFoto}
            aoRepetir={limparSelfie}
            aoAvancar={() => {
              setErroAcao('');
              setPasso('assinatura');
            }}
          />
        ) : null}
        {passo === 'assinatura' ? (
          <PassoAssinatura
            sigCanvasRef={sigCanvasRef}
            temTraco={temTraco}
            enviando={enviandoAssinatura}
            erroAssinatura={erroAcao}
            aoTerminarTraco={marcarTraco}
            aoLimpar={clearCanvas}
            aoVoltar={irParaSelfie}
            aoConfirmar={confirmarAssinatura}
          />
        ) : null}
        {passo === 'sucesso' ? (
          <PassoSucesso dataHora={assinaturaDataHora} erroPdf={erroAcao} aoBaixar={baixarPdf} />
        ) : null}
      </main>
    </div>
  );
}
