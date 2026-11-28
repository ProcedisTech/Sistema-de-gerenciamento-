import { AlertTriangle } from "lucide-react";

/** Confirma que o paciente não vai assinar o termo. */
export function DialogoConfirmarRecusa({ open, onCancelar, onConfirmar }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center gap-3 text-red-600">
          <AlertTriangle className="h-6 w-6 shrink-0" strokeWidth={2} />
          <h3 className="text-[16px] font-bold">Confirmar recusa</h3>
        </div>
        <p className="mb-6 text-[14px] text-slate-600">
          Tem certeza de que o paciente se recusa a assinar o documento? O
          registro ficará salvo e o procedimento não poderá prosseguir sem o
          consentimento.
        </p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancelar}
            className="rounded-lg px-4 py-2.5 text-[13px] font-semibold text-slate-600 hover:bg-slate-100"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirmar}
            className="rounded-lg bg-red-600 px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-red-700"
          >
            Sim, registrar recusa
          </button>
        </div>
      </div>
    </div>
  );
}
