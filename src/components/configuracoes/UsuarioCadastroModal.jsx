import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil, User, X } from "lucide-react";
import { PerfilProfissionalPanel } from "./PerfilProfissionalPanel";

const SELETOR_TAB =
  'button, input:not([type="hidden"]), select, textarea, a[href], [tabindex="0"]';
const SELETOR_ASSINATURA = "[data-signature-dialog]";

// Alvos do Tab dentro da área: fora desabilitados e conteúdo só para leitor de tela.
const alvosDoTab = (area) =>
  [...area.querySelectorAll(SELETOR_TAB)].filter(
    (el) => !el.disabled && !el.closest(".sr-only"),
  );

// Prende o Tab na área: do fim volta ao começo e vice-versa.
function voltarNaBorda(e, area) {
  const alvos = alvosDoTab(area);
  const atual = document.activeElement;
  let destino = null;
  if (!alvos.length) {
    destino = area;
  } else if (e.shiftKey) {
    if (atual === alvos[0] || atual === area) destino = alvos[alvos.length - 1];
  } else if (atual === alvos[alvos.length - 1] || !area.contains(atual)) {
    destino = alvos[0];
  }
  if (!destino) return;
  e.preventDefault();
  destino.focus();
}

/**
 * Cadastro pessoal em janela. A casca só cuida da janela (foco, Escape, rolagem);
 * os dados moram em PerfilProfissionalPanel.
 */
export default function UsuarioCadastroModal(props) {
  const { pessoa = null, isSelf = true, canManageUsers = false } = props;
  const { onAlterarAcesso, onClose, onSaved, onMediaAtualizada } = props;
  const janelaRef = useRef(null);
  const idTitulo = useId();
  const [somenteLeitura, setSomenteLeitura] = useState(true);
  const [gravando, setGravando] = useState(false);
  const [assinando, setAssinando] = useState(false);
  // O ouvinte do documento lê daqui o estado atual sem se reinscrever.
  const vivo = useRef(null);
  useEffect(function registrarEstadoVivo() {
    vivo.current = { gravando, assinando, onClose };
  });

  // Teclado, trava de rolagem e devolução do foco nascem e morrem juntos.
  useEffect(() => {
    const foco0 = document.activeElement;
    const overflow0 = document.body.style.overflow;
    const aoTeclar = (e) => {
      const { gravando: g, assinando: a, onClose: sair } = vivo.current;
      if (e.key === "Tab") {
        const area = a
          ? document.querySelector(SELETOR_ASSINATURA)
          : janelaRef.current;
        if (area) voltarNaBorda(e, area);
        return;
      }
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      if (a) {
        document
          .querySelector(`${SELETOR_ASSINATURA} [aria-label="Fechar"]`)
          ?.click();
        return;
      }
      if (!g) sair?.();
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", aoTeclar);
    return function desfazer() {
      document.removeEventListener("keydown", aoTeclar);
      document.body.style.overflow = overflow0;
      if (foco0 instanceof HTMLElement && foco0.isConnected) foco0.focus();
    };
  }, []);

  // Assinatura aberta recebe o foco; ao fechar, o foco volta ao diálogo.
  const veioDaAssinatura = useRef(false);
  useEffect(
    function focarAssinatura() {
      if (!assinando) {
        if (veioDaAssinatura.current) janelaRef.current?.focus();
        veioDaAssinatura.current = false;
        return;
      }
      veioDaAssinatura.current = true;
      document.querySelector(`${SELETOR_ASSINATURA} button`)?.focus();
    },
    [assinando],
  );
  const fecharJanela = useCallback(() => {
    const ocupado = gravando || assinando;
    if (!ocupado) onClose?.();
  }, [gravando, assinando, onClose]);

  const nomeAlvo = pessoa?.nomeCompleto || pessoa?.usuarioNome || "colaborador";
  const proprioEmLeitura = isSelf && somenteLeitura;
  let titulo = "Cadastro do Colaborador";
  let subtitulo = `Visualização dos dados cadastrais de ${nomeAlvo}`;
  if (isSelf) {
    titulo = somenteLeitura ? "Cadastro do Usuário" : "Editar Cadastro";
    subtitulo = somenteLeitura
      ? "Visualização dos dados cadastrais"
      : "Atualize seus dados pessoais e de contato";
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6">
      <button
        type="button"
        aria-label="Fechar cadastro pelo fundo"
        tabIndex={-1}
        onClick={fecharJanela}
        disabled={gravando}
        className="absolute inset-0 cursor-default bg-black/60"
      />
      <div
        ref={janelaRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-busy={gravando}
        className="relative flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none"
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#00a88e] text-white">
            <User className="h-6 w-6" strokeWidth={2.5} aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id={idTitulo}
              className="text-[18px] font-bold text-[#0f172a] sm:text-[20px]"
            >
              {titulo}
            </h2>
            <p className="mt-0.5 text-[13px] font-medium text-slate-500">
              {subtitulo}
            </p>
          </div>
          {proprioEmLeitura ? (
            <button
              type="button"
              onClick={() => setSomenteLeitura(false)}
              disabled={gravando}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#00a88e] bg-[#e6f7f5] px-4 py-2 text-[13px] font-bold text-[#00a88e] transition hover:bg-[#00a88e] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Pencil className="h-4 w-4" strokeWidth={2.5} aria-hidden />
              Editar
            </button>
          ) : null}
          <button
            type="button"
            onClick={fecharJanela}
            disabled={gravando}
            aria-label="Fechar cadastro do usuário"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <X className="h-5 w-5" strokeWidth={2.5} aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <PerfilProfissionalPanel
            modal
            isSelf={isSelf}
            colaborador={pessoa}
            canManageUsers={canManageUsers}
            onAlterarAcesso={onAlterarAcesso}
            readOnly={!isSelf || somenteLeitura}
            onCancel={() => setSomenteLeitura(true)}
            onBusyChange={setGravando}
            onSignatureOpenChange={setAssinando}
            onPerfilAtualizado={onSaved}
            onMediaAtualizada={onMediaAtualizada}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
