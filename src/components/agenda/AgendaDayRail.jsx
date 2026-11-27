import { useEffect, useRef, useState } from 'react';
import { useAgoraDaClinica } from '../hooks/useAgoraDaClinica.js';
import { AgendaDayRailBody } from './AgendaDayRailBody.jsx';
import { AgendaDayRailHero } from './AgendaDayRailHero.jsx';
import { AgendaDayRailTimelineStrip } from './AgendaDayRailTimelineStrip.jsx';

const HIGHLIGHT_MS = 1600;

export function AgendaDayRail({
  selectedDay,
  appointments,
  todayIso,
  showProfissional = false,
  isNivel1 = false,
  compact = false,
  dense = false,
  compactActions = false,
  listRef,
  cardRefs,
  advanceOfferByAgendaId,
  onAdvanceClick,
  onNovoClick,
  onCheckIn,
  onConfirmar,
  onIniciarAtendimento,
  onWhatsApp,
  onEnviarAnamnese = undefined,
  onReagendar,
  onCancelar,
  onRemoverBloqueio,
  onOpenSlotDetail,
  submittingRemoverBloqueioId,
  clinicaHorarios,
}) {
  const { minutos: nowMinutes } = useAgoraDaClinica(60_000);
  const [highlight, setHighlight] = useState({ day: null, id: null });
  const highlightTimerRef = useRef(null);

  const highlightedId = highlight.day === selectedDay ? highlight.id : null;

  useEffect(
    () => () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    },
    [],
  );

  function highlightCard(id) {
    if (!id) return;
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    const sid = String(id);
    setHighlight({ day: selectedDay, id: sid });
    const el = cardRefs?.current?.[sid];
    if (el?.scrollIntoView) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    highlightTimerRef.current = setTimeout(() => {
      setHighlight((prev) => (prev.id === sid && prev.day === selectedDay ? { day: null, id: null } : prev));
      highlightTimerRef.current = null;
    }, HIGHLIGHT_MS);
  }

  return (
    <div
      className={`flex min-h-0 flex-col overflow-hidden bg-white ${
        compact
          ? 'h-full rounded-none border-0 shadow-none'
          : 'h-full rounded-2xl border border-ink-200 shadow-agenda-md'
      }`}
    >
      <AgendaDayRailHero
        selectedDay={selectedDay}
        todayIso={todayIso}
        appointments={appointments}
        compact={compact}
        dense={dense}
      />

      <AgendaDayRailTimelineStrip
        appointments={appointments}
        selectedDay={selectedDay}
        todayIso={todayIso}
        nowMinutes={nowMinutes}
        onBlockClick={highlightCard}
        compact={compact}
        dense={dense}
        clinicaHorarios={clinicaHorarios}
      />

      <AgendaDayRailBody
        listRef={listRef}
        cardRefs={cardRefs}
        selectedDay={selectedDay}
        todayIso={todayIso}
        appointments={appointments}
        nowMinutes={nowMinutes}
        highlightedId={highlightedId}
        showProfissional={showProfissional}
        isNivel1={isNivel1}
        compact={compact || compactActions}
        advanceOfferByAgendaId={advanceOfferByAgendaId}
        onAdvanceClick={onAdvanceClick}
        onCheckIn={onCheckIn}
        onConfirmar={onConfirmar}
        onIniciarAtendimento={onIniciarAtendimento}
        onWhatsApp={onWhatsApp}
        onEnviarAnamnese={typeof onEnviarAnamnese === 'function' ? onEnviarAnamnese : undefined}
        onReagendar={onReagendar}
        onCancelar={onCancelar}
        onRemoverBloqueio={onRemoverBloqueio}
        onOpenSlotDetail={onOpenSlotDetail}
        onNovoClick={onNovoClick}
        submittingRemoverBloqueioId={submittingRemoverBloqueioId}
      />
    </div>
  );
}
