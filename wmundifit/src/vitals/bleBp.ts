import { PermissionsAndroid, Platform } from 'react-native';
import { BP_SERVICE, BP_MEASUREMENT, parseBpMeasurement, BpReading } from './bloodPressure';

export async function ensureBlePermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  if (Platform.Version >= 31) {
    const r = await PermissionsAndroid.requestMultiple(['android.permission.BLUETOOTH_SCAN', 'android.permission.BLUETOOTH_CONNECT'] as any);
    return Object.values(r).every((v) => v === 'granted');
  }
  return (await PermissionsAndroid.request('android.permission.ACCESS_FINE_LOCATION' as any)) === 'granted';
}

/** Procura aparelhos de braço com o Blood Pressure Service, conecta e espera uma medição. */
export async function readFromCuff(onStatus: (s: string) => void, timeoutMs = 90000): Promise<BpReading> {
  if (!(await ensureBlePermissions())) throw new Error('Permissão de Bluetooth negada.');
  const { BleManager } = require('react-native-ble-plx');
  const mgr = new BleManager();
  const b64ToBytes = (b64: string) => Array.from(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
  return new Promise<BpReading>((resolve, reject) => {
    const done = (fn: () => void) => { clearTimeout(timer); mgr.stopDeviceScan(); mgr.destroy(); fn(); };
    const timer = setTimeout(() => done(() => reject(new Error('Tempo esgotado. Ligue o aparelho e tente de novo.'))), timeoutMs);
    onStatus('Procurando aparelho de pressão... ligue-o e inicie a medição.');
    mgr.startDeviceScan([BP_SERVICE], null, async (err: any, dev: any) => {
      if (err) return done(() => reject(err));
      if (!dev) return;
      mgr.stopDeviceScan();
      try {
        onStatus(`Conectando a ${dev.name ?? 'aparelho'}...`);
        const d = await dev.connect();
        await d.discoverAllServicesAndCharacteristics();
        onStatus('Conectado. Inicie a medição no aparelho.');
        d.monitorCharacteristicForService(BP_SERVICE, BP_MEASUREMENT, (e: any, c: any) => {
          if (e) return done(() => reject(e));
          if (c?.value) { try { const r = parseBpMeasurement(b64ToBytes(c.value)); done(() => resolve(r)); } catch (x) { done(() => reject(x)); } }
        });
      } catch (e) { done(() => reject(e)); }
    });
  });
}
