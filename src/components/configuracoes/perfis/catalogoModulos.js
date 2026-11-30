// Catálogo do editor de perfis, montado a partir de tabelas curtas.
// Só códigos canônicos; apelido legado entra pela tabela de permissoes.js.
import {
  Building2 as Predio,
  BookOpen as Livro,
  Calendar as Calendario,
  FileText as Arquivo,
  FolderOpen as Pasta,
  Settings as Engrenagem,
  Stethoscope as Estetoscopio,
  UserCog as UsuarioEngrenagem,
  Users as Grupo,
} from "lucide-react";

// Texto separado por espaço ou quebra de linha vira lista, na ordem escrita.
const lista = (texto) => texto.trim().split(/\s+/);

// Chave de ícone usada nos módulos -> componente.
export const ICONES_MODULO = Object.fromEntries([
  ["cal", Calendario],
  ["users", Grupo],
  ["steth", Estetoscopio],
  ["fold", Pasta],
  ["file", Arquivo],
  ["book", Livro],
  ["ucog", UsuarioEngrenagem],
  ["bld", Predio],
  ["gear", Engrenagem],
]);

// Códigos do nível "Ver e editar".
export const PROTOTYPE_OPERATIONAL_CODES = new Set(
  lista(`
    AGENDA_MULTI_VER AGENDA_CRIAR
    AGENDA_EDITAR AGENDA_TROCAR_PROFISSIONAL
    PACIENTE_CRIAR PACIENTE_EDITAR
    PRONTUARIO_VER PRONTUARIO_EDITAR
    PDF_EXPORTAR PACIENTE_GALERIA_VER
    PACIENTE_DOCUMENTO_VER PACIENTE_ANAMNESE_VER
    PACIENTE_ORCAMENTO_VER PACIENTE_ORCAMENTO_EDITAR
    ANAMNESE_MODELO_CRIAR ANAMNESE_MODELO_EDITAR
    DOC_MODELO_EDITAR ACESSO_COLABORADORES_CRIAR
    ACESSO_COLABORADORES_EDITAR CLINICA_DADOS_EDITAR
    CLINICA_HORARIOS_EDITAR CLINICA_CATALOGO_CRIAR
    CLINICA_CATALOGO_EDITAR CLINICA_PRECOS_EDITAR
    MSG_TEMPLATE_GERENCIAR
  `),
);

// Códigos-raiz: liberam a tela do módulo.
export const PROTOTYPE_ROOT_CODES = new Set(
  lista(`
    AGENDA_VER AGENDA_PROPRIA_VER PACIENTE_VER
    PRONTUARIO_VER ATENDIMENTO_REALIZAR CLINICA_DADOS_VER
    DOC_MODELO_VER ANAMNESE_MODELO_VER ACESSO_CONFIGURACOES_VER
    NOTIFICACAO_VER AUDITORIA_VER
  `),
);

// Ordem de exibição. Colunas: chave, nome, ícone, descrição, apelidos (com |).
export const PROTOTYPE_MODULES = [
  [
    "agenda",
    "Agenda",
    "cal",
    "Agendamentos, horários e confirmações",
    "agenda",
  ],
  [
    "pacientes",
    "Pacientes",
    "users",
    "Cadastro, prontuário, galeria e fichas",
    "pacientes|paciente",
  ],
  [
    "atendimento",
    "Atendimento",
    "steth",
    "Acesso à consulta, anamnese e procedimentos do dia",
    "atendimento",
  ],
  [
    "prontuario",
    "Prontuário",
    "fold",
    "Histórico clínico, fotos e planos",
    "prontuario",
  ],
  [
    "documentos",
    "Documentos",
    "file",
    "Termos, modelos de fichas e questionários clínicos",
    "documentos|termos|anamnese",
  ],
  [
    "catalogo",
    "Catálogo",
    "book",
    "Serviços, procedimentos e tabela de preços da clínica",
    "catalogo",
  ],
  [
    "equipe",
    "Equipe",
    "ucog",
    "Pessoas da clínica e perfis de acesso",
    "equipe|acesso",
  ],
  [
    "clinica",
    "Clínica",
    "bld",
    "Dados da clínica, horários e catálogo de serviços",
    "clinica",
  ],
  [
    "sistema",
    "Sistema",
    "gear",
    "Notificações, templates de avisos e auditoria geral",
    "sistema|notificacao|notificacoes|auditoria",
  ],
].map(([key, name, icon, description, apelidos]) => ({
  key,
  name,
  icon,
  description,
  matchModulos: apelidos.split("|"),
}));

// Raízes de cada módulo (texto "módulo: RAIZ RAIZ").
export const MODULE_PRIMARY_ROOTS = Object.fromEntries(
  [
    "agenda: AGENDA_VER",
    "pacientes: PACIENTE_VER",
    "atendimento: ATENDIMENTO_REALIZAR",
    "prontuario: PRONTUARIO_VER",
    "documentos: DOC_MODELO_VER ANAMNESE_MODELO_VER",
    "catalogo: CLINICA_CATALOGO_VER",
    "clinica: CLINICA_DADOS_VER",
    "equipe: ACESSO_CONFIGURACOES_VER",
    "sistema: NOTIFICACAO_VER AUDITORIA_VER",
  ].map((linha) => {
    const [modulo, raizes] = linha.split(": ");
    return [modulo, lista(raizes)];
  }),
);

// Cada linha: id, nome, ícone, descrição, códigos.
export const PRESETS_PERFIS = Object.fromEntries(
  [
    [
      "BRANCO",
      "Em branco",
      "📄",
      "Começar do zero sem permissões marcadas.",
      [],
    ],
    [
      "PROFISSIONAL_CLINICO",
      "Profissional Clínico",
      "🩺",
      "Atendimento clínico pleno: prontuário, planos, avaliação, termos, procedimentos e agenda própria.",
      lista(`
      AGENDA_VER AGENDA_PROPRIA_VER AGENDA_CRIAR
      AGENDA_EDITAR AGENDA_EXCLUIR AGENDA_BLOQUEIO_GERENCIAR
      AGENDA_FORA_DISP_ENCAIXAR PACIENTE_VER PACIENTE_CRIAR
      PACIENTE_EDITAR PRONTUARIO_VER PRONTUARIO_EDITAR
      PACIENTE_DOCUMENTO_VER PACIENTE_ANAMNESE_VER PACIENTE_ORCAMENTO_VER
      PDF_EXPORTAR ATENDIMENTO_REALIZAR ATENDIMENTO_ANAMNESE_VER
      ATENDIMENTO_ANAMNESE_PREENCHER ATENDIMENTO_AVALIACAO_VER ATENDIMENTO_AVALIACAO_GERENCIAR
      ATENDIMENTO_PLANEJAMENTO_VER ATENDIMENTO_PLANEJAMENTO_GERENCIAR ATENDIMENTO_TERMOS_VER
      ATENDIMENTO_TERMO_COLETAR ATENDIMENTO_PROCEDIMENTO_VER ATENDIMENTO_PROCEDIMENTO_EXECUTAR
      ATENDIMENTO_RETORNO_VER ATENDIMENTO_RETORNO_GERENCIAR ANAMNESE_MODELO_VER
      DOC_MODELO_VER PACIENTE_GALERIA_VER CLINICA_CATALOGO_VER
      NOTIFICACAO_VER MSG_TEMPLATE_GERENCIAR
    `),
    ],
    [
      "SECRETARIA",
      "Recepção / Secretária",
      "💁",
      "Operação de recepção: Agenda de todos, cadastro de pacientes, termos assinados, orçamentos e acolhimento.",
      lista(`
      AGENDA_VER AGENDA_MULTI_VER AGENDA_CRIAR
      AGENDA_EDITAR AGENDA_TROCAR_PROFISSIONAL AGENDA_EXCLUIR
      AGENDA_BLOQUEIO_GERENCIAR AGENDA_FORA_DISP_ENCAIXAR PACIENTE_VER
      PACIENTE_CRIAR PACIENTE_EDITAR PACIENTE_DOCUMENTO_VER
      PACIENTE_ORCAMENTO_VER PACIENTE_ORCAMENTO_EDITAR ATENDIMENTO_REALIZAR
      ATENDIMENTO_ANAMNESE_VER ATENDIMENTO_ANAMNESE_PREENCHER ATENDIMENTO_TERMOS_VER
      ATENDIMENTO_TERMO_COLETAR DOC_MODELO_VER CLINICA_CATALOGO_VER
      NOTIFICACAO_VER MSG_TEMPLATE_GERENCIAR
    `),
    ],
    [
      "ADMINISTRADOR",
      "Administrador",
      "🛡️",
      "Gestão operacional e administrativa completa da clínica, equipe e relatórios.",
      lista(`
      AGENDA_VER AGENDA_MULTI_VER AGENDA_CRIAR
      AGENDA_EDITAR AGENDA_TROCAR_PROFISSIONAL AGENDA_EXCLUIR
      AGENDA_BLOQUEIO_GERENCIAR AGENDA_FORA_DISP_ENCAIXAR PACIENTE_VER
      PACIENTE_CRIAR PACIENTE_EDITAR PRONTUARIO_VER
      PRONTUARIO_EDITAR PACIENTE_DOCUMENTO_VER PACIENTE_ANAMNESE_VER
      PACIENTE_ORCAMENTO_VER PACIENTE_ORCAMENTO_EDITAR PDF_EXPORTAR
      ATENDIMENTO_REALIZAR ATENDIMENTO_ANAMNESE_VER ATENDIMENTO_ANAMNESE_PREENCHER
      ATENDIMENTO_AVALIACAO_VER ATENDIMENTO_AVALIACAO_GERENCIAR ATENDIMENTO_PLANEJAMENTO_VER
      ATENDIMENTO_PLANEJAMENTO_GERENCIAR ATENDIMENTO_TERMOS_VER ATENDIMENTO_TERMO_COLETAR
      ATENDIMENTO_PROCEDIMENTO_VER ATENDIMENTO_PROCEDIMENTO_EXECUTAR ATENDIMENTO_RETORNO_VER
      ATENDIMENTO_RETORNO_GERENCIAR ANAMNESE_MODELO_VER ANAMNESE_MODELO_CRIAR
      ANAMNESE_MODELO_EDITAR DOC_MODELO_VER DOC_MODELO_EDITAR
      CLINICA_DADOS_VER CLINICA_DADOS_EDITAR CLINICA_HORARIOS_VER
      CLINICA_HORARIOS_EDITAR CLINICA_CATALOGO_VER CLINICA_CATALOGO_CRIAR
      CLINICA_CATALOGO_EDITAR CLINICA_PRECOS_VER CLINICA_PRECOS_EDITAR
      ACESSO_CONFIGURACOES_VER ACESSO_COLABORADORES_CRIAR ACESSO_COLABORADORES_EDITAR
      ACESSO_PERFIL_CRIAR ACESSO_PERFIL_EDITAR ACESSO_PERMISSOES_ATRIBUIR
      NOTIFICACAO_VER MSG_TEMPLATE_GERENCIAR AUDITORIA_VER
    `),
    ],
    [
      "APOIO",
      "Apoio / Auxiliar",
      "🤝",
      "Acesso mínimo de consulta para apoio operacional de sala e recepção.",
      lista(`
      AGENDA_VER PACIENTE_VER NOTIFICACAO_VER
    `),
    ],
  ].map(([id, nome, icone, descricao, codigos]) => [
    id,
    { id, nome, icone, descricao, codigos },
  ]),
);

// Cada linha: código < pré-requisitos (na ordem em que são exigidos).
export const SPECIFIC_PREREQUISITES = Object.fromEntries(
  [
    "AGENDA_PROPRIA_VER < AGENDA_VER",
    "AGENDA_MULTI_VER < AGENDA_VER",
    "AGENDA_CRIAR < AGENDA_VER",
    "AGENDA_EDITAR < AGENDA_VER",
    "AGENDA_TROCAR_PROFISSIONAL < AGENDA_MULTI_VER AGENDA_VER",
    "AGENDA_EXCLUIR < AGENDA_VER",
    "AGENDA_BLOQUEIO_GERENCIAR < AGENDA_VER",
    "AGENDA_FORA_DISP_ENCAIXAR < AGENDA_VER",
    "PRONTUARIO_EDITAR < PRONTUARIO_VER PACIENTE_VER",
    "PRONTUARIO_VER < PACIENTE_VER",
    "PACIENTE_ORCAMENTO_EDITAR < PACIENTE_ORCAMENTO_VER PACIENTE_VER",
    "PACIENTE_ORCAMENTO_VER < PACIENTE_VER",
    "PACIENTE_CRIAR < PACIENTE_VER",
    "PACIENTE_EDITAR < PACIENTE_VER",
    "PACIENTE_INATIVAR < PACIENTE_VER",
    "PACIENTE_GALERIA_VER < PACIENTE_VER",
    "PACIENTE_DOCUMENTO_VER < PACIENTE_VER",
    "PACIENTE_ANAMNESE_VER < PACIENTE_VER",
    "PDF_EXPORTAR < PACIENTE_VER",
    "ATENDIMENTO_ANAMNESE_PREENCHER < ATENDIMENTO_ANAMNESE_VER ATENDIMENTO_REALIZAR",
    "ATENDIMENTO_ANAMNESE_VER < ATENDIMENTO_REALIZAR",
    "ATENDIMENTO_TERMO_COLETAR < ATENDIMENTO_TERMOS_VER ATENDIMENTO_REALIZAR",
    "ATENDIMENTO_TERMOS_VER < ATENDIMENTO_REALIZAR",
    "ATENDIMENTO_PROCEDIMENTO_EXECUTAR < ATENDIMENTO_PROCEDIMENTO_VER ATENDIMENTO_REALIZAR",
    "ATENDIMENTO_PROCEDIMENTO_VER < ATENDIMENTO_REALIZAR",
    "ATENDIMENTO_AVALIACAO_GERENCIAR < ATENDIMENTO_AVALIACAO_VER ATENDIMENTO_REALIZAR",
    "ATENDIMENTO_AVALIACAO_VER < ATENDIMENTO_REALIZAR",
    "ATENDIMENTO_PLANEJAMENTO_GERENCIAR < ATENDIMENTO_PLANEJAMENTO_VER ATENDIMENTO_REALIZAR",
    "ATENDIMENTO_PLANEJAMENTO_VER < ATENDIMENTO_REALIZAR",
    "ATENDIMENTO_RETORNO_GERENCIAR < ATENDIMENTO_RETORNO_VER ATENDIMENTO_REALIZAR",
    "ATENDIMENTO_RETORNO_VER < ATENDIMENTO_REALIZAR",
    "CLINICA_HORARIOS_EDITAR < CLINICA_HORARIOS_VER CLINICA_DADOS_VER",
    "CLINICA_HORARIOS_VER < CLINICA_DADOS_VER",
    "CLINICA_PRECOS_EDITAR < CLINICA_PRECOS_VER CLINICA_CATALOGO_VER",
    "CLINICA_PRECOS_VER < CLINICA_CATALOGO_VER",
    "CLINICA_CATALOGO_CRIAR < CLINICA_CATALOGO_VER",
    "CLINICA_CATALOGO_EDITAR < CLINICA_CATALOGO_VER",
    "CLINICA_CATALOGO_EXCLUIR < CLINICA_CATALOGO_VER",
    "ANAMNESE_MODELO_CRIAR < ANAMNESE_MODELO_VER",
    "ANAMNESE_MODELO_EDITAR < ANAMNESE_MODELO_VER",
    "ANAMNESE_MODELO_EXCLUIR < ANAMNESE_MODELO_VER",
    "DOC_MODELO_EDITAR < DOC_MODELO_VER",
    "TERMO_MODELO_EXCLUIR < DOC_MODELO_VER",
    "MSG_TEMPLATE_GERENCIAR < NOTIFICACAO_VER",
    "ACESSO_COLABORADORES_CRIAR < ACESSO_CONFIGURACOES_VER",
    "ACESSO_COLABORADORES_EDITAR < ACESSO_CONFIGURACOES_VER",
    "ACESSO_COLABORADORES_INATIVAR < ACESSO_CONFIGURACOES_VER",
    "ACESSO_PERFIL_CRIAR < ACESSO_CONFIGURACOES_VER",
    "ACESSO_PERFIL_EDITAR < ACESSO_CONFIGURACOES_VER",
    "ACESSO_PERFIL_EXCLUIR < ACESSO_CONFIGURACOES_VER",
    "ACESSO_PERMISSOES_ATRIBUIR < ACESSO_CONFIGURACOES_VER",
  ].map((linha) => {
    const [codigo, exigidos] = linha.split(" < ");
    return [codigo, lista(exigidos)];
  }),
);
