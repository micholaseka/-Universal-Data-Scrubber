/// <reference lib="webworker" />

import { applyCleanConfig } from '../lib/normalizers'
import { diffTables, findDuplicates } from '../lib/fuzzy'
import { parseSource } from '../lib/csv'
import type {
  DedupResult,
  DiffResult,
  ParseResult,
  TableData,
  WorkerRequest,
  WorkerResponse,
} from '../types/shared'

const scope = self as unknown as DedicatedWorkerGlobalScope

function handle(request: WorkerRequest): ParseResult | TableData | DedupResult | DiffResult {
  switch (request.type) {
    case 'parse':
      return parseSource(request.payload.source, request.payload.headerRow, request.payload.delimiter)
    case 'normalize':
      return applyCleanConfig(request.payload.table, request.payload.config)
    case 'dedup':
      return findDuplicates(request.payload.table, request.payload.config)
    case 'diff':
      return diffTables(request.payload.a, request.payload.b, request.payload.config)
  }
}

scope.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data
  try {
    const response: WorkerResponse = { id: request.id, ok: true, result: handle(request) }
    scope.postMessage(response)
  } catch (error) {
    const response: WorkerResponse = {
      id: request?.id ?? -1,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }
    scope.postMessage(response)
  }
}
