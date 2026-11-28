import React, { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { resolveApiUrl } from "../../config/apiEnv";
import { authHeadersForFetch } from "../../services/api";
import { useAviso } from "../../contexts/useAviso.js";
import { PREFIXO_AVISO } from "../../services/avisos/tiposAviso.js";
import { useBuscaNoVencimento } from "../hooks/useBuscaNoVencimento.js";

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
  const [error, setError] = useState(null);
  const [errorFromCancel, setErrorFromCancel] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sessaoData, setSessaoData] = useState(null);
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
  const isQr = metodoCodigo === "DISPOSITIVO_PROPRIO_LOCAL" && !canalCodigo;
  const isWhatsApp = canalCodigo === "WHATSAPP";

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
      const res = await fetch(
        resolveApiUrl(`/api/v1/assinaturas/externa/${sessaoId}/status`),
        {
          headers: { ...(await authHeadersForFetch({ needsOrg: false })) },
        },
      );
      const data = await res.json();
      if (sessaoMonitoradaRef.current !== sessaoId) return;
      if (data?.expiraEm) setExpiraEm(data.expiraEm);
      if (data?.status === "CONCLUIDO") {
        pararMonitoramento();
        let recusou = false;
        const termoId = termoAssinaturaIdRef.current;
        if (termoId) {
          try {
            const taRes = await fetch(
              resolveApiUrl(`/api/v1/termos/assinaturas/${termoId}`),
              {
                credentials: "include",
                headers: { ...(await authHeadersForFetch({ needsOrg: true })) },
              },
            );
            if (taRes.ok) {
              const ta = await taRes.json();
              recusou =
                ta.statusCodigo === "RECUSADO" || Boolean(ta.recusadoEm);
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
      } else if (data?.status === "EXPIRADO" || data?.status === "CANCELADO") {
        pararMonitoramento();
        setError(`Sessão ${data.status.toLowerCase()}`);
        setErrorFromCancel(false);
      }
    } catch (err) {
      console.error("Erro ao consultar status da assinatura remota", err);
    }
  }, [pararMonitoramento]);

  useAviso(PREFIXO_AVISO.TERMOS, verificarStatus, {
    registroId: sessaoMonitorada,
  });
  useBuscaNoVencimento(sessaoMonitorada ? expiraEm : null, verificarStatus);

  useEffect(() => {
    if (!open || !termoAssinaturaId) {
      sessaoMonitoradaRef.current = null;
      setSessaoMonitorada(null);
      setExpiraEm(null);
      setSessaoData(null);
      setError(null);
      setErrorFromCancel(false);
      setCancelando(false);
      setConcluido(false);
      setRecusado(false);
      setLoading(false);
      return undefined;
    }

    let vivo = true;
    setLoading(true);
    setSessaoData(null);
    setError(null);
    setConcluido(false);
    setRecusado(false);

    (async () => {
      try {
        const res = await fetch(
          resolveApiUrl("/api/v1/assinaturas/externa/gerar"),
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(await authHeadersForFetch({ needsOrg: true })),
            },
            body: JSON.stringify({
              termoAssinaturaId,
              metodoCodigo,
              canalCodigo: canalCodigo || null,
              telefonePaciente: canalCodigo ? telefonePaciente || null : null,
            }),
          },
        );
        const falhaAoGerar = "Falha ao gerar sessão";
        if (!res.ok) throw new Error(falhaAoGerar);
        const data = await res.json();
        if (!vivo) return;
        setSessaoData(data);
        if (data?.sessaoId) {
          sessaoMonitoradaRef.current = data.sessaoId;
          setSessaoMonitorada(data.sessaoId);
          setExpiraEm(data.expiraEm ?? null);
          verificarStatus();
        }
        setErrorFromCancel(false);
      } catch (err) {
        if (!vivo) return;
        setError(err?.message || "Falha ao gerar sessão");
        setErrorFromCancel(false);
      } finally {
        if (vivo) setLoading(false);
      }
    })();

    return () => {
      vivo = false;
      sessaoMonitoradaRef.current = null;
    };
  }, [
    open,
    metodoCodigo,
    canalCodigo,
    termoAssinaturaId,
    telefonePaciente,
    verificarStatus,
  ]);

  const handleCancelarClick = async () => {
    if (!onCancelar || cancelando) return;
    setCancelando(true);
    setError(null);
    setErrorFromCancel(false);
    try {
      await onCancelar();
    } catch (err) {
      setError(err?.message || "Falha ao cancelar o envio");
      setErrorFromCancel(true);
    } finally {
      setCancelando(false);
    }
  };

  if (!open) return null;

  const textoWhatsapp = [sessaoData?.urlPublica, sessaoData?.otpCode]
    .filter(Boolean)
    .join(" ");
  const hrefWhatsapp = `https://wa.me/?text=${encodeURIComponent(textoWhatsapp)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="aguardando-paciente-titulo"
    >
      <button
        type="button"
        onClick={onClose}
        disabled={cancelando}
        aria-label="Fechar"
        className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors disabled:opacity-50"
      >
        <X className="h-4 w-4" />
      </button>

      {loading && !sessaoData ? <p>Gerando sessão segura...</p> : null}
      {error ? <p>{error}</p> : null}

      {concluido ? (
        recusado ? (
          <div className="flex flex-col items-center gap-3 py-6">
            <div className="rounded-full bg-amber-100 p-4 text-amber-600">
              <X className="h-10 w-10" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">
              Assinatura recusada
            </h3>
            <p className="text-sm text-slate-500">
              O paciente recusou assinar este termo.
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-6">
            <div className="rounded-full bg-emerald-100 p-4 text-emerald-600">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">
              Assinatura concluída
            </h3>
          </div>
        )
      ) : sessaoData ? (
        <div className="flex flex-col items-center gap-3 py-6">
          <h2
            id="aguardando-paciente-titulo"
            className="text-xl font-bold text-slate-900"
          >
            Aguardando Paciente
          </h2>
          {isWhatsApp && sessaoData.urlPublica ? (
            <>
              <p>Link gerado com sucesso!</p>
              <a href={hrefWhatsapp} target="_blank" rel="noreferrer">
                Enviar via WhatsApp
              </a>
              {sessaoData.otpCode ? (
                <p>
                  Código de verificação:{" "}
                  <span className={["font-mono", "font-bold"].join(" ")}>
                    {sessaoData.otpCode}
                  </span>
                </p>
              ) : null}
            </>
          ) : null}
          {isQr && onCancelar ? (
            <button
              type="button"
              onClick={handleCancelarClick}
              disabled={cancelando}
              className="mt-2 text-sm font-semibold text-slate-400 hover:text-slate-600 underline disabled:opacity-50"
            >
              {cancelando
                ? "Cancelando…"
                : errorFromCancel
                  ? "Tentar novamente"
                  : "Cancelar e usar o Tablet"}
            </button>
          ) : onCancelar ? (
            <button
              type="button"
              onClick={handleCancelarClick}
              disabled={cancelando}
              className="mt-2 text-sm font-semibold text-slate-500 underline disabled:opacity-50"
            >
              {cancelando
                ? "Cancelando…"
                : errorFromCancel
                  ? "Tentar novamente"
                  : "Tentar outro método"}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
