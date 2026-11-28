import { seloLinhaTermo } from "../../utils/termoJornadaLista.js";

/** Cartões dos termos ainda não abertos para assinatura. */
export function ListaTermosAguardando({
  ids,
  termoAbertoId,
  idsFilaExigida,
  tituloDe,
  onAbrir,
}) {
  const fila = ids || [];
  if (fila.length === 0) return null;
  const visiveis = fila.filter(
    (id) => String(id) !== String(termoAbertoId ?? ""),
  );
  return (
    <div className="mb-6 space-y-3">
      <h4 className="text-[14px] font-bold text-[#0f172a]">
        Termos aguardando assinatura
      </h4>
      {visiveis.map((pId) => {
        const obrigatorio =
          seloLinhaTermo(pId, idsFilaExigida) === "OBRIGATORIO";
        const tituloPendente = tituloDe(pId) || "Termo de consentimento";
        return (
          <div
            key={pId}
            className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-3 shadow-sm transition-all"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-[14px] font-bold text-[#0f172a] truncate">
                    {tituloPendente}
                  </p>
                  {obrigatorio ? (
                    <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                      Obrigatório
                    </span>
                  ) : null}
                </div>
                <p className="text-[12px] text-[#64748b]">
                  Aguardando leitura e assinatura
                </p>
              </div>
              <div className="shrink-0">
                <button
                  type="button"
                  onClick={() => onAbrir(pId)}
                  className="rounded-lg bg-[#f1f5f9] px-3 py-1.5 text-[12px] font-bold text-[#0f172a] hover:bg-[#e2e8f0]"
                >
                  Ler e Assinar
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
