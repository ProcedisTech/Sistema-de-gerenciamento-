import React, { useEffect, useState, useRef, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Loader2, Smartphone, CheckCircle2 } from 'lucide-react';
import { anamneseApi, anamneseEnvioApi } from '../../services/api';
import { montarUrlWhatsAppAnamnese } from './solicitarAnamneseEnvio.js';
import { useAviso } from '../../contexts/useAviso.js';
import { PREFIXO_AVISO } from '../../services/avisos/tiposAviso.js';
import { useBuscaNoVencimento } from '../hooks/useBuscaNoVencimento.js';

function resolveStatusCodigo(entry) {
  if (!entry) return null;
  const raw = entry.status ?? entry.statusAnamnese ?? entry.statusCodigo;
  if (typeof raw === 'string') return raw.toLowerCase();
  if (raw && typeof raw === 'object' && typeof raw.codigo === 'string') {
    return raw.codigo.toLowerCase();
  }
  return null;
}

/**
 * @param {{ metodoCodigo: string, canalCodigo?: string|null }} escolha
 * @param {{
 *   pacienteId: string,
 *   telefonePaciente?: string,
 *   pacienteNome?: string,
 *   pacienteCpf?: string,
 *   preenchimentoAnamneseId?: string|null,
 *   anamneseId?: string|null,
 * }} payload
 */
export function SolicitarAnamneseModal({
  open,
  onClose,
  escolha,
  payload,
  onConcluido,
  onRecusado,
  onCancelar,
  onEnvioGerado,
  onEnvioExpirado,
}) {
  const [sessaoData, setSessaoData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expirado, setExpirado] = useState(false);
  const [concluido, setConcluido] = useState(false);
  const [recusado, setRecusado] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  /** Envio aguardando a paciente (resposta do gerar); `null` = nada a acompanhar. */
  const [monitorado, setMonitorado] = useState(null);
  const [expiraEm, setExpiraEm] = useState(null);
  const monitoradoRef = useRef(null);
  const gerarSeqRef = useRef(0);
  const wasOpenRef = useRef(false);
  const gerandoRef = useRef(false);

  const onConcluidoRef = useRef(onConcluido);
  const onRecusadoRef = useRef(onRecusado);
  const onCancelarRef = useRef(onCancelar);
  const onEnvioGeradoRef = useRef(onEnvioGerado);
  const onEnvioExpiradoRef = useRef(onEnvioExpirado);
  useEffect(() => { onConcluidoRef.current = onConcluido; }, [onConcluido]);
  useEffect(() => { onRecusadoRef.current = onRecusado; }, [onRecusado]);
  useEffect(() => { onCancelarRef.current = onCancelar; }, [onCancelar]);
  useEffect(() => { onEnvioGeradoRef.current = onEnvioGerado; }, [onEnvioGerado]);
  useEffect(() => { onEnvioExpiradoRef.current = onEnvioExpirado; }, [onEnvioExpirado]);

  const canalCodigo = escolha?.canalCodigo ?? null;
  const isQr = !canalCodigo;
  const isWhatsApp = canalCodigo === 'WHATSAPP';
  const pacienteId = payload?.pacienteId;
  const telefonePaciente = payload?.telefonePaciente;
  const preenchimentoAnamneseId = payload?.preenchimentoAnamneseId ?? null;
  const anamneseId = payload?.anamneseId ?? null;

  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (!open) {
      setSessaoData(null);
      setLoading(true);
      setError(null);
      setExpirado(false);
      setConcluido(false);
      setRecusado(false);
      setCancelando(false);
      setMonitorado(null);
      setExpiraEm(null);
    }
  }

  const pararMonitoramento = useCallback(() => {
    monitoradoRef.current = null;
    setMonitorado(null);
    setExpiraEm(null);
  }, []);

  const handleCancelarEnvio = useCallback(async () => {
    if (cancelando) return;
    const envioId = sessaoData?.envioId;
    if (!envioId) {
      onCancelarRef.current?.();
      return;
    }
    setCancelando(true);
    setError(null);
    pararMonitoramento();
    try {
      await anamneseEnvioApi.cancelar(envioId);
      onCancelarRef.current?.();
    } catch (err) {
      setError(err.message || 'Falha ao cancelar solicitação');
      setCancelando(false);
    }
  }, [cancelando, sessaoData?.envioId, pararMonitoramento]);

  const montarPayloadGerar = useCallback((forcarNovo = false) => ({
    pacienteId,
    canalCodigo: canalCodigo || null,
    telefonePaciente: canalCodigo ? (telefonePaciente || null) : null,
    ...(preenchimentoAnamneseId ? { preenchimentoAnamneseId } : {}),
    ...(anamneseId ? { anamneseId } : {}),
    ...(forcarNovo ? { forcarNovo: true } : {}),
  }), [pacienteId, canalCodigo, telefonePaciente, preenchimentoAnamneseId, anamneseId]);

  const resolverOutcomeConcluido = useCallback(async (data) => {
    const preenchimentoId =
      data?.preenchimentoAnamneseId
      || preenchimentoAnamneseId
      || null;
    if (pacienteId && preenchimentoId) {
      try {
        const detalhes = await anamneseApi.getPaciente(pacienteId, preenchimentoId);
        if (resolveStatusCodigo(detalhes) === 'cancelada') {
          setRecusado(true);
          setTimeout(() => {
            onRecusadoRef.current?.();
          }, 1500);
          return;
        }
      } catch (err) {
        console.warn('[SolicitarAnamneseModal] Falha ao ler status do preenchimento', err);
      }
    }
    setConcluido(true);
    setTimeout(() => {
      onConcluidoRef.current?.();
    }, 1500);
  }, [pacienteId, preenchimentoAnamneseId]);

  const verificarStatus = useCallback(async () => {
    const data = monitoradoRef.current;
    if (!data?.envioId) return;
    try {
      const statusData = await anamneseEnvioApi.status(data.envioId);
      if (monitoradoRef.current !== data) return;
      if (statusData?.expiraEm) setExpiraEm(statusData.expiraEm);
      if (statusData?.status === 'CONCLUIDO') {
        pararMonitoramento();
        await resolverOutcomeConcluido(data);
      } else if (statusData?.status === 'EXPIRADO' || statusData?.status === 'CANCELADO') {
        pararMonitoramento();
        setExpirado(true);
        setLoading(false);
        onEnvioExpiradoRef.current?.();
      }
    } catch (err) {
      console.error('Erro ao consultar status da anamnese', err);
    }
  }, [pararMonitoramento, resolverOutcomeConcluido]);

  useAviso(PREFIXO_AVISO.ANAMNESE, verificarStatus, { registroId: monitorado?.envioId ?? null });
  useBuscaNoVencimento(monitorado ? expiraEm : null, verificarStatus);

  const iniciarGeracao = useCallback((forcarNovo = false) => {
    if (gerandoRef.current) return;
    gerandoRef.current = true;

    setLoading(true);
    setError(null);
    setExpirado(false);
    setConcluido(false);
    setRecusado(false);
    pararMonitoramento();

    const seq = gerarSeqRef.current + 1;
    gerarSeqRef.current = seq;

    anamneseEnvioApi.gerar(montarPayloadGerar(forcarNovo))
      .then((data) => {
        if (gerarSeqRef.current !== seq) return;
        setSessaoData(data);
        setLoading(false);
        gerandoRef.current = false;
        onEnvioGeradoRef.current?.(data);
        if (data?.envioId) {
          monitoradoRef.current = data;
          setMonitorado(data);
          setExpiraEm(data.expiraEm ?? null);
          verificarStatus();
        }
      })
      .catch((err) => {
        if (gerarSeqRef.current !== seq) return;
        setError(err.message || 'Falha ao gerar solicitação');
        setLoading(false);
        gerandoRef.current = false;
      });
  }, [montarPayloadGerar, pararMonitoramento, verificarStatus]);

  const iniciarGeracaoRef = useRef(iniciarGeracao);
  useEffect(() => {
    iniciarGeracaoRef.current = iniciarGeracao;
  }, [iniciarGeracao]);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      gerandoRef.current = false;
      monitoradoRef.current = null;
      return undefined;
    }

    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      iniciarGeracaoRef.current(false);
    }

    return undefined;
  }, [open, pacienteId, canalCodigo, telefonePaciente, preenchimentoAnamneseId]);

  if (!open) return null;

  const urlWhatsApp = () => montarUrlWhatsAppAnamnese({
    telefonePaciente: payload.telefonePaciente,
    pacienteNome: payload.pacienteNome,
    urlPublica: sessaoData?.urlPublica,
    otpCode: sessaoData?.otpCode,
  });

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-2xl animate-in fade-in zoom-in-95 duration-300">
        <header className="flex justify-end p-3">
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="px-6 pb-8 text-center flex flex-col items-center">
          {recusado ? (
            <div className="flex flex-col items-center gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                <X className="h-10 w-10" strokeWidth={2.5} />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Paciente recusou</h3>
              <p className="text-sm text-slate-500">
                A paciente não concordou com as informações. Revise a ficha e solicite novamente se necessário.
              </p>
            </div>
          ) : concluido ? (
            <div className="flex flex-col items-center gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-100 text-green-500">
                <CheckCircle2 className="h-10 w-10" strokeWidth={2.5} />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Anamnese recebida!</h3>
              <p className="text-sm text-slate-500">A paciente preencheu e assinou a ficha.</p>
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center gap-4 py-8">
              <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
              <p className="text-slate-600 font-medium">Gerando solicitação...</p>
            </div>
          ) : expirado ? (
            <div className="flex flex-col items-center gap-4 py-4 w-full">
              <div className="rounded-full bg-amber-100 p-4 text-amber-600">
                <X className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Link expirado</h3>
              <p className="text-sm text-slate-500">
                O prazo acabou. Gere um novo link com as mesmas respostas da entrevista.
              </p>
              <button
                type="button"
                onClick={() => iniciarGeracao(true)}
                disabled={loading || cancelando}
                className="mt-2 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                Gerar novo link
              </button>
              <button
                type="button"
                onClick={onCancelar}
                className="text-sm font-semibold text-slate-400 hover:text-slate-600 underline"
              >
                Tentar outro método
              </button>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-4 py-8">
              <div className="rounded-full bg-red-100 p-4 text-red-500">
                <X className="h-8 w-8" />
              </div>
              <p className="text-slate-800 font-bold">{error}</p>
              <button
                type="button"
                onClick={onCancelar}
                className="mt-2 text-sm font-semibold text-slate-500 underline"
              >
                Tentar outro método
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-5 w-full">
              <div className="rounded-2xl bg-indigo-50 p-4 text-indigo-600">
                <Smartphone className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Aguardando paciente</h3>

              {isQr && sessaoData?.urlPublica && (
                <div className="rounded-2xl border-2 border-slate-100 bg-white p-4 shadow-sm">
                  <QRCodeSVG value={sessaoData.urlPublica} size={180} />
                </div>
              )}

              {isWhatsApp && sessaoData?.urlPublica && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 w-full">
                  <p className="text-sm font-semibold text-emerald-800 mb-3">Link gerado com sucesso!</p>
                  <a
                    href={urlWhatsApp()}
                    target="_blank"
                    rel="noreferrer"
                    className="flex w-full items-center justify-center rounded-lg bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white shadow-md hover:bg-[#1ebd5b] transition-all"
                  >
                    Enviar via WhatsApp
                  </a>
                </div>
              )}

              {sessaoData?.otpCode ? (
                <p className="text-sm text-slate-600">
                  Código de confirmação:{" "}
                  <span className="font-mono font-bold text-slate-900">{sessaoData.otpCode}</span>
                </p>
              ) : null}

              <div className="flex items-center gap-2 text-sm text-slate-500 mt-2 bg-slate-50 py-2 px-4 rounded-full">
                <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                Aguardando preenchimento...
              </div>

              <button
                type="button"
                onClick={() => iniciarGeracao(true)}
                disabled={loading || cancelando}
                className="mt-2 text-sm font-semibold text-slate-400 hover:text-slate-600 underline disabled:opacity-60"
              >
                Gerar novo link
              </button>

              <button
                type="button"
                onClick={handleCancelarEnvio}
                disabled={cancelando}
                className="mt-2 text-sm font-semibold text-slate-400 hover:text-slate-600 underline disabled:opacity-60"
              >
                {cancelando ? 'Cancelando…' : 'Cancelar'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
