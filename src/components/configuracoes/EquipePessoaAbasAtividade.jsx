// Corpos das abas da ficha que não são Acesso: Visão geral, Agenda, Atendimentos, Pacientes e
// Histórico, com a semana de horários, a linha do tempo, o seletor de período, a ficha do
// paciente aberto e o cartão de quem não atende (com o botão "Ver o sistema como"). Tudo o que
// vem calculado chega por `dados` (equipePessoaDados) e `pecas` (montadas pela casca).
import { Fragment } from "react";
import { Search, X } from "lucide-react";
import { AuditoriaView } from "./AuditoriaView";
import PrototypeIcon from "./PrototypeIcon";
import { PROTOTYPE_ROOT_CODES as RAIZES } from "./equipePrototypeUtils";
import {
  DIA_CURTO,
  DIA_LONGO,
  MES_CURTO,
  PERIODOS,
  WEEK_DAYS,
  addDias,
  dateLabel,
  diaSemanaDe,
  duration,
  horasTxt,
  initials,
  procedure,
  segundaDe,
  statusClass,
  statusLabel,
} from "./equipePessoaDados";

const I = ({ name, ...resto }) => <PrototypeIcon name={name} size="s" {...resto} />;
const hhmm = (valor) => String(valor || "").slice(0, 5);

const STATUS_CADASTRO = [
  ["ativos", "Ativos"],
  ["todos", "Todos"],
  ["inativos", "Inativos"],
];
const SEXOS = [
  ["todos", "Todos"],
  ["m", "Homem"],
  ["f", "Mulher"],
];
const FAIXAS = [
  ["todos", "Todas as idades"],
  ["menor", "Menores (< 18 anos)"],
  ["adulto", "Adultos (18–59 anos)"],
  ["idoso", "Idosos (60+ anos)"],
];
const ORDENS = [
  ["recente", "Último atendimento (mais recente)"],
  ["antigo", "Último atendimento (mais antigo)"],
  ["mais_atendimentos", "Mais atendimentos (frequência)"],
  ["primeiro_atendimento", "Primeiro atendimento (vínculo)"],
  ["nome_asc", "Nome (A–Z)"],
  ["nome_desc", "Nome (Z–A)"],
  ["idade_menor", "Idade (menor para maior)"],
  ["idade_maior", "Idade (maior para menor)"],
];
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const BTN_LINK = { minHeight: 0, padding: 0 };

// Lista de atendimentos em linhas: hora (ou data e hora, com `dates`), paciente, procedimento e situação.
function Timeline({ items, dates = false }) {
  if (!items.length) return <div className="empty" style={{ padding: 16 }}>Nada marcado para os próximos dias.</div>;
  return (
    <ul className="tl">
      {items.map((a) => (
        <li key={a.id} className="tli">
          <span className="dt">
            {dates ? `${dateLabel(a.dataAgendamento).slice(0, 5)} · ` : ""}
            {hhmm(a.horaInicio) || "—"}
          </span>
          <span className="p">
            <span className="trunc block">{a.pacienteNome || "Paciente não informado"}</span>
            <small className="trunc block font-normal text-slate-500">{procedure(a)}</small>
          </span>
          <span className={`sc ${statusClass(a)}`}>{statusLabel(a)}</span>
        </li>
      ))}
    </ul>
  );
}

// Uma linha por dia (segunda a domingo); os turnos do dia ficam separados por "pausa".
function WeekSchedule({ availability, onDefinir }) {
  const days = WEEK_DAYS.map(([day, label]) => ({
    day,
    label,
    turns: availability
      .filter((r) => Number(r.diaSemana) === day && r.ativo !== false)
      .map((r) => ({ start: hhmm(r.horaInicio), end: hhmm(r.horaFim) }))
      .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end)),
  }));
  if (!days.some((d) => d.turns.length))
    return (
      <div className="empty" style={{ padding: "18px 8px" }}>
        <b>Horário de atendimento ainda não definido</b>
        Sem horário, a agenda aceita marcação em qualquer hora.
        {onDefinir && (
          <button
            type="button"
            className="btn-s toque:min-h-[44px]"
            style={{ marginTop: 8 }}
            onClick={onDefinir}
          >
            Definir horário
          </button>
        )}
      </div>
    );
  return (
    <div className="week">
      <div className="week-groups">
        {days.map(({ day, label, turns }) => (
          <div
            key={day}
            className={`week-group-row${turns.length ? " highlighted" : ""}`}
          >
            <div className="week-group-label">
              <b>{label}</b>
            </div>
            <div className="week-turns-row">
              {turns.length ? (
                turns.map(({ start, end }, index) => (
                  <Fragment key={`${start}-${end}`}>
                    {index > 0 && (
                      <em style={{ fontStyle: "normal", color: "var(--app-muted)" }}>
                        pausa
                      </em>
                    )}
                    <span className="week-pill">
                      {start} - {end}
                    </span>
                  </Fragment>
                ))
              ) : (
                <span style={{ color: "var(--app-muted)" }}>Folga</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Corpos das abas que não são Acesso.
 * Props que a casca passa (ver "Contrato para o L8b" em L8a-escritor.md): tab, pessoa, nome,
 * first, owner, attends, isSelf, entrada, irParaAba, perfil, canManageUsers, canSeeAgenda,
 * canSeeConfigAuditoria, onSelectPatient, onPeriodoChange, periodo/setPeriodo,
 * agendaSemana/setAgendaSemana, agendaDia/setAgendaDia, atendBusca/setAtendBusca,
 * atendProc/setAtendProc, pacienteAbertoId/setPacienteAbertoId, dados, pecas.
 */
export default function EquipePessoaAbasAtividade({
  tab,
  pessoa,
  first,
  attends,
  entrada,
  irParaAba,
  canSeeConfigAuditoria,
  onSelectPatient,
  onPeriodoChange,
  periodo,
  setPeriodo,
  setAgendaSemana,
  setAgendaDia,
  atendBusca,
  setAtendBusca,
  setAtendProc,
  setPacienteAbertoId,
  dados,
  pecas,
}) {
  const {
    hojeIso,
    periodoRotulo,
    podeEditarHorario,
    abrirHorario,
    availability,
    canReadAvailability,
    refreshAvailability,
    upcoming,
    topProcedimentos,
    hojeVivos,
    hojeFeitos,
    hojeProximo,
    semanaIni,
    semanaDias,
    diaSel,
    turnosDoDia,
    foraDoCarregado,
    temHorario,
    agendaDoDia,
    atendProcs,
    procAtivo,
    atendLista,
    atendFeitos,
    atendFaltas,
    atendTotalMin,
    atendPacientes,
    periodHistory,
    patientDetailsMap,
    inactivePatientIds,
    pacAberto,
    pacAtendimentos,
    displayedPatients,
    patientCounts,
    filtrosPacientes,
    mudarFiltrosPacientes,
    filterPopoverRef,
    activeFiltersCount,
    limparFiltros,
    modules,
    comAcesso,
    semAcesso,
    menuGrupos,
    permissionUnavailable,
  } = dados;
  const { agendaNotice, summary, verComoBtn, noAppointments } = pecas;

  const seletorPeriodo = (
    <div className="flt" role="group" aria-label="Período">
      {PERIODOS.map(([value, label]) => (
        <button
          key={value}
          type="button"
          className={`toque:min-h-[44px] ${periodo === value ? "on" : ""}`}
          onClick={() => {
            setPeriodo(value);
            setAtendProc("");
            onPeriodoChange?.(value);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );

  const fichaPaciente = pacAberto && (
    <div className={`box ${entrada("agenda-delay-300")}`.trim()}>
      <button
        type="button"
        className="btn-g toque:min-h-[44px]"
        onClick={() => setPacienteAbertoId(null)}
      >
        <span aria-hidden="true">‹ </span>
        Pacientes de {first}
      </button>
      <div className="flex flex-wrap items-center gap-3 my-3">
        <span
          className="av shrink-0"
          style={{
            width: 48,
            height: 48,
            background: pacAberto.ativo === false ? "#94a3b8" : "var(--app-accent)",
          }}
        >
          {pacAberto.photo ? <img src={pacAberto.photo} alt="" /> : initials(pacAberto.name)}
        </span>
        <div className="min-w-0">
          <small className="block text-slate-500">{first} com</small>
          <h3 className="trunc font-bold text-app-ink">{pacAberto.name}</h3>
        </div>
        {onSelectPatient && (
          <button
            type="button"
            className="btn-s ml-auto toque:min-h-[44px]"
            onClick={() =>
              onSelectPatient({
                ...pacAberto,
                status: pacAberto.ativo ? "ativo" : "inativo",
                isAtivo: pacAberto.ativo,
              })
            }
          >
            Ficha completa do paciente
          </button>
        )}
      </div>
      <h4>
        <I name="hist" />
        Atendimentos realizados
        <small>{periodoRotulo}</small>
      </h4>
      <ul className="m-0 p-0 list-none">
        {pacAtendimentos.map((a) => (
          <li
            key={a.id}
            className="grid grid-cols-[3rem_1fr_auto_auto] items-center gap-3 border-b border-slate-100 py-2 text-sm"
          >
            <span className="m shrink-0">{dateLabel(a.dataAgendamento).slice(0, 5)}</span>
            <span className="trunc">{procedure(a)}</span>
            <span className="m shrink-0">{duration(a)}</span>
            <span className={`sc ${statusClass(a)} shrink-0`}>{statusLabel(a)}</span>
          </li>
        ))}
      </ul>
    </div>
  );

  const naoAtendeGeral = (
    <div className={`g2 ${entrada("agenda-delay-300")}`.trim()}>
      <div>
        <div className="box">
          <h4>
            <I name="shield" />O que {first} pode fazer
            <small>
              <button
                className="btn-g"
                onClick={() => irParaAba("acesso")}
                style={{ minHeight: 0, padding: 0 }}
              >
                ver acesso
              </button>
            </small>
          </h4>
          {summary}
          {!permissionUnavailable && (
            <>
              {comAcesso.map((m) => {
                const funcoes = m.selected.filter((p) => !RAIZES.has(p.codigo));
                return (
                  <div key={m.key} className="border-b border-slate-100 py-2">
                    <div className="flex items-center gap-2">
                      <span className="shrink-0">
                        <I name={m.icon} />
                      </span>
                      <b>{m.name}</b>
                      <span className="ml-auto shrink-0 text-xs text-slate-500">{m.t}</span>
                    </div>
                    <p className="m-0 mt-1 text-xs text-slate-600">
                      {funcoes.slice(0, 4).map((p) => p.nome).join(" · ") || "Só entra na área."}
                      {funcoes.length > 4 && ` e mais ${funcoes.length - 4}`}
                    </p>
                  </div>
                );
              })}
              {semAcesso.length > 0 && (
                <div className="pt-3">
                  <b>Não tem acesso a</b>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {semAcesso.map((m) => (
                      <span
                        key={m.key}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-500"
                      >
                        <span className="shrink-0">
                          <I name={m.icon} />
                        </span>
                        {m.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <div>
        <div className="box">
          <h4>O menu de {first}</h4>
          <p className="m-0 text-xs text-slate-500">
            É o que aparece para a pessoa ao entrar.
          </p>
          {menuGrupos.map((g) => (
            <div key={g.id} className="mt-3">
              <small className="block text-slate-500">{g.titulo}</small>
              {g.itens.map((item) => {
                const Icone = item.icon;
                return (
                  <div key={item.view} className="flex items-center gap-2 py-1">
                    <Icone className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {item.label}
                  </div>
                );
              })}
            </div>
          ))}
          {verComoBtn("Ver o sistema como")}
        </div>
        {noAppointments}
      </div>
    </div>
  );

  // Botão do nome do paciente nas linhas de Atendimentos (só com onSelectPatient e paciente identificado).
  const nomeDoAtendimento = (a) => {
    const chave = String(a.pacienteId ?? "");
    const ficha = patientDetailsMap.get(chave);
    const ativo = !(a.pacienteAtivo === false || inactivePatientIds.has(chave));
    const nomeVisivel = a.pacienteNome || "Paciente não informado";
    return (
      <>
        {onSelectPatient && a.pacienteId ? (
          <button
            type="button"
            className="btn-g toque:min-h-[44px]"
            style={{ padding: 0, minHeight: 0, fontWeight: 700 }}
            aria-label={`Abrir histórico de ${a.pacienteNome || "paciente"}`}
            onClick={() =>
              onSelectPatient({
                id: a.pacienteId,
                name: nomeVisivel,
                photo: a.pacienteFotoUrl || ficha?.fotoPerfilUrl || "",
                cpf: a.pacienteCpf || ficha?.cpf || "",
                ativo,
                status: ativo ? "ativo" : "inativo",
              })
            }
          >
            {nomeVisivel}
          </button>
        ) : (
          <b>{nomeVisivel}</b>
        )}
        {!ativo && <span className="sc ml-2">INATIVO</span>}
      </>
    );
  };

  const buscaPac = filtrosPacientes.busca;
  const vazioPacientes = buscaPac ? (
    <div className="empty">
      Nenhum paciente encontrado para "{buscaPac}".
      <div>
        <button
          type="button"
          className="btn-s toque:min-h-[44px]"
          style={{ marginTop: 8 }}
          onClick={() => mudarFiltrosPacientes({ busca: "" })}
        >
          Limpar busca
        </button>
      </div>
    </div>
  ) : patientCounts.inativos > 0 && activeFiltersCount === 0 ? (
    <div className="empty">
      Nenhum paciente ativo no período carregado (
      {plural(patientCounts.inativos, "paciente inativado oculto", "pacientes inativados ocultos")}).
      <div>
        <button
          type="button"
          className="btn-s toque:min-h-[44px]"
          style={{ marginTop: 8 }}
          onClick={() => mudarFiltrosPacientes({ status: "todos" })}
        >
          {`Ver ${patientCounts.inativos === 1 ? "inativado" : "inativados"} (+${patientCounts.inativos})`}
        </button>
      </div>
    </div>
  ) : activeFiltersCount > 0 ? (
    <div className="empty">
      Nenhum paciente atende aos filtros selecionados.
      <div>
        <button
          type="button"
          className="btn-s toque:min-h-[44px]"
          style={{ marginTop: 8 }}
          onClick={limparFiltros}
        >
          Limpar filtros
        </button>
      </div>
    </div>
  ) : (
    <div className="empty">Nenhum paciente atendido no período carregado.</div>
  );

  const contagemPacientes = agendaNotice
    ? "—"
    : patientCounts.inativos > 0
      ? `${plural(patientCounts.ativos, "ativo", "ativos")} · ${plural(patientCounts.inativos, "inativo", "inativos")}`
      : plural(displayedPatients.length, "paciente", "pacientes");

  let body;
  if (tab === "geral") {
    body = !attends ? (
      naoAtendeGeral
    ) : (
      <div className={`g2 ${entrada("agenda-delay-300")}`.trim()}>
        <div>
          <div className="box">
            <h4>
              <I name="calok" />
              Hoje, {dateLabel(hojeIso)}
              <small>
                <button
                  type="button"
                  className="btn-g"
                  style={BTN_LINK}
                  onClick={() => irParaAba("agenda")}
                >
                  abrir agenda
                </button>
              </small>
            </h4>
            {agendaNotice ||
              (hojeVivos.length ? (
                <>
                  <p className="m-0 text-base font-bold text-app-ink">
                    {`${hojeFeitos.length} de ${hojeVivos.length} atendidos`}
                  </p>
                  <p className="m-0 mt-1 text-sm text-slate-600">
                    {hojeProximo ? (
                      <>
                        Próximo:{" "}
                        <b>
                          {hojeProximo.horaInicio?.slice(0, 5) || "—"} ·{" "}
                          {hojeProximo.pacienteNome || "Paciente não informado"}
                        </b>{" "}
                        · {procedure(hojeProximo)}
                      </>
                    ) : (
                      "Nada mais por atender hoje."
                    )}
                  </p>
                </>
              ) : (
                <div className="empty" style={{ padding: 20 }}>
                  Nada marcado para hoje.
                </div>
              ))}
          </div>
          <div className="box">
            <h4>
              <I name="cal" />
              Próximos agendamentos
              <small>
                <button
                  type="button"
                  className="btn-g"
                  style={BTN_LINK}
                  onClick={() => irParaAba("agenda")}
                >
                  ver agenda
                </button>
              </small>
            </h4>
            {agendaNotice || <Timeline items={upcoming.slice(0, 3)} dates />}
          </div>
          <div className="box">
            <h4>
              <I name="steth" />O que mais faz<small>este mês</small>
            </h4>
            {agendaNotice ||
              (topProcedimentos.length ? (
                <div className="grid gap-2">
                  {topProcedimentos.map(([nome, qtd]) => (
                    <div key={nome} className="flex items-center gap-2 text-sm">
                      <span className="trunc w-36 shrink-0">{nome}</span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <span
                          className="block h-full rounded-full bg-teal-600"
                          style={{ width: `${Math.round((qtd / topProcedimentos[0][1]) * 90)}%` }}
                        />
                      </span>
                      <b className="m w-6 shrink-0 text-right">{qtd}</b>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty" style={{ padding: 20 }}>
                  Sem procedimentos realizados no período.
                </div>
              ))}
          </div>
        </div>
        <div>
          <div className="box">
            <h4>
              <I name="cal" />
              Horário de atendimento
              {podeEditarHorario && (
                <small>
                  <button
                    type="button"
                    className="btn-g"
                    style={BTN_LINK}
                    onClick={abrirHorario}
                  >
                    editar
                  </button>
                </small>
              )}
            </h4>
            {!canReadAvailability ? (
              <div className="empty" style={{ padding: 20 }}>
                Você não tem permissão para consultar os horários.
              </div>
            ) : availability.loading ? (
              <div role="status" className="help">
                Carregando horários…
              </div>
            ) : availability.error ? (
              <div role="alert" className="acesso-error-text">
                {availability.error}
                <button
                  type="button"
                  className="btn-s ml-2 toque:min-h-[44px]"
                  onClick={refreshAvailability}
                >
                  Tentar novamente
                </button>
              </div>
            ) : (
              <WeekSchedule
                availability={availability.data}
                onDefinir={podeEditarHorario ? abrirHorario : undefined}
              />
            )}
          </div>
          <div className="box">
            <h4>
              <I name="shield" />
              Acesso
              <small>
                <button
                  type="button"
                  className="btn-g"
                  style={BTN_LINK}
                  onClick={() => irParaAba("acesso")}
                >
                  ver acesso
                </button>
              </small>
            </h4>
            {summary}
            {modules.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {modules.map((m) => (
                  <span
                    key={m.key}
                    title={`${m.name}: ${m.t}`}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs ${
                      m.k === "0"
                        ? "border-slate-200 text-slate-400"
                        : "border-teal-200 bg-teal-50 text-teal-800"
                    }`}
                  >
                    <span className="shrink-0">
                      <I name={m.icon} />
                    </span>
                    {m.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  } else if (tab === "agenda") {
    body = !attends ? (
      noAppointments
    ) : (
      <div className={`box ${entrada("agenda-delay-300")}`.trim()}>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <button
            type="button"
            className="btn-s toque:min-h-[44px]"
            aria-label="Semana anterior"
            onClick={() => {
              setAgendaSemana(addDias(semanaIni, -7));
              setAgendaDia(addDias(semanaIni, -7));
            }}
          >
            <span aria-hidden="true">‹</span>
          </button>
          <b>
            {semanaDias.length
              ? `${+semanaDias[0].slice(8)}${semanaDias[0].slice(5, 7) !== semanaDias[6].slice(5, 7) ? ` ${MES_CURTO[+semanaDias[0].slice(5, 7) - 1]}` : ""} a ${+semanaDias[6].slice(8)} de ${MES_CURTO[+semanaDias[6].slice(5, 7) - 1]}`
              : "—"}
          </b>
          <button
            type="button"
            className="btn-s toque:min-h-[44px]"
            aria-label="Próxima semana"
            onClick={() => {
              setAgendaSemana(addDias(semanaIni, 7));
              setAgendaDia(addDias(semanaIni, 7));
            }}
          >
            <span aria-hidden="true">›</span>
          </button>
          {(semanaIni !== segundaDe(hojeIso || "") || diaSel !== hojeIso) && (
            <button
              type="button"
              className="btn-g toque:min-h-[44px]"
              onClick={() => {
                setAgendaSemana(null);
                setAgendaDia(null);
              }}
            >
              Hoje
            </button>
          )}
        </div>
        {agendaNotice || (
          <>
            <div className="grid grid-cols-7 gap-1.5 mb-3" role="group" aria-label="Dias da semana">
              {semanaDias.map((d) => {
                const n = agendaDoDia(d).length;
                const folga = temHorario && !turnosDoDia(d).length;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={d === diaSel}
                    className={`flex min-w-0 flex-col items-center rounded-lg border px-1 py-2 text-xs toque:min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                      d === diaSel
                        ? "border-teal-600 bg-teal-50 text-teal-900"
                        : "border-slate-200 bg-white text-slate-700"
                    }${d === hojeIso ? " font-bold" : ""}`}
                    onClick={() => setAgendaDia(d)}
                  >
                    <small>{DIA_CURTO[diaSemanaDe(d)]}</small>
                    <b className="text-base">{+d.slice(8)}</b>
                    <i className="not-italic text-slate-500">
                      {foraDoCarregado(d) ? "—" : n ? `${n} atend.` : folga ? "folga" : "livre"}
                    </i>
                  </button>
                );
              })}
            </div>
            <div className="day">
              {DIA_LONGO[diaSemanaDe(diaSel)]} · {dateLabel(diaSel)}
              {diaSel === hojeIso ? " · hoje" : ""}
              {temHorario &&
                (turnosDoDia(diaSel).length > 0 ||
                  !foraDoCarregado(diaSel)) && (
                <small>
                  {" "}
                  ·{" "}
                  {turnosDoDia(diaSel).length
                    ? turnosDoDia(diaSel)
                        .map((r) => `${hhmm(r.horaInicio)}-${hhmm(r.horaFim)}`)
                        .join(" e ")
                    : "Folga"}
                </small>
              )}
            </div>
            {foraDoCarregado(diaSel) ? (
              <div className="empty">
                Fora do período carregado
              </div>
            ) : agendaDoDia(diaSel).length ? (
              <Timeline items={agendaDoDia(diaSel)} />
            ) : (
              <div className="empty">
                {temHorario && !turnosDoDia(diaSel).length
                  ? "Folga"
                  : "Nada marcado para este dia."}
              </div>
            )}
            <p className="help">Mostra só o que já foi carregado da agenda.</p>
          </>
        )}
      </div>
    );
  } else if (tab === "atend") {
    body = !attends ? (
      noAppointments
    ) : (
      <div className={`box ${entrada("agenda-delay-300")}`.trim()}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          {seletorPeriodo}
          {!agendaNotice && (
            <label className="relative block w-full max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 shrink-0 text-slate-400" />
              <input
                type="text"
                value={atendBusca}
                onChange={(e) => setAtendBusca(e.target.value)}
                placeholder="Buscar paciente"
                aria-label="Buscar paciente"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-base text-slate-800 placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 lg:text-sm toque:min-h-[44px] toque:text-base"
              />
            </label>
          )}
        </div>
        {agendaNotice || (
          <>
            <div className="flt" role="group" aria-label="Procedimento">
              <button
                type="button"
                className={`toque:min-h-[44px] ${procAtivo ? "" : "on"}`}
                onClick={() => setAtendProc("")}
              >
                Todos <span className="ml-1 shrink-0 opacity-70">{periodHistory.length}</span>
              </button>
              {atendProcs.map(([nome, qtd]) => (
                <button
                  key={nome}
                  type="button"
                  className={`toque:min-h-[44px] ${procAtivo === nome ? "on" : ""}`}
                  onClick={() => setAtendProc(nome)}
                >
                  {nome} <span className="ml-1 shrink-0 opacity-70">{qtd}</span>
                </button>
              ))}
            </div>
            <div
              className="my-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600"
              role="group"
              aria-label="Totais"
            >
              <span>
                <b>{atendFeitos.length}</b>{" "}
                {atendFeitos.length === 1 ? "realizado" : "realizados"}
              </span>
              <span>
                <b>{atendPacientes}</b> {atendPacientes === 1 ? "paciente" : "pacientes"}
              </span>
              <span>
                <b>{horasTxt(atendTotalMin)}</b> em atendimento
              </span>
              {atendFaltas > 0 && (
                <span>
                  <b>{atendFaltas}</b> {atendFaltas === 1 ? "falta" : "faltas"}
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Paciente</th>
                    <th className="hidden sm:table-cell">Procedimento</th>
                    <th className="hidden sm:table-cell">Duração</th>
                    <th>Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {atendLista.map((a) => (
                    <tr key={a.id}>
                      <td className="hm">{dateLabel(a.dataAgendamento).slice(0, 5)}</td>
                      <td>{nomeDoAtendimento(a)}</td>
                      <td className="hidden sm:table-cell">{procedure(a)}</td>
                      <td className="hidden sm:table-cell hm">{duration(a)}</td>
                      <td>
                        <span className={`sc ${statusClass(a)}`}>{statusLabel(a)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!atendLista.length && (
                <div className="empty">
                  {periodHistory.length
                    ? "Nenhum atendimento com esses filtros."
                    : "Nenhum atendimento neste período."}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  } else if (tab === "pacs") {
    body = !attends ? (
      noAppointments
    ) : pacAberto ? (
      fichaPaciente
    ) : (
      <div className={`box ${entrada("agenda-delay-300")}`.trim()}>
        <h4>
          <I name="users" />
          Pacientes atendidos · {periodoRotulo}
          <small>{contagemPacientes}</small>
        </h4>
        {seletorPeriodo}
        {agendaNotice || (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2.5 my-3">
              <label className="relative block w-full max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 shrink-0 text-slate-400" />
                <input
                  type="text"
                  value={buscaPac}
                  onChange={(e) => mudarFiltrosPacientes({ busca: e.target.value })}
                  placeholder="Buscar paciente por nome..."
                  aria-label="Buscar paciente por nome"
                  className="w-full h-9 pl-8 pr-8 text-base lg:text-xs toque:text-base toque:min-h-[44px] text-slate-800 placeholder-slate-400 bg-white border border-slate-200 rounded-lg shadow-2xs hover:border-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus:border-teal-600 transition-all"
                />
                {buscaPac && (
                  <button
                    type="button"
                    aria-label="Limpar busca"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    onClick={() => mudarFiltrosPacientes({ busca: "" })}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative" ref={filterPopoverRef}>
                  <button
                    type="button"
                    className="btn-s toque:min-h-[44px]"
                    aria-label="Filtros de pacientes"
                    aria-expanded={filtrosPacientes.popover}
                    onClick={() => mudarFiltrosPacientes({ popover: !filtrosPacientes.popover })}
                  >
                    <I name="filter" />
                    Filtros
                    {activeFiltersCount > 0 && (
                      <span className="filter-btn-count">{activeFiltersCount}</span>
                    )}
                  </button>
                  {filtrosPacientes.popover && (
                    <div
                      role="dialog"
                      aria-label="Filtros de pacientes"
                      className="absolute right-0 top-full z-20 mt-2 grid w-72 max-w-[85vw] gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <b>Filtros</b>
                        {activeFiltersCount > 0 && (
                          <button type="button" className="btn-g" style={BTN_LINK} onClick={limparFiltros}>
                            Limpar
                          </button>
                        )}
                      </div>
                      <div>
                        <small className="block font-bold text-slate-500">Status do cadastro</small>
                        <div className="flt" role="group" aria-label="Status do cadastro">
                          {STATUS_CADASTRO.map(([valor, rotulo]) => (
                            <button
                              key={valor}
                              type="button"
                              aria-pressed={filtrosPacientes.status === valor}
                              className={`toque:min-h-[44px] ${filtrosPacientes.status === valor ? "on" : ""}`}
                              onClick={() => mudarFiltrosPacientes({ status: valor })}
                            >
                              {rotulo}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <small className="block font-bold text-slate-500">Sexo</small>
                        <div className="flt" role="group" aria-label="Sexo">
                          {SEXOS.map(([valor, rotulo]) => (
                            <button
                              key={valor}
                              type="button"
                              aria-pressed={filtrosPacientes.genero === valor}
                              className={`toque:min-h-[44px] ${filtrosPacientes.genero === valor ? "on" : ""}`}
                              onClick={() => mudarFiltrosPacientes({ genero: valor })}
                            >
                              {rotulo}
                            </button>
                          ))}
                        </div>
                      </div>
                      <fieldset className="m-0 border-0 p-0">
                        <legend className="p-0 text-xs font-bold text-slate-500">Faixa Etária</legend>
                        {FAIXAS.map(([valor, rotulo]) => (
                          <label key={valor} className="flex items-center gap-2 py-1 toque:min-h-[44px]">
                            <input
                              type="radio"
                              name="faixa-etaria-pacientes"
                              checked={filtrosPacientes.faixa === valor}
                              onChange={() => mudarFiltrosPacientes({ faixa: valor })}
                            />
                            {rotulo}
                          </label>
                        ))}
                      </fieldset>
                    </div>
                  )}
                </div>
                {filtrosPacientes.status === "ativos" && patientCounts.inativos > 0 && (
                  <button
                    type="button"
                    className="btn-s toque:min-h-[44px]"
                    onClick={() => mudarFiltrosPacientes({ status: "todos" })}
                  >
                    Incluir inativados
                  </button>
                )}
                <select
                  aria-label="Ordenar pacientes"
                  value={filtrosPacientes.ordem}
                  onChange={(e) => mudarFiltrosPacientes({ ordem: e.target.value })}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm toque:min-h-[44px]"
                >
                  {ORDENS.map(([valor, rotulo]) => (
                    <option key={valor} value={valor}>
                      {rotulo}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {displayedPatients.length ? (
              <div className="pcl">
                {displayedPatients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-label={`Abrir histórico de ${p.name}`}
                    className={`pci pci-clickable cursor-pointer transition-colors toque:min-h-[44px] ${
                      p.ativo === false ? "w-full text-left opacity-75" : "w-full text-left"
                    }`}
                    onClick={() => setPacienteAbertoId(p.id)}
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className="av shrink-0"
                        style={{ background: p.ativo === false ? "#94a3b8" : "var(--app-accent)" }}
                      >
                        {p.photo ? <img src={p.photo} alt="" /> : initials(p.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <b className="trunc">{p.name}</b>
                          {p.ativo === false && <span className="sc">INATIVO</span>}
                        </span>
                        <small className="block text-slate-500">
                          {[
                            p.age != null ? `${p.age} anos` : "",
                            p.sexo,
                            plural(p.atendimentos, "atendimento", "atendimentos"),
                            p.ultimo ? `último em ${dateLabel(p.ultimo).slice(0, 5)}` : "",
                            p.ativo === false ? "Cadastro inativado" : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </span>
                      <I name="cr" />
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              vazioPacientes
            )}
          </>
        )}
      </div>
    );
  } else {
    body = canSeeConfigAuditoria ? (
      <AuditoriaView roleUserId={pessoa.id} />
    ) : (
      <div className={`box ${entrada("agenda-delay-300")}`.trim()}>
        <div className="empty">Você não tem permissão para consultar o histórico.</div>
      </div>
    );
  }
  return body;
}
