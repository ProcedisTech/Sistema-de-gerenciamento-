/** Pergunta se o próximo termo pendente abre agora. */
export function DialogoTermoSalvo({
  open,
  quantidade,
  onAbrirProximo,
  onDepois,
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[320] flex items-center justify-center bg-slate-900/45 px-4">
      <div className="w-full max-w-md rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xl">
        <h4 className="text-[16px] font-bold text-[#0f172a]">
          Termo salvo com sucesso!
        </h4>
        <p className="mt-2 text-[14px] text-[#475569]">
          Ainda há {quantidade} termo(s) aguardando assinatura. Deseja abrir o
          próximo agora?
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onAbrirProximo}
            className="h-10 flex-1 rounded-lg bg-[#00a88e] px-3 text-[13px] font-semibold text-white hover:bg-[#00967f]"
          >
            Sim, abrir próximo
          </button>
          <button
            type="button"
            onClick={onDepois}
            className="h-10 flex-1 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] font-semibold text-[#64748b] hover:bg-[#f8fafc]"
          >
            Deixar para depois
          </button>
        </div>
      </div>
    </div>
  );
}
