import React from 'react';
import { createPortal } from 'react-dom';

// Casca da barra Salvar/Cancelar do perfil de acesso (GestaoPerfisTab), agora compartilhada.
// Presa na janela, do fim do menu lateral até a borda direita; acima da navegação no celular.
export const BARRA_FIXA_CLASSE =
  'fixed bottom-0 left-0 right-0 z-40 flex items-center gap-2.5 border-t border-slate-200 bg-white px-6 py-3 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] min-[1024px]:left-[220px] min-[1024px]:px-8 max-[767px]:bottom-16 max-[767px]:flex-wrap max-[767px]:gap-2 max-[767px]:px-4 max-[767px]:py-2.5';

const BOTAO_BASE =
  'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[10px] px-4 max-[767px]:min-h-[44px] max-[767px]:grow';
export const BARRA_BOTAO_SECUNDARIO = `${BOTAO_BASE} whitespace-nowrap border border-slate-200 bg-white text-[13px] font-semibold text-slate-800`;
export const BARRA_BOTAO_PRIMARIO = `${BOTAO_BASE} whitespace-nowrap border border-app-accent bg-app-accent text-[13px] font-bold text-white enabled:hover:border-[#00977F] enabled:hover:bg-[#00977F] enabled:hover:shadow-[0_6px_16px_rgba(0,168,142,0.28)] disabled:cursor-not-allowed disabled:opacity-[0.55]`;

/**
 * portal: monta no body. Necessário quando um ancestral tem transform/animação
 * (o "fixed" passaria a valer só dentro dele, como aconteceu na ficha de anamnese).
 */
export function BarraSalvarFixa({ testId, portal = false, children }) {
  const barra = (
    <div data-testid={testId} className={BARRA_FIXA_CLASSE}>
      {children}
    </div>
  );
  if (portal && typeof document !== 'undefined') return createPortal(barra, document.body);
  return barra;
}

export default BarraSalvarFixa;
