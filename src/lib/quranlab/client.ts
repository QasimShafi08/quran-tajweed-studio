import { TajweedClient, type TajweedModel, type TajweedDiagnosis } from '@quran-lab/tajweedformer';

let clientPromise: Promise<TajweedClient> | null = null;
let modelPromise: Promise<TajweedModel> | null = null;

export function getQuranLabKey(): string {
  const key = process.env.NEXT_PUBLIC_QURANLAB_KEY;
  if (!key) {
    throw new Error('NEXT_PUBLIC_QURANLAB_KEY is not configured in environment variables.');
  }
  return key;
}

export async function getTajweedClient(): Promise<TajweedClient> {
  if (!clientPromise) {
    const key = getQuranLabKey();
    clientPromise = TajweedClient.create({
      key,
      appVersion: '1.0.0',
    }).catch((err) => {
      clientPromise = null;
      throw err;
    });
  }
  return clientPromise;
}

export async function getTajweedModel(): Promise<TajweedModel> {
  if (!modelPromise) {
    modelPromise = getTajweedClient()
      .then((client) => client.model())
      .catch((err) => {
        modelPromise = null;
        throw err;
      });
  }
  return modelPromise;
}

export async function prefetchTajweedModel(
  onProgress?: (p: { bytesDone: number; bytesTotal: number }) => void
): Promise<void> {
  const client = await getTajweedClient();
  await client.prefetch({ onProgress });
}

export async function diagnoseTajweedClient(): Promise<TajweedDiagnosis> {
  const client = await getTajweedClient();
  return client.diagnose();
}

export {
  formatTajweedBackendLabel,
  formatTajweedStatusBadge,
} from '../audio/tilawaDeviceProfile';
