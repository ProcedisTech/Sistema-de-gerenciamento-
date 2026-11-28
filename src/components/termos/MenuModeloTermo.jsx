import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { MODELOS_TERMO } from "./modelosTermo.js";

export function MenuModeloTermo({ onEscolher, rotulo = "Usar Template" }) {
  const [aberto, setAberto] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto((valor) => !valor)}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] font-semibold text-[#0f172a]"
      >
        {rotulo}
        <ChevronDown className="h-4 w-4" strokeWidth={2} aria-hidden />
      </button>
      {aberto ? (
        <ul
          role="menu"
          className="absolute right-0 z-20 mt-1 w-64 rounded-lg border border-[#e2e8f0] bg-white py-1 shadow-lg"
        >
          {MODELOS_TERMO.map((modelo) => (
            <li key={modelo.menu} role="none">
              <button
                type="button"
                role="menuitem"
                className="w-full px-3 py-2 text-left text-[13px] text-[#0f172a] hover:bg-[#f8fafc]"
                onClick={() => {
                  setAberto(false);
                  onEscolher(modelo);
                }}
              >
                {modelo.menu}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
