import React from 'react';
import { formatarInstante } from '../../utils/datasClinica';
import { useFusoClinica } from '../hooks/useFusoClinica';
import { BarraSalvarConfig } from '../configuracoes/BarraSalvarConfig.jsx';

function formatTime(date, fuso) {
  if (!date) return '';
  return formatarInstante(date, fuso, { hour: '2-digit', minute: '2-digit' });
}

// Barra fixa da ficha (06/12): a mesma das telas de configuração, presa no rodapé.
// Cancelar sai da ficha; com alteração, quem chama abre o "Sair sem salvar?".
export function AnamneseDocSaveBar({ nome, dirty, saving, lastSavedAt, editavel, onSave, onCancel }) {
  const { fuso } = useFusoClinica();
  return (
    <BarraSalvarConfig
      titulo={nome?.trim() || 'Ficha sem nome'}
      sujo={dirty}
      salvando={saving}
      podeSalvar={editavel}
      rotuloSalvar="Salvar ficha"
      textoLimpo={lastSavedAt ? `Salvo às ${formatTime(lastSavedAt, fuso)}` : 'Salvo'}
      onSalvar={onSave}
      onCancelar={onCancel}
      cancelarSempreAtivo
      testId="anamnese-barra-salvar"
    />
  );
}
