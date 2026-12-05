import React, { useEffect } from 'react';
import { Camera, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import { useFrameSampler } from './useFrames';
import type { FrameSampleRGB } from './session';

export interface CameraInfo { torch: boolean }
/** Versão do aplicativo: câmera traseira com flash e leitura de quadros no aparelho. */
export function CameraSource({ active, onSample, onDenied, onInfo }: { active: boolean; onSample: (s: FrameSampleRGB) => void; onDenied: () => void; onInfo?: (i: CameraInfo) => void }) {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const frameProcessor = useFrameSampler(onSample);
  useEffect(() => {
    if (!active) return;
    if (!hasPermission) requestPermission().then((ok) => { if (!ok) onDenied(); });
    else onInfo?.({ torch: !!device?.hasTorch });
  }, [active, hasPermission, device]);
  if (!active || !device || !hasPermission) return null;
  return <Camera style={{ width: 1, height: 1, opacity: 0 }} device={device} isActive torch="on" fps={30} frameProcessor={frameProcessor} pixelFormat="yuv" />;
}
