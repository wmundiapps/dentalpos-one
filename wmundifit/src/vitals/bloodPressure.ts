/** Blood Pressure Service (0x1810), característica Blood Pressure Measurement (0x2A35). */
export const BP_SERVICE = '00001810-0000-1000-8000-00805f9b34fb';
export const BP_MEASUREMENT = '00002a35-0000-1000-8000-00805f9b34fb';

export function sfloat(raw: number): number {
  let mant = raw & 0x0fff;
  let exp = raw >> 12;
  if (mant >= 0x0800) mant -= 0x1000;
  if (exp >= 0x08) exp -= 0x10;
  return mant * Math.pow(10, exp);
}

export interface BpReading { systolic: number; diastolic: number; pulse: number | null; at: Date | null }

export function parseBpMeasurement(bytes: number[]): BpReading {
  if (bytes.length < 7) throw new Error('Pacote de pressão incompleto');
  const flags = bytes[0];
  const kpa = (flags & 0x01) !== 0;
  const hasTs = (flags & 0x02) !== 0;
  const hasPulse = (flags & 0x04) !== 0;
  const u16 = (i: number) => bytes[i] | (bytes[i + 1] << 8);
  const conv = (v: number) => Math.round(kpa ? v * 7.50062 : v);
  const systolic = conv(sfloat(u16(1)));
  const diastolic = conv(sfloat(u16(3)));
  let i = 7;
  let at: Date | null = null;
  if (hasTs && bytes.length >= i + 7) {
    at = new Date(u16(i), bytes[i + 2] - 1, bytes[i + 3], bytes[i + 4], bytes[i + 5], bytes[i + 6]);
    i += 7;
  }
  let pulse: number | null = null;
  if (hasPulse && bytes.length >= i + 2) pulse = Math.round(sfloat(u16(i)));
  return { systolic, diastolic, pulse, at };
}

export function validateManualBp(sys: number, dia: number, pulse?: number | null): string | null {
  if (!Number.isFinite(sys) || !Number.isFinite(dia)) return 'Informe sistólica e diastólica.';
  if (sys < 60 || sys > 260) return 'Sistólica fora do intervalo possível (60 a 260).';
  if (dia < 30 || dia > 160) return 'Diastólica fora do intervalo possível (30 a 160).';
  if (dia >= sys) return 'A diastólica deve ser menor que a sistólica.';
  if (pulse != null && (pulse < 30 || pulse > 250)) return 'Pulso fora do intervalo possível (30 a 250).';
  return null;
}
