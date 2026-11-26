
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, AlertTriangle, Building2, Loader2, RefreshCw, Save, X } from 'lucide-react';
import { useToast } from '../../contexts/useToast.js';
import { disponibilidadeApi, getApiErrorToastMessage } from '../../services/api.js';
import { usePapel } from '../../hooks/usePapel.js';
import { HorarioSemanaEditor } from './HorarioSemanaEditor.jsx';
import { Switch } from '../shared/Switch.jsx';
import {
  diasConfigToDisp, /* corpo sem o id antigo */
  dispToDiasConfig, /* sete dias a partir dos turnos */
  encontrarSobrepostos, /* contiguo continua valendo */
  fundirJanelasMinutos, /* 08-12 com 12-18 vira uma janela */
  hhmm,
  timeToMinutes, /* minutos do relogio da clinica */
} from './horarioSemanaUtils.js';

const ORDEM = [1, 2, 3, 4, 5, 6, 0];
const NOME_DIA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const FRASE_DONO = ' Apenas o Dono pode definir exceções.';

function lerChegada(bruto) {
  if (bruto == null) return { seguir: false, dias: dispToDiasConfig([]), grade: [] };
  if (Array.isArray(bruto)) return { seguir: false, dias: dispToDiasConfig(bruto), grade: [] };
  const seguir = bruto.seguirHorarioClinica !== false;
  const turnos = Array.isArray(bruto.turnos) ? bruto.turnos : [];
  const grade = Array.isArray(bruto.gradeClinica) ? bruto.gradeClinica : [];
  return { seguir, dias: dispToDiasConfig(turnos), grade };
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
      const fim = timeToMinutes(turno.horaFim); /* fim do turno */
      const cabe = janelas.some((janela) => ini >= janela.ini && fim <= janela.fim);
      if (!cabe) { /* turno nao coube na janela fundida */
        return {
          texto: `O horário ${hhmm(turno.horaInicio)} - ${hhmm(turno.horaFim)} está fora do horário de funcionamento da clínica.${FRASE_DONO}`,
        };
      }
    }
  }
  return null; /* nenhum desvio na semana */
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
    () => (ctx.dias.some((dia) => dia.ativo && dia.turnos.length > 3) ? 'Configure até três turnos por dia' : null),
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

export default function DisponibilidadeProfissionalModal({
  roleUserId,
  nome,
  onClose,
  onSaved,
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { success, error: toastError } = useToast();
  const { isDono } = usePapel(); /* excecao so para o dono */
  const dialogoRef = useRef(null);
  const [fase, setFase] = useState('pronto');
  const [seguir, setSeguir] = useState(true);
  const [dias, setDias] = useState(() => dispToDiasConfig([]));
  const [grade, setGrade] = useState([]);

  const carregar = useCallback(async () => {
    setLoading(true);
    try {
      const d = await disponibilidadeApi.buscar(roleUserId);
      const chegada = lerChegada(d);
      setSeguir(chegada.seguir);
      setDias(chegada.dias);
      setGrade(chegada.grade);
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
    const antes = document.activeElement;
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; /* trava a rolagem da pagina */
    dialogoRef.current?.focus();
    const aoTeclar = (evento) => {
      if (evento.key !== 'Escape' || saving) return;
      onClose?.();
    };
    document.addEventListener('keydown', aoTeclar);
    return () => {
      document.body.style.overflow = rolagem;
      document.removeEventListener('keydown', aoTeclar);
      if (antes instanceof HTMLElement) antes.focus();
    };
  }, [onClose, saving]);

  const handleSalvar = async () => {
    const desvio = seguir ? null : primeiroDesvio(dias, grade);
    if (saving || loading || fase === 'erro') {
      return;
    }
    const recusa = primeiraMensagem({ seguir, dias, grade, isDono, desvio });
    if (recusa) {
      toastError(recusa);
      return;
    }
    const aviso = !seguir && isDono && desvio
      ? 'Disponibilidade salva (com exceções de atendimento)'
      : 'Disponibilidade salva';
    setSaving(true);
    try {
      await disponibilidadeApi.atualizar(roleUserId, corpoSalvo(seguir, dias));
      success(aviso);
      onSaved?.();
      onClose?.();
    } catch (e) {
      toastError(getApiErrorToastMessage(e, 'Erro ao salvar'));
    } finally {
      setSaving(false);
    }
  };

  const desvioTela = !seguir && fase === 'pronto' ? primeiroDesvio(dias, grade) : null;
  const faixaDono = Boolean(desvioTela && isDono);

  return createPortal( /* dialog no corpo da pagina */
    <div
      data-testid={"disponibilidade-backdrop"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/40 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!saving) onClose?.();
      }}
    >
      <div
        ref={dialogoRef}
        role={"dialog"}
        aria-modal={true}
        aria-label={"Disponibilidade do profissional"}
        tabIndex={-1 /* recebe o foco ao abrir */}
        onClick={(evento) => evento.stopPropagation()}
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold text-[#0f172a]">Disponibilidade do profissional</h2>
            {nome ? <p className="text-sm text-slate-500">{nome}</p> : null}
          </div>
          <button data-acao="fechar-janela"
            type={"button"}
            aria-label={"Fechar disponibilidade"}
            onClick={onClose /* x da janela */}
            disabled={saving /* x parado na gravacao */}
            className="rounded-lg p-2 text-[#94a3b8] hover:bg-[#f1f5f9] disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-[#00a88e]" />
          </div>
        ) : (
          <>
            {fase === 'erro' ? (
              <div
                role={"alert"}
                data-testid="disp-modal-load-error"
                className="flex flex-col items-center gap-3 rounded-xl border border-[#fecaca] bg-[#fef2f2]/70 p-6 text-center"
              >
                <AlertCircle className="h-6 w-6 text-[#dc2626]" aria-hidden />
                <p className="text-[14px] font-medium text-[#991b1b]">
                  Não foi possível carregar a disponibilidade do profissional.
                </p>
                <button data-acao="repetir-busca"
                  type="button"
                  onClick={carregar}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#fecaca] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#b91c1c]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                  Tentar novamente
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
                  <div>
                    <p className="text-[14px] font-bold text-[#0f172a]">Seguir o horário da clínica</p>
                    <p className="text-[12px] text-[#64748b]">
                      Herda automaticamente os dias e horários gerais de funcionamento da organização.
                    </p>
                  </div>
                  <Switch
                    checked={seguir}
                    onChange={setSeguir}
                    ariaLabel="Seguir o horário da clínica"
                    disabled={saving}
                  />
                </div>
                {seguir ? (
                  <div className="space-y-4">
                    <div className="flex gap-2 rounded-xl border border-[#00a88e]/20 bg-[#f0fdf9] p-4 text-[13px]">
                      <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00a88e]" aria-hidden />
                      <div>
                        <p className="font-semibold text-[#00a88e]">Segue o horário de funcionamento da clínica</p>
                        <p className="text-[#475569]">
                          Este profissional tem sua agenda guiada pela grade geral da clínica. Se desejar definir dias ou turnos exclusivos, desligue o switch acima.
                        </p>
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#f1f5f9] bg-[#f8fafc]/50 p-3">
                      <p className="mb-3 text-[12px] font-semibold uppercase tracking-wide text-[#64748b]">
                        Grade da clínica (somente leitura)
                      </p>
                      <HorarioSemanaEditor
                        diasConfig={dispToDiasConfig(grade)}
                        onChange={() => {}}
                        ordemDias={ORDEM}
                        maxTurnos={3}
                        disabled
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-[14px] text-[#475569]">
                      Configure os intervalos fixos de atendimento da semana para este profissional.
                    </p>
                    <HorarioSemanaEditor
                      diasConfig={dias}
                      onChange={setDias}
                      ordemDias={ORDEM}
                      maxTurnos={3}
                      disabled={saving}
                      gradeClinica={grade}
                    />
                  </div>
                )}
                {desvioTela && (
                  <div
                    data-testid={faixaDono ? 'aviso-excecao-clinica' : 'bloqueio-clinica-fechada'}
                    className={
                      faixaDono
                        ? 'flex gap-2 rounded-xl border border-[#fcd34d] bg-[#fffbeb] p-3 text-[12px]'
                        : 'flex gap-2 rounded-xl border border-[#fca5a5] bg-[#fef2f2] p-3 text-[12px]'
                    }
                  >
                    <AlertTriangle className={faixaDono ? 'h-4 w-4 shrink-0 text-[#d97706]' : 'h-4 w-4 shrink-0 text-[#dc2626]'} aria-hidden />
                    <div>
                      <p className={faixaDono ? 'font-semibold text-[#78350f]' : 'font-semibold text-[#7f1d1d]'}>
                        {faixaDono
                          ? 'Aviso: Horário extraordinário (clínica fechada ou fora do expediente)'
                          : 'Bloqueio de horário'}
                      </p>
                      <p className={faixaDono ? 'text-[#b45309]' : 'text-[#b91c1c]'}>
                        {faixaDono ? desvioTela.texto.replace(FRASE_DONO, '') : desvioTela.texto}
                </p>
                        {faixaDono && (
                          <p>
                            Como você é Dono da organização, estes horários serão registrados e salvos como "<strong>exceções de atendimento</strong>".
                          </p>
                        )}
                      </div>
                    </div>
                )}
              </div>
            )}
            <span className="hidden"
                  />

            {fase !== 'erro' && (
            <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={handleSalvar}
                disabled={saving /* salvar parado na gravacao */}
                className="inline-flex items-center gap-2 rounded-lg bg-[#00a88e] px-4 py-2 text-sm font-bold text-white hover:bg-[#008f78] disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
                {saving ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
