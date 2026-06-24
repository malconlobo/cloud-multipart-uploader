import axios from 'axios';
import { CloudAdapter, FileChunk } from './CloudAdapter';

export interface GCPInitContext {
  resumableSessionUrl: string;
}

export interface GCPOptions {
  getUploadContext: (file: File) => Promise<GCPInitContext>;
  onComplete?: (context: GCPInitContext) => Promise<any>;
}

export class GCPAdapter implements CloudAdapter<GCPInitContext, void, any> {
  constructor(private options: GCPOptions) {}

  async initiateUpload(file: File): Promise<GCPInitContext> {
    return this.options.getUploadContext(file);
  }

  async uploadPart(
    chunk: FileChunk,
    context: GCPInitContext,
    signal: AbortSignal,
    onProgress: (loaded: number) => void
  ): Promise<void> {
    const startByte = chunk.offset;
    const endByte = chunk.offset + chunk.size - 1;
    const totalSize = chunk.totalSize;

    await axios.put(context.resumableSessionUrl, chunk.blob, {
      headers: { 
        'Content-Range': `bytes ${startByte}-${endByte}/${totalSize}`
      },
      signal,
      onUploadProgress: (progressEvent) => {
        if (progressEvent.loaded) {
          onProgress(progressEvent.loaded);
        }
      },
    });
  }

  async completeUpload(context: GCPInitContext): Promise<any> {
    if (this.options.onComplete) {
      return this.options.onComplete(context);
    }
    return context;
  }
}
