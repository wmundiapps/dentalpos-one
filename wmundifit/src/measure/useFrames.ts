/**
 * Fonte de quadros: câmera traseira com flash (torch). Cada quadro é reduzido
 * a 1 pixel (média RGB) dentro do aparelho; nenhum vídeo é salvo nem enviado.
 * Requer build de desenvolvimento (não roda no Expo Go).
 */
import { useEffect, useRef } from 'react';
import { useFrameProcessor } from 'react-native-vision-camera';
import { useResizePlugin } from 'vision-camera-resize-plugin';
import { Worklets } from 'react-native-worklets-core';
import type { FrameSampleRGB } from './session';

export function useFrameSampler(onSample: (s: FrameSampleRGB) => void) {
  const { resize } = useResizePlugin();
  const cb = useRef(onSample);
  useEffect(() => { cb.current = onSample; }, [onSample]);
  const push = Worklets.createRunOnJS((t: number, r: number, g: number, b: number) => cb.current({ t, r, g, b }));

  return useFrameProcessor((frame) => {
    'worklet';
    const px = resize(frame, { scale: { width: 4, height: 4 }, pixelFormat: 'rgb', dataType: 'uint8' });
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < 16; i++) { r += px[i * 3]; g += px[i * 3 + 1]; b += px[i * 3 + 2]; }
    push(frame.timestamp / 1e9, r / 16, g / 16, b / 16);
  }, [resize, push]);
}
