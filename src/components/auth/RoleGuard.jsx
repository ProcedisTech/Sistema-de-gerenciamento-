import { ShieldAlert } from "lucide-react";
import { usePapel } from "../../hooks/usePapel";
import { PERMISSOES, PERFIS_ACESSO } from "../../constants/permissoes";

export { PERMISSOES, PERFIS_ACESSO };

function CartaoAcessoRestrito() {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm"
    >
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
        <ShieldAlert className="h-7 w-7 text-red-500" aria-hidden />
      </div>
      <h2 className="text-lg font-bold text-slate-800">Acesso Restrito</h2>
      <p className="mt-2 max-w-xs text-sm text-slate-500">
        Você não possui permissão para acessar esta funcionalidade.
      </p>
    </div>
  );
}

// Decide se os filhos aparecem; "condition" vence tudo, depois vem uma cadeia exclusiva de permissões e, por último, o nível mínimo.
export function RoleGuard({
  allowedRoles,
  minLevel,
  requiredPermission,
  requiredPermissions,
  anyPermission,
  condition,
  fallback = null,
  showError = false,
  children,
}) {
  const { papel, isAtLeast, hasPerm } = usePapel();

  const papelPermitido = !allowedRoles || allowedRoles.includes(papel);

  let passou;
  if (condition !== undefined) {
    passou = Boolean(condition);
  } else if (anyPermission?.length > 0) {
    passou = anyPermission.some((p) => hasPerm(p));
  } else if (requiredPermissions?.length > 0) {
    passou = requiredPermissions.every((p) => hasPerm(p));
  } else if (requiredPermission) {
    passou = Array.isArray(requiredPermission)
      ? requiredPermission.every((p) => hasPerm(p))
      : hasPerm(requiredPermission);
  } else if (minLevel) {
    passou = isAtLeast(minLevel);
  } else {
    passou = true;
  }

  if (papelPermitido && passou) return children;
  return showError ? <CartaoAcessoRestrito /> : fallback;
}
