import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, CheckCircle2, Copy, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { resolveApiUrl } from "../../config/apiEnv";
import { authHeadersForFetch } from "../../services/api";
import { useAviso } from "../../contexts/useAviso.js";
import { PREFIXO_AVISO } from "../../services/avisos/tiposAviso.js";
import { useBuscaNoVencimento } from "../hooks/useBuscaNoVencimento.js";
import { montarMensagemWhatsapp } from "./aguardandoPacienteHelpers.js";

const MENSAGEM_STATUS_ENCERRADO = {
  EXPIRADO: "Sessão expirada",
  CANCELADO: "Sessão cancelada",
};

function hrefWhatsappComTelefone(telefone, texto) {
  const digitos = String(telefone || "").replace(/\D/g, "");
  let numero = "";
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith("55")) {
    numero = digitos;
  } else if (digitos.length === 10 || digitos.length === 11) {
    numero = `55${digitos}`;
  }
  const base = numero ? `https://wa.me/${numero}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(texto)}`;
}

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
  onTrocarMetodo,
}) {
  const [error, setError] = useState(null);
  const [errorFromCancel, setErrorFromCancel] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sessaoData, setSessaoData] = useState(null);
  const [concluido, setConcluido] = useState(false);
  const [recusado, setRecusado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  /** Sessão aguardando o paciente; `null` = nada a acompanhar. */
  const [sessaoMonitorada, setSessaoMonitorada] = useState(null);
  const [expiraEm, setExpiraEm] = useState(null);
  const sessaoMonitoradaRef = useRef(null);
  const concluidoTimerRef = useRef(null);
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
        if (concluidoTimerRef.current) clearTimeout(concluidoTimerRef.current);
        concluidoTimerRef.current = setTimeout(() => {
          concluidoTimerRef.current = null;
          onAssinaturaConcluidaRef.current?.();
        }, 1500);
      } else if (data?.status === "EXPIRADO" || data?.status === "CANCELADO") {
        pararMonitoramento();
        setError(MENSAGEM_STATUS_ENCERRADO[data.status] || `Sessão ${data.status.toLowerCase()}`);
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
        if (!res.ok) {
          const errBody = await res.json().catch(() => null);
          throw new Error(
            errBody?.message || errBody?.detail || errBody?.error || falhaAoGerar,
          );
        }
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
      if (concluidoTimerRef.current) {
        clearTimeout(concluidoTimerRef.current);
        concluidoTimerRef.current = null;
      }
      setCopiado(false);
    };
  }, [
    open,
    metodoCodigo,
    canalCodigo,
    termoAssinaturaId,
    telefonePaciente,
    verificarStatus,
  ]);
  const handleAcaoCancelamento = async (acao) => {
    if (!acao || cancelando) return;
    setCancelando(true);
    setError(null);
    setErrorFromCancel(false);
    try {
      await acao();
    } catch (err) {
      setError(err?.message || "Falha ao cancelar o envio");
      setErrorFromCancel(true);
    } finally {
      setCancelando(false);
    }
  };
  const handleCancelarClick = () => handleAcaoCancelamento(onCancelar);
  const handleTrocarMetodoClick = () =>
    handleAcaoCancelamento(onTrocarMetodo || onCancelar);

  if (!open) return null;

  const textoWhatsapp = montarMensagemWhatsapp(sessaoData?.urlPublica, sessaoData?.otpCode);
  const hrefWhatsapp = hrefWhatsappComTelefone(telefonePaciente, textoWhatsapp);
  const handleCopiarMensagem = async () => {
    if (!textoWhatsapp || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(textoWhatsapp);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="aguardando-paciente-titulo"
      className="fixed inset-0 z-[230] flex items-center justify-center bg-black/50 p-4"
    >
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          disabled={cancelando}
          aria-label="Fechar"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 disabled:opacity-50"
        >
          <X className="h-4 w-4" />
        </button>

        {loading && !sessaoData ? (
          <p className="py-8 text-center text-sm text-slate-600">Gerando sessão segura...</p>
        ) : null}
        {error ? <p className="py-2 text-sm font-medium text-red-600">{error}</p> : null}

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
        <div className="flex flex-col items-center gap-3 py-2">
          <h2
            id="aguardando-paciente-titulo"
            className="text-xl font-bold text-slate-900"
          >
            Aguardando Paciente
          </h2>
          {isQr && sessaoData.urlPublica ? (
            <QRCodeSVG value={sessaoData.urlPublica} size={180} className="rounded-lg" />
          ) : null}
          {isWhatsApp && sessaoData.urlPublica ? (
            <>
              <p className="text-sm font-semibold text-emerald-700">Link gerado com sucesso!</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <a
                  href={hrefWhatsapp}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#25D366] px-4 text-sm font-bold text-white hover:bg-[#1ebe5d]"
                >
                  Enviar via WhatsApp
                </a>
                {navigator.clipboard?.writeText ? (
                  <button
                    type="button"
                    onClick={handleCopiarMensagem}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copiado ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    {copiado ? "Copiado!" : "Copiar mensagem"}
                  </button>
                ) : null}
              </div>
              {sessaoData.otpCode ? (
                <p className="text-sm text-slate-600">
                  Código de verificação:{" "}
                  <span className="font-mono font-bold text-slate-900">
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
          ) : (onTrocarMetodo || onCancelar) ? (
            <button
              type="button"
              onClick={handleTrocarMetodoClick}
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
    </div>
  );
}
