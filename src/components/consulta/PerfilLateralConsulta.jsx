import React, { useState } from 'react';
import { Activity, BookOpen, ChevronRight, ClipboardList, FileText, PanelRight, Sparkles, X } from 'lucide-react';
import { PatientProfileView } from '../patients/PatientProfileView.jsx';
import { usePapel } from '../../hooks/usePapel.js';

/** Largura do painel por faixa de tela: ≥1280 400 px, 1024-1279 360 px; abaixo de 1024 ocupa a área do conteúdo. */
const LARGURA_PAINEL = 'lg:w-[360px] xl:w-[400px]';

const ABAS = [
  { key: 'planos', rotulo: 'Planos', titulo: 'Planos & Evolução', icon: BookOpen, permissao: (p) => p.canSeeOrcamentos },
  { key: 'avulsos', rotulo: 'Sem plano', titulo: 'Atendimentos Sem Plano', icon: Sparkles, permissao: () => true },
  { key: 'prontuario', rotulo: 'Prontuário', titulo: 'Prontuário', icon: ClipboardList, permissao: (p) => p.canSeeProntuario },
  {
    key: 'anamnese',
    rotulo: 'Anamnese',
    titulo: 'Anamnese',
    icon: Activity,
    permissao: (p) => p.canStartAnamnese || p.canSeeRespostasAnamnese,
  },
  { key: 'documentos', rotulo: 'Documentos', titulo: 'Documentos Assinados', icon: FileText, permissao: (p) => p.canSeeDocumentos },
];

/**
 * Consulta com o perfil do paciente na lateral direita.
 * Abre recolhido, empurra a consulta (≥1024) e, abaixo de 1024, cobre só a área do conteúdo:
 * a consulta (children) continua montada por baixo e volta igual ao recolher.
 *
 * O painel recebe só o paciente da consulta: nunca troca o paciente selecionado nem usa a rota,
 * não inicia outro atendimento e não inativa (modo `embutido` da PatientProfileView).
 */
export function PerfilLateralConsulta({
  paciente,
  bloqueadoMotivo = null,
  planosSomenteLeitura = false,
  avisoPlanosSomenteLeitura,
  perfilProps = {},
  children,
}) {
  const papel = usePapel();
  const [aberto, setAberto] = useState(false);
  const [aba, setAba] = useState('planos');
  /** O perfil só busca dados depois da primeira abertura; depois fica montado para manter o estado. */
  const [jaAbriu, setJaAbriu] = useState(false);

  const abrirNaAba = (key) => {
    if (key) setAba(key);
    setAberto(true);
    setJaAbriu(true);
  };
  const alternar = () => {
    if (aberto) setAberto(false);
    else abrirNaAba(null);
  };

  const abasVisiveis = ABAS.filter((a) => a.permissao(papel || {}));
  const idPainel = 'consulta-perfil-lateral';

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1" data-testid="consulta-com-perfil-lateral">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>

      <aside
        id={idPainel}
        aria-label="Perfil do paciente"
        aria-hidden={!aberto}
        inert={!aberto}
        data-aberto={String(aberto)}
        className={`z-30 flex-col overflow-hidden border-l border-app-border bg-[#f8fbfb] max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:right-14 sm:max-lg:right-[76px] lg:relative lg:flex lg:shrink-0 lg:transition-[width] lg:duration-200 lg:ease-out motion-reduce:transition-none ${
          aberto ? `flex ${LARGURA_PAINEL}` : 'max-lg:hidden lg:w-0 lg:border-l-0'
        }`}
      >
        <div className={`flex min-h-0 w-full flex-1 flex-col ${LARGURA_PAINEL}`}>
          <div className="flex shrink-0 items-center gap-2 border-b border-app-border bg-white px-4 py-3">
            <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-slate-800">
              Perfil do paciente
            </p>
            <button
              type="button"
              onClick={() => setAberto(false)}
              aria-label="Recolher o perfil do paciente"
              title="Recolher"
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          {/* Container do perfil: hero e indicadores quebram pela largura do painel (variante painel-sm). */}
          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-3 [container-name:perfil-painel] [container-type:inline-size] [-webkit-overflow-scrolling:touch]">
            {bloqueadoMotivo ? (
              <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[13px] font-medium text-amber-800">
                {bloqueadoMotivo}
              </p>
            ) : jaAbriu && paciente ? (
              <PatientProfileView
                {...perfilProps}
                selectedPatient={paciente}
                embutido
                abaEmbutida={aba}
                onAbaEmbutidaChange={setAba}
                planosSomenteLeitura={planosSomenteLeitura}
                avisoPlanosSomenteLeitura={avisoPlanosSomenteLeitura}
              />
            ) : null}
          </div>
        </div>
      </aside>

      <nav
        aria-label="Atalhos do perfil do paciente"
        className="z-30 flex w-14 shrink-0 flex-col items-center gap-1 overflow-y-auto border-l border-app-border bg-white px-1 py-2 sm:w-[76px]"
      >
        <button
          type="button"
          onClick={alternar}
          aria-expanded={aberto}
          aria-controls={idPainel}
          title={aberto ? 'Recolher o perfil do paciente' : 'Abrir o perfil do paciente'}
          aria-label={aberto ? 'Recolher o perfil do paciente' : 'Abrir o perfil do paciente'}
          className={`flex min-h-[52px] w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[10px] text-[11px] font-semibold ${
            aberto ? 'bg-[#e6f7f4] text-[#007F6B]' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          {aberto ? <ChevronRight className="h-5 w-5" aria-hidden /> : <PanelRight className="h-5 w-5" aria-hidden />}
          {aberto ? 'Fechar' : 'Perfil'}
        </button>
        <span className="my-1 h-px w-8 bg-app-border" aria-hidden />
        {abasVisiveis.map(({ key, rotulo, titulo, icon }) => {
          const Icone = icon;
          const ativa = aberto && aba === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => abrirNaAba(key)}
              aria-pressed={ativa}
              title={titulo}
              aria-label={titulo}
              className={`flex min-h-[52px] w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[10px] px-0.5 text-center text-[10.5px] font-semibold leading-tight ${
                ativa ? 'bg-[#e6f7f4] text-[#007F6B]' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
              }`}
            >
              <Icone className="h-5 w-5 shrink-0" aria-hidden />
              <span className="max-sm:sr-only">{rotulo}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
