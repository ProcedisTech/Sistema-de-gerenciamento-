import React, { useCallback, useEffect, useState, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Loader2, Smartphone, CheckCircle2 } from 'lucide-react';
import { resolveApiUrl } from '../../config/apiEnv';
import { authHeadersForFetch } from '../../services/api';
import { useAviso } from '../../contexts/useAviso.js';
import { PREFIXO_AVISO } from '../../services/avisos/tiposAviso.js';
import { useBuscaNoVencimento } from '../hooks/useBuscaNoVencimento.js';

/**
 * @param {{ metodoCodigo: string, canalCodigo?: string|null }} escolha
 *   metodoCodigo: DISPOSITIVO_PROPRIO_LOCAL | DISPOSITIVO_PROPRIO_REMOTO | ...
 *   canalCodigo: WHATSAPP | SMS | null (QR)
 */
export function AguardandoPacienteModal({
  open,
  onClose,
  escolha,
  sessaoExternaPayload, // { termoAssinaturaId, telefonePaciente }
  onAssinaturaConcluida,
  onCancelar,
}) {
  const [sessaoData, setSessaoData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [errorFromCancel, setErrorFromCancel] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [concluido, setConcluido] = useState(false);
  const [recusado, setRecusado] = useState(false);
  /** Sessão aguardando o paciente; `null` = nada a acompanhar. */
  const [sessaoMonitorada, setSessaoMonitorada] = useState(null);
  const [expiraEm, setExpiraEm] = useState(null);
  const sessaoMonitoradaRef = useRef(null);

  const onAssinaturaConcluidaRef = useRef(onAssinaturaConcluida);
  useEffect(() => {
    onAssinaturaConcluidaRef.current = onAssinaturaConcluida;
  }, [onAssinaturaConcluida]);

  const metodoCodigo = escolha?.metodoCodigo ?? null;
  const canalCodigo = escolha?.canalCodigo ?? null;
  const isQr = metodoCodigo === 'DISPOSITIVO_PROPRIO_LOCAL' && !canalCodigo;
  const isWhatsApp = canalCodigo === 'WHATSAPP';

  const termoAssinaturaId = sessaoExternaPayload?.termoAssinaturaId ?? null;
  const telefonePaciente = sessaoExternaPayload?.telefonePaciente ?? null;
  const termoAssinaturaIdRef = useRef(termoAssinaturaId);
  useEffect(() => {
    termoAssinaturaIdRef.current = termoAssinaturaId;
  }, [termoAssinaturaId]);

  const pararMonitoramento = useCallback(() => {
    sessaoMonitoradaRef.current = null;
    setSessaoMonitorada(null);
    setExpiraEm(null);
  }, []);

  const verificarStatus = useCallback(async () => {
    const sessaoId = sessaoMonitoradaRef.current;
    if (!sessaoId) return;
    try {
      const res = await fetch(resolveApiUrl(`/api/v1/assinaturas/externa/${sessaoId}/status`), {
        headers: { ...(await authHeadersForFetch({ needsOrg: false })) },
      });
      const data = await res.json();
      if (sessaoMonitoradaRef.current !== sessaoId) return;
      if (data?.expiraEm) setExpiraEm(data.expiraEm);
      if (data?.status === 'CONCLUIDO') {
        pararMonitoramento();
        let recusou = false;
        const termoId = termoAssinaturaIdRef.current;
        if (termoId) {
          try {
            const taRes = await fetch(resolveApiUrl(`/api/v1/termos/assinaturas/${termoId}`), {
              credentials: 'include',
              headers: { ...(await authHeadersForFetch({ needsOrg: true })) },
            });
            if (taRes.ok) {
              const ta = await taRes.json();
              recusou = ta.statusCodigo === 'RECUSADO' || Boolean(ta.recusadoEm);
            }
          } catch {
            // parent still verifica o status jurídico
          }
        }
        setRecusado(recusou);
        setConcluido(true);
        setTimeout(() => {
          onAssinaturaConcluidaRef.current?.();
        }, 1500);
      } else if (data?.status === 'EXPIRADO' || data?.status === 'CANCELADO') {
        pararMonitoramento();
        setError(`Sessão ${data.status.toLowerCase()}`);
        setErrorFromCancel(false);
      }
    } catch (err) {
      console.error('Erro ao consultar status da assinatura remota', err);
    }
  }, [pararMonitoramento]);

  useAviso(PREFIXO_AVISO.TERMOS, verificarStatus, { registroId: sessaoMonitorada });
  useBuscaNoVencimento(sessaoMonitorada ? expiraEm : null, verificarStatus);

  useEffect(() => {
    if (!open || !termoAssinaturaId) {
      sessaoMonitoradaRef.current = null;
      setSessaoMonitorada(null);
      setExpiraEm(null);
      setSessaoData(null);
      setLoading(true);
      setError(null);
      setErrorFromCancel(false);
      setCancelando(false);
      setConcluido(false);
      setRecusado(false);
      return;
    }

    let isSubscribed = true;

    const gerarSessao = async () => {
      try {
        const res = await fetch(resolveApiUrl('/api/v1/assinaturas/externa/gerar'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(await authHeadersForFetch({ needsOrg: true })),
          },
          body: JSON.stringify({
            termoAssinaturaId,
            metodoCodigo,
            canalCodigo: canalCodigo || null,
            telefonePaciente: canalCodigo ? (telefonePaciente || null) : null,
          }),
        });

        const falhaAoGerar = 'Falha ao gerar sessão';
        if (!res.ok) throw new Error(falhaAoGerar);
        const data = await res.json();

        if (isSubscribed) {
          setSessaoData(data);
          setLoading(false);
          if (data?.sessaoId) {
            sessaoMonitoradaRef.current = data.sessaoId;
            setSessaoMonitorada(data.sessaoId);
            setExpiraEm(data.expiraEm ?? null);
            verificarStatus();
          }
        }
      } catch (err) {
        if (isSubscribed) {
          setError(err.message);
          setErrorFromCancel(false);
          setLoading(false);
        }
      }
    };

    gerarSessao();

    return () => {
      isSubscribed = false;
      sessaoMonitoradaRef.current = null;
    };
  }, [open, metodoCodigo, canalCodigo, termoAssinaturaId, telefonePaciente, verificarStatus]);

  const handleCancelarClick = async () => {
    if (!onCancelar || cancelando) return;
    setCancelando(true);
    setError(null);
    setErrorFromCancel(false);
    try {
      await onCancelar();
    } catch (err) {
      setError(err?.message || 'Falha ao cancelar o envio');
      setErrorFromCancel(true);
    } finally {
      setCancelando(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-2xl animate-in fade-in zoom-in-95 duration-300">
        <header className="flex justify-end p-3">
          <button
            type="button"
            onClick={onClose}
            disabled={cancelando}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="px-6 pb-8 text-center flex flex-col items-center">
          {concluido ? (
            recusado ? (
            <div className="flex flex-col items-center gap-3 py-6">
              <div className="rounded-full bg-amber-100 p-4 text-amber-600">
                <X className="h-10 w-10" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Assinatura recusada</h3>
              <p className="text-sm text-slate-500">O paciente recusou assinar este termo.</p>
            </div>
            ) : (
            <div className="flex flex-col items-center gap-3 py-6">
              <div className="rounded-full bg-emerald-100 p-4 text-emerald-600">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Assinatura Recebida!</h3>
              <p className="text-sm text-slate-500">O documento foi assinado com sucesso pelo paciente.</p>
            </div>
            )
          ) : loading ? (
            <div className="flex flex-col items-center gap-4 py-8">
              <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
              <p className="text-slate-600 font-medium">Gerando sessão segura...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-4 py-8">
              <div className="rounded-full bg-red-100 p-4 text-red-500">
                <X className="h-8 w-8" />
              </div>
              <p className="text-slate-800 font-bold">{error}</p>
              <button
                type="button"
                onClick={handleCancelarClick}
                disabled={cancelando}
                className="mt-2 text-sm font-semibold text-slate-500 underline disabled:opacity-50"
              >
                {cancelando
                  ? 'Cancelando…'
                  : errorFromCancel
                    ? 'Tentar novamente'
                    : 'Tentar outro método'}
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-5 w-full">
              <div className="rounded-2xl bg-indigo-50 p-4 text-indigo-600">
                <Smartphone className="h-8 w-8" />
              </div>

              <h3 className="text-lg font-bold text-slate-900">Aguardando Paciente</h3>

              {isQr && sessaoData?.urlPublica && (
                <div className="rounded-2xl border-2 border-slate-100 bg-white p-4 shadow-sm">
                  <QRCodeSVG value={sessaoData.urlPublica} size={180} />
                </div>
              )}

              {isWhatsApp && sessaoData?.urlPublica && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 w-full">
                  <p className="text-sm font-semibold text-emerald-800 mb-3">Link gerado com sucesso!</p>
                  <a
                    href={`https://wa.me/${sessaoExternaPayload.telefonePaciente?.replace(/\D/g, '') || ''}?text=${encodeURIComponent(
                      sessaoData.otpCode
                        ? `Olá! Acesse o link abaixo para assinar o documento:\n${sessaoData.urlPublica}\n\nSeu código de verificação é: ${sessaoData.otpCode}`
                        : `Olá! Acesse o link abaixo para assinar o documento:\n${sessaoData.urlPublica}`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex w-full items-center justify-center rounded-lg bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white shadow-md hover:bg-[#1ebd5b] transition-all"
                  >
                    Enviar via WhatsApp
                  </a>
                  {sessaoData.otpCode ? (
                    <p className="mt-2 text-xs text-emerald-700">
                      Código de verificação: <span className={['font-mono', 'font-bold'].join(' ')}>{sessaoData.otpCode}</span>
                    </p>
                  ) : null}
                </div>
              )}

              <div className="flex items-center gap-2 text-sm text-slate-500 mt-2 bg-slate-50 py-2 px-4 rounded-full">
                <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                Aguardando assinatura...
              </div>

              <button
                type="button"
                onClick={handleCancelarClick}
                disabled={cancelando}
                className="mt-2 text-sm font-semibold text-slate-400 hover:text-slate-600 underline disabled:opacity-50"
              >
                {cancelando ? 'Cancelando…' : 'Cancelar e usar o Tablet'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
