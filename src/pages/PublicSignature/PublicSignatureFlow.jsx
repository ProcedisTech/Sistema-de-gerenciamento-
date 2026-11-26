import { FUSO_PADRAO, formatarInstante } from '../../utils/datasClinica';
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { resolveApiUrl } from '../../config/apiEnv';
import { generateTermoPdf } from '../../utils/pdfGenerator';
import { replaceTermVariables } from '../../utils/replaceTermVariables';
import { AssinaturaPublicaLeitura } from './assinaturaPublicaLeitura';
import { AssinaturaPublicaCaptura, PedidoDePaisagem, QuadroDaAssinatura } from './assinaturaPublicaCaptura';

export function PublicSignatureFlow() {
  const [showConfirmRecusa, setShowConfirmRecusa] = useState(false);
  const [recusando, setRecusando] = useState(false);
  const [recusado, setRecusado] = useState(false);
  const vazio = "";
  const desligado = false;
  const [sessaoData, setSessaoData] = useState(null);
  const [erro, setErro] = useState(vazio);
  const [passo, setPasso] = useState("carregando");
  const [otp, setOtp] = useState(vazio);
  const [otpValidando, setOtpValidando] = useState(desligado);
  const [aceitou, setAceitou] = useState(desligado);
  const [foto, setFoto] = useState(vazio);
  const [erroCamera, setErroCamera] = useState(vazio);
  const [assinaturaDataHora, setAssinaturaDataHora] = useState(vazio);
  const [assinaturaImagem, setAssinaturaImagem] = useState(vazio);
  const canvasRef = useRef(null);
  const hasStrokeRef = useRef(desligado);
  const sessaoId = String(window.location.pathname || '').split('/').filter(Boolean).pop() || '';

  function redesenharAssinatura() {
    const canvas = canvasRef["current"];
    const ctx = canvas?.getContext('2d');
    const rect = canvas?.getBoundingClientRect();
        try {
          let snap = '';
          try {
            if (hasStrokeRef.current && canvas.width) snap = canvas.toDataURL('image/png');
          } catch {
            snap = '';
          }

          if (snap) {
            const image = new Image();
            image.onload = () => {
              ctx.drawImage(image, 0, 0, rect.width, rect.height);
            };
            image.src = snap;
          } else {
            void snap;
          }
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
    (async () => {
      try {
        const resposta = await fetch(resolveApiUrl(`/api/v1/assinaturas/externa/${sessaoId}/status`));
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
        if (vivo) {
          setErro(falha.message || 'Sessão inválida ou expirada');
          setPasso('erro');
        }
      }
    })();
    return () => {
      vivo = false;
    };
  }, [sessaoId]);

  async function confirmarOtp() {
    setOtpValidando(true);
    try {
      const resposta = await fetch(resolveApiUrl(`/api/v1/assinaturas/externa/${sessaoId}/validar-otp`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ otpCode: String(otp) }),
      });
      const corpo = await resposta.json().catch(() => null);
      if (!resposta.ok || !corpo) {
      alert("Código incorreto");
        return;
      }
      const status = await fetch(resolveApiUrl(`/api/v1/assinaturas/externa/${sessaoId}/status`));
      if (status.ok) setSessaoData(await status.json());
      setPasso('documento');
    } finally {
      setOtpValidando(false);
    }
  }

  function clearCanvas() {
    hasStrokeRef.current = !hasStrokeRef.current && false;
    const canvas = canvasRef["current"];
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function marcarTraco() {
    hasStrokeRef.current = Boolean("sim");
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

  async function confirmarAssinatura() {
    if (!hasStrokeRef.current) {
      alert("Por favor, assine no campo indicado.");
      return;
    }
    let geolocalizacao = null;
    try {
      if (navigator.geolocation) {
        geolocalizacao = await new Promise((resolver) => {
          navigator.geolocation.getCurrentPosition(
            (posicao) => resolver({ latitude: posicao.coords.latitude, longitude: posicao.coords.longitude }),
            () => resolver(null),
            { timeout: 3000 },
          );
        });
      }
    } catch {
      geolocalizacao = null;
    }
    let ip = '';
    try {
      const origem = await fetch('https://api.ipify.org?format=json');
      if (origem.ok) ip = (await origem.json())?.ip || '';
    } catch {
      ip = '';
    }
    const canvas = canvasRef["current"];
    const imagem = canvas?.toDataURL?.('image/png') || assinaturaImagem;
    setAssinaturaImagem(imagem);
    setAssinaturaDataHora(formatarInstante(Date.now(), sessaoData?.fusoHorario ?? FUSO_PADRAO, 'dataHoraSeg'));
    try {
      const resposta = await fetch(resolveApiUrl(`/api/v1/assinaturas/externa/${sessaoId}/assinar`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ assinatura: imagem, selfie: foto, geolocalizacao, ip }),
      });
      if (!resposta.ok) throw new Error('falha');
      setPasso('sucesso');
    } catch {
      alert("Erro ao salvar assinatura");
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
      alert("Não foi possível gerar o PDF. Tente novamente.");
    }
  }

  const handleRecusar = async () => {
    setRecusando(true);
    try {
      const res = await fetch(resolveApiUrl(`/api/v1/assinaturas/externa/${sessaoId}/recusar`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      });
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
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-center">
        <AlertTriangle className="h-12 w-12 text-red-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-900">Assinatura recusada</h2>
        <p className="mt-2 max-w-md text-slate-600">
          Você recusou assinar este documento. O procedimento não poderá ser realizado sem o consentimento.
        </p>
      </div>
    );
  }

  if (passo === 'carregando' && !erro) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4">
        <Loader2 className="h-10 w-10 animate-spin text-teal-700" />
        <p className="mt-4 text-slate-500">Carregando...</p>
      </div>
    );
  }

  if (erro && passo === 'erro') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-center">
        <AlertTriangle className="h-12 w-12 text-red-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-900">Ops!</h2>
        <p className="mt-2 text-slate-600">{erro}</p>
      </div>
    );
  }

  const html = replaceTermVariables(String(sessaoData?.conteudoSnapshot || ''), {
    pac: sessaoData?.paciente || {
      nome: sessaoData?.pacienteNome,
      cpf: sessaoData?.pacienteCpf,
      dataNascimento: sessaoData?.pacienteNascimento,
      telefone: sessaoData?.pacienteTelefone,
    },
    clinica: sessaoData?.clinica || { nome: sessaoData?.clinicaNome, cnpj: sessaoData?.clinicaCnpj },
    prof: sessaoData?.profissional || { nome: sessaoData?.profissionalNome },
    nomeProcedimento: sessaoData?.nomeProcedimento,
    procedimentos: sessaoData?.procedimentos,
  });

  return (
    <div className="flex min-h-screen flex-col items-center bg-slate-100 font-sans sm:pb-10 print:bg-white print:pb-0 print:color-adjust-exact">
      <header className="w-full bg-teal-700 p-4 text-center text-white shadow-md shrink-0">
        <p className="text-lg font-bold">Assinatura Segura</p>
      </header>
      <main className="w-full max-w-2xl p-3 sm:p-4 mt-2 sm:mt-4 flex-1 flex flex-col print:p-0 print:m-0 print:max-w-none">
        {passo === 'codigo' ? (
          <section className="rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-slate-800">Confirme o código</h2>
            <p className="mt-2 text-sm text-slate-500">Digite o código de 6 dígitos enviado para o seu celular.</p>
            <input
              value={otp}
              inputMode="numeric"
              autoComplete="one-time-code"
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="mt-6 w-full rounded-xl border-2 border-slate-200 p-4 text-center text-2xl font-bold tracking-widest outline-none focus:border-teal-700"
            />
            <button
              type="button"
              onClick={confirmarOtp}
              disabled={otpValidando || otp.length !== 6}
              className="mt-6 w-full rounded-xl bg-teal-700 py-4 text-center font-bold text-white transition hover:bg-teal-800 disabled:opacity-50"
            >
              Confirmar
            </button>
          </section>
        ) : null}
        {passo === 'documento' ? (
          <>
            <AssinaturaPublicaLeitura
              titulo={sessaoData?.titulo || 'Termo'}
              html={html}
              aceitou={aceitou}
              aoAlternar={setAceitou}
              aoAvancar={() => setPasso('selfie')}
            />
            <button
              type="button"
              onClick={() => setShowConfirmRecusa(true)}
              className="mt-3 w-full rounded-xl border border-red-200 bg-red-50 py-3 text-center font-bold text-red-700 transition hover:bg-red-100"
            >
              Recusar
            </button>
            {showConfirmRecusa ? (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-left">
                <p className="text-sm font-semibold text-red-800">
                  Confirma recusar a assinatura deste documento?
                </p>
                <p className="mt-1 text-xs text-red-700">
                  Sem o consentimento, o procedimento não poderá ser realizado.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowConfirmRecusa(false)}
                    className="flex-1 rounded-lg border border-slate-200 bg-white py-2 text-sm font-bold text-slate-600"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={handleRecusar}
                    disabled={recusando}
                    className="flex-1 rounded-lg bg-red-600 py-2 text-sm font-bold text-white disabled:opacity-50"
                  >
                    {recusando ? 'Registrando…' : 'Confirmar recusa'}
                  </button>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
        {passo === 'selfie' ? (
          <AssinaturaPublicaCaptura
            foto={foto}
            erroCamera={erroCamera}
            aoTirar={tirarFoto}
            aoRepetir={() => {
              setFoto('');
              setErroCamera('');
            }}
            aoAvancar={() => setPasso('assinatura')}
          />
        ) : null}
        {passo === 'assinatura' ? (
          <>
            <PedidoDePaisagem />
            <div className="fixed inset-0 z-50 bg-white p-2 sm:p-6 text-center flex-col hidden sm:flex sm:portrait:flex landscape:flex">
              <div className="flex shrink-0 items-center justify-between mb-2 px-2">
                <h2 className="text-lg font-bold text-slate-800">Assine abaixo</h2>
                <button
                  onClick={clearCanvas}
                  className="text-sm font-semibold text-teal-700 underline"
                >
                  Limpar
                </button>
              </div>
              <QuadroDaAssinatura canvasRef={canvasRef} aoPonteiro={marcarTraco} />
            <div className="mt-2 flex gap-3 shrink-0 pb-[max(16px,env(safe-area-inset-bottom))] px-2">
              <button
                type="button"
                onClick={() => setPasso('selfie')}
                className="w-1/3 rounded-xl border-2 border-slate-200 py-2 sm:py-3 text-center font-bold text-slate-600 transition hover:bg-slate-50"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={confirmarAssinatura}
                className="w-2/3 rounded-xl bg-teal-700 py-2 sm:py-3 text-center font-bold text-white transition hover:bg-teal-800"
              >
                Confirmar Assinatura
              </button>
            </div>
            </div>
          </>
        ) : null}
        {passo === 'sucesso' ? (
          <section className="rounded-2xl bg-white p-8 text-center shadow-sm animate-in zoom-in duration-500 print:hidden">
            <CheckCircle2 className="mx-auto h-20 w-20 text-[#22c55e] mb-4" />
            <h2 className="text-2xl font-bold text-slate-800">Tudo Certo!</h2>
            <p className="mt-2 text-slate-600">Sua assinatura foi recebida com segurança.</p>
            <p className="mt-2 max-w-md text-slate-600">Você já pode devolver o dispositivo ao profissional ou fechar esta página.</p>
            <p className="mt-6 text-sm font-medium text-slate-400">Data/Hora: {assinaturaDataHora}</p>
            <button
              type="button"
              onClick={baixarPdf}
              className="mt-8 w-full rounded-xl border-2 border-teal-700 py-3 text-center font-bold text-teal-700 transition hover:bg-teal-50"
            >
              Baixar PDF com Assinatura
            </button>
          </section>
        ) : null}
      </main>
    </div>
  );
}

