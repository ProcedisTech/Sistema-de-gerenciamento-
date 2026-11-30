import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, AlertTriangle, Building2, Loader2, RefreshCw, Save, X } from 'lucide-react';
import { useToast } from '../../contexts/useToast.js';
import { disponibilidadeApi, getApiErrorToastMessage } from '../../services/api.js';
import { usePapel } from '../../hooks/usePapel.js';
import { HorarioSemanaEditor } from './HorarioSemanaEditor.jsx';
import { Switch } from '../shared/Switch.jsx';
import {
  diasConfigToDisp,
  dispToDiasConfig,
  encontrarSobrepostos,
  fundirJanelasMinutos,
  hhmm,
  timeToMinutes,
} from './horarioSemanaUtils.js';

const ORDEM = [1, 2, 3, 4, 5, 6, 0];
const NOME_DIA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const FRASE_DONO = ' Apenas o Dono pode definir exceções.';
const MAX_TURNOS = 3;

const ESTILO = {
  fundo: 'fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/40 p-4 backdrop-blur-sm',
  janela: 'max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl',
  topo: 'mb-4 flex items-start justify-between gap-3',
  titulo: 'text-[18px] font-bold text-[#0f172a]',
  subtitulo: 'text-sm text-slate-500',
  botaoX: 'rounded-lg p-2 text-[#94a3b8] hover:bg-[#f1f5f9] disabled:opacity-50',
  carregando: 'flex items-center justify-center py-12',
  erro: 'flex flex-col items-center gap-3 rounded-xl border border-[#fecaca] bg-[#fef2f2]/70 p-6 text-center',
  erroTexto: 'text-[14px] font-medium text-[#991b1b]',
  tentar: 'inline-flex items-center gap-1.5 rounded-lg border border-[#fecaca] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#b91c1c]',
  corpo: 'space-y-4',
  linhaSeguir: 'flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4',
  tituloSeguir: 'text-[14px] font-bold text-[#0f172a]',
  ajudaSeguir: 'text-[12px] text-[#64748b]',
  grupo: 'space-y-3',
  caixaSegue: 'flex gap-2 rounded-xl border border-[#00a88e]/20 bg-[#f0fdf9] p-4 text-[13px]',
  caixaGrade: 'rounded-xl border border-[#f1f5f9] bg-[#f8fafc]/50 p-3',
  legendaGrade: 'mb-3 text-[12px] font-semibold uppercase tracking-wide text-[#64748b]',
  orientacao: 'text-[14px] text-[#475569]',
  rodape: 'mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4',
  botaoFechar: 'rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50',
  botaoSalvar: 'inline-flex items-center gap-2 rounded-lg bg-[#00a88e] px-4 py-2 text-sm font-bold text-white hover:bg-[#008f78] disabled:opacity-50',
};

function lerChegada(bruto) {
  if (bruto == null) return { seguir: false, dias: dispToDiasConfig([]), grade: [] };
  if (Array.isArray(bruto)) return { seguir: false, dias: dispToDiasConfig(bruto), grade: [] };
  const turnos = Array.isArray(bruto.turnos) ? bruto.turnos : [];
  const grade = Array.isArray(bruto.gradeClinica) ? bruto.gradeClinica : [];
  return { seguir: bruto.seguirHorarioClinica !== false, dias: dispToDiasConfig(turnos), grade };
}

function janelasDoDia(grade, dia) {
  const itens = (Array.isArray(grade) ? grade : [])
    .filter((item) => Number(item?.diaSemana) === dia && item?.ativo !== false)
    .map((item) => ({ horaInicio: hhmm(item.horaInicio) || '08:00', horaFim: hhmm(item.horaFim) || '18:00' }));
  return fundirJanelasMinutos(itens);
}

function primeiroDesvio(dias, grade) {
  if (!Array.isArray(grade) || grade.length === 0) return null;
  for (let dia = 0; dia < 7; dia += 1) {
    const cfg = dias[dia];
    if (!cfg?.ativo) continue;
    const janelas = janelasDoDia(grade, dia);
    if (janelas.length === 0) {
      return { texto: `A clínica não funciona no dia selecionado (${NOME_DIA[dia]}).${FRASE_DONO}` };
    }
    for (const turno of cfg.turnos || []) {
      const ini = timeToMinutes(turno.horaInicio);
      const fim = timeToMinutes(turno.horaFim);
      const cabe = janelas.some((janela) => ini >= janela.ini && fim <= janela.fim);
      if (!cabe) {
        return {
          texto: `O horário ${hhmm(turno.horaInicio)} - ${hhmm(turno.horaFim)} está fora do horário de funcionamento da clínica.${FRASE_DONO}`,
        };
      }
    }
  }
  return null;
}

function regrasDoSalvar(ctx) {
  if (ctx.seguir) return [];
  return [
    () => (ctx.dias.some((dia) => dia.ativo) ? null : "Ative ao menos um dia de atendimento ou marque 'Seguir o horário da clínica'"),
    () => {
      for (const dia of ctx.dias) {
        if (!dia.ativo) continue;
        if (!dia.turnos?.length) return 'Horário final deve ser depois do horário inicial';
        for (const turno of dia.turnos) {
          if (!turno.horaInicio || !turno.horaFim || turno.horaFim <= turno.horaInicio) {
            return 'Horário final deve ser depois do horário inicial';
          }
        }
      }
      return null;
    },
    () => {
      for (const dia of ctx.dias) {
        if (dia.ativo && encontrarSobrepostos(dia.turnos).size > 0) {
          return 'Os turnos de um mesmo dia não podem se sobrepor';
        }
      }
      return null;
    },
    () => (ctx.dias.some((dia) => dia.ativo && dia.turnos.length > MAX_TURNOS) ? 'Configure até três turnos por dia' : null),
    () => (!ctx.isDono && ctx.desvio ? ctx.desvio.texto : null),
  ];
}

function primeiraMensagem(ctx) {
  for (const regra of regrasDoSalvar(ctx)) {
    const mensagem = regra();
    if (mensagem) return mensagem;
  }
  return null;
}

function corpoSalvo(seguir, dias) {
  if (seguir) return { seguirHorarioClinica: true, turnos: [] };
  return { seguirHorarioClinica: false, turnos: diasConfigToDisp(dias) };
}

function FaixaDeDesvio({ desvio, dono }) {
  const cor = dono
    ? { caixa: 'border-[#fcd34d] bg-[#fffbeb]', icone: 'text-[#d97706]', titulo: 'text-[#78350f]', texto: 'text-[#b45309]' }
    : { caixa: 'border-[#fca5a5] bg-[#fef2f2]', icone: 'text-[#dc2626]', titulo: 'text-[#7f1d1d]', texto: 'text-[#b91c1c]' };
  return (
    <div
      data-testid={dono ? 'aviso-excecao-clinica' : 'bloqueio-clinica-fechada'}
      className={`flex gap-2 rounded-xl border ${cor.caixa} p-3 text-[12px]`}
    >
      <AlertTriangle className={`h-4 w-4 shrink-0 ${cor.icone}`} aria-hidden />
      <div>
        <p className={`font-semibold ${cor.titulo}`}>
          {dono ? 'Aviso: Horário extraordinário (clínica fechada ou fora do expediente)' : 'Bloqueio de horário'}
        </p>
        <p className={cor.texto}>{dono ? desvio.texto.replace(FRASE_DONO, '') : desvio.texto}</p>
        {dono ? (
          <p>
            Como você é Dono da organização, estes horários serão registrados e salvos como "<strong>exceções de atendimento</strong>".
          </p>
        ) : null}
      </div>
    </div>
  );
}

function PainelDeErro({ aoRepetir }) {
  return (
    <div role="alert" data-testid="disp-modal-load-error" className={ESTILO.erro}>
      <AlertCircle className="h-6 w-6 text-[#dc2626]" aria-hidden />
      <p className={ESTILO.erroTexto}>Não foi possível carregar a disponibilidade do profissional.</p>
      <button data-acao="repetir-busca" type="button" onClick={aoRepetir} className={ESTILO.tentar}>
        <RefreshCw className="h-3.5 w-3.5" aria-hidden />
        Tentar novamente
      </button>
    </div>
  );
}

function BlocoSegueClinica({ grade }) {
  return (
    <div className={ESTILO.grupo}>
      <div className={ESTILO.caixaSegue}>
        <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00a88e]" aria-hidden />
        <div>
          <p className="font-semibold text-[#00a88e]">Segue o horário de funcionamento da clínica</p>
          <p className="text-[#475569]">
            Este profissional tem sua agenda guiada pela grade geral da clínica. Se desejar definir dias ou turnos exclusivos, desligue o switch acima.
          </p>
        </div>
      </div>
      <div className={ESTILO.caixaGrade}>
        <p className={ESTILO.legendaGrade}>Grade da clínica (somente leitura)</p>
        <HorarioSemanaEditor
          diasConfig={dispToDiasConfig(grade)}
          onChange={() => {}}
          ordemDias={ORDEM}
          maxTurnos={MAX_TURNOS}
          disabled
        />
      </div>
    </div>
  );
}

export default function DisponibilidadeProfissionalModal({ roleUserId, nome, onClose, onSaved }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { success, error: toastError } = useToast();
  const { isDono } = usePapel();
  const dialogoRef = useRef(null);
  const [fase, setFase] = useState('pronto');
  const [seguir, setSeguir] = useState(true);
  const [dias, setDias] = useState(() => dispToDiasConfig([]));
  const [grade, setGrade] = useState([]);

  const carregar = useCallback(async () => {
    setLoading(true);
    try {
      const recebido = lerChegada(await disponibilidadeApi.buscar(roleUserId));
      setSeguir(recebido.seguir);
      setDias(recebido.dias);
      setGrade(recebido.grade);
      setFase('pronto');
    } catch (e) {
      setFase('erro');
      toastError(getApiErrorToastMessage(e, 'Erro ao carregar disponibilidade'));
    } finally {
      setLoading(false);
    }
  }, [roleUserId, toastError]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  useEffect(() => {
    const elementoAntes = document.activeElement;
    const rolagemAntes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogoRef.current?.focus();
    const fecharComEscape = (evento) => {
      if (evento.key === 'Escape' && !saving) onClose?.();
    };
    document.addEventListener('keydown', fecharComEscape);
    return () => {
      document.body.style.overflow = rolagemAntes;
      document.removeEventListener('keydown', fecharComEscape);
      if (elementoAntes instanceof HTMLElement) elementoAntes.focus();
    };
  }, [saving, onClose]);

  const handleSalvar = async () => {
    if (saving || loading || fase === 'erro') return;
    const desvio = seguir ? null : primeiroDesvio(dias, grade);
    const impedimento = primeiraMensagem({ seguir, dias, grade, isDono, desvio });
    if (impedimento) {
      toastError(impedimento);
      return;
    }
    const comExcecao = !seguir && isDono && desvio;
    setSaving(true);
    try {
      await disponibilidadeApi.atualizar(roleUserId, corpoSalvo(seguir, dias));
      success(comExcecao ? 'Disponibilidade salva (com exceções de atendimento)' : 'Disponibilidade salva');
      onSaved?.();
      onClose?.();
    } catch (e) {
      toastError(getApiErrorToastMessage(e, 'Erro ao salvar'));
    } finally {
      setSaving(false);
    }
  };

  const desvioTela = !seguir && fase === 'pronto' ? primeiroDesvio(dias, grade) : null;
  const dono = Boolean(desvioTela && isDono);

  const conteudo = fase === 'erro' ? (
    <PainelDeErro aoRepetir={carregar} />
  ) : (
    <div className={ESTILO.corpo}>
      <div className={ESTILO.linhaSeguir}>
        <div>
          <p className={ESTILO.tituloSeguir}>Seguir o horário da clínica</p>
          <p className={ESTILO.ajudaSeguir}>
            Herda automaticamente os dias e horários gerais de funcionamento da organização.
          </p>
        </div>
        <Switch checked={seguir} onChange={setSeguir} ariaLabel="Seguir o horário da clínica" disabled={saving} />
      </div>
      {seguir ? (
        <BlocoSegueClinica grade={grade} />
      ) : (
        <div className={ESTILO.grupo}>
          <p className={ESTILO.orientacao}>
            Configure os intervalos fixos de atendimento da semana para este profissional.
          </p>
          <HorarioSemanaEditor
            diasConfig={dias}
            onChange={setDias}
            ordemDias={ORDEM}
            disabled={saving}
            gradeClinica={grade}
            maxTurnos={MAX_TURNOS}
          />
        </div>
      )}
      {desvioTela ? <FaixaDeDesvio desvio={desvioTela} dono={dono} /> : null}
    </div>
  );

  const rodape = (
    <div className={ESTILO.rodape}>
      <button type="button" onClick={onClose} disabled={saving} className={ESTILO.botaoFechar}>
        Fechar
      </button>
      <button type="button" onClick={handleSalvar} disabled={saving} className={ESTILO.botaoSalvar}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
        {saving ? 'Salvando...' : 'Salvar'}
      </button>
    </div>
  );

  return createPortal(
    <div
      data-testid="disponibilidade-backdrop"
      className={ESTILO.fundo}
      onClick={() => (saving ? undefined : onClose?.())}
    >
      <div
        ref={dialogoRef}
        role="dialog"
        aria-modal="true"
        aria-label="Disponibilidade do profissional"
        tabIndex={-1}
        onClick={(evento) => evento.stopPropagation()}
        className={ESTILO.janela}
      >
        <div className={ESTILO.topo}>
          <div>
            <h2 className={ESTILO.titulo}>Disponibilidade do profissional</h2>
            {nome ? <p className={ESTILO.subtitulo}>{nome}</p> : null}
          </div>
          <button
            data-acao="fechar-janela" type="button" aria-label="Fechar disponibilidade"
            onClick={onClose} disabled={saving} className={ESTILO.botaoX}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {loading ? (
          <div className={ESTILO.carregando}>
            <Loader2 className="h-8 w-8 animate-spin text-[#00a88e]" />
          </div>
        ) : (
          <>
            {conteudo}
            <span className="hidden" />
            {fase !== 'erro' ? rodape : null}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
