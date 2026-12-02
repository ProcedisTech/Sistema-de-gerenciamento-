import { describe, expect, it, vi } from 'vitest';
import { cancelarRetornosVinculados } from './cancelarRetornosVinculados.js';

describe('cancelarRetornosVinculados', () => {
  it('tenta todos os retornos e devolve os que falharam', async () => {
    const cancelar = vi
      .fn()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const retornos = [{ agendaId: 'a1' }, { agendaId: 'a2' }];
    const payload = { motivo: 'x' };

    const { falharam } = await cancelarRetornosVinculados(retornos, payload, cancelar);

    expect(cancelar).toHaveBeenCalledTimes(2);
    expect(cancelar).toHaveBeenNthCalledWith(1, 'a1', payload, {
      successToast: false,
      skipDashboardRefresh: true,
    });
    expect(cancelar).toHaveBeenNthCalledWith(2, 'a2', payload, {
      successToast: false,
      skipDashboardRefresh: true,
    });
    expect(falharam).toEqual([{ agendaId: 'a2' }]);
  });
});