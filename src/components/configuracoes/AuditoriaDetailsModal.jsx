import { useEffect, useRef } from "react";
import { useFusoClinica } from "../hooks/useFusoClinica";
import { PrototypeIcon } from "./PrototypeIcon";
import {
  auditReportClinic,
  formatarEntidade,
  formatData,
  rotuloDaAcao,
} from "./AuditoriaUtils";
import "./equipePrototypeBase.css";
import "./auditoria.css";

const FOCAVEIS = 'button, input, select, textarea, a[href], [tabindex="0"]';

const ROTULOS_CAMPO = {
  nome: "Nome",
  nomeCompleto: "Nome Completo",
  nome_completo: "Nome Completo",
  cpf: "CPF",
  email: "E-mail",
  telefone: "Telefone",
  celular: "Celular",
  dataNascimento: "Data de Nascimento",
  data_nascimento: "Data de Nascimento",
  estadoCivil: "Estado Civil",
  estadoCivilId: "Estado Civil",
  estado_civil_id: "Estado Civil",
  profissao: "Profissão",
  profissaoId: "Profissão",
  profissao_id: "Profissão",
  role: "Cargo",
  roleId: "Cargo",
  role_id: "Cargo",
  perfilAcesso: "Perfil de Acesso",
  perfilAcessoId: "Perfil de Acesso",
  perfil_acesso_id: "Perfil de Acesso",
  especialidades: "Especialidades",
  ativo: "Status",
  cep: "CEP",
  logradouro: "Endereço / Logradouro",
  enderecoRua: "Rua",
  numero: "Número",
  enderecoNumero: "Número",
  complemento: "Complemento",
  bairro: "Bairro",
  enderecoBairro: "Bairro",
  cidade: "Cidade",
  enderecoCidade: "Cidade",
  uf: "UF / Estado",
  enderecoEstado: "UF / Estado",
  observacoes: "Observações",
  observacao: "Observação",
  horaInicio: "Horário de Início",
  horaFim: "Horário de Término",
  dataAgendamento: "Data do Agendamento",
  descricao: "Descrição",
  titulo: "Título",
  preco: "Preço / Valor",
  valor: "Valor",
};

function rotuloCampo(chave) {
  if (ROTULOS_CAMPO[chave]) return ROTULOS_CAMPO[chave];
  const texto = String(chave)
    .replace(/_/g, " ")
    .replace(/([A-Z])/g, " $1")
    .trim();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function formatarValor(valor) {
  if (valor === null || valor === undefined || valor === "")
    return "Não informado";
  if (typeof valor === "boolean")
    return valor ? "Sim (Ativo)" : "Não (Inativo)";
  if (typeof valor === "object") return JSON.stringify(valor, null, 2);
  return String(valor);
}

const ehObjeto = (v) => v !== null && typeof v === "object";

// Texto que é JSON de objeto/lista vira estrutura; qualquer outra coisa fica como veio.
function interpretar(valor) {
  if (typeof valor !== "string") return valor;
  try {
    const parsed = JSON.parse(valor);
    return ehObjeto(parsed) ? parsed : valor;
  } catch {
    return valor;
  }
}

const SETA = "(?:->|[\\u2190-\\u21FF\\u2790-\\u27BF])";

// Descrições antigas trazem a diferença em texto: "Campo ('a' ➔ 'b')" ou "Campo alterado de 'a' para 'b'".
function diferencasDaDescricao(descricao) {
  if (!descricao) return [];
  const itens = [];
  const padraoA = new RegExp(
    `([^(),;]+?)\\s*\\(\\s*'([^']*)'\\s*${SETA}\\s*'([^']*)'\\s*\\)`,
    "g",
  );
  for (const m of descricao.matchAll(padraoA)) {
    const campo = m[1]
      .split(/Alterado:/i)
      .pop()
      .trim();
    itens.push({ campo, antes: m[2], depois: m[3] });
  }
  if (itens.length) return itens;
  const padraoB =
    /([^(),;]+?)\s+alterad[oa]\s+de\s+'([^']*)'\s+para\s+'([^']*)'/gi;
  for (const m of descricao.matchAll(padraoB)) {
    itens.push({ campo: m[1].trim(), antes: m[2], depois: m[3] });
  }
  return itens;
}

function descricaoLimpa(descricao) {
  if (!descricao) return "";
  for (const marca of [" — Alterado:", " - Alterado:", " (Nome alterado de "]) {
    const i = descricao.indexOf(marca);
    if (i >= 0) return descricao.slice(0, i).trim();
  }
  return descricao.trim();
}

function calcularAlteracoes(registro, descricaoOrigem) {
  const antigos = interpretar(registro.dadosAntigos);
  const novos = interpretar(registro.dadosNovos);
  let itens = [];
  if (ehObjeto(antigos) && ehObjeto(novos)) {
    const chaves = [
      ...new Set([...Object.keys(antigos), ...Object.keys(novos)]),
    ];
    itens = chaves
      .filter((k) => JSON.stringify(antigos[k]) !== JSON.stringify(novos[k]))
      .map((k) => ({
        campo: rotuloCampo(k),
        antes: antigos[k],
        depois: novos[k],
      }));
  }
  if (!itens.length) itens = diferencasDaDescricao(descricaoOrigem);
  return { itens, antigos, novos };
}

const ehSuspeito = (r) => (r.suspeito ?? r.isSuspeito) === true;
const motivoDe = (r) => r.motivoSuspeita || r.motivo;

// Foco preso no diálogo, Escape, rolagem do fundo travada e foco devolvido ao gatilho ao fechar.
function useDialogoModal(dialogRef, aberto, onClose) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!aberto) return undefined;
    const anterior = document.activeElement;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    function aoTeclar(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (e.key !== "Tab") return;
      const dialogo = dialogRef.current;
      if (!dialogo) return;
      const itens = [...dialogo.querySelectorAll(FOCAVEIS)].filter(
        (el) => !el.disabled,
      );
      if (!itens.length) {
        e.preventDefault();
        return;
      }
      const primeiro = itens[0];
      const ultimo = itens[itens.length - 1];
      const ativo = document.activeElement;
      if (e.shiftKey && (ativo === primeiro || ativo === dialogo)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && (ativo === ultimo || ativo === dialogo)) {
        e.preventDefault();
        primeiro.focus();
      }
    }

    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.body.style.overflow = overflowAnterior;
      anterior?.focus?.();
    };
  }, [aberto, dialogRef]);
}

function ParAntesDepois({ antes, depois }) {
  return (
    <div className="audit-diff-pair">
      <div className="audit-diff-before">
        <span className="audit-diff-tag">Antes</span>
        <span className="audit-diff-value">{formatarValor(antes)}</span>
      </div>
      <div className="audit-diff-after">
        <span className="audit-diff-tag">Depois</span>
        <span className="audit-diff-value">{formatarValor(depois)}</span>
      </div>
    </div>
  );
}

function DetalheRegistro({ registro, fuso, dialogRef, onClose }) {
  const suspeito = ehSuspeito(registro);
  const descricaoOrigem =
    registro.descricao || registro.permissaoDescricao || "";
  const descricao = descricaoLimpa(descricaoOrigem);
  const { itens, antigos, novos } = calcularAlteracoes(
    registro,
    descricaoOrigem,
  );
  const temDadosBrutos = Boolean(registro.dadosAntigos || registro.dadosNovos);
  const modulo =
    registro.permissaoModulo ||
    (registro.entidade ? formatarEntidade(registro.entidade) : "") ||
    "Não registrado";
  const afetado =
    registro.entidadeNome ||
    registro.itemNome ||
    (registro.entidade ? formatarEntidade(registro.entidade) : "") ||
    "Não registrado";

  return (
    <div
      ref={dialogRef}
      className="eq-dialog audit-detail"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auditoria-detail-title"
      tabIndex={-1}
    >
      <div className="eq-dialog-head">
        <div>
          <h2 id="auditoria-detail-title">Detalhes do registro</h2>
          <p className="audit-detail-subtitle">{rotuloDaAcao(registro.acao)}</p>
        </div>
        <button
          type="button"
          className="ib"
          aria-label="Fechar"
          onClick={onClose}
        >
          <PrototypeIcon name="x" />
        </button>
      </div>

      {suspeito && (
        <div className="alert audit-detail-alert">
          <strong className="audit-detail-alert-title">
            <PrototypeIcon name="info" size="s" /> Ação suspeita · conferir
          </strong>
          <p>{motivoDe(registro) || "Registro sinalizado para conferência."}</p>
          <p>Esta sinalização não confirma uma irregularidade.</p>
        </div>
      )}

      <div className="audit-detail-group">
        <div className="audit-detail-block">
          <span className="audit-detail-label">
            Cargo e perfil no momento da ação
          </span>
          <span>
            {registro.papel || "Não registrado"} ·{" "}
            {registro.perfilAcessoNome || "Não registrado"}
          </span>
        </div>
        <div className="audit-detail-block">
          <span className="audit-detail-label">Módulo</span>
          <span>{modulo}</span>
        </div>
        <div className="audit-detail-block">
          <span className="audit-detail-label">Origem da ação</span>
          <p>
            IP: <span>{registro.ipOrigem || "Não registrado"}</span>
          </p>
          <p>
            Dispositivo / navegador:{" "}
            <span>{registro.userAgent || "Não registrado"}</span>
          </p>
        </div>
      </div>

      <div className="audit-detail-group audit-detail-permission">
        <div className="audit-detail-block">
          <span className="audit-detail-label">Permissão exercida</span>
          <strong>{registro.permissaoNome || "Ação interna do sistema"}</strong>
          {registro.permissaoCodigo && (
            <div>
              <code>{registro.permissaoCodigo}</code>
            </div>
          )}
        </div>
      </div>

      <div className="audit-detail-group">
        <div className="audit-detail-block">
          <span className="audit-detail-label">Responsável</span>
          <strong>{registro.nomeUsuario || "Não registrado"}</strong>
        </div>
        <div className="audit-detail-block">
          <span className="audit-detail-label">Data e hora</span>
          <span>{formatData(registro.criadoEm, fuso)}</span>
        </div>
        <div className="audit-detail-block">
          <span className="audit-detail-label">Pessoa ou item afetado</span>
          <strong>{afetado}</strong>
          {descricao && <p className="audit-detail-description">{descricao}</p>}
        </div>

        {itens.length > 0 && (
          <div className="audit-detail-block audit-diff">
            <span className="audit-detail-label">Alterações detalhadas</span>
            <p className="audit-diff-count">{itens.length} campos alterados</p>
            {itens.map((item) => (
              <div key={item.campo} className="audit-diff-field">
                <strong>{item.campo}</strong>
                <ParAntesDepois antes={item.antes} depois={item.depois} />
              </div>
            ))}
          </div>
        )}

        {itens.length === 0 && temDadosBrutos && (
          <div className="audit-detail-block audit-diff">
            <ParAntesDepois antes={antigos} depois={novos} />
          </div>
        )}
      </div>

      <div className="eq-dialog-foot">
        <button
          type="button"
          className="btn-p"
          aria-label="Fechar detalhes"
          onClick={onClose}
        >
          Fechar detalhes
        </button>
      </div>
    </div>
  );
}

function RelatorioPreview({ relatorio, fuso, dialogRef, onClose }) {
  const { clinica, rows, suspeitas, ordem, exportar, exportando, limite } =
    relatorio;
  const { nome, cnpj } = auditReportClinic(clinica);

  return (
    <div
      ref={dialogRef}
      className="eq-dialog audit-report-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-report-title"
      tabIndex={-1}
    >
      <div className="eq-dialog-head">
        <span className="audit-report-icon">
          <PrototypeIcon name="file" size="l" />
        </span>
        <div>
          <h2 id="audit-report-title">Relatório de auditoria</h2>
          <p className="audit-detail-subtitle">
            Confira os registros selecionados antes de salvar o PDF.
          </p>
        </div>
        <button
          type="button"
          className="ib"
          aria-label="Fechar relatório"
          onClick={onClose}
        >
          <PrototypeIcon name="x" />
        </button>
      </div>

      <div className="audit-report-body">
        <div className="audit-report-paper">
          <div className="audit-report-heading">
            <div>
              <span className="audit-report-kicker">HISTÓRICO / AUDITORIA</span>
              <h3>Registro de atividades</h3>
              <strong className="audit-report-clinic">{nome}</strong>
              <span className="audit-report-cnpj">CNPJ: {cnpj}</span>
              <p className="audit-report-muted">
                Registros que correspondem aos filtros atuais.
              </p>
            </div>
            <div className="audit-report-total">
              <strong>{rows.length}</strong>
              <span>registros</span>
            </div>
          </div>

          <div className="audit-report-context">
            <span>
              <PrototypeIcon name="shield" size="s" />{" "}
              {suspeitas ? "Apenas ações suspeitas" : "Todas as sinalizações"}
            </span>
            <span>
              <PrototypeIcon name="hist" size="s" />{" "}
              {ordem === "asc"
                ? "Mais antigas primeiro"
                : "Mais recentes primeiro"}
            </span>
          </div>

          {limite && <div className="audit-warning">{limite}</div>}

          <table className="audit-report-table">
            <thead>
              <tr>
                <th>Data e responsável</th>
                <th>Ação realizada</th>
                <th>Origem e sinalização</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const suspeito = ehSuspeito(r);
                return (
                  <tr key={r.id}>
                    <td data-label="Data e responsável">
                      <span className="audit-report-date">
                        {formatData(r.criadoEm, fuso)}
                      </span>
                      <strong className="audit-report-name">
                        {r.nomeUsuario || "Não registrado"}
                      </strong>
                      <span className="audit-report-profile">
                        {r.perfilAcessoNome ||
                          r.papel ||
                          "Perfil não registrado"}
                      </span>
                    </td>
                    <td data-label="Ação realizada">
                      <strong className="audit-report-name">
                        {rotuloDaAcao(r.acao)}
                      </strong>
                      <span className="audit-report-module">
                        {r.permissaoModulo ||
                          (r.entidade ? formatarEntidade(r.entidade) : "") ||
                          "Módulo não registrado"}
                      </span>
                      {r.descricao && (
                        <p className="audit-report-description">
                          {r.descricao}
                        </p>
                      )}
                    </td>
                    <td data-label="Origem e sinalização">
                      <span
                        className={`audit-report-status${suspeito ? " suspect" : ""}`}
                      >
                        {suspeito ? "Ação suspeita" : "Sem sinalização"}
                      </span>
                      {suspeito && (
                        <p className="audit-report-reason">
                          {motivoDe(r) || "Conferir registro"}
                        </p>
                      )}
                      <p className="audit-report-origin">
                        <b>IP</b> {r.ipOrigem || "Não registrado"}
                      </p>
                      <p className="audit-report-device">
                        {r.userAgent || "Dispositivo não registrado"}
                      </p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <p className="audit-report-note">
            Sinalizações de ações suspeitas indicam necessidade de conferência e
            não confirmam uma irregularidade.
          </p>
        </div>
      </div>

      <div className="eq-dialog-foot">
        <span className="audit-report-footer-note">
          O PDF incluirá todos os {rows.length} registros selecionados.
        </span>
        <button type="button" className="btn-s" onClick={onClose}>
          Fechar
        </button>
        <button
          type="button"
          className="btn-p"
          onClick={exportar}
          disabled={exportando}
        >
          {exportando ? "Gerando PDF…" : "Imprimir / Salvar PDF"}
        </button>
      </div>
    </div>
  );
}

export function AuditoriaDetailsModal({ registro, relatorio, onClose }) {
  const { fuso } = useFusoClinica();
  const dialogRef = useRef(null);
  const modoRelatorio = Boolean(relatorio);
  const aberto = modoRelatorio || Boolean(registro);

  useDialogoModal(dialogRef, aberto, onClose);

  if (!aberto) return null;

  return (
    <div
      className={`eq-overlay prototype-auditoria-overlay${modoRelatorio ? " audit-report-overlay" : ""}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      {modoRelatorio ? (
        <RelatorioPreview
          relatorio={relatorio}
          fuso={fuso}
          dialogRef={dialogRef}
          onClose={onClose}
        />
      ) : (
        <DetalheRegistro
          registro={registro}
          fuso={fuso}
          dialogRef={dialogRef}
          onClose={onClose}
        />
      )}
    </div>
  );
}
