import { ShieldAlert } from "lucide-react";
import { usePapel } from "../../hooks/usePapel";
import { PERMISSOES, PERFIS_ACESSO } from "../../constants/permissoes";
// Reexporta as constantes de permissao para quem importa so o guarda.
export { PERMISSOES, PERFIS_ACESSO };

const CLASSE_CAIXA =
  "flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm";
const CLASSE_BOLA =
  "mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50";
const CLASSE_TITULO = "text-lg font-bold text-slate-800";
const CLASSE_TEXTO = "mt-2 max-w-xs text-sm text-slate-500";
const TEXTOS_NEGADO = {
  titulo: "Acesso Restrito",
  detalhe: "Você não possui permissão para acessar esta funcionalidade.",
};

const CartaoAcessoRestrito = () => (
  <div role="alert" className={CLASSE_CAIXA}>
    <div className={CLASSE_BOLA}>
      <ShieldAlert aria-hidden className="h-7 w-7 text-red-500" />
    </div>
    <h2 className={CLASSE_TITULO}>{TEXTOS_NEGADO.titulo}</h2>
    <p className={CLASSE_TEXTO}>{TEXTOS_NEGADO.detalhe}</p>
  </div>
);

// Decide se os filhos aparecem; "condition" vence tudo, depois vem uma cadeia exclusiva de permissões e, por último, o nível mínimo.
export function RoleGuard({
  children,
  condition,
  minLevel,
  allowedRoles,
  anyPermission,
  requiredPermissions,
  requiredPermission,
  showError = false,
  fallback = null,
}) {
  const { papel, isAtLeast, hasPerm } = usePapel();

  const negado = showError ? <CartaoAcessoRestrito /> : fallback;

  if (allowedRoles && !allowedRoles.includes(papel)) return negado;

  // Primeira regra aplicável decide; sem nenhuma, libera.
  let liberado = true;
  if (condition !== undefined) liberado = Boolean(condition);
  else if (anyPermission?.length > 0) liberado = anyPermission.some(hasPerm);
  else if (requiredPermissions?.length > 0) liberado = requiredPermissions.every(hasPerm);
  else if (requiredPermission) liberado = [].concat(requiredPermission).every(hasPerm);
  else if (minLevel) liberado = isAtLeast(minLevel);

  return liberado ? children : negado;
}
