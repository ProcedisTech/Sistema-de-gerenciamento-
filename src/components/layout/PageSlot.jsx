import { ChevronRight } from "lucide-react";

const ESTILO = {
  bloco: "flex min-w-0 items-center gap-1.5 text-[14px] font-semibold text-slate-800",
  caixa: "flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-teal-50 text-[#00a88e]",
  icone: "h-3.5 w-3.5",
  raiz: "inline-flex min-w-0 items-center gap-2 text-ink-800 select-none",
  seta: "h-3.5 w-3.5 shrink-0 text-slate-400",
  trilha: "truncate font-medium text-slate-500",
};

function CaixaDoIcone({ icon }) {
  const Icone = icon;
  return (
    <div className={ESTILO.caixa}>
      <Icone aria-hidden="true" className={ESTILO.icone} strokeWidth={2.25} />
    </div>
  );
}

function Trilha({ children }) {
  return (
    <>
      <ChevronRight aria-hidden="true" className={ESTILO.seta} />
      <span className={ESTILO.trilha}>{children}</span>
    </>
  );
}

// `icon` é um componente (não um elemento). Sem `title` o trecho some do cabeçalho.
export function PageSlot({ icon: Icone, title, breadcrumb, className = "" }) {
  if (!title) return null;
  return (
    <div
      data-testid="global-header-page-slot"
      className={[ESTILO.raiz, className].join(" ")}
    >
      {Icone ? <CaixaDoIcone icon={Icone} /> : null}
      <div className={ESTILO.bloco}>
        <span className="truncate">{title}</span>
        {breadcrumb ? <Trilha>{breadcrumb}</Trilha> : null}
      </div>
    </div>
  );
}
