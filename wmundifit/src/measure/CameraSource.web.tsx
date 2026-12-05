import { useEffect, useRef } from 'react';
import type { FrameSampleRGB } from './session';

export interface CameraInfo { torch: boolean }
/** Versão do navegador: câmera traseira via getUserMedia; liga o flash quando o navegador permite. */
export function CameraSource({ active, onSample, onDenied, onInfo }: { active: boolean; onSample: (s: FrameSampleRGB) => void; onDenied: () => void; onInfo?: (i: CameraInfo) => void }) {
  const cb = useRef({ onSample, onDenied, onInfo });
  cb.current = { onSample, onDenied, onInfo };
  useEffect(() => {
    if (!active) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    let video: HTMLVideoElement | null = null;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 30 } }, audio: false });
      } catch { cb.current.onDenied(); return; }
      if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
      const track = stream.getVideoTracks()[0];
      let torch = false;
      try {
        const caps: any = (track as any).getCapabilities?.() ?? {};
        if (caps.torch) { await track.applyConstraints({ advanced: [{ torch: true } as any] }); torch = true; }
      } catch { /* sem flash */ }
      cb.current.onInfo?.({ torch });
      video = document.createElement('video');
      video.setAttribute('playsinline', 'true'); video.muted = true; video.srcObject = stream;
      Object.assign(video.style, { position: 'fixed', width: '1px', height: '1px', opacity: '0', pointerEvents: 'none', left: '0', top: '0' });
      document.body.appendChild(video);
      await video.play().catch(() => {});
      const c = document.createElement('canvas'); c.width = 16; c.height = 16;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      const grab = () => {
        if (!video || video.readyState < 2) return;
        ctx.drawImage(video, 0, 0, 16, 16);
        const d = ctx.getImageData(4, 4, 8, 8).data;
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
        const n = d.length / 4;
        cb.current.onSample({ t: performance.now() / 1000, r: r / n, g: g / n, b: b / n });
      };
      const v: any = video;
      if (typeof v.requestVideoFrameCallback === 'function') {
        const loop = () => { if (stopped) return; grab(); v.requestVideoFrameCallback(loop); };
        v.requestVideoFrameCallback(loop);
      } else timer = setInterval(grab, 33);
    })();
    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
      video?.remove();
    };
  }, [active]);
  return null;
}
