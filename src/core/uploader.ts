import { CloudAdapter, FileChunk } from '../adapters/CloudAdapter';
import { runWithConcurrencyLimit, AsyncFunction } from './concurrency';

export interface MultipartUploaderOptions {
  chunkSize?: number;
  maxConcurrency?: number;
  maxRetries?: number;
  onProgress?: (progress: { loaded: number; total: number }) => void;
}

const DEFAULT_OPTIONS = {
  chunkSize: 10 * 1024 * 1024,
  maxConcurrency: 3,
  maxRetries: 3,
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class MultipartUploader<InitContext, UploadContext, FinalResult> {
  private options: typeof DEFAULT_OPTIONS & MultipartUploaderOptions;
  private adapter: CloudAdapter<InitContext, UploadContext, FinalResult>;

  constructor(
    adapter: CloudAdapter<InitContext, UploadContext, FinalResult>,
    options?: MultipartUploaderOptions
  ) {
    this.adapter = adapter;
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  private splitFile(file: File): FileChunk[] {
    const chunks: FileChunk[] = [];
    let offset = 0;
    let partNumber = 1;

    while (offset < file.size) {
      const end = Math.min(offset + this.options.chunkSize, file.size);
      chunks.push({
        blob: file.slice(offset, end),
        partNumber,
        size: end - offset,
        offset,
        totalSize: file.size
      });
      offset = end;
      partNumber++;
    }

    return chunks;
  }

  private async uploadPartWithRetry(
    chunk: FileChunk,
    initContext: InitContext,
    signal: AbortSignal,
    onProgress: (loaded: number) => void
  ): Promise<UploadContext> {
    let attempt = 0;

    while (attempt <= this.options.maxRetries) {
      try {
        if (signal.aborted) throw new Error('Upload aborted');
        return await this.adapter.uploadPart(chunk, initContext, signal, onProgress);
      } catch (error: any) {
        if (signal.aborted) throw error;
        if (attempt === this.options.maxRetries) {
          throw new Error(`Failed to upload part ${chunk.partNumber} after ${this.options.maxRetries + 1} attempts. Original error: ${error.message}`);
        }
        const baseDelay = Math.pow(2, attempt) * 1000;
        const jitter = Math.random() * 1000;
        await delay(baseDelay + jitter);
        attempt++;
      }
    }
    throw new Error('Unreachable code reached in upload retry loop');
  }

  public async upload(
    file: File,
    controller: AbortController = new AbortController()
  ): Promise<FinalResult> {
    const chunks = this.splitFile(file);
    const totalBytes = file.size;
    let uploadedBytes = 0;
    const chunkProgressTracker: Record<number, number> = {};

    try {
      const initContext = await this.adapter.initiateUpload(file);
      const uploadTasks: AsyncFunction<UploadContext>[] = chunks.map((chunk) => {
        return async () => {
          return await this.uploadPartWithRetry(
            chunk,
            initContext,
            controller.signal,
            (loaded: number) => {
              const previousLoaded = chunkProgressTracker[chunk.partNumber] || 0;
              const increment = loaded - previousLoaded;
              uploadedBytes += increment;
              chunkProgressTracker[chunk.partNumber] = loaded;

              if (this.options.onProgress) {
                this.options.onProgress({ loaded: uploadedBytes, total: totalBytes });
              }
            }
          );
        };
      });

      const uploadedParts = await runWithConcurrencyLimit(uploadTasks, this.options.maxConcurrency);
      return await this.adapter.completeUpload(initContext, uploadedParts);
    } catch (error) {
      controller.abort();
      throw error;
    }
  }
}
