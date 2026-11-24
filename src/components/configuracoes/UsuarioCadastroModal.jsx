import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil, User, X } from "lucide-react";
import { PerfilProfissionalPanel } from "./PerfilProfissionalPanel";

const FOCAVEIS =
  'button, input:not([type="hidden"]), select, textarea, a[href], [tabindex="0"]';

// Elementos que o Tab pode alcançar dentro do escopo (sem desabilitados nem os só para leitor de tela).
function listarFocaveis(escopo) {
  return Array.from(escopo.querySelectorAll(FOCAVEIS)).filter(
    (el) => !el.disabled && !el.closest(".sr-only"),
  );
}

/**
 * Cadastro pessoal em janela. A casca só cuida da janela (foco, Escape, rolagem);
 * os dados moram em PerfilProfissionalPanel.
 */
export default function UsuarioCadastroModal({
  pessoa = null,
  isSelf = true,
  canManageUsers = false,
  onAlterarAcesso,
  onClose,
  onSaved,
  onMediaAtualizada,
}) {
  const [readOnly, setReadOnly] = useState(true);
  const [busy, setBusy] = useState(false);
  const [signatureOpen, setSignatureOpen] = useState(false);
  const dialogRef = useRef(null);
  const titleId = useId();

  // O ouvinte do documento lê o estado mais novo por aqui e não precisa se reinscrever.
  const vivo = useRef({ busy, signatureOpen, onClose });
  useEffect(() => {
    vivo.current = { busy, signatureOpen, onClose };
  });

  useEffect(() => {
    const onKeyDown = (e) => {
      const {
        busy: ocupado,
        signatureOpen: assinando,
        onClose: fecharJanela,
      } = vivo.current;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (assinando) {
          document
            .querySelector('[data-signature-dialog] [aria-label="Fechar"]')
            ?.click();
        } else if (!ocupado) {
          fecharJanela?.();
        }
        return;
      }
      if (e.key !== "Tab") return;
      const escopo = assinando
        ? document.querySelector("[data-signature-dialog]")
        : dialogRef.current;
      if (!escopo) return;
      const focaveis = listarFocaveis(escopo);
      if (focaveis.length === 0) {
        e.preventDefault();
        escopo.focus();
        return;
      }
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      const ativo = document.activeElement;
      if (e.shiftKey && (ativo === primeiro || ativo === escopo)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && (ativo === ultimo || !escopo.contains(ativo))) {
        e.preventDefault();
        primeiro.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Trava a rolagem do fundo e devolve o foco a quem o tinha ao abrir.
  useEffect(() => {
    const anterior = document.activeElement;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = overflowAnterior;
      if (anterior instanceof HTMLElement && document.contains(anterior))
        anterior.focus();
    };
  }, []);

  // Com a assinatura aberta o foco vai para ela; ao fechar volta para o diálogo.
  const assinaturaJaAbriu = useRef(false);
  useEffect(() => {
    if (signatureOpen) {
      assinaturaJaAbriu.current = true;
      document.querySelector("[data-signature-dialog] button")?.focus();
    } else if (assinaturaJaAbriu.current) {
      assinaturaJaAbriu.current = false;
      dialogRef.current?.focus();
    }
  }, [signatureOpen]);

  const fechar = useCallback(() => {
    if (busy || signatureOpen) return;
    onClose?.();
  }, [busy, signatureOpen, onClose]);

  const nomeAlvo = pessoa?.nomeCompleto || pessoa?.usuarioNome || "colaborador";
  let titulo = "Cadastro do Colaborador";
  let subtitulo = `Visualização dos dados cadastrais de ${nomeAlvo}`;
  if (isSelf) {
    titulo = readOnly ? "Cadastro do Usuário" : "Editar Cadastro";
    subtitulo = readOnly
      ? "Visualização dos dados cadastrais"
      : "Atualize seus dados pessoais e de contato";
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6">
      <button
        type="button"
        aria-label="Fechar cadastro pelo fundo"
        tabIndex={-1}
        disabled={busy}
        onClick={fechar}
        className="absolute inset-0 cursor-default bg-black/60"
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={busy || undefined}
        className="relative flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none"
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#00a88e] text-white">
            <User className="h-6 w-6" strokeWidth={2.5} aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="text-[18px] font-bold text-[#0f172a] sm:text-[20px]"
            >
              {titulo}
            </h2>
            <p className="text-[13px] font-medium text-slate-500">
              {subtitulo}
            </p>
          </div>
          {isSelf && readOnly ? (
            <button
              type="button"
              onClick={() => setReadOnly(false)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#00a88e] bg-[#e6f7f5] px-4 py-2 text-[13px] font-bold text-[#00a88e] transition hover:bg-[#00a88e] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Pencil className="h-4 w-4" strokeWidth={2.5} aria-hidden />
              Editar
            </button>
          ) : null}
          <button
            type="button"
            onClick={fechar}
            disabled={busy}
            aria-label="Fechar cadastro do usuário"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <PerfilProfissionalPanel
            modal
            colaborador={pessoa}
            isSelf={isSelf}
            canManageUsers={canManageUsers}
            onAlterarAcesso={onAlterarAcesso}
            readOnly={!isSelf || readOnly}
            onCancel={() => setReadOnly(true)}
            onBusyChange={setBusy}
            onSignatureOpenChange={setSignatureOpen}
            onMediaAtualizada={onMediaAtualizada}
            onPerfilAtualizado={onSaved}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
