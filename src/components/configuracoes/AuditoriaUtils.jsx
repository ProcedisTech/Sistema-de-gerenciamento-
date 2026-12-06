import { Activity, Calendar, FileText, User } from "lucide-react";
import { formatCnpjInput } from "../../utils/cnpj";
import {
  diaDoInstante,
  formatarInstante,
  hojeDaClinica,
  instanteMs,
} from "../../utils/datasClinica";

export const ACOES_MAP = {
  // Códigos canônicos
  PACIENTE_CRIAR: { label: "Criou paciente", cor: "green" },
  PACIENTE_EDITAR: { label: "Editou paciente", cor: "blue" },
  PACIENTE_EXCLUIR: { label: "Inativou paciente", cor: "red" },
  AGENDA_CRIAR: { label: "Criou agenda", cor: "green" },
  AGENDA_EDITAR: { label: "Editou agenda", cor: "blue" },
  AGENDA_EXCLUIR: { label: "Cancelou agenda", cor: "red" },
  USUARIO_CRIAR: { label: "Criou membro", cor: "green" },
  USUARIO_EDITAR: { label: "Editou membro", cor: "blue" },
  USUARIO_EXCLUIR: { label: "Desativou membro", cor: "red" },
  PERFIL_ACESSO_EDITAR: { label: "Editou perfil", cor: "purple" },
  PRONTUARIO_CRIAR: { label: "Atendimento clínico", cor: "purple" },
  PACIENTE_NOTA_CRIAR: { label: "Criou nota", cor: "green" },
  PACIENTE_NOTA_EDITAR: { label: "Editou nota", cor: "blue" },
  ANAMNESE_PREENCHIMENTO_CRIAR: { label: "Preencheu anamnese", cor: "purple" },
  ANAMNESE_MODELO_EDITAR: { label: "Editou modelo anamnese", cor: "blue" },
  CLINICA_EDITAR: { label: "Editou dados clínica", cor: "blue" },
  HORARIO_EDITAR: { label: "Editou horários", cor: "blue" },
  FERIADO_EDITAR: { label: "Gerenciou feriado", cor: "purple" },
  DOCUMENTO_ASSINATURA_CRIAR: { label: "Assinatura de termo", cor: "purple" },
  HUB_TERMOS_VER: { label: "Assinatura de termo", cor: "purple" },
  DOC_MODELO_EDITAR: { label: "Editou modelo de termo", cor: "blue" },
  CATALOGO_EDITAR: { label: "Editou catálogo", cor: "blue" },
  PDF_EXPORTAR: { label: "Exportou PDF", cor: "purple" },
  SISTEMA: { label: "Ação no Sistema", cor: "blue" },
  // Paciente legado
  CRIAR_PACIENTE: { label: "Criou paciente", cor: "green" },
  EDITAR_PACIENTE: { label: "Editou paciente", cor: "blue" },
  DESATIVAR_PACIENTE: { label: "Inativou paciente", cor: "red" },
  REATIVAR_PACIENTE: { label: "Reativou paciente", cor: "green" },
  // Agenda e agendamento
  CRIAR_AGENDAMENTO: { label: "Criou agendamento", cor: "green" },
  REMOVER_AGENDAMENTO: { label: "Removeu agendamento", cor: "red" },
  CRIAR_AGENDA: { label: "Criou agenda", cor: "green" },
  EDITAR_AGENDA: { label: "Editou agenda", cor: "blue" },
  CANCELAR_AGENDA: { label: "Cancelou agenda", cor: "red" },
  REAGENDAR_AGENDA: { label: "Reagendou agenda", cor: "purple" },
  RECUSAR_ABRIR_CONSULTA: {
    label: "Recusou abrir consulta em andamento com outra profissional",
    cor: "red",
  },
  CANCELAR_CONSULTA_ABANDONADA: {
    label: "Cancelou consulta abandonada sem registro clínico",
    cor: "red",
  },
  // Procedimento e notas
  INICIAR_PROCEDIMENTO: { label: "Iniciou procedimento", cor: "blue" },
  FINALIZAR_PROCEDIMENTO: { label: "Finalizou procedimento", cor: "purple" },
  CRIAR_NOTA: { label: "Criou nota", cor: "green" },
  EDITAR_NOTA: { label: "Editou nota", cor: "blue" },
  REMOVER_NOTA: { label: "Removeu nota", cor: "red" },
  PREENCHER_ANAMNESE: { label: "Preencheu anamnese", cor: "blue" },
  FINALIZAR_ANAMNESE: { label: "Finalizou anamnese", cor: "purple" },
  CRIAR_CATEGORIA_ANAMNESE: { label: "Criou categoria", cor: "green" },
  EDITAR_CATEGORIA_ANAMNESE: { label: "Editou categoria", cor: "blue" },
  DESATIVAR_CATEGORIA_ANAMNESE: { label: "Desativou categoria", cor: "red" },
  CRIAR_PERGUNTA_ANAMNESE: { label: "Criou pergunta", cor: "green" },
  EDITAR_PERGUNTA_ANAMNESE: { label: "Editou pergunta", cor: "blue" },
  DESATIVAR_PERGUNTA_ANAMNESE: { label: "Desativou pergunta", cor: "red" },
  CRIAR_FICHA_ANAMNESE: { label: "Criou ficha", cor: "green" },
  EDITAR_FICHA_ANAMNESE: { label: "Editou ficha", cor: "blue" },
  DESATIVAR_FICHA_ANAMNESE: { label: "Desativou ficha", cor: "red" },
  // Equipe e usuário
  CRIAR_PROFISSIONAL: { label: "Criou profissional", cor: "green" },
  EDITAR_PROFISSIONAL: { label: "Editou profissional", cor: "blue" },
  DESATIVAR_PROFISSIONAL: { label: "Desativou profissional", cor: "red" },
  CRIAR_USUARIO: { label: "Criou login", cor: "green" },
  EDITAR_USUARIO: { label: "Editou login", cor: "blue" },
  DESATIVAR_USUARIO: { label: "Desativou login", cor: "red" },
  UPLOAD_FOTO_PERFIL: { label: "Alterou foto perfil", cor: "blue" },
  EDITAR_PERFIL_PROPRIO: { label: "Editou próprio perfil", cor: "blue" },
  EDITAR_ASSINATURA_PERFIL: { label: "Alterou assinatura", cor: "blue" },
  // Clínica e termos
  EDITAR_DADOS_CLINICA: { label: "Editou dados clínica", cor: "blue" },
  UPLOAD_LOGO_CLINICA: { label: "Alterou logo clínica", cor: "blue" },
  EDITAR_HORARIO_CLINICA: { label: "Editou horários clínica", cor: "blue" },
  CRIAR_TERMO_CONSENTIMENTO: { label: "Criou termo", cor: "green" },
  EDITAR_TERMO_CONSENTIMENTO: { label: "Editou termo", cor: "blue" },
  REMOVER_TERMO_CONSENTIMENTO: { label: "Removeu termo", cor: "red" },
  ASSINAR_TERMO: { label: "Assinou termo", cor: "purple" },
  BAIXAR_FICHA_PACIENTE: { label: "Baixou ficha PDF", cor: "purple" },
  // Configuração de agenda
  EDITAR_HORARIO_AGENDA: { label: "Editou horários profissional", cor: "blue" },
  SINCRONIZAR_HORARIO_AGENDA: { label: "Sincronizou horários", cor: "blue" },
  CRIAR_FERIADO: { label: "Criou feriado", cor: "green" },
  DESATIVAR_FERIADO: { label: "Removeu feriado", cor: "red" },
  EDITAR_TEMPLATE_LEMBRETE: { label: "Editou lembrete", cor: "blue" },
  EDITAR_TEMPLATE_CONFIRMACAO: { label: "Editou confirmação", cor: "blue" },
  EXPORTAR_RELATORIO_AUDITORIA: {
    label: "Exportou relatório de auditoria",
    cor: "purple",
  },
  // Perfil clínico
  EDITAR_PERFIL_CLINICO: { label: "Editou perfil clínico", cor: "blue" },
  CRIAR_ITEM_ESTOQUE: { label: "Criou item de estoque", cor: "green" },
  EDITAR_ITEM_ESTOQUE: { label: "Editou item de estoque", cor: "blue" },
  DESATIVAR_ITEM_ESTOQUE: { label: "Desativou item de estoque", cor: "red" },
  CRIAR_LOTE_ESTOQUE: { label: "Criou lote de estoque", cor: "green" },
  CRIAR_MOVIMENTACAO_ESTOQUE: { label: "Movimentou estoque", cor: "blue" },
  // Assinatura externa
  GERAR_ENVIO_ASSINATURA_EXTERNA: {
    label: "Gerou link de assinatura",
    cor: "green",
  },
  VALIDAR_OTP_ASSINATURA_EXTERNA: { label: "Validou código OTP", cor: "blue" },
  ASSINAR_TERMO_EXTERNO: { label: "Assinou termo (externo)", cor: "purple" },
  // Agenda (status)
  CONFIRMAR_AGENDA: { label: "Confirmou agendamento", cor: "blue" },
  REALIZAR_AGENDA: {
    label: "Marcou agendamento como realizado",
    cor: "purple",
  },
  // Termo
  VINCULAR_PROCEDIMENTO_TERMO_ASSINATURA: {
    label: "Vinculou termo a procedimento",
    cor: "blue",
  },
  // Anamnese (alternativas)
  REORDENAR_ALTERNATIVAS_ANAMNESE: {
    label: "Reordenou alternativas",
    cor: "blue",
  },
  ADICIONAR_ALTERNATIVAS_ANAMNESE: {
    label: "Adicionou alternativas",
    cor: "green",
  },
  ATUALIZAR_OBSERVACOES_ANAMNESE: {
    label: "Editou observações da anamnese",
    cor: "blue",
  },
  // Rótulos que faltavam (auditoria refeita, onda 1): todo código gravado pelo servidor tem nome.
  AGENDA_ADIANTADA: { label: "Adiantou agendamento", cor: "blue" },
  CRIAR_AGENDA_PARA_OUTRO_PROFISSIONAL: {
    label: "Criou agenda para outra profissional",
    cor: "green",
  },
  TROCAR_PROFISSIONAL_AGENDA: {
    label: "Trocou a profissional do agendamento",
    cor: "blue",
  },
  BLOQUEAR_PERIODO: { label: "Bloqueou período da agenda", cor: "purple" },
  CRIAR_BLOQUEIO: { label: "Criou bloqueio na agenda", cor: "green" },
  CRIAR_BLOQUEIO_PARA_OUTRO_PROFISSIONAL: {
    label: "Criou bloqueio para outra profissional",
    cor: "green",
  },
  CRIAR_NOTA_PACIENTE: { label: "Criou nota", cor: "green" },
  EDITAR_NOTA_PACIENTE: { label: "Editou nota", cor: "blue" },
  EXCLUIR_NOTA_PACIENTE: { label: "Excluiu nota", cor: "red" },
  LISTAR_GALERIA: { label: "Abriu as fotos do paciente", cor: "purple" },
  CRIAR_PLANO: { label: "Criou plano de tratamento", cor: "green" },
  EDITAR_PLANO: { label: "Editou plano de tratamento", cor: "blue" },
  ALTERAR_STATUS_PLANO: { label: "Mudou a situação do plano", cor: "blue" },
  REMOVER_ITEM_PLANO: { label: "Removeu item do plano", cor: "red" },
  CRIAR_PROCEDIMENTO: { label: "Incluiu procedimento", cor: "green" },
  CRIAR_PROCEDIMENTO_FEITO: { label: "Registrou procedimento feito", cor: "green" },
  REMOVER_PROCEDIMENTO: { label: "Removeu procedimento", cor: "red" },
  FINALIZAR_ATENDIMENTO: { label: "Finalizou atendimento", cor: "purple" },
  SALVAR_MAPA_FACIAL: { label: "Salvou o mapa de aplicação", cor: "blue" },
  CRIAR_RELATO_ACOMPANHAMENTO: { label: "Registrou acompanhamento", cor: "green" },
  EDITAR_RELATO_ACOMPANHAMENTO: { label: "Editou acompanhamento", cor: "blue" },
  EDITAR_ANAMNESE: { label: "Editou anamnese", cor: "blue" },
  GERAR_ENVIO_ANAMNESE: { label: "Enviou link da anamnese", cor: "green" },
  VALIDAR_OTP_ANAMNESE: { label: "Validou código da anamnese", cor: "blue" },
  SALVAR_DOCUMENTO_ANAMNESE: { label: "Salvou documento da anamnese", cor: "blue" },
  DESTACAR_PERGUNTA_ANAMNESE: { label: "Destacou pergunta", cor: "blue" },
  DUPLICAR_FICHA_ANAMNESE: { label: "Duplicou ficha", cor: "green" },
  CRIAR_PERFIL: { label: "Criou perfil de acesso", cor: "green" },
  CRIAR_PERFIL_ACESSO: { label: "Criou perfil de acesso", cor: "green" },
  EDITAR_PERFIL: { label: "Editou perfil de acesso", cor: "blue" },
  EDITAR_PERFIL_ACESSO: { label: "Editou perfil de acesso", cor: "blue" },
  EDITAR_PERMISSOES_PERFIL: { label: "Mudou permissões do perfil", cor: "purple" },
  EXCLUIR_PERFIL: { label: "Excluiu perfil de acesso", cor: "red" },
  ATRIBUIR_PERFIL_ACESSO: { label: "Trocou o perfil de acesso", cor: "purple" },
  ATUALIZAR_CLINICA: { label: "Editou dados clínica", cor: "blue" },
  EDITAR_ACESSO_PUBLICO: { label: "Editou acesso público", cor: "blue" },
  EDITAR_CONFIGURACOES_CLINICA: { label: "Editou configurações da clínica", cor: "blue" },
  ESPELHAR_DISPONIBILIDADE_AUTONOMO: {
    label: "Copiou horário para a agenda própria",
    cor: "blue",
  },
  CRIAR_PROCEDIMENTO_CATALOGO: { label: "Criou procedimento no catálogo", cor: "green" },
  INATIVAR_PROCEDIMENTO_CATALOGO: { label: "Inativou procedimento do catálogo", cor: "red" },
  ATIVAR_PROCEDIMENTO_CATALOGO: { label: "Reativou procedimento do catálogo", cor: "green" },
  GERAR_ASSINATURA: { label: "Gerou assinatura", cor: "green" },
  ASSINAR_DOCUMENTO: { label: "Assinou documento", cor: "purple" },
  RECUSAR_TERMO: { label: "Recusou termo", cor: "red" },
  RECUSAR_TERMO_EXTERNO: { label: "Recusou termo (externo)", cor: "red" },
};

export const BADGE_CORES = {
  green: "bg-emerald-50 border-emerald-100 text-emerald-700",
  blue: "bg-blue-50 border-blue-100 text-blue-700",
  red: "bg-rose-50 border-rose-100 text-rose-700",
  purple: "bg-indigo-50 border-indigo-100 text-indigo-700",
};

const ROTULO_SEM_ACAO = "Ação";

const FORMATO_DATA_HORA = {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
};

const ICONE_POR_ENTIDADE = new Map([
  ["paciente", User],
  ["agenda", Calendar],
  ["agendamento", Calendar],
  ["procedimento", Activity],
]);

/** Rótulo da ação: o do mapa; fora do mapa, o código sem "_"; sem código, "Ação". */
export function rotuloDaAcao(codigo) {
  if (!codigo) return ROTULO_SEM_ACAO;
  const doMapa = ACOES_MAP[codigo]?.label;
  return doMapa ?? String(codigo).replace(/_/g, " ");
}

export function formatData(iso, fuso) {
  if (!iso) return "-";
  return formatarInstante(iso, fuso, { ...FORMATO_DATA_HORA });
}

/**
 * true se o instante `criadoEm` cai no período escolhido. "Hoje", "este mês" e "este ano"
 * são contados no calendário da clínica; "última hora" e "semana" são janelas móveis.
 */
export function dentroDoPeriodo(criadoEm, periodo, fuso, agoraMs = Date.now()) {
  if (!periodo) return true;
  const ms = instanteMs(criadoEm);
  if (Number.isNaN(ms)) return false;
  if (periodo === "1h") return ms >= agoraMs - 60 * 60 * 1000;
  if (periodo === "semana" || periodo === "7")
    return ms >= agoraMs - 7 * 24 * 60 * 60 * 1000;
  if (periodo === "30") return ms >= agoraMs - 30 * 24 * 60 * 60 * 1000;
  const dia = diaDoInstante(criadoEm, fuso);
  const hoje = hojeDaClinica(fuso, agoraMs);
  if (periodo === "hoje") return dia === hoje;
  if (periodo === "mes") return dia >= `${hoje.slice(0, 7)}-01`;
  if (periodo === "ano") return dia >= `${hoje.slice(0, 4)}-01-01`;
  return true;
}

const semAcento = (texto) =>
  String(texto).normalize("NFD").replace(/\p{M}/gu, "");

const primeiraLetraDeCadaPalavraSobe = (texto) =>
  texto.replace(
    /(^|\s)(\S)/g,
    (_, espaco, letra) => espaco + letra.toUpperCase(),
  );

export function formatarEntidade(ent) {
  if (!ent) return "-";
  if (semAcento(ent).toLowerCase() === "clinica") return "Clínica";
  // Só a 1ª letra de cada palavra sobe; o resto não é mexido ("PACIENTE" continua "PACIENTE").
  return primeiraLetraDeCadaPalavraSobe(String(ent).replace(/_/g, " "));
}

export function getIconForEntidade(ent) {
  const Icone =
    ICONE_POR_ENTIDADE.get(semAcento(ent ?? "").toLowerCase()) ?? FileText;
  return <Icone size={16} />;
}

export function auditReportClinic(clinica) {
  const nome =
    clinica?.nomeFantasia ||
    clinica?.nome ||
    clinica?.razaoSocial ||
    "Nome da clínica não cadastrado";
  const cnpj = clinica?.cnpj ? formatCnpjInput(clinica.cnpj) : "";
  return { nome, cnpj: cnpj || "Não cadastrado" };
}
