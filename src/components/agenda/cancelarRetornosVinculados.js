/**
 * Cancela retornos vinculados após o procedimento principal; devolve os que falharam.
 * @param {{ agendaId?: string, id?: string }[]} retornos
 * @param {object} payload
 * @param {(id: string, pay: object, opts?: object) => Promise<boolean>} cancelar
 * @returns {Promise<{ falharam: { agendaId: string, id?: string }[] }>}
 */
export async function cancelarRetornosVinculados(retornos, payload, cancelar) {
  const falharam = [];
  if (!Array.isArray(retornos) || typeof cancelar !== 'function') {
    return { falharam };
  }
  for (const ret of retornos) {
    const retId = ret?.agendaId || ret?.id;
    if (!retId) continue;
    const ok = await cancelar(retId, payload, {
      successToast: false,
      skipDashboardRefresh: true,
    });
    if (!ok) falharam.push(ret);
  }
  return { falharam };
}