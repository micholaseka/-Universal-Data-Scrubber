import type { DiffPair, DiffResult } from '../types/shared'

export interface DiffViewData {
  exact: DiffPair[]
  fuzzy: DiffPair[]
  onlyA: number[]
  onlyB: number[]
}

export function pairKey(pair: DiffPair): string {
  return `${pair.a}:${pair.b}`
}

/** Apply manual "anggap cocok" / "pisahkan" decisions on top of the worker result. */
export function resolveDiff(result: DiffResult, overrides: Record<string, 'match' | 'split'>): DiffViewData {
  const exact = [...result.exact]
  const fuzzy: DiffPair[] = []
  const onlyA = [...result.onlyA]
  const onlyB = [...result.onlyB]

  for (const pair of result.fuzzy) {
    const override = overrides[pairKey(pair)]
    if (override === 'match') exact.push(pair)
    else if (override === 'split') {
      onlyA.push(pair.a)
      onlyB.push(pair.b)
    } else fuzzy.push(pair)
  }

  onlyA.sort((left, right) => left - right)
  onlyB.sort((left, right) => left - right)
  return { exact, fuzzy, onlyA, onlyB }
}
