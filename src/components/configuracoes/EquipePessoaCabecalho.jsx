// Topo da ficha da pessoa: trilha de voltar, capa com identidade e ações, linha de contatos,
// aviso de pessoa sem perfil, cartões de números e a lista de abas.
import { AlertTriangle } from "lucide-react";
import {
  diaDoInstante,
  formatarDataCalendario,
} from "../../utils/datasClinica";
import { formatCargoLabel } from "./gestaoUsuariosUtils";
import { profileType } from "./equipePrototypeUtils";
import PrototypeIcon from "./PrototypeIcon";
import { TABS, initials, status } from "./equipePessoaDados";

// Cada peça fixa a própria fonte/entrelinha: não herda nada de ancestral da ficha.
const TEXTO_BASE = "text-sm leading-[1.45] text-app-ink";

const BOTAO_BASE =
  "inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] border px-4 text-[13px]";
const BOTAO_SECUNDARIO = `${BOTAO_BASE} leading-[1.45] border-slate-200 bg-white font-semibold text-slate-800 transition-colors hover:border-app-accent hover:text-[#007F6B]`;
const PRIMARIO_VISUAL =
  "border-app-accent bg-app-accent font-bold text-white transition hover:-translate-y-px hover:border-[#00977F] hover:bg-[#00977F] hover:shadow-[0_6px_16px_rgba(0,168,142,0.28)]";
const BOTAO_PRIMARIO = `${BOTAO_BASE} leading-[1.45] ${PRIMARIO_VISUAL}`;
// Botão "Atribuir perfil" do aviso: entrelinha 20px medida no ANTES (os demais botões têm 1.45).
const BOTAO_ATRIBUIR = `${BOTAO_BASE} leading-5 ${PRIMARIO_VISUAL}`;

const CAPA_DONO = "bg-[linear-gradient(135deg,#F59E0B_0%,#FEF3C7_100%)]";
const CAPA_MODELO = "bg-[linear-gradient(135deg,#7C3AED_0%,#EDE9FE_100%)]";
const CAPA_PADRAO = "bg-[linear-gradient(135deg,#00A88E_0%,#A7F3D0_100%)]";

const Icone = ({ name, ...resto }) => (
  <PrototypeIcon name={name} size="s" {...resto} />
);

// Nome técnico de perfil personalizado (CST_...) nunca vai para a tela.
const ehNomeTecnico = (nome) => /^CST_/i.test(String(nome || "").trim());

/**
 * Pílula do perfil: nome do perfil (ou o nome salvo na pessoa). Sem nome legível mas com perfil
 * atribuído mostra "Perfil Personalizado"; sem perfil, "Sem perfil". Coroa no Dono, escudo nos demais.
 */
export function ProfileChip({ perfil, fallback = "", temPerfil = false }) {
  const bruto = perfil?.nome || fallback;
  const nome = bruto && !ehNomeTecnico(bruto) ? bruto : "";
  const rotulo =
    nome ||
    (bruto || temPerfil || perfil ? "Perfil Personalizado" : "Sem perfil");
  const dono = profileType(perfil) === "dono";
  const modelo = !dono && perfil?.id != null && profileType(perfil) === "tpl";
  const cor = dono
    ? "bg-amber-100 text-amber-800"
    : modelo
      ? "bg-violet-100 text-violet-700"
      : "bg-teal-50 text-teal-800";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-semibold leading-[1.45] ${cor}`}
    >
      <Icone name={dono ? "crown" : "shield"} />
      {rotulo}
    </span>
  );
}

// Data de calendário (AAAA-MM-DD) ou instante: o instante vira o dia no fuso da clínica.
const diaDe = (valor, fuso) => {
  if (!valor) return "";
  const texto = String(valor);
  return /^\d{4}-\d{2}-\d{2}$/.test(texto) ? texto : diaDoInstante(texto, fuso);
};

function Migalha({ rotuloVoltar, aoVoltar, destino }) {
  return (
    <div
      data-testid="ficha-migalha"
      className="mb-3 flex flex-wrap items-center gap-1.5 text-sm leading-[1.45] text-slate-500"
    >
      <button
        type="button"
        className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-[10px] text-[12.5px] font-bold leading-[1.45] text-[#007F6B] transition-colors hover:bg-[#E6F6F2] hover:underline"
        onClick={aoVoltar}
      >
        <Icone name="cl" />
        {rotuloVoltar}
      </button>
      <span aria-hidden="true">/</span>
      <span>{destino}</span>
    </div>
  );
}

function SeloSituacao({ ativo }) {
  const cor = ativo
    ? "bg-app-accent/[0.12] text-[#007F6B] before:bg-app-accent"
    : "bg-slate-100 text-slate-500 before:bg-slate-400";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[999px] px-2.5 py-0.5 text-xs font-extrabold leading-[1.45] before:h-[7px] before:w-[7px] before:rounded-full before:content-[''] ${cor}`}
    >
      {ativo ? "Ativo" : "Desativado"}
    </span>
  );
}

function Avatar({ pessoa, nome, dono }) {
  return (
    <span
      data-testid="ficha-avatar"
      className="relative -mt-[30px] grid h-[76px] w-[76px] shrink-0 place-items-center rounded-[50%] border-4 border-white bg-app-accent text-[30px] font-bold uppercase leading-[1.45] text-white md:-mt-10 md:h-24 md:w-24"
    >
      {pessoa.fotoUrl ? (
        <img
          src={pessoa.fotoUrl}
          alt=""
          className="h-full w-full rounded-[50%] object-cover"
        />
      ) : (
        initials(nome)
      )}
      {dono && (
        <span
          data-testid="ficha-coroa"
          title="Dono da clínica"
          className="absolute -bottom-[3px] -right-[3px] grid h-4 w-4 place-items-center rounded-full border-2 border-white bg-amber-100 text-[#D4900A]"
        >
          <Icone name="crown" />
        </span>
      )}
    </span>
  );
}

function AvisoSemPerfil({ first, podeAtribuir, aoAtribuir }) {
  return (
    <div
      role="status"
      className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <b>{first} está sem perfil de acesso.</b> Sem perfil, a pessoa não
        consegue entrar em nenhuma área do sistema.
      </span>
      {podeAtribuir && (
        <button
          type="button"
          className={`${BOTAO_ATRIBUIR} shrink-0`}
          onClick={aoAtribuir}
        >
          Atribuir perfil
        </button>
      )}
    </div>
  );
}

function CartoesNumeros({ entradaClasse, agendaComAviso, cartoes }) {
  return (
    <div
      className={`mb-3.5 grid grid-cols-2 gap-3 xl:grid-cols-4 ${TEXTO_BASE} ${entradaClasse}`.trim()}
    >
      {cartoes.map(({ rotulo, valor, nota }) => (
        <div
          key={rotulo}
          className="rounded-[14px] border border-slate-200 bg-white px-3.5 py-3"
        >
          <span className="block text-xs font-bold uppercase leading-[1.45] tracking-[0.03em] text-slate-500">
            {rotulo}
          </span>
          <b className="mt-1 block text-2xl font-bold leading-[1.45] tracking-[-0.01em]">
            {agendaComAviso ? "—" : valor}
          </b>
          {nota && !agendaComAviso && (
            <small className="text-[11.2px] leading-[1.45]">{nota}</small>
          )}
        </div>
      ))}
    </div>
  );
}

function ListaAbas({ abaAtual, aoEscolher }) {
  return (
    <div
      role="tablist"
      aria-label="Informações da pessoa"
      className={`mb-4 flex overflow-auto border-b border-slate-200 ${TEXTO_BASE}`}
    >
      {TABS.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`pessoa-tab-${id}`}
          aria-selected={abaAtual === id}
          aria-controls="pessoa-painel"
          className={`shrink-0 whitespace-nowrap border-b-[3px] px-3.5 py-3 text-sm font-semibold leading-[1.45] transition-colors ${
            abaAtual === id
              ? "border-app-accent text-[#007F6B]"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
          onClick={() => aoEscolher(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default function EquipePessoaCabecalho({
  pessoa,
  nome,
  first,
  owner,
  perfil,
  isSelf,
  fuso,
  hideBreadcrumb,
  backLabel,
  onBack,
  canManageUsers,
  canDeleteUsers,
  canSeeAgenda,
  attends,
  verComoBtn,
  entrada,
  tab,
  irParaAba,
  onAbrirCadastro,
  onNavigateAgenda,
  onAbrirInativar,
  setShowAtribuirPerfil,
  agendaComAviso,
  today,
  upcoming,
  monthDone,
}) {
  const ativo = pessoa.ativo !== false;
  const dono = owner || profileType(perfil) === "dono";
  const modelo = !dono && perfil?.id != null && profileType(perfil) === "tpl";
  const telefone = String(pessoa.telefone || "").trim();
  const digitos = telefone.replace(/\D/g, "");
  const desde = formatarDataCalendario(diaDe(pessoa.criadoEm, fuso), "curta");
  const aniversario = formatarDataCalendario(
    diaDe(pessoa.dataNascimento, fuso),
    "diaMes",
  );
  const corCapa = dono ? CAPA_DONO : modelo ? CAPA_MODELO : CAPA_PADRAO;

  const contatos = [
    ["mail", pessoa.email || "sem e-mail"],
    ["phone", telefone || "sem telefone"],
    [
      "cal",
      desde ? `Na equipe desde ${desde}` : "Na equipe desde data não informada",
    ],
  ];
  if (aniversario) contatos.push(["cal", `Aniversário ${aniversario}`]);

  const semPerfil = !isSelf && !pessoa.perfilAcessoId;

  const cartoes = () => {
    const feitosHoje = today.filter((a) => status(a) === "REALIZADO").length;
    return [
      { rotulo: "Atendimentos neste mês", valor: monthDone.length },
      {
        rotulo: "Pacientes atendidos",
        valor: new Set(monthDone.map((a) => a.pacienteId)).size,
      },
      {
        rotulo: "Hoje",
        valor: today.length,
        nota: `${feitosHoje} já atendidos`,
      },
      { rotulo: "Próximos 7 dias", valor: upcoming.length },
    ];
  };

  return (
    <>
      {!hideBreadcrumb && (
        <Migalha
          rotuloVoltar={backLabel}
          aoVoltar={onBack}
          destino={isSelf ? "Meu Perfil" : nome}
        />
      )}
      <section
        data-testid="ficha-hero"
        className={`mb-3.5 rounded-[18px] border border-slate-200 bg-white ${TEXTO_BASE} ${entrada("agenda-delay-100")}`.trim()}
      >
        <div className={`h-[72px] rounded-t-[17px] ${corCapa}`} />
        <div className="flex flex-wrap items-end gap-4 px-5 pb-[18px]">
          <Avatar pessoa={pessoa} nome={nome} dono={dono} />
          <div className="min-w-0 flex-1 basis-[220px]">
            <h2
              data-testid="ficha-nome"
              className="text-xl font-bold leading-[1.2] md:text-2xl md:leading-[1.2]"
            >
              {nome}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-slate-500">
              <span>
                {formatCargoLabel(pessoa.roleName) || "Sem cargo atribuído"}
              </span>
              <span aria-hidden="true">·</span>
              <ProfileChip
                perfil={perfil}
                fallback={pessoa.perfilAcessoNome}
                temPerfil={Boolean(pessoa.perfilAcessoId)}
              />
              <SeloSituacao ativo={ativo} />
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 md:ml-auto md:w-auto [&>*]:grow">
            {(isSelf || canManageUsers) && (
              <button
                type="button"
                className={BOTAO_SECUNDARIO}
                aria-label="Abrir cadastro do usuário"
                onClick={onAbrirCadastro}
              >
                <Icone name="pen" />
                Cadastro
              </button>
            )}
            {digitos && (
              <a
                className={BOTAO_SECUNDARIO}
                href={`https://wa.me/${digitos}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icone name="wa" />
                WhatsApp
              </a>
            )}
            {verComoBtn("Ver como")}
            {attends && canSeeAgenda && (
              <button
                type="button"
                className={BOTAO_PRIMARIO}
                onClick={() => onNavigateAgenda?.(pessoa)}
              >
                <Icone name="cal" />
                Agendar com {first}
              </button>
            )}
            {canDeleteUsers && !owner && ativo && (
              <button
                type="button"
                className="relative grid h-[38px] w-[38px] place-items-center rounded-[10px] bg-rose-600 text-white transition-colors hover:bg-rose-700"
                aria-label="Inativar colaborador"
                title="Inativar colaborador"
                onClick={onAbrirInativar}
              >
                <Icone name="trash" />
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-2 border-t border-slate-200 px-5 py-3 text-slate-800 md:flex-row md:flex-wrap md:gap-x-5">
          {contatos.map(([icone, texto], i) => (
            <span
              key={i}
              className="flex min-w-0 items-center gap-1.5 [overflow-wrap:anywhere]"
            >
              <Icone name={icone} className="shrink-0" />
              {texto}
            </span>
          ))}
        </div>
      </section>
      {semPerfil && (
        <AvisoSemPerfil
          first={first}
          podeAtribuir={canManageUsers && !owner}
          aoAtribuir={() => setShowAtribuirPerfil(true)}
        />
      )}
      {attends && (
        <CartoesNumeros
          entradaClasse={entrada("agenda-delay-200")}
          agendaComAviso={agendaComAviso}
          cartoes={cartoes()}
        />
      )}
      <ListaAbas abaAtual={tab} aoEscolher={irParaAba} />
    </>
  );
}
