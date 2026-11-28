import { useCallback, useEffect, useRef, useState } from 'react';
import { generateJourneyId } from '../utils';
import { GALERIA_CATEGORIA } from '../../utils/pacienteGaleria.js';
import {
  CONSULTA_PHOTO_MAX,
  CONSULTA_PHOTO_MAX_SIDE_PX,
  isImageFile,
} from '../../constants/fotosConsulta.js';

const STEP4_FOTO_CATEGORIAS = new Set([
  GALERIA_CATEGORIA.ANTES,
  GALERIA_CATEGORIA.POS_IMEDIATO,
  GALERIA_CATEGORIA.DEPOIS,
  GALERIA_CATEGORIA.MAPA,
  GALERIA_CATEGORIA.PRODUTO_ETIQUETA,
  GALERIA_CATEGORIA.OUTRO,
]);

function normalizeStep4FotoCategoria(categoria) {
  const norm = String(categoria || '').trim().toLowerCase().replace(/[-\s]+/g, '_');
  return STEP4_FOTO_CATEGORIAS.has(norm) ? norm : GALERIA_CATEGORIA.ANTES;
}

export function useProcedureCamera({
  currentStep,
  journeyId,
  setJourneyId,
  selectedPatientCpf,
  cpf,
  setPatients,
  isProcedimentoMode,
  onLimitWarning = null,
}) {
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  const [anamnesePhotoUrl, setAnamnesePhotoUrl] = useState(null);
  const [anamnesePhotoBlob, setAnamnesePhotoBlob] = useState(null);
  const [anamnesePhotoMeta, setAnamnesePhotoMeta] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState(null);
  const [photoPreviewBlob, setPhotoPreviewBlob] = useState(null);
  const [videoReady, setVideoReady] = useState(false);
  const [preferredFacing, setPreferredFacing] = useState('environment');

  const EVALUATION_PHOTO_MAX = CONSULTA_PHOTO_MAX;
  const [evaluationCapturedPhotos, setEvaluationCapturedPhotos] = useState([]);
  const [procedureCapturedPhotos, setProcedureCapturedPhotos] = useState([]);
  /** 'antes' | 'depois' | 'mapa' — alinhado ao seletor do Step 4 e à câmera flutuante. */
  const [procedureFotoCategoria, setProcedureFotoCategoria] = useState(GALERIA_CATEGORIA.ANTES);
  const [evaluationSelectedPhotoIndex, setEvaluationSelectedPhotoIndex] = useState(null);
  const [evaluationAnnotatedPhotoUrl, setEvaluationAnnotatedPhotoUrl] = useState(null);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const onLimitWarningRef = useRef(onLimitWarning);
  useEffect(() => {
    onLimitWarningRef.current = onLimitWarning;
  }, [onLimitWarning]);

  const evaluationPhotosCountRef = useRef(0);
  const procedurePhotosCountRef = useRef(0);
  useEffect(() => {
    evaluationPhotosCountRef.current = evaluationCapturedPhotos.length;
  }, [evaluationCapturedPhotos.length]);
  useEffect(() => {
    procedurePhotosCountRef.current = procedureCapturedPhotos.length;
  }, [procedureCapturedPhotos.length]);

  const avisarLimite = useCallback((msg) => {
    setCameraError(msg);
    onLimitWarningRef.current?.(msg);
  }, []);

  const revokePreviewUrl = (url) => {
    if (!url) return;
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  const resetProcedureCapturedPhotos = useCallback(() => {
    procedurePhotosCountRef.current = 0;
    setProcedureCapturedPhotos((prev) => {
      const oldUrls = (prev || []).map(p => p.url).filter(Boolean);
      if (oldUrls.length > 0) {
        setTimeout(() => {
          oldUrls.forEach((url) => {
            try { URL.revokeObjectURL(url); } catch { /* ignore */ }
          });
        }, 1000);
      }
      return [];
    });
  }, []);

  const resetEvaluationPhotos = useCallback(() => {
    evaluationPhotosCountRef.current = 0;
    setEvaluationCapturedPhotos((prev) => {
      const oldUrls = (prev || []).map(p => p.url).filter(Boolean);
      if (oldUrls.length > 0) {
        setTimeout(() => {
          oldUrls.forEach((url) => {
            try { URL.revokeObjectURL(url); } catch { /* ignore */ }
          });
        }, 1000);
      }
      return [];
    });
    setEvaluationSelectedPhotoIndex(null);
  }, []);

  const stopCamera = () => {
    try {
      const stream = streamRef.current;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    } catch {
      // ignore
    } finally {
      streamRef.current = null;
      setVideoReady(false);
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    }
  };

  const startCamera = async () => {
    if (!navigator?.mediaDevices?.getUserMedia) {
      setCameraError('Seu navegador nao suporta camera.');
      return;
    }
    setCameraError('');
    setIsCameraStarting(true);
    stopCamera();
    const primary = preferredFacing;
    const secondary = primary === 'environment' ? 'user' : 'environment';
    const requestStream = (facing) =>
      navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing } },
        audio: false,
      });
    try {
      let stream;
      try {
        stream = await requestStream(primary);
      } catch {
        stream = await requestStream(secondary);
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setVideoReady(true);
    } catch (err) {
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Permissao da camera negada. Ajuste as permissoes do navegador.'
          : 'Nao foi possivel acessar a camera.'
      );
    } finally {
      setIsCameraStarting(false);
    }
  };

  const toggleCameraFacing = () => {
    setPreferredFacing((f) => (f === 'environment' ? 'user' : 'environment'));
  };

  const openPhotoModal = () => {
    const count =
      isProcedimentoMode ? procedureCapturedPhotos.length : evaluationCapturedPhotos.length;
    if (count >= EVALUATION_PHOTO_MAX) {
      avisarLimite(`Limite de ${EVALUATION_PHOTO_MAX} fotos atingido.`);
      return;
    }
    if (!journeyId) setJourneyId(generateJourneyId());
    setCameraError('');
    setPhotoPreviewUrl(null);
    setPhotoPreviewBlob(null);
    setPreferredFacing('environment');
    setPhotoModalOpen(true);
  };

  const closePhotoModal = () => {
    stopCamera();
    setPhotoModalOpen(false);
    setCameraError('');
    revokePreviewUrl(photoPreviewUrl);
    setPhotoPreviewUrl(null);
    setPhotoPreviewBlob(null);
  };

  const retakePhoto = () => {
    revokePreviewUrl(photoPreviewUrl);
    setPhotoPreviewUrl(null);
    setPhotoPreviewBlob(null);
  };

  const capturePhoto = async () => {
    const videoEl = videoRef.current;
    if (!videoEl || !videoReady) return;

    const canvas = document.createElement('canvas');
    const rawWidth = videoEl.videoWidth || 640;
    const rawHeight = videoEl.videoHeight || 480;
    const maxEdge = Math.max(rawWidth, rawHeight);
    const scale = maxEdge > CONSULTA_PHOTO_MAX_SIDE_PX ? CONSULTA_PHOTO_MAX_SIDE_PX / maxEdge : 1;
    const width = Math.max(1, Math.round(rawWidth * scale));
    const height = Math.max(1, Math.round(rawHeight * scale));
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(videoEl, 0, 0, width, height);

    const blob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92));
    canvas.width = 0;
    canvas.height = 0;
    if (!blob) return;

    revokePreviewUrl(photoPreviewUrl);
    const url = URL.createObjectURL(blob);
    setPhotoPreviewUrl(url);
    setPhotoPreviewBlob(blob);
  };

  const confirmPhoto = () => {
    if (!photoPreviewUrl) return;

    if (isProcedimentoMode) {
      if (procedureCapturedPhotos.length >= EVALUATION_PHOTO_MAX) {
        avisarLimite(`Limite de ${EVALUATION_PHOTO_MAX} fotos atingido.`);
        return;
      }

      const meta = {
        journeyId: journeyId || generateJourneyId(),
        capturedAt: new Date().toISOString(),
        stepCaptured: 4,
        source: 'camera',
        categoria: normalizeStep4FotoCategoria(procedureFotoCategoria),
      };

      const newEntry = { url: photoPreviewUrl, blob: photoPreviewBlob, meta };
      const newPhotos = [...procedureCapturedPhotos, newEntry];
      procedurePhotosCountRef.current = newPhotos.length;

      setAnamnesePhotoUrl(photoPreviewUrl);
      setAnamnesePhotoBlob(photoPreviewBlob);
      setAnamnesePhotoMeta(meta);

      setProcedureCapturedPhotos(newPhotos);

      setPhotoPreviewUrl(null);
      setPhotoPreviewBlob(null);
      stopCamera();
      setPhotoModalOpen(false);
      setCameraError('');
      return;
    }

    if (evaluationCapturedPhotos.length >= EVALUATION_PHOTO_MAX) {
      avisarLimite(`Limite de ${EVALUATION_PHOTO_MAX} fotos atingido.`);
      return;
    }

    const meta = {
      journeyId: journeyId || generateJourneyId(),
      capturedAt: new Date().toISOString(),
      stepCaptured: currentStep,
    };

    const newEntry = { url: photoPreviewUrl, blob: photoPreviewBlob, meta };
    const newPhotos = [...evaluationCapturedPhotos, newEntry];
    const newSelectedIdx = newPhotos.length - 1;
    evaluationPhotosCountRef.current = newPhotos.length;

    setAnamnesePhotoUrl(photoPreviewUrl);
    setAnamnesePhotoBlob(photoPreviewBlob);
    setAnamnesePhotoMeta(meta);

    setEvaluationCapturedPhotos(newPhotos);
    setEvaluationSelectedPhotoIndex(newSelectedIdx);

    const targetCpf = (selectedPatientCpf || cpf || '').trim();
    if (targetCpf) {
      setPatients((prev) =>
        prev.map((p) => {
          if ((p.cpf || '').trim() !== targetCpf) return p;
          return {
            ...p,
            evaluationCapturedPhotos: newPhotos.map((ph) => ({
              url: ph.url,
              meta: ph.meta,
            })),
            evaluationSelectedPhotoIndex: newSelectedIdx,
          };
        })
      );
    }

    setPhotoPreviewUrl(null);
    setPhotoPreviewBlob(null);
    stopCamera();
    setPhotoModalOpen(false);
    setCameraError('');
  };

  const uploadPhotoFiles = (fileList) => {
    const files = Array.from(fileList || []).filter(isImageFile);
    if (!files.length) return;

    const currentCount = Math.max(evaluationCapturedPhotos.length, evaluationPhotosCountRef.current);
    const remaining = Math.max(0, EVALUATION_PHOTO_MAX - currentCount);
    if (remaining <= 0) {
      avisarLimite(`Limite de ${EVALUATION_PHOTO_MAX} fotos atingido.`);
      return;
    }

    const slice = files.slice(0, remaining);
    const nowIso = new Date().toISOString();
    const newEntries = slice.map((file) => ({
      url: URL.createObjectURL(file),
      blob: file,
      meta: {
        journeyId: journeyId || generateJourneyId(),
        capturedAt: nowIso,
        stepCaptured: currentStep,
        source: 'upload',
        fileName: file.name,
      },
    }));
    const nextPhotos = [...evaluationCapturedPhotos, ...newEntries].slice(0, EVALUATION_PHOTO_MAX);
    evaluationPhotosCountRef.current = nextPhotos.length;

    const newSelectedIdx = nextPhotos.length - 1;
    setEvaluationCapturedPhotos(nextPhotos);
    setEvaluationSelectedPhotoIndex(newSelectedIdx);
    setAnamnesePhotoUrl(nextPhotos[newSelectedIdx]?.url || null);
    setAnamnesePhotoBlob(nextPhotos[newSelectedIdx]?.blob || null);
    setAnamnesePhotoMeta(nextPhotos[newSelectedIdx]?.meta || null);

    const targetCpf = (selectedPatientCpf || cpf || '').trim();
    if (targetCpf) {
      setPatients((prev) =>
        prev.map((p) => {
          if ((p.cpf || '').trim() !== targetCpf) return p;
          return {
            ...p,
            evaluationCapturedPhotos: nextPhotos.map((ph) => ({
              url: ph.url,
              meta: ph.meta,
            })),
            evaluationSelectedPhotoIndex: newSelectedIdx,
          };
        })
      );
    }

    if (slice.length < files.length) {
      avisarLimite(`Foram adicionadas ${slice.length} fotos. Limite de ${EVALUATION_PHOTO_MAX} atingido.`);
    } else {
      setCameraError('');
    }
  };

  const uploadProcedureFiles = (fileList, categoria = 'antes') => {
    const files = Array.from(fileList || []).filter(isImageFile);
    if (!files.length) return;

    const cat = normalizeStep4FotoCategoria(categoria);
    const remaining = Math.max(0, EVALUATION_PHOTO_MAX - procedurePhotosCountRef.current);
    if (remaining <= 0) {
      avisarLimite(`Limite de ${EVALUATION_PHOTO_MAX} fotos atingido.`);
      return;
    }

    const slice = files.slice(0, remaining);
    const nowIso = new Date().toISOString();
    const newEntries = slice.map((file) => ({
      url: URL.createObjectURL(file),
      blob: file,
      meta: {
        journeyId: journeyId || generateJourneyId(),
        capturedAt: nowIso,
        stepCaptured: 4,
        source: 'upload',
        fileName: file.name,
        categoria: cat,
      },
    }));
    procedurePhotosCountRef.current += newEntries.length;

    setProcedureCapturedPhotos((prev) => [...prev, ...newEntries].slice(0, EVALUATION_PHOTO_MAX));

    if (slice.length < files.length) {
      avisarLimite(`Foram adicionadas ${slice.length} fotos. Limite de ${EVALUATION_PHOTO_MAX} atingido.`);
    } else {
      setCameraError('');
    }
  };

  const removeProcedurePhoto = useCallback((idx) => {
    setProcedureCapturedPhotos((prev) => {
      if (!Array.isArray(prev) || idx < 0 || idx >= prev.length) return prev;
      const row = prev[idx];
      try {
        if (row?.url) URL.revokeObjectURL(row.url);
      } catch {
        /* ignore */
      }
      const next = prev.filter((_, i) => i !== idx);
      procedurePhotosCountRef.current = next.length;
      return next;
    });
  }, []);

  const removeEvaluationPhoto = useCallback(
    (idx) => {
      let nextSnapshot = null;
      setEvaluationCapturedPhotos((prev) => {
        if (!Array.isArray(prev) || idx < 0 || idx >= prev.length) return prev;
        const row = prev[idx];
        try {
          if (row?.url) URL.revokeObjectURL(row.url);
        } catch {
          /* ignore */
        }
        nextSnapshot = prev.filter((_, i) => i !== idx);
        evaluationPhotosCountRef.current = nextSnapshot.length;
        return nextSnapshot;
      });

      if (!nextSnapshot) return;

      const targetCpf = (selectedPatientCpf || cpf || '').trim();
      if (targetCpf) {
        setPatients((pPrev) =>
          pPrev.map((p) => {
            if ((p.cpf || '').trim() !== targetCpf) return p;
            return {
              ...p,
              evaluationCapturedPhotos: nextSnapshot.map((ph) => ({
                url: ph.url,
                meta: ph.meta,
              })),
            };
          })
        );
      }
    },
    [selectedPatientCpf, cpf, setPatients]
  );

  /** Substitui um item da lista de fotos do procedimento preservando referências válidas */
  const replaceProcedureCapturedPhotoAt = useCallback((index, entry) => {
    const newUrl = entry?.url;
    if (!newUrl) return;

    setProcedureCapturedPhotos((prev) => {
      if (!Array.isArray(prev) || index < 0 || index >= prev.length) return prev;
      const old = prev[index];
      try {
        if (old?.url && old.url !== newUrl) URL.revokeObjectURL(old.url);
      } catch {
        // ignore
      }
      const mergedMeta = {
        ...(old?.meta || {}),
        ...(entry.meta || {}),
        annotated: true,
      };
      const next = [...prev];
      next[index] = {
        ...old,
        ...entry,
        url: newUrl,
        blob: entry.blob ?? old?.blob ?? null,
        meta: mergedMeta,
      };
      return next;
    });
  }, []);

  /** Substitui um item da lista de avaliação preservando foto limpa e dados vetoriais */
  const replaceEvaluationCapturedPhotoAt = useCallback(
    (index, entry) => {
      if (!entry) return;

      let nextSnapshot = null;
      let effectiveNewUrl = null;
      setEvaluationCapturedPhotos((prev) => {
        if (!Array.isArray(prev) || index < 0 || index >= prev.length) return prev;
        const old = prev[index];
        const newUrl = entry.url || old?.url;
        effectiveNewUrl = newUrl;
        try {
          if (old?.url && entry.url && old.url !== entry.url) URL.revokeObjectURL(old.url);
        } catch {
          // ignore
        }
        const mergedMeta = {
          ...(old?.meta || {}),
          ...(entry.meta || {}),
          ...(entry.isAnnotated || old?.isAnnotated ? { annotated: true } : {}),
        };
        nextSnapshot = [...prev];
        nextSnapshot[index] = {
          ...old,
          ...entry,
          url: newUrl,
          blob: entry.blob ?? old?.blob ?? null,
          cleanBlob: entry.cleanBlob ?? old?.cleanBlob ?? entry.blob ?? old?.blob ?? null,
          cleanUrl: entry.cleanUrl ?? old?.cleanUrl ?? newUrl,
          pontos: entry.pontos || old?.pontos || [],
          mapaOverlay: entry.mapaOverlay || old?.mapaOverlay || null,
          procedimentosMapeados: entry.procedimentosMapeados || old?.procedimentosMapeados || [],
          meta: mergedMeta,
          isAnnotated: entry.isAnnotated ?? old?.isAnnotated ?? (Boolean(old?.pontos?.length) || Boolean(entry.pontos?.length) || Boolean(old?.mapaOverlay?.marcacoes?.length) || Boolean(entry.mapaOverlay?.marcacoes?.length)),
          uploaded: entry.uploaded ?? old?.uploaded ?? false,
          id: entry.id ?? old?.id ?? entry.fotoId ?? old?.fotoId ?? null,
          fotoId: entry.fotoId ?? old?.fotoId ?? entry.id ?? old?.id ?? null,
        };
        return nextSnapshot;
      });

      if (!nextSnapshot) return;

      const targetCpf = (selectedPatientCpf || cpf || '').trim();
      if (targetCpf) {
        setPatients((pPrev) =>
          pPrev.map((p) => {
            if ((p.cpf || '').trim() !== targetCpf) return p;
            return {
              ...p,
              evaluationCapturedPhotos: nextSnapshot.map((ph) => ({
                ...ph,
              })),
              ...(effectiveNewUrl ? { evaluationAnnotatedPhotoUrl: effectiveNewUrl } : {}),
            };
          })
        );
      }
    },
    [selectedPatientCpf, cpf, setPatients]
  );

  useEffect(() => {
    if (!photoModalOpen) return;
    startCamera().catch(() => {});
    return () => {
      stopCamera();
    };
    // preferredFacing triggers restart when user toggles; startCamera reads latest preferredFacing from closure on each run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoModalOpen, preferredFacing]);

  return {
    EVALUATION_PHOTO_MAX,
    photoModalOpen,
    cameraError,
    isCameraStarting,
    anamnesePhotoUrl,
    setAnamnesePhotoUrl,
    anamnesePhotoBlob,
    setAnamnesePhotoBlob,
    anamnesePhotoMeta,
    setAnamnesePhotoMeta,
    photoPreviewUrl,
    setPhotoPreviewUrl,
    photoPreviewBlob,
    setPhotoPreviewBlob,
    videoReady,
    videoRef,
    evaluationCapturedPhotos,
    setEvaluationCapturedPhotos,
    procedureCapturedPhotos,
    setProcedureCapturedPhotos,
    resetProcedureCapturedPhotos,
    resetEvaluationPhotos,
    evaluationSelectedPhotoIndex,
    setEvaluationSelectedPhotoIndex,
    evaluationAnnotatedPhotoUrl,
    setEvaluationAnnotatedPhotoUrl,
    stopCamera,
    revokePreviewUrl,
    openPhotoModal,
    closePhotoModal,
    retakePhoto,
    capturePhoto,
    confirmPhoto,
    uploadPhotoFiles,
    uploadProcedureFiles,
    procedureFotoCategoria,
    setProcedureFotoCategoria,
    removeProcedurePhoto,
    removeEvaluationPhoto,
    replaceProcedureCapturedPhotoAt,
    replaceEvaluationCapturedPhotoAt,
    preferredFacing,
    toggleCameraFacing,
  };
}
