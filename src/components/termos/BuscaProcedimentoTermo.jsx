import { useMemo, useState } from "react";
import { Stethoscope } from "lucide-react";

export function BuscaProcedimentoTermo({ ids, options, onChange }) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const escolhidos = new Set(ids);
  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return options.filter((item) =>
      item.nomeProcedimento.toLowerCase().includes(termo),
    );
  }, [options, busca]);
  const nomes = options
    .filter((item) => escolhidos.has(String(item.id)))
    .map((item) => item.nomeProcedimento);

  const alternar = (id) => {
    const chave = String(id);
    const proximo = escolhidos.has(chave)
      ? ids.filter((atual) => atual !== chave)
      : [...ids, chave];
    onChange(proximo);
  };

  return (
    <section className="rounded-xl border border-[#e2e8f0] bg-white p-4">
      <p className="flex items-center gap-2 text-[13px] font-semibold text-[#0f172a]">
        <Stethoscope
          className="h-4 w-4 text-[#00a88e]"
          strokeWidth={2}
          aria-hidden
        />
        Vincular a procedimentos ativos da clínica
      </p>
      <button
        type="button"
        className="mt-3 text-[13px] font-medium text-[#0f766e]"
        aria-expanded={aberto}
        onClick={() => setAberto((valor) => !valor)}
      >
        {nomes.length > 0 ? nomes.join(", ") : "Nenhum procedimento vinculado"}
      </button>
      {aberto ? (
        <div className="mt-2">
          <input
            type="text"
            value={busca}
            placeholder="Buscar procedimento..."
            onChange={(evento) => setBusca(evento.target.value)}
            className="h-9 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13px]"
          />
          <div className="max-h-56 overflow-y-auto">
            {visiveis.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[13px] text-[#0f172a] hover:bg-[#f8fafc]"
              >
                <input
                  className="h-3.5 w-3.5 rounded border-[#cbd5e1] text-[#00a88e] focus:ring-[#00a88e]"
                  type="checkbox"
                  checked={escolhidos.has(String(item.id))}
                  onChange={() => alternar(item.id)}
                />
                {item.nomeProcedimento}
              </label>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
