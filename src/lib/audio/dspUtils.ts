/**
 * Shared pure-numeric DSP array utilities with zero DOM or WebAudio dependencies.
 */

export function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function medianFilter3(arr: (number | null)[]): (number | null)[] {
  const out: (number | null)[] = new Array(arr.length).fill(null);
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === null) {
      out[i] = null;
      continue;
    }
    const win: number[] = [];
    for (let k = Math.max(0, i - 1); k <= Math.min(arr.length - 1, i + 1); k++) {
      const val = arr[k];
      if (val !== null) win.push(val);
    }
    out[i] = win.length > 0 ? median(win) : arr[i];
  }
  return out;
}

export function resampleNullableSeries(
  series: (number | null)[],
  targetLen: number
): (number | null)[] {
  if (series.length === 0) return new Array(targetLen).fill(null);
  if (series.length === 1) return new Array(targetLen).fill(series[0]);
  const out: (number | null)[] = [];
  for (let i = 0; i < targetLen; i++) {
    const pos = (i / Math.max(1, targetLen - 1)) * (series.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(series.length - 1, Math.ceil(pos));
    const a = series[lo];
    const b = series[hi];
    if (a === null || b === null) {
      out.push(a ?? b ?? null);
    } else {
      const frac = pos - lo;
      out.push(Number((a + (b - a) * frac).toFixed(2)));
    }
  }
  return out;
}

export function trimOuterSilence(series: (number | null)[]): (number | null)[] {
  const first = series.findIndex((v) => v !== null);
  if (first === -1) return [];
  let last = first;
  for (let i = series.length - 1; i >= first; i--) {
    if (series[i] !== null) {
      last = i;
      break;
    }
  }
  return series.slice(first, last + 1);
}
