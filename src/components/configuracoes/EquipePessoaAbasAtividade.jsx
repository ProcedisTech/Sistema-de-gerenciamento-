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

const Icone = ({ name, ...resto }) => (
  <PrototypeIcon name={name} size="s" {...resto} />
);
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

// Cada peça fixa a própria fonte e entrelinha: não herda nada de ancestral da ficha.
const TEXTO_BASE = "text-sm leading-[1.45] text-app-ink";
const CAIXA = `mb-3.5 rounded-2xl border border-slate-200 bg-white p-4 ${TEXTO_BASE}`;
const GRADE_2 = `grid grid-cols-1 items-start gap-3.5 md:grid-cols-[3fr_2fr] ${TEXTO_BASE}`;
const VAZIO = "block text-center text-slate-500";
const AJUDA = "mt-1.5 text-xs leading-[1.45] text-slate-500";
const BOTAO_SECUNDARIO =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-4 text-[13px] font-semibold leading-[1.45] text-slate-800 whitespace-nowrap hover:border-[#00A88E] hover:text-[#007F6B]";
const LINK =
  "inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-transparent text-[12.5px] font-bold leading-[1.45] whitespace-nowrap text-[#007F6B] hover:bg-[#E6F6F2]";
const ERRO = "mt-1.5 text-[12px] font-semibold text-red-500";
// Selo de situação (Realizado, Faltou, Agendado, INATIVO): a entrelinha vem de quem o contém.
const SELO = "shrink-0 rounded-[999px] px-2 py-0.5 text-[11.5px] font-bold";
const SELO_NEUTRO = `${SELO} bg-slate-100 text-slate-500`;
const COR_SELO = {
  ok: `${SELO} bg-emerald-100 text-emerald-800`,
  no: `${SELO} bg-red-100 text-red-700`,
};
const selo = (a) => COR_SELO[statusClass(a)] || SELO_NEUTRO;
// Pílula dos seletores (período, procedimento, status, sexo).
const PILULA =
  "flex min-h-9 items-center rounded-[999px] border px-3.5 text-[13px] font-semibold leading-[1.45]";
const pilula = (ligada) =>
  `${PILULA} ${ligada ? "border-[#00A88E] bg-[#00A88E]/10 text-[#007F6B]" : "border-slate-200 bg-white text-slate-800"}`;
const FAIXA_PILULAS = "mb-3 flex flex-wrap items-center gap-2";
const CELULA = "border-b border-slate-100 p-2.5";
const CABECA =
  "border-b border-slate-200 px-2.5 py-2 text-left text-xs font-bold leading-[1.45] text-slate-500";
const AVATAR =
  "relative grid shrink-0 place-items-center rounded-[50%] font-bold uppercase text-white";
const BOTAO_TEXTO = `${LINK} min-h-[34px] px-2.5`;
const FUNDO_AVATAR_ATIVO = "#00A88E";
const FUNDO_AVATAR_INATIVO = "#94a3b8";

// Título de caixa: ícone opcional, texto e, à direita, uma nota ou atalho.
function TituloCaixa({ icone, nota, children }) {
  return (
    <h4 className="mb-2 flex items-center gap-2 text-[15px] font-bold leading-[1.45]">
      {icone && (
        <span className="shrink-0">
          <Icone name={icone} />
        </span>
      )}
      {children}
      {nota !== undefined && (
        <small className="ml-auto text-xs font-medium leading-[1.45] text-slate-500">
          {nota}
        </small>
      )}
    </h4>
  );
}

// Atalho em texto dentro do título (ex.: "ver acesso").
function AtalhoTitulo({ onClick, children }) {
  return (
    <button type="button" className={LINK} onClick={onClick}>
      {children}
    </button>
  );
}

// Lista de atendimentos em linhas: hora (ou data e hora, com `dates`), paciente, procedimento e situação.
function LinhaDoTempo({ items, dates = false }) {
  if (!items.length)
    return (
      <div className={`${VAZIO} p-4`}>Nada marcado para os próximos dias.</div>
    );
  return (
    <ul className="grid gap-2">
      {items.map((a) => (
        <li
          key={a.id}
          className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5"
        >
          <span className="min-w-16 shrink-0 text-xs font-bold leading-[1.45] text-slate-500">
            {dates ? `${dateLabel(a.dataAgendamento).slice(0, 5)} · ` : ""}
            {hhmm(a.horaInicio) || "—"}
          </span>
          <span className="min-w-0 grow font-semibold">
            <span className="block truncate">
              {a.pacienteNome || "Paciente não informado"}
            </span>
            <small className="block truncate font-normal text-slate-500">
              {procedure(a)}
            </small>
          </span>
          <span className={selo(a)}>{statusLabel(a)}</span>
        </li>
      ))}
    </ul>
  );
}

// Uma linha por dia (segunda a domingo); os turnos do dia ficam separados por "pausa".
function SemanaDeHorarios({ availability, onDefinir }) {
  const porDia = WEEK_DAYS.map(([day, label]) => ({
    day,
    label,
    turns: availability
      .filter((r) => Number(r.diaSemana) === day && r.ativo !== false)
      .map((r) => ({ start: hhmm(r.horaInicio), end: hhmm(r.horaFim) }))
      .sort(
        (a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end),
      ),
  }));
  if (porDia.every((d) => !d.turns.length))
    return (
      <div className={`${VAZIO} px-2 py-[18px]`}>
        <b>Horário de atendimento ainda não definido</b>
        Sem horário, a agenda aceita marcação em qualquer hora.
        {onDefinir && (
          <button
            type="button"
            className={`${BOTAO_SECUNDARIO} mt-2`}
            onClick={onDefinir}
          >
            Definir horário
          </button>
        )}
      </div>
    );
  return (
    <div className="grid gap-2">
      <div className="grid gap-2">
        {porDia.map(({ day, label, turns }) => (
          // `week-group-row` e `week-group-label` só marcam o nó para os testes: sem estilo.
          <div
            key={day}
            className={`week-group-row flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${
              turns.length
                ? "border-[#00A88E]/50 bg-[#00A88E]/[0.06]"
                : "border-slate-200 bg-white"
            }`}
          >
            <div className="week-group-label flex items-center gap-2 text-[13px] leading-[1.45] text-slate-500">
              <b className="font-bold text-app-ink">{label}</b>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {turns.length ? (
                turns.map(({ start, end }, index) => (
                  <Fragment key={`${start}-${end}`}>
                    {index > 0 && (
                      <em className="not-italic text-slate-500">pausa</em>
                    )}
                    <span className="flex min-h-7 items-center rounded-full bg-[#00A88E]/10 px-2.5 py-0.5 text-xs font-semibold leading-[1.45] text-[#007F6B]">
                      {start} - {end}
                    </span>
                  </Fragment>
                ))
              ) : (
                <span className="text-slate-500">Folga</span>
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

  const caixa = (extra = "") => `${CAIXA} ${extra}`.trim();
  const caixaEntrando = caixa(entrada("agenda-delay-300"));
  const grade2Entrando = `${GRADE_2} ${entrada("agenda-delay-300")}`.trim();

  const seletorPeriodo = (
    <div className={FAIXA_PILULAS} role="group" aria-label="Período">
      {PERIODOS.map(([value, label]) => (
        <button
          key={value}
          type="button"
          className={pilula(periodo === value)}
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
    <div className={caixaEntrando}>
      <button
        type="button"
        className={BOTAO_TEXTO}
        onClick={() => setPacienteAbertoId(null)}
      >
        <span aria-hidden="true">‹ </span>
        Pacientes de {first}
      </button>
      <div className="my-3 flex flex-wrap items-center gap-3">
        <span
          className={AVATAR}
          style={{
            width: 48,
            height: 48,
            background:
              pacAberto.ativo === false
                ? FUNDO_AVATAR_INATIVO
                : FUNDO_AVATAR_ATIVO,
          }}
        >
          {pacAberto.photo ? (
            <img
              src={pacAberto.photo}
              alt=""
              className="h-full w-full rounded-[50%] object-cover"
            />
          ) : (
            initials(pacAberto.name)
          )}
        </span>
        <div className="min-w-0">
          <small className="block text-slate-500">{first} com</small>
          <h3 className="mb-2 flex items-center gap-2 truncate text-[15px] font-bold leading-[1.45] text-app-ink">
            {pacAberto.name}
          </h3>
        </div>
        {onSelectPatient && (
          <button
            type="button"
            className={`${BOTAO_SECUNDARIO} ml-auto`}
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
      <TituloCaixa icone="hist" nota={periodoRotulo}>
        Atendimentos realizados
      </TituloCaixa>
      <ul className="m-0 list-none p-0">
        {pacAtendimentos.map((a) => (
          <li
            key={a.id}
            className="grid grid-cols-[3rem_1fr_auto_auto] items-center gap-3 border-b border-slate-100 py-2 text-sm"
          >
            <span className="shrink-0">
              {dateLabel(a.dataAgendamento).slice(0, 5)}
            </span>
            <span className="truncate">{procedure(a)}</span>
            <span className="shrink-0">{duration(a)}</span>
            <span className={selo(a)}>{statusLabel(a)}</span>
          </li>
        ))}
      </ul>
    </div>
  );

  const geralDeQuemNaoAtende = (
    <div className={grade2Entrando}>
      <div>
        <div className={caixa()}>
          <TituloCaixa
            icone="shield"
            nota={
              <AtalhoTitulo onClick={() => irParaAba("acesso")}>
                ver acesso
              </AtalhoTitulo>
            }
          >
            O que {first} pode fazer
          </TituloCaixa>
          {summary}
          {!permissionUnavailable && (
            <>
              {comAcesso.map((m) => {
                const funcoes = m.selected.filter((p) => !RAIZES.has(p.codigo));
                return (
                  <div key={m.key} className="border-b border-slate-100 py-2">
                    <div className="flex items-center gap-2">
                      <span className="shrink-0">
                        <Icone name={m.icon} />
                      </span>
                      <b>{m.name}</b>
                      <span className="ml-auto shrink-0 text-xs text-slate-500">
                        {m.t}
                      </span>
                    </div>
                    <p className="m-0 mt-1 text-xs text-slate-600">
                      {funcoes
                        .slice(0, 4)
                        .map((p) => p.nome)
                        .join(" · ") || "Só entra na área."}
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
                          <Icone name={m.icon} />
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
        <div className={caixa()} data-testid="ficha-caixa-menu">
          <TituloCaixa>O menu de {first}</TituloCaixa>
          <p className="m-0 text-xs text-slate-500">
            É o que aparece para a pessoa ao entrar.
          </p>
          {menuGrupos.map((g) => (
            <div key={g.id} className="mt-3">
              <small className="block text-slate-500">{g.titulo}</small>
              {g.itens.map((item) => {
                const Glifo = item.icon;
                return (
                  <div key={item.view} className="flex items-center gap-2 py-1">
                    <Glifo className="h-4 w-4 shrink-0" aria-hidden="true" />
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
            className={LINK}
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
        {!ativo && <span className={`${SELO_NEUTRO} ml-2`}>INATIVO</span>}
      </>
    );
  };

  const buscaPac = filtrosPacientes.busca;
  const botaoNoVazio = (rotulo, aoClicar) => (
    <div>
      <button
        type="button"
        className={`${BOTAO_SECUNDARIO} mt-2`}
        onClick={aoClicar}
      >
        {rotulo}
      </button>
    </div>
  );
  let vazioPacientes;
  if (buscaPac) {
    vazioPacientes = (
      <div className={`${VAZIO} px-4 py-10`}>
        Nenhum paciente encontrado para "{buscaPac}".
        {botaoNoVazio("Limpar busca", () =>
          mudarFiltrosPacientes({ busca: "" }),
        )}
      </div>
    );
  } else if (patientCounts.inativos > 0 && activeFiltersCount === 0) {
    vazioPacientes = (
      <div className={`${VAZIO} px-4 py-10`}>
        Nenhum paciente ativo no período carregado (
        {plural(
          patientCounts.inativos,
          "paciente inativado oculto",
          "pacientes inativados ocultos",
        )}
        ).
        {botaoNoVazio(
          `Ver ${patientCounts.inativos === 1 ? "inativado" : "inativados"} (+${patientCounts.inativos})`,
          () => mudarFiltrosPacientes({ status: "todos" }),
        )}
      </div>
    );
  } else if (activeFiltersCount > 0) {
    vazioPacientes = (
      <div className={`${VAZIO} px-4 py-10`}>
        Nenhum paciente atende aos filtros selecionados.
        {botaoNoVazio("Limpar filtros", limparFiltros)}
      </div>
    );
  } else {
    vazioPacientes = (
      <div className={`${VAZIO} px-4 py-10`}>
        Nenhum paciente atendido no período carregado.
      </div>
    );
  }

  let contagemPacientes = plural(
    displayedPatients.length,
    "paciente",
    "pacientes",
  );
  if (patientCounts.inativos > 0)
    contagemPacientes = `${plural(patientCounts.ativos, "ativo", "ativos")} · ${plural(patientCounts.inativos, "inativo", "inativos")}`;
  if (agendaNotice) contagemPacientes = "—";

  const abaGeral = () =>
    !attends ? (
      geralDeQuemNaoAtende
    ) : (
      <div className={grade2Entrando}>
        <div>
          <div className={caixa()}>
            <TituloCaixa
              icone="calok"
              nota={
                <AtalhoTitulo onClick={() => irParaAba("agenda")}>
                  abrir agenda
                </AtalhoTitulo>
              }
            >
              Hoje, {dateLabel(hojeIso)}
            </TituloCaixa>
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
                <div className={`${VAZIO} p-5`}>Nada marcado para hoje.</div>
              ))}
          </div>
          <div className={caixa()}>
            <TituloCaixa
              icone="cal"
              nota={
                <AtalhoTitulo onClick={() => irParaAba("agenda")}>
                  ver agenda
                </AtalhoTitulo>
              }
            >
              Próximos agendamentos
            </TituloCaixa>
            {agendaNotice || (
              <LinhaDoTempo items={upcoming.slice(0, 3)} dates />
            )}
          </div>
          <div className={caixa()}>
            <TituloCaixa icone="steth" nota="este mês">
              O que mais faz
            </TituloCaixa>
            {agendaNotice ||
              (topProcedimentos.length ? (
                <div className="grid gap-2">
                  {topProcedimentos.map(([nome, qtd]) => (
                    <div key={nome} className="flex items-center gap-2 text-sm">
                      <span className="w-36 shrink-0 truncate">{nome}</span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <span
                          className="block h-full rounded-full bg-teal-600"
                          style={{
                            width: `${Math.round((qtd / topProcedimentos[0][1]) * 90)}%`,
                          }}
                        />
                      </span>
                      <b className="w-6 shrink-0 text-right">{qtd}</b>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={`${VAZIO} p-5`}>
                  Sem procedimentos realizados no período.
                </div>
              ))}
          </div>
        </div>
        <div>
          <div className={caixa()}>
            <TituloCaixa
              icone="cal"
              nota={
                podeEditarHorario ? (
                  <AtalhoTitulo onClick={abrirHorario}>editar</AtalhoTitulo>
                ) : undefined
              }
            >
              Horário de atendimento
            </TituloCaixa>
            {!canReadAvailability ? (
              <div className={`${VAZIO} p-5`}>
                Você não tem permissão para consultar os horários.
              </div>
            ) : availability.loading ? (
              <div role="status" className={AJUDA}>
                Carregando horários…
              </div>
            ) : availability.error ? (
              <div role="alert" className={ERRO}>
                {availability.error}
                <button
                  type="button"
                  className={`${BOTAO_SECUNDARIO} ml-2`}
                  onClick={refreshAvailability}
                >
                  Tentar novamente
                </button>
              </div>
            ) : (
              <SemanaDeHorarios
                availability={availability.data}
                onDefinir={podeEditarHorario ? abrirHorario : undefined}
              />
            )}
          </div>
          <div className={caixa()}>
            <TituloCaixa
              icone="shield"
              nota={
                <AtalhoTitulo onClick={() => irParaAba("acesso")}>
                  ver acesso
                </AtalhoTitulo>
              }
            >
              Acesso
            </TituloCaixa>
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
                      <Icone name={m.icon} />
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

  const trocarSemana = (delta) => {
    setAgendaSemana(addDias(semanaIni, delta));
    setAgendaDia(addDias(semanaIni, delta));
  };

  const abaAgenda = () => {
    if (!attends) return noAppointments;
    const intervalo = semanaDias.length
      ? `${+semanaDias[0].slice(8)}${semanaDias[0].slice(5, 7) !== semanaDias[6].slice(5, 7) ? ` ${MES_CURTO[+semanaDias[0].slice(5, 7) - 1]}` : ""} a ${+semanaDias[6].slice(8)} de ${MES_CURTO[+semanaDias[6].slice(5, 7) - 1]}`
      : "—";
    const foraDaSemanaAtual =
      semanaIni !== segundaDe(hojeIso || "") || diaSel !== hojeIso;
    const turnosSel = turnosDoDia(diaSel);
    return (
      <div className={caixaEntrando}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={BOTAO_SECUNDARIO}
            aria-label="Semana anterior"
            onClick={() => trocarSemana(-7)}
          >
            <span aria-hidden="true">‹</span>
          </button>
          <b>{intervalo}</b>
          <button
            type="button"
            className={BOTAO_SECUNDARIO}
            aria-label="Próxima semana"
            onClick={() => trocarSemana(7)}
          >
            <span aria-hidden="true">›</span>
          </button>
          {foraDaSemanaAtual && (
            <button
              type="button"
              className={BOTAO_TEXTO}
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
            <div
              className="mb-3 grid grid-cols-7 gap-1.5"
              role="group"
              aria-label="Dias da semana"
            >
              {semanaDias.map((d) => {
                const n = agendaDoDia(d).length;
                const folga = temHorario && !turnosDoDia(d).length;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={d === diaSel}
                    className={`flex min-w-0 flex-col items-center rounded-lg border px-1 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                      d === diaSel
                        ? "border-teal-600 bg-teal-50"
                        : "border-slate-200 bg-white"
                    }`}
                    onClick={() => setAgendaDia(d)}
                  >
                    <small>{DIA_CURTO[diaSemanaDe(d)]}</small>
                    <b className="text-base">{+d.slice(8)}</b>
                    <i className="not-italic text-slate-500">
                      {foraDoCarregado(d)
                        ? "—"
                        : n
                          ? `${n} atend.`
                          : folga
                            ? "folga"
                            : "livre"}
                    </i>
                  </button>
                );
              })}
            </div>
            <div className="day inline-flex min-w-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold leading-[1.45] text-slate-500">
              {DIA_LONGO[diaSemanaDe(diaSel)]} · {dateLabel(diaSel)}
              {diaSel === hojeIso ? " · hoje" : ""}
              {temHorario &&
                (turnosSel.length > 0 || !foraDoCarregado(diaSel)) && (
                  <small>
                    {" "}
                    ·{" "}
                    {turnosSel.length
                      ? turnosSel
                          .map(
                            (r) => `${hhmm(r.horaInicio)}-${hhmm(r.horaFim)}`,
                          )
                          .join(" e ")
                      : "Folga"}
                  </small>
                )}
            </div>
            {foraDoCarregado(diaSel) ? (
              <div className={`${VAZIO} px-4 py-10`}>
                Fora do período carregado
              </div>
            ) : agendaDoDia(diaSel).length ? (
              <LinhaDoTempo items={agendaDoDia(diaSel)} />
            ) : (
              <div className={`${VAZIO} px-4 py-10`}>
                {temHorario && !turnosSel.length
                  ? "Folga"
                  : "Nada marcado para este dia."}
              </div>
            )}
            <p className={AJUDA}>Mostra só o que já foi carregado da agenda.</p>
          </>
        )}
      </div>
    );
  };

  const abaAtendimentos = () => {
    if (!attends) return noAppointments;
    return (
      <div className={caixaEntrando}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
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
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-sm leading-[1.45] text-app-ink placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 toque:min-h-[44px]"
              />
            </label>
          )}
        </div>
        {agendaNotice || (
          <>
            <div
              className={FAIXA_PILULAS}
              role="group"
              aria-label="Procedimento"
            >
              <button
                type="button"
                className={pilula(!procAtivo)}
                onClick={() => setAtendProc("")}
              >
                Todos{" "}
                <span className="ml-1 shrink-0 opacity-70">
                  {periodHistory.length}
                </span>
              </button>
              {atendProcs.map(([nome, qtd]) => (
                <button
                  key={nome}
                  type="button"
                  className={pilula(procAtivo === nome)}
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
                <b>{atendPacientes}</b>{" "}
                {atendPacientes === 1 ? "paciente" : "pacientes"}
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
              <table className="w-full">
                <thead>
                  <tr>
                    <th className={CABECA}>Data</th>
                    <th className={CABECA}>Paciente</th>
                    <th className={`${CABECA} hidden sm:table-cell`}>
                      Procedimento
                    </th>
                    <th className={`${CABECA} hidden sm:table-cell`}>
                      Duração
                    </th>
                    <th className={CABECA}>Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {atendLista.map((a) => (
                    <tr key={a.id}>
                      <td
                        className={`${CELULA} whitespace-nowrap tabular-nums text-slate-500`}
                      >
                        {dateLabel(a.dataAgendamento).slice(0, 5)}
                      </td>
                      <td className={CELULA}>{nomeDoAtendimento(a)}</td>
                      <td className={`${CELULA} hidden sm:table-cell`}>
                        {procedure(a)}
                      </td>
                      <td
                        className={`${CELULA} hidden whitespace-nowrap tabular-nums text-slate-500 sm:table-cell`}
                      >
                        {duration(a)}
                      </td>
                      <td className={CELULA}>
                        <span className={selo(a)}>{statusLabel(a)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!atendLista.length && (
                <div className={`${VAZIO} px-4 py-10`}>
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
  };

  const abaPacientes = () => {
    if (!attends) return noAppointments;
    if (pacAberto) return fichaPaciente;
    return (
      <div className={caixaEntrando}>
        <TituloCaixa icone="users" nota={contagemPacientes}>
          Pacientes atendidos · {periodoRotulo}
        </TituloCaixa>
        {seletorPeriodo}
        {agendaNotice || (
          <>
            <div className="my-3 flex flex-wrap items-center justify-between gap-2.5">
              <label className="relative block w-full max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 shrink-0 text-slate-400" />
                <input
                  type="text"
                  value={buscaPac}
                  onChange={(e) =>
                    mudarFiltrosPacientes({ busca: e.target.value })
                  }
                  placeholder="Buscar paciente por nome..."
                  aria-label="Buscar paciente por nome"
                  className="w-full h-9 pl-8 pr-8 text-sm leading-[1.45] toque:min-h-[44px] text-app-ink placeholder-slate-400 bg-white border border-slate-200 rounded-lg shadow-2xs hover:border-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus:border-teal-600 transition-all"
                />
                {buscaPac && (
                  <button
                    type="button"
                    aria-label="Limpar busca"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-app-ink"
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
                    className={BOTAO_SECUNDARIO}
                    aria-label="Filtros de pacientes"
                    aria-expanded={filtrosPacientes.popover}
                    onClick={() =>
                      mudarFiltrosPacientes({
                        popover: !filtrosPacientes.popover,
                      })
                    }
                  >
                    <Icone name="filter" />
                    Filtros
                    {activeFiltersCount > 0 && (
                      <span className="grid h-[18px] min-w-[18px] items-center rounded-full bg-[#00A88E] px-[5px] text-center text-[11px] font-bold leading-[1.45] text-white">
                        {activeFiltersCount}
                      </span>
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
                          <button
                            type="button"
                            className={LINK}
                            onClick={limparFiltros}
                          >
                            Limpar
                          </button>
                        )}
                      </div>
                      <div>
                        <small className="block font-bold text-slate-500">
                          Status do cadastro
                        </small>
                        <div
                          className={FAIXA_PILULAS}
                          role="group"
                          aria-label="Status do cadastro"
                        >
                          {STATUS_CADASTRO.map(([valor, rotulo]) => (
                            <button
                              key={valor}
                              type="button"
                              aria-pressed={filtrosPacientes.status === valor}
                              className={pilula(
                                filtrosPacientes.status === valor,
                              )}
                              onClick={() =>
                                mudarFiltrosPacientes({ status: valor })
                              }
                            >
                              {rotulo}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <small className="block font-bold text-slate-500">
                          Sexo
                        </small>
                        <div
                          className={FAIXA_PILULAS}
                          role="group"
                          aria-label="Sexo"
                        >
                          {SEXOS.map(([valor, rotulo]) => (
                            <button
                              key={valor}
                              type="button"
                              aria-pressed={filtrosPacientes.genero === valor}
                              className={pilula(
                                filtrosPacientes.genero === valor,
                              )}
                              onClick={() =>
                                mudarFiltrosPacientes({ genero: valor })
                              }
                            >
                              {rotulo}
                            </button>
                          ))}
                        </div>
                      </div>
                      <fieldset className="m-0 border-0 p-0">
                        <legend className="p-0 text-xs font-bold text-slate-500">
                          Faixa Etária
                        </legend>
                        {FAIXAS.map(([valor, rotulo]) => (
                          <label
                            key={valor}
                            className="flex items-center gap-2 py-1 toque:min-h-[44px]"
                          >
                            <input
                              type="radio"
                              name="faixa-etaria-pacientes"
                              checked={filtrosPacientes.faixa === valor}
                              onChange={() =>
                                mudarFiltrosPacientes({ faixa: valor })
                              }
                            />
                            {rotulo}
                          </label>
                        ))}
                      </fieldset>
                    </div>
                  )}
                </div>
                {filtrosPacientes.status === "ativos" &&
                  patientCounts.inativos > 0 && (
                    <button
                      type="button"
                      className={BOTAO_SECUNDARIO}
                      onClick={() => mudarFiltrosPacientes({ status: "todos" })}
                    >
                      Incluir inativados
                    </button>
                  )}
                <select
                  aria-label="Ordenar pacientes"
                  value={filtrosPacientes.ordem}
                  onChange={(e) =>
                    mudarFiltrosPacientes({ ordem: e.target.value })
                  }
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
              <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-2.5">
                {displayedPatients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-label={`Abrir histórico de ${p.name}`}
                    className={`block w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors toque:min-h-[44px] ${
                      p.ativo === false ? "opacity-75" : ""
                    }`}
                    onClick={() => setPacienteAbertoId(p.id)}
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={`${AVATAR} h-10 w-10`}
                        style={{
                          background:
                            p.ativo === false
                              ? FUNDO_AVATAR_INATIVO
                              : FUNDO_AVATAR_ATIVO,
                        }}
                      >
                        {p.photo ? (
                          <img
                            src={p.photo}
                            alt=""
                            className="h-full w-full rounded-[50%] object-cover"
                          />
                        ) : (
                          initials(p.name)
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <b className="truncate">{p.name}</b>
                          {p.ativo === false && (
                            <span className={SELO_NEUTRO}>INATIVO</span>
                          )}
                        </span>
                        <small className="block text-slate-500">
                          {[
                            p.age != null ? `${p.age} anos` : "",
                            p.sexo,
                            plural(
                              p.atendimentos,
                              "atendimento",
                              "atendimentos",
                            ),
                            p.ultimo
                              ? `último em ${dateLabel(p.ultimo).slice(0, 5)}`
                              : "",
                            p.ativo === false ? "Cadastro inativado" : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </span>
                      <span className="shrink-0">
                        <Icone name="cr" />
                      </span>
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
  };

  const abaHistorico = () =>
    canSeeConfigAuditoria ? (
      <AuditoriaView roleUserId={pessoa.id} />
    ) : (
      <div className={caixaEntrando}>
        <div className={`${VAZIO} p-5`}>
          Você não tem permissão para consultar o histórico.
        </div>
      </div>
    );

  const corpos = {
    geral: abaGeral,
    agenda: abaAgenda,
    atend: abaAtendimentos,
    pacs: abaPacientes,
  };
  return (corpos[tab] || abaHistorico)();
}
