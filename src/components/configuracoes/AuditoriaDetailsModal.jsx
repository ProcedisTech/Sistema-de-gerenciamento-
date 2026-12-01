import { useEffect, useRef } from "react";
import { useFusoClinica } from "../hooks/useFusoClinica";
import { PrototypeIcon } from "./PrototypeIcon";
import {
  auditReportClinic,
  formatarEntidade,
  formatData,
  rotuloDaAcao,
} from "./AuditoriaUtils";

const SELETOR_TABULAVEL =
  'button, input, select, textarea, a[href], [tabindex="0"]';
const NAO_REGISTRADO = "Não registrado";

// Rótulo -> chaves (camelCase e snake_case) que usam esse rótulo.
const CHAVES_POR_ROTULO = {
  Nome: ["nome"],
  "Nome Completo": ["nomeCompleto", "nome_completo"],
  CPF: ["cpf"],
  "E-mail": ["email"],
  Telefone: ["telefone"],
  Celular: ["celular"],
  "Data de Nascimento": ["dataNascimento", "data_nascimento"],
  "Estado Civil": ["estadoCivil", "estadoCivilId", "estado_civil_id"],
  Profissão: ["profissao", "profissaoId", "profissao_id"],
  Cargo: ["role", "roleId", "role_id"],
  "Perfil de Acesso": ["perfilAcesso", "perfilAcessoId", "perfil_acesso_id"],
  Especialidades: ["especialidades"],
  Status: ["ativo"],
  CEP: ["cep"],
  "Endereço / Logradouro": ["logradouro"],
  Rua: ["enderecoRua"],
  Número: ["numero", "enderecoNumero"],
  Complemento: ["complemento"],
  Bairro: ["bairro", "enderecoBairro"],
  Cidade: ["cidade", "enderecoCidade"],
  "UF / Estado": ["uf", "enderecoEstado"],
  Observações: ["observacoes"],
  Observação: ["observacao"],
  "Horário de Início": ["horaInicio"],
  "Horário de Término": ["horaFim"],
  "Data do Agendamento": ["dataAgendamento"],
  Descrição: ["descricao"],
  Título: ["titulo"],
  "Preço / Valor": ["preco"],
  Valor: ["valor"],
};

const ROTULO_POR_CHAVE = new Map(
  Object.entries(CHAVES_POR_ROTULO).flatMap(([rotulo, chaves]) =>
    chaves.map((chave) => [chave, rotulo]),
  ),
);

function nomeLegivel(chave) {
  const conhecido = ROTULO_POR_CHAVE.get(chave);
  if (conhecido) return conhecido;
  const palavras = String(chave)
    .replace(/_/g, " ")
    .replace(/([A-Z])/g, " $1")
    .replace(/^\s+|\s+$/g, "");
  return palavras.charAt(0).toUpperCase() + palavras.slice(1);
}

function textoDoValor(valor) {
  if (valor === null || valor === undefined || valor === "")
    return "Não informado";
  if (typeof valor === "boolean")
    return valor ? "Sim (Ativo)" : "Não (Inativo)";
  return typeof valor === "object"
    ? JSON.stringify(valor, null, 2)
    : String(valor);
}

const estruturado = (v) => typeof v === "object" && v !== null;

// Texto que é JSON de objeto/lista vira estrutura; qualquer outra coisa fica como veio.
function desserializar(bruto) {
  if (typeof bruto !== "string") return bruto;
  try {
    const lido = JSON.parse(bruto);
    return estruturado(lido) ? lido : bruto;
  } catch {
    return bruto;
  }
}

const ALTERNATIVAS_SETA = "(?:->|[\\u2190-\\u21FF\\u2790-\\u27BF])";
const PADRAO_COM_SETA = new RegExp(
  `([^(),;]+?)\\s*\\(\\s*'([^']*)'\\s*${ALTERNATIVAS_SETA}\\s*'([^']*)'\\s*\\)`,
  "g",
);
const PADRAO_ALTERADO_DE =
  /([^(),;]+?)\s+alterad[oa]\s+de\s+'([^']*)'\s+para\s+'([^']*)'/gi;

// Descrições antigas trazem a diferença em texto: "Campo ('a' ➔ 'b')" ou "Campo alterado de 'a' para 'b'".
function extrairDiferencas(texto) {
  if (!texto) return [];
  const comSeta = [...texto.matchAll(PADRAO_COM_SETA)].map(
    ([, campo, antes, depois]) => ({
      campo: campo
        .split(/Alterado:/i)
        .pop()
        .trim(),
      antes,
      depois,
    }),
  );
  if (comSeta.length) return comSeta;
  return [...texto.matchAll(PADRAO_ALTERADO_DE)].map(
    ([, campo, antes, depois]) => ({ campo: campo.trim(), antes, depois }),
  );
}
const CORTES_DA_DESCRICAO = [
  " — Alterado:",
  " - Alterado:",
  " (Nome alterado de ",
];

function semTrechoDeAlteracao(texto) {
  if (!texto) return "";
  // O primeiro marcador da lista que existir ganha, não o mais à esquerda.
  const corte = CORTES_DA_DESCRICAO.map((c) => texto.indexOf(c)).find(
    (p) => p >= 0,
  );
  return (corte === undefined ? texto : texto.slice(0, corte)).trim();
}

// Campos que mudaram entre dois objetos, na ordem: chaves de "antes" e depois as novas de "depois".
function camposQueMudaram(antes, depois) {
  const chaves = new Set([...Object.keys(antes), ...Object.keys(depois)]);
  const mudados = [];
  for (const k of chaves) {
    if (JSON.stringify(antes[k]) !== JSON.stringify(depois[k])) {
      mudados.push({ campo: nomeLegivel(k), antes: antes[k], depois: depois[k] });
    }
  }
  return mudados;
}

function levantarAlteracoes(registro, textoDescricao) {
  const antes = desserializar(registro.dadosAntigos);
  const depois = desserializar(registro.dadosNovos);
  const mudados =
    estruturado(antes) && estruturado(depois) ? camposQueMudaram(antes, depois) : [];
  return {
    campos: mudados.length > 0 ? mudados : extrairDiferencas(textoDescricao),
    antes,
    depois,
  };
}

const marcadoSuspeito = (r) => (r.suspeito ?? r.isSuspeito) === true;
const motivoSuspeita = (r) => r.motivoSuspeita || r.motivo;
const moduloDe = (r) =>
  r.permissaoModulo || (r.entidade ? formatarEntidade(r.entidade) : "");

// Foco preso no diálogo, Escape, rolagem do fundo travada e foco devolvido ao gatilho ao fechar.
function useArmadilhaDeFoco(refDialogo, ativa, aoFechar) {
  const fecharRef = useRef(aoFechar);
  useEffect(() => {
    fecharRef.current = aoFechar;
  });

  useEffect(function prenderFocoNoDialogo() {
    if (!ativa) return undefined;
    const gatilho = document.activeElement;
    const rolagemOriginal = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    refDialogo.current?.focus();

    function tratarTecla(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        fecharRef.current?.();
        return;
      }
      if (e.key !== "Tab") return;
      const dialogo = refDialogo.current;
      if (!dialogo) return;
      const tabulaveis = Array.from(
        dialogo.querySelectorAll(SELETOR_TABULAVEL),
      ).filter((el) => !el.disabled);
      if (tabulaveis.length === 0) {
        e.preventDefault();
        return;
      }
      const inicio = tabulaveis[0];
      const fim = tabulaveis[tabulaveis.length - 1];
      const emFoco = document.activeElement;
      const naBorda = e.shiftKey ? inicio : fim;
      if (emFoco === naBorda || emFoco === dialogo) {
        e.preventDefault();
        (e.shiftKey ? fim : inicio).focus();
      }
    }

    document.addEventListener("keydown", tratarTecla);
    return function soltarFoco() {
      document.removeEventListener("keydown", tratarTecla);
      document.body.style.overflow = rolagemOriginal;
      gatilho?.focus?.();
    };
  }, [ativa, refDialogo]);
}

const BOTAO_BASE =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border px-3.5 text-[13px] leading-[19.5px] transition duration-150 disabled:cursor-default disabled:opacity-40";
const BOTAO_PRIMARIO = `${BOTAO_BASE} border-app-accent bg-app-accent font-bold text-white`;
const BOTAO_SECUNDARIO = `${BOTAO_BASE} border-slate-200 bg-white font-semibold text-slate-800 hover:border-app-accent hover:text-[#007f6b] focus-visible:border-app-accent focus-visible:text-[#007f6b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent`;
const BOTAO_FECHAR =
  "ml-auto flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-slate-200 bg-white text-slate-800";

const CAIXA_DIALOGO =
  "block max-h-[90vh] w-full text-sm leading-[21px] max-w-[520px] overflow-y-auto rounded-[18px] border border-slate-200 bg-white px-3.5 py-[18px] shadow-[0_20px_60px_rgba(15,23,42,0.2)] focus:outline-none md:p-6";
const CABECALHO = "mb-[22px] flex items-start gap-3";
const RODAPE =
  "mt-[22px] flex items-center justify-end gap-2 border-t border-slate-200 pt-[18px]";

const CAIXA_RELATORIO =
  "flex max-h-full w-full max-w-[520px] flex-col text-sm leading-[21px] overflow-hidden rounded-[18px] border border-slate-200 bg-white shadow-[0_20px_60px_rgba(15,23,42,0.2)] focus:outline-none";
const CABECALHO_RELATORIO =
  "flex shrink-0 items-center gap-3 border-b border-slate-200 p-4 md:px-6 md:py-5";
const RODAPE_RELATORIO =
  "flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-4 py-3 md:px-6 md:py-4";
const TEXTO_SUAVE = "text-xs leading-[18px] text-slate-500";
const TAG_ESTADO =
  "inline-block rounded-md border px-[7px] py-[3px] text-[10px] font-semibold leading-4";
const TD_RELATORIO =
  "block border-b border-slate-100 p-3 text-xs leading-[19.2px] before:mb-2 before:block before:text-[10px] before:font-bold before:uppercase before:leading-4 before:tracking-[0.06em] before:text-slate-500 before:content-[attr(data-label)] last:border-b-0 md:table-cell md:align-top md:border-slate-200 md:px-3.5 md:py-4 md:before:hidden md:last:border-b";

const BLOCO =
  "rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13px] leading-[19.5px] text-app-ink";
const GRUPO = "grid grid-cols-1 gap-3";
const PARAGRAFO = "my-[13px]";

function Rotulo({ children }) {
  return (
    <span className="mb-1 block text-[11px] font-semibold leading-[16.5px] text-slate-500">
      {children}
    </span>
  );
}

function Bloco({ rotulo, className = "", children }) {
  return (
    <div className={`${BLOCO} ${className}`.trim()}>
      <Rotulo>{rotulo}</Rotulo>
      {children}
    </div>
  );
}

function ParAntesDepois({ antes, depois }) {
  const lados = [
    ["border-rose-100 bg-rose-50", "Antes", antes],
    ["border-[#ccfbef] bg-emerald-50", "Depois", depois],
  ];
  return (
    <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
      {lados.map(([classe, titulo, valor]) => (
        <div key={titulo} className={`rounded-[10px] border p-3 ${classe}`}>
          <Rotulo>{titulo}</Rotulo>
          <span className="block">{textoDoValor(valor)}</span>
        </div>
      ))}
    </div>
  );
}

function BotaoX({ rotulo, onClose }) {
  return (
    <button
      type="button"
      className={BOTAO_FECHAR}
      aria-label={rotulo}
      onClick={onClose}
    >
      <PrototypeIcon name="x" />
    </button>
  );
}

function FaixaSuspeita({ registro }) {
  return (
    <div className="mb-3.5 rounded-[10px] border border-red-200 bg-red-50 p-3 text-[13px] leading-[19.5px] text-red-800">
      <strong className="mb-1 flex items-center gap-1.5 font-bold">
        <PrototypeIcon name="info" size="s" /> Ação suspeita · conferir
      </strong>
      <p className={PARAGRAFO}>
        {motivoSuspeita(registro) || "Registro sinalizado para conferência."}
      </p>
      <p className={PARAGRAFO}>
        Esta sinalização não confirma uma irregularidade.
      </p>
    </div>
  );
}

function AlteracoesDetalhadas({ campos }) {
  return (
    <Bloco rotulo="Alterações detalhadas">
      <p className={`${PARAGRAFO} text-slate-500`}>
        {campos.length} campos alterados
      </p>
      {campos.map((c) => (
        <div
          key={c.campo}
          className="mt-2.5 rounded-[10px] border border-slate-200 bg-white p-3"
        >
          <strong>{c.campo}</strong>
          <ParAntesDepois antes={c.antes} depois={c.depois} />
        </div>
      ))}
    </Bloco>
  );
}

function PainelDetalhe({ registro, fuso, dialogRef, onClose }) {
  const textoOriginal = registro.descricao || registro.permissaoDescricao || "";
  const resumo = semTrechoDeAlteracao(textoOriginal);
  const { campos, antes, depois } = levantarAlteracoes(registro, textoOriginal);
  const temBruto = Boolean(registro.dadosAntigos || registro.dadosNovos);
  const modulo = moduloDe(registro) || NAO_REGISTRADO;
  const afetado =
    registro.entidadeNome ||
    registro.itemNome ||
    (registro.entidade ? formatarEntidade(registro.entidade) : "") ||
    NAO_REGISTRADO;

  return (
    <div
      ref={dialogRef}
      className={CAIXA_DIALOGO}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auditoria-detail-title"
      tabIndex={-1}
    >
      <div className={CABECALHO}>
        <div>
          <h2
            id="auditoria-detail-title"
            className="text-xl font-bold leading-[30px] tracking-[-0.01em] text-app-ink md:text-[22px] md:leading-[33px]"
          >
            Detalhes do registro
          </h2>
          <p
            className={`${PARAGRAFO} text-[13px] leading-[19.5px] text-slate-500`}
          >
            {rotuloDaAcao(registro.acao)}
          </p>
        </div>
        <BotaoX rotulo="Fechar" onClose={onClose} />
      </div>

      {marcadoSuspeito(registro) && <FaixaSuspeita registro={registro} />}

      <div className={GRUPO}>
        <Bloco rotulo="Cargo e perfil no momento da ação">
          <span>
            {registro.papel || NAO_REGISTRADO} ·{" "}
            {registro.perfilAcessoNome || NAO_REGISTRADO}
          </span>
        </Bloco>
        <Bloco rotulo="Módulo">
          <span>{modulo}</span>
        </Bloco>
        <Bloco rotulo="Origem da ação">
          <p className={PARAGRAFO}>
            IP: <span>{registro.ipOrigem || NAO_REGISTRADO}</span>
          </p>
          <p className={PARAGRAFO}>
            Dispositivo / navegador:{" "}
            <span>{registro.userAgent || NAO_REGISTRADO}</span>
          </p>
        </Bloco>
      </div>

      <div className={`${GRUPO} my-3.5`}>
        <Bloco rotulo="Permissão exercida">
          <strong>{registro.permissaoNome || "Ação interna do sistema"}</strong>
          {registro.permissaoCodigo && (
            <div>
              <code>{registro.permissaoCodigo}</code>
            </div>
          )}
        </Bloco>
      </div>

      <div className={GRUPO}>
        <Bloco rotulo="Responsável">
          <strong>{registro.nomeUsuario || NAO_REGISTRADO}</strong>
        </Bloco>
        <Bloco rotulo="Data e hora">
          <span>{formatData(registro.criadoEm, fuso)}</span>
        </Bloco>
        <Bloco rotulo="Pessoa ou item afetado">
          <strong>{afetado}</strong>
          {resumo && <p className={PARAGRAFO}>{resumo}</p>}
        </Bloco>

        {campos.length > 0 && <AlteracoesDetalhadas campos={campos} />}

        {campos.length === 0 && temBruto && (
          <div className={BLOCO}>
            <ParAntesDepois antes={antes} depois={depois} />
          </div>
        )}
      </div>

      <div className={RODAPE}>
        <button
          type="button"
          className={`${BOTAO_PRIMARIO} w-full md:w-auto`}
          aria-label="Fechar detalhes"
          onClick={onClose}
        >
          Fechar detalhes
        </button>
      </div>
    </div>
  );
}

function LinhaDoRelatorio({ r, fuso }) {
  const suspeito = marcadoSuspeito(r);
  const nome = "block text-xs font-bold leading-[19.2px]";
  const apoio = "block text-[11px] leading-[17.6px] text-slate-500";
  return (
    <tr className="mb-3.5 block overflow-hidden rounded-[10px] border border-slate-200 md:mb-0 md:table-row md:overflow-visible md:rounded-none md:border-0">
      <td data-label="Data e responsável" className={TD_RELATORIO}>
        <span className={`${apoio} mb-2`}>{formatData(r.criadoEm, fuso)}</span>
        <strong className={nome}>{r.nomeUsuario || NAO_REGISTRADO}</strong>
        <span className={apoio}>
          {r.perfilAcessoNome || r.papel || "Perfil não registrado"}
        </span>
      </td>
      <td data-label="Ação realizada" className={TD_RELATORIO}>
        <strong className={nome}>{rotuloDaAcao(r.acao)}</strong>
        <span className="mt-1.5 inline-block rounded-[5px] bg-app-nav-active px-1.5 py-0.5 text-[10px] font-semibold leading-4 text-[#007f6b]">
          {moduloDe(r) || "Módulo não registrado"}
        </span>
        {r.descricao && (
          <p className="mt-2 text-xs leading-[20.4px] text-slate-600">
            {r.descricao}
          </p>
        )}
      </td>
      <td data-label="Origem e sinalização" className={TD_RELATORIO}>
        <span
          className={`${TAG_ESTADO} ${
            suspeito
              ? "border-red-200 bg-rose-50 text-red-800"
              : "border-slate-200 bg-slate-50 text-slate-500"
          }`}
        >
          {suspeito ? "Ação suspeita" : "Sem sinalização"}
        </span>
        {suspeito && (
          <p className="mt-1.5 text-xs leading-[19.2px] text-app-ink">
            {motivoSuspeita(r) || "Conferir registro"}
          </p>
        )}
        <p className="mt-2.5 text-[11px] leading-[17.6px] text-app-ink">
          <b>IP</b> {r.ipOrigem || NAO_REGISTRADO}
        </p>
        <p className="my-[11px] text-[11px] leading-[17.6px] text-slate-500">
          {r.userAgent || "Dispositivo não registrado"}
        </p>
      </td>
    </tr>
  );
}

function FolhaRelatorio({ relatorio, fuso, dialogRef, onClose }) {
  const { clinica, rows, suspeitas, ordem, exportar, exportando, limite } =
    relatorio;
  const { nome, cnpj } = auditReportClinic(clinica);
  const colunas = [
    ["Data e responsável", "md:w-[24%]"],
    ["Ação realizada", "md:w-[43%]"],
    ["Origem e sinalização", "md:w-[33%]"],
  ];

  return (
    <div
      ref={dialogRef}
      className={CAIXA_RELATORIO}
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-report-title"
      tabIndex={-1}
    >
      <div className={CABECALHO_RELATORIO}>
        <span className="hidden size-11 shrink-0 md:flex items-center justify-center rounded-xl bg-app-nav-active text-[#007f6b]">
          <PrototypeIcon name="file" size="l" />
        </span>
        <div>
          <h2
            id="audit-report-title"
            className="text-lg font-bold leading-[27px] tracking-[-0.01em] text-app-ink md:text-[22px] md:leading-[33px]"
          >
            Relatório de auditoria
          </h2>
          <p className="my-3 text-xs leading-[18px] text-slate-500 md:my-[13px] md:text-[13px] md:leading-[19.5px]">
            Confira os registros selecionados antes de salvar o PDF.
          </p>
        </div>
        <BotaoX rotulo="Fechar relatório" onClose={onClose} />
      </div>

      <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-3 md:p-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.04)] md:p-7">
          <div className="flex items-center justify-between gap-5 border-b-2 border-app-accent pb-5">
            <div>
              <span className="text-[10px] font-bold leading-[15px] tracking-[1px] text-[#007f6b]">
                HISTÓRICO / AUDITORIA
              </span>
              <h3 className="mt-2 text-lg font-bold leading-[27px] text-app-ink md:text-[22px] md:leading-[33px]">
                Registro de atividades
              </h3>
              <strong className="mt-2.5 block font-bold">{nome}</strong>
              <span className={`${TEXTO_SUAVE} mt-[3px] block`}>
                CNPJ: {cnpj}
              </span>
              <p className={`${TEXTO_SUAVE} my-3`}>
                Registros que correspondem aos filtros atuais.
              </p>
            </div>
            <div className={`${TEXTO_SUAVE} flex flex-col items-end`}>
              <strong className="text-2xl font-bold leading-9 md:text-[30px] md:leading-[45px] text-app-ink">
                {rows.length}
              </strong>
              <span>registros</span>
            </div>
          </div>

          <div
            className={`${TEXTO_SUAVE} my-[18px] flex flex-wrap gap-x-5 gap-y-2.5`}
          >
            <span className="flex items-center gap-1.5">
              <PrototypeIcon name="shield" size="s" />{" "}
              {suspeitas ? "Apenas ações suspeitas" : "Todas as sinalizações"}
            </span>
            <span className="flex items-center gap-1.5">
              <PrototypeIcon name="hist" size="s" />{" "}
              {ordem === "asc"
                ? "Mais antigas primeiro"
                : "Mais recentes primeiro"}
            </span>
          </div>
          {limite && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#ccfbef] bg-[#f0fdf9] px-3.5 py-3 text-[13px] leading-[19.5px] text-teal-800">
              {limite}
            </div>
          )}
          <table className="block w-full text-xs leading-[18px] md:table md:table-fixed">
            <thead className="hidden md:table-header-group">
              <tr>
                {colunas.map(([titulo, largura]) => (
                  <th
                    key={titulo}
                    className={`${largura} bg-slate-50 px-3.5 py-3 text-left text-[10px] font-bold uppercase leading-[15px] tracking-[0.06em] text-slate-500`}
                  >
                    {titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="block md:table-row-group">
              {rows.map((r) => (
                <LinhaDoRelatorio key={r.id} r={r} fuso={fuso} />
              ))}
            </tbody>
          </table>
          <p className="mt-5 text-[11px] leading-[16.5px] text-slate-500">
            Sinalizações de ações suspeitas indicam necessidade de conferência e
            não confirmam uma irregularidade.
          </p>
        </div>
      </div>
      <div className={RODAPE_RELATORIO}>
        <span className="w-full text-[11px] leading-[16.5px] text-slate-500 md:mr-auto md:w-auto md:text-xs md:leading-[18px]">
          O PDF incluirá todos os {rows.length} registros selecionados.
        </span>
        <button type="button" className={BOTAO_SECUNDARIO} onClick={onClose}>
          Fechar
        </button>
        <button
          type="button"
          className={`${BOTAO_PRIMARIO} flex-1 md:flex-none`}
          onClick={exportar}
          disabled={exportando}
        >
          {exportando ? "Gerando PDF…" : "Imprimir / Salvar PDF"}
        </button>
      </div>
    </div>
  );
}

const FUNDO_DO_MODAL =
  "fixed inset-0 z-[200] flex justify-center overflow-auto bg-app-ink/45 backdrop-blur-[2px]";
const POSICAO_DETALHE = "items-start px-2.5 py-4 md:px-6 md:pb-6 md:pt-20";
const POSICAO_RELATORIO = "audit-report-overlay items-center p-2.5 md:p-7";

export function AuditoriaDetailsModal({ registro, relatorio, onClose }) {
  const { fuso } = useFusoClinica();
  const dialogRef = useRef(null);
  const emRelatorio = Boolean(relatorio);
  const visivel = emRelatorio || Boolean(registro);

  useArmadilhaDeFoco(dialogRef, visivel, onClose);

  const props = { fuso, dialogRef, onClose };
  return !visivel ? null : (
    <div
      data-testid="auditoria-overlay"
      className={`${FUNDO_DO_MODAL} ${emRelatorio ? POSICAO_RELATORIO : POSICAO_DETALHE}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      {emRelatorio ? (
        <FolhaRelatorio relatorio={relatorio} {...props} />
      ) : (
        <PainelDetalhe registro={registro} {...props} />
      )}
    </div>
  );
}
