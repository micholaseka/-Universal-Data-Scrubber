import type { WorkerRequest, WorkerResponse } from '../types/shared'

type RequestType = 'parse' | 'normalize' | 'dedup' | 'diff'

interface Pending {
  resolve: (value: unknown) => void
  reject: (reason: Error) => void
}

export class WorkerClient {
  private worker: Worker
  private pending = new Map<number, Pending>()
  private nextId = 1
  private disposed = false

  constructor() {
    this.worker = new Worker(new URL('../workers/processor.worker.ts', import.meta.url), { type: 'module' })
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      this.handleMessage(event.data)
    }
    this.worker.onerror = (event: ErrorEvent) => {
      this.failAll(event.message || 'Worker error')
    }
    this.worker.onmessageerror = () => {
      this.failAll('Worker message could not be deserialized')
    }
  }

  request<T>(type: RequestType, payload: unknown): Promise<T> {
    if (this.disposed) return Promise.reject(new Error('Worker has been terminated'))

    const id = this.nextId
    this.nextId += 1

    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: (value: unknown) => resolve(value as T), reject })
      // Structured clone handles ArrayBuffer payloads; no transfer list needed.
      const message = { id, type, payload } as WorkerRequest
      try {
        this.worker.postMessage(message)
      } catch (error) {
        this.pending.delete(id)
        reject(error instanceof Error ? error : new Error(String(error)))
      }
    })
  }

  terminate(): void {
    if (this.disposed) return
    this.disposed = true
    this.failAll('Worker has been terminated')
    this.worker.terminate()
  }

  private handleMessage(response: WorkerResponse): void {
    const pending = this.pending.get(response.id)
    if (!pending) return
    this.pending.delete(response.id)
    if (response.ok) pending.resolve(response.result)
    else pending.reject(new Error(response.error))
  }

  private failAll(message: string): void {
    const error = new Error(message)
    for (const pending of this.pending.values()) pending.reject(error)
    this.pending.clear()
  }
}

export const workerClient = new WorkerClient()
