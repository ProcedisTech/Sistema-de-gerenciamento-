import { AlertTriangle } from "lucide-react";

const TITULO = "Confirmar recusa";
const AVISO =
  "Tem certeza de que o paciente se recusa a assinar o documento? " +
  "O registro ficará salvo e o procedimento não poderá prosseguir sem o consentimento.";

const ESTILO_BOTAO = "font-semibold text-[13px] py-2.5 px-4 rounded-lg";
const ESTILO_VOLTAR = `hover:bg-slate-100 text-slate-600 ${ESTILO_BOTAO}`;
const ESTILO_SEGUIR = `bg-red-600 hover:bg-red-700 text-white transition-colors ${ESTILO_BOTAO}`;

function Acao({ estilo, aoClicar, children }) {
  return (
    <button type="button" className={estilo} onClick={aoClicar}>
      {children}
    </button>
  );
}

function Cabecalho() {
  return (
    <div className="text-red-600 flex gap-3 items-center mb-4">
      <AlertTriangle strokeWidth={2} className="shrink-0 w-6 h-6" />
      <h3 className="text-[16px] font-bold">{TITULO}</h3>
    </div>
  );
}

/** Janela de confirmação exibida ao registrar a recusa do paciente. */
export function DialogoConfirmarRecusa({ open, onCancelar, onConfirmar }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[9999] items-center justify-center flex bg-black/60 p-4">
      <div className="max-w-sm w-full bg-white p-6 rounded-2xl shadow-2xl">
        <Cabecalho />
        <p className="text-slate-600 text-[14px] mb-6">{AVISO}</p>
        <div className="flex justify-end gap-3 items-center">
          <Acao estilo={ESTILO_VOLTAR} aoClicar={onCancelar}>
            Cancelar
          </Acao>
          <Acao estilo={ESTILO_SEGUIR} aoClicar={onConfirmar}>
            Sim, registrar recusa
          </Acao>
        </div>
      </div>
    </div>
  );
}
