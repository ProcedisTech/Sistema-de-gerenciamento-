import {
  Stethoscope,
  ClipboardList,
  User,
  Building2,
  CalendarDays,
  Users,
  FileText,
  PenLine,
  Globe,
  Clock,
  MessageCircle,
  UserX,
} from 'lucide-react';

/**
 * Os três grupos do hub, na ordem em que aparecem.
 * `shortLabel` é o título curto usado no menu lateral e no seletor do celular.
 */
export const CONFIG_GROUPS = [
  { key: 'minhas', label: 'Minhas configurações', shortLabel: 'Minhas', description: 'Valem só para você' },
  { key: 'clinica', label: 'Configurações da clínica', shortLabel: 'Clínica', description: 'Valem para toda a equipe' },
  { key: 'atend', label: 'Configurações de atendimento', shortLabel: 'Atendimento', description: 'Usadas durante o atendimento' },
];

/**
 * Definição canônica de todas as categorias (cards) do Settings Hub.
 * Cada categoria pertence a um grupo (`group`) e contém seus itens com a flag canSee necessária.
 *
 * `requireFlag` — chave da prop canSee* que o item precisa para aparecer.
 * Categoria some do hub se nenhum item for visível ao usuário; grupo some se nenhuma categoria for.
 * A URL usa o id do ITEM (seção), nunca a key do card.
 */
export const CATEGORY_DEFS = [
  {
    key: 'meu-perfil',
    group: 'minhas',
    label: 'Meu Perfil',
    description: 'Seus dados e assinatura profissional',
    icon: User,
    color: '#F59E0B',
    items: [
      { id: 'perfil', label: 'Meus Dados', subtitle: 'Informações e assinatura', icon: User, requireFlag: 'canSeePerfil' },
    ],
  },
  {
    key: 'dados-clinica',
    group: 'clinica',
    label: 'Dados da Clínica',
    description: 'Logo, endereço e CNPJ da clínica',
    icon: Building2,
    color: '#14B8A6',
    items: [
      { id: 'clinica', label: 'Dados da Clínica', subtitle: 'Logo, endereço, CNPJ', icon: Building2, requireFlag: 'canSeeClinica' },
    ],
  },
  {
    key: 'agenda',
    group: 'clinica',
    label: 'Agenda',
    description: 'Horários, feriados e mensagens',
    icon: CalendarDays,
    color: '#3B82F6',
    items: [
      { id: 'horarios-funcionamento', label: 'Horário de atendimento', icon: Clock, requireFlag: 'canSeeAgendaConfig' },
      { id: 'agenda-feriados', label: 'Feriados', icon: CalendarDays, requireFlag: 'canSeeAgendaConfig' },
      { id: 'agenda-templates', label: 'Templates de mensagem', icon: MessageCircle, requireFlag: 'canSeeAgendaConfig' },
    ],
  },
  {
    key: 'pacientes',
    group: 'clinica',
    label: 'Pacientes',
    description: 'Pacientes inativados',
    icon: Users,
    color: '#EC4899',
    items: [
      { id: 'pacientes-inativados', label: 'Pacientes Inativados', icon: UserX, requireFlag: 'canSeeEquipe' },
    ],
  },
  {
    key: 'procedimentos',
    group: 'atend',
    label: 'Procedimentos',
    description: 'Catálogo de serviços',
    icon: Stethoscope,
    color: '#00A88E',
    items: [
      { id: 'procedimentos', label: 'Procedimentos', subtitle: 'Catálogo de serviços', icon: Stethoscope, requireFlag: 'canSeeProcedimentos' },
    ],
  },
  {
    key: 'anamnese',
    group: 'atend',
    label: 'Anamnese',
    description: 'Fichas e acesso público',
    icon: ClipboardList,
    color: '#7C3AED',
    items: [
      { id: 'fichas', label: 'Fichas', subtitle: 'Editor de anamnese', icon: ClipboardList, requireFlag: 'canSeeAnamnese' },
      { id: 'anamnese-publica', label: 'Acesso Público', subtitle: 'Configurações de acesso', icon: Globe, requireFlag: 'canSeeAnamnese' },
    ],
  },
  {
    key: 'termos-assinatura',
    group: 'atend',
    label: 'Termos e assinatura',
    description: 'Termos de consentimento e métodos de assinatura',
    icon: FileText,
    color: '#6366F1',
    items: [
      { id: 'termos', label: 'Termos de Consentimento', subtitle: 'Documentos legais', icon: FileText, requireFlag: 'canSeeTermos' },
      { id: 'metodos-assinatura', label: 'Métodos de Assinatura', subtitle: 'QR Code, Tablet, Link', icon: PenLine, requireFlag: 'canSeeTermos' },
    ],
  },
];

/** Categoria (card) que contém a seção `secao`, ou undefined. */
export const categoriaDaSecao = (secao) =>
  CATEGORY_DEFS.find((cat) => cat.items.some((item) => item.id === secao));

/**
 * Filtra os itens de uma categoria pelo conjunto de flags de permissão.
 * @param {object} category — entrada de CATEGORY_DEFS
 * @param {object} flags    — { canSeeAnamnese, canSeeProcedimentos, canSeeTermos, canSeePerfil, canSeeClinica, canSeeAgendaConfig, canSeeEquipe }
 * @returns {Array} itens visíveis ao usuário
 */
export function filterCategoryItems(category, flags) {
  return category.items.filter((item) => !!flags[item.requireFlag]);
}

/**
 * Retorna as categorias visíveis ao usuário (ao menos 1 item com permissão).
 * Cada categoria retornada tem `visibleItems` com os itens filtrados.
 */
export function getVisibleCategories(flags) {
  return CATEGORY_DEFS.reduce((acc, cat) => {
    const visibleItems = filterCategoryItems(cat, flags);
    if (visibleItems.length > 0) {
      acc.push({ ...cat, visibleItems });
    }
    return acc;
  }, []);
}

/**
 * Retorna os grupos com ao menos uma categoria visível, na ordem de CONFIG_GROUPS.
 * Cada grupo tem `categories` (com `visibleItems`) e `items` (todos os itens visíveis do grupo, em ordem).
 */
export function getVisibleGroups(flags) {
  const categorias = getVisibleCategories(flags);
  return CONFIG_GROUPS.reduce((acc, grupo) => {
    const categories = categorias.filter((cat) => cat.group === grupo.key);
    if (categories.length > 0) {
      acc.push({ ...grupo, categories, items: categories.flatMap((cat) => cat.visibleItems) });
    }
    return acc;
  }, []);
}
