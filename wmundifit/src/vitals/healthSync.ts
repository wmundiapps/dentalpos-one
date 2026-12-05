/** Integração com Apple Saúde (HealthKit) e Health Connect (Android). Só roda quando o usuário toca em importar. */
import { Platform } from 'react-native';

export interface ImportedBp { systolic: number; diastolic: number; at: number }

export async function importBloodPressure(): Promise<ImportedBp[]> {
  const since = new Date(Date.now() - 30 * 86400000);
  if (Platform.OS === 'ios') {
    const AppleHealthKit = require('react-native-health').default;
    const P = AppleHealthKit.Constants.Permissions;
    await new Promise<void>((res, rej) =>
      AppleHealthKit.initHealthKit({ permissions: { read: [P.BloodPressureSystolic, P.BloodPressureDiastolic], write: [] } }, (e: string) => (e ? rej(new Error(e)) : res())));
    return new Promise((res, rej) =>
      AppleHealthKit.getBloodPressureSamples({ startDate: since.toISOString() }, (e: string, r: any[]) =>
        e ? rej(new Error(e)) : res(r.map((x) => ({ systolic: Math.round(x.bloodPressureSystolicValue), diastolic: Math.round(x.bloodPressureDiastolicValue), at: new Date(x.startDate).getTime() })))));
  }
  const HC = require('react-native-health-connect');
  if (!(await HC.initialize())) throw new Error('Health Connect indisponível neste aparelho.');
  const granted = await HC.requestPermission([{ accessType: 'read', recordType: 'BloodPressure' }]);
  if (!granted?.length) throw new Error('Permissão negada.');
  const r = await HC.readRecords('BloodPressure', { timeRangeFilter: { operator: 'between', startTime: since.toISOString(), endTime: new Date().toISOString() } });
  return r.records.map((x: any) => ({ systolic: Math.round(x.systolic.inMillimetersOfMercury), diastolic: Math.round(x.diastolic.inMillimetersOfMercury), at: new Date(x.time).getTime() }));
}
