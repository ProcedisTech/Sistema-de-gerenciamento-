import { Fragment } from 'react';
import { CheckCircle, FileText, Eye, ClipboardList, Syringe, FileCheck } from 'lucide-react';

/** Etapas 1–5: Anamnese, Avaliação, Termos, Procedimento, Finalização. */
const ETAPAS = [
  { id: 1, icon: FileText, title: 'Anamnese', sub: 'Histórico Médico' },
  { id: 2, icon: Eye, title: 'Avaliação', sub: 'Mapeamento' },
  { id: 3, icon: ClipboardList, title: 'Termos', sub: 'Consentimento' },
  { id: 4, icon: Syringe, title: 'Procedimento', sub: 'Registro e fotos' },
  { id: 5, icon: FileCheck, title: 'Finalização', sub: 'Orientações' },
];

function estadoDaEtapa(id, currentStep) {
  if (id < currentStep) return 'feita';
  if (id === currentStep) return 'atual';
  return 'pendente';
}

const CARTAO = {
  feita: 'border-app-accent bg-app-accent text-white shadow-sm',
  atual: 'border-app-accent bg-app-nav-active shadow-sm',
  pendente: 'border-app-border bg-white hover:bg-app-nav-hover',
};
const TITULO = { feita: 'text-white', atual: 'text-[#00a88e]', pendente: 'text-[#64748b]' };
const SUBTITULO = {
  feita: 'text-white/80',
  atual: 'text-[#00a88e]/80',
  pendente: 'text-[#94a3b8]',
};

export function Stepper({ currentStep }) {
  const active = ETAPAS.find((s) => s.id === currentStep) || ETAPAS[0];
  const ActiveIcon = active.icon;

  return (
    <>
      {/* Mobile (&lt;640px): só etapa atual */}
      <div className="flex shrink-0 items-center gap-2 border-b border-[#e2e8f0] pb-3 sm:hidden [-webkit-overflow-scrolling:touch]">
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#00a88e]" aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#0f172a]">
            <ActiveIcon className="h-4 w-4 shrink-0 text-[#00a88e]" strokeWidth={2.5} aria-hidden />
            <span className="truncate">{active.title}</span>
            <span className="shrink-0 text-[11px] font-medium text-[#94a3b8]">
              — Etapa {currentStep} de 5
            </span>
          </div>
          <p className="mt-0.5 truncate text-[11px] font-medium text-[#64748b]">{active.sub}</p>
        </div>
      </div>

      {/* Tablet+ : todos os passos */}
      <div className="hidden max-w-[1000px] shrink-0 items-center justify-between overflow-x-hidden pb-3 sm:flex sm:pb-4 [-webkit-overflow-scrolling:touch]">
        {ETAPAS.map((step, indice) => {
          const estado = estadoDaEtapa(step.id, currentStep);
          const Icon = estado === 'feita' ? CheckCircle : step.icon;
          return (
            <Fragment key={step.id}>
              <div
                className={`flex min-h-[44px] min-w-0 flex-col items-center justify-center rounded-xl border px-2 py-2 shadow-app-card transition-all sm:min-w-[118px] sm:px-3 sm:py-3 md:min-w-[140px] ${CARTAO[estado]}`}
              >
                <div
                  className={`mb-0.5 flex items-center gap-1.5 text-center text-[12px] font-semibold sm:mb-1 sm:gap-2 sm:text-[14px] ${TITULO[estado]}`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={2.5} />{' '}
                  <span className="truncate">{step.title}</span>
                </div>
                <p
                  className={`text-center text-[10px] font-medium sm:text-[11px] ${SUBTITULO[estado]}`}
                >
                  {step.sub}
                </p>
              </div>
              {indice < ETAPAS.length - 1 ? (
                <div
                  className={`mx-1 h-1 flex-1 rounded-full transition-all sm:mx-2 ${
                    estado === 'feita' ? 'bg-[#00a88e]' : 'bg-[#e2e8f0]'
                  }`}
                />
              ) : null}
            </Fragment>
          );
        })}
      </div>
    </>
  );
}
