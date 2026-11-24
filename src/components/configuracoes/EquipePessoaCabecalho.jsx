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

const I = ({ name, ...resto }) => (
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
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-semibold ${cor}`}
    >
      <I name={dono ? "crown" : "shield"} />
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
  const cargo = formatCargoLabel(pessoa.roleName) || "Sem cargo atribuído";
  const dono = owner || profileType(perfil) === "dono";
  const modelo = !dono && perfil?.id != null && profileType(perfil) === "tpl";
  const telefone = String(pessoa.telefone || "").trim();
  const digitos = telefone.replace(/\D/g, "");
  const desde = formatarDataCalendario(diaDe(pessoa.criadoEm, fuso), "curta");
  const aniversario = formatarDataCalendario(
    diaDe(pessoa.dataNascimento, fuso),
    "diaMes",
  );
  const feitosHoje = today.filter((a) => status(a) === "REALIZADO").length;

  const avisoSemPerfil =
    !isSelf && !pessoa.perfilAcessoId ? (
      <div
        role="status"
        className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
      >
        <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <b>{first} está sem perfil de acesso.</b> Sem perfil, a pessoa não
          consegue entrar em nenhuma área do sistema.
        </span>
        {canManageUsers && !owner && (
          <button
            type="button"
            className="btn-p shrink-0 toque:min-h-[44px]"
            onClick={() => setShowAtribuirPerfil(true)}
          >
            Atribuir perfil
          </button>
        )}
      </div>
    ) : null;

  return (
    <>
      {!hideBreadcrumb && (
        <div className="crumb">
          <button type="button" className="btn-g" onClick={onBack}>
            <I name="cl" />
            {backLabel}
          </button>
          <span aria-hidden="true">/</span>
          <span>{isSelf ? "Meu Perfil" : nome}</span>
        </div>
      )}
      <section className={`hero ${entrada("agenda-delay-100")}`.trim()}>
        <div className={`cov${dono ? " dono" : modelo ? " modelo" : ""}`} />
        <div className="bd">
          <span className="av">
            {pessoa.fotoUrl ? (
              <img src={pessoa.fotoUrl} alt="" />
            ) : (
              initials(nome)
            )}
            {dono && (
              <span className="crown" title="Dono da clínica">
                <I name="crown" />
              </span>
            )}
          </span>
          <div className="id">
            <h2 className="nm">{nome}</h2>
            <div className="ln">
              <span>{cargo}</span>
              <span aria-hidden="true">·</span>
              <ProfileChip
                perfil={perfil}
                fallback={pessoa.perfilAcessoNome}
                temPerfil={Boolean(pessoa.perfilAcessoId)}
              />
              <span className={`st${ativo ? " on" : ""}`}>
                {ativo ? "Ativo" : "Desativado"}
              </span>
            </div>
          </div>
          <div className="ac">
            {(isSelf || canManageUsers) && (
              <button
                type="button"
                className="btn-s toque:min-h-[44px]"
                aria-label="Abrir cadastro do usuário"
                onClick={onAbrirCadastro}
              >
                <I name="pen" />
                Cadastro
              </button>
            )}
            {digitos && (
              <a
                className="btn-s toque:min-h-[44px]"
                href={`https://wa.me/${digitos}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <I name="wa" />
                WhatsApp
              </a>
            )}
            {verComoBtn("Ver como")}
            {attends && canSeeAgenda && (
              <button
                type="button"
                className="btn-p toque:min-h-[44px]"
                onClick={() => onNavigateAgenda?.(pessoa)}
              >
                <I name="cal" />
                Agendar com {first}
              </button>
            )}
            {canDeleteUsers && !owner && ativo && (
              <button
                type="button"
                className="btn-inativar-hero"
                aria-label="Inativar colaborador"
                title="Inativar colaborador"
                onClick={onAbrirInativar}
              >
                <I name="trash" />
              </button>
            )}
          </div>
        </div>
        <div className="ct">
          <span>
            <I name="mail" />
            {pessoa.email || "sem e-mail"}
          </span>
          <span>
            <I name="phone" />
            {telefone || "sem telefone"}
          </span>
          <span>
            <I name="cal" />
            {desde
              ? `Na equipe desde ${desde}`
              : "Na equipe desde data não informada"}
          </span>
          {aniversario && (
            <span>
              <I name="cal" />
              Aniversário {aniversario}
            </span>
          )}
        </div>
      </section>
      {avisoSemPerfil}
      {attends && (
        <div className={`pk ${entrada("agenda-delay-200")}`.trim()}>
          {[
            ["Atendimentos neste mês", monthDone.length, ""],
            [
              "Pacientes atendidos",
              new Set(monthDone.map((a) => a.pacienteId)).size,
              "",
            ],
            ["Hoje", today.length, `${feitosHoje} já atendidos`],
            ["Próximos 7 dias", upcoming.length, ""],
          ].map(([rotulo, valor, nota]) => (
            <div key={rotulo}>
              <span>{rotulo}</span>
              <b>{agendaComAviso ? "—" : valor}</b>
              {nota && !agendaComAviso && <small>{nota}</small>}
            </div>
          ))}
        </div>
      )}
      <div className="ptabs" role="tablist" aria-label="Informações da pessoa">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`pessoa-tab-${id}`}
            aria-selected={tab === id}
            aria-controls="pessoa-painel"
            className={tab === id ? "on" : ""}
            onClick={() => irParaAba(id)}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
