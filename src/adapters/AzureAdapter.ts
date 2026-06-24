import axios from 'axios';
import { CloudAdapter, FileChunk } from './CloudAdapter';

export interface AzureInitContext {
  sasUrl: string;
  blobName: string;
}

export interface AzureOptions {
  getUploadContext: (file: File) => Promise<AzureInitContext>;
  completeBlockList: (context: AzureInitContext, blockIds: string[]) => Promise<any>;
}

export class AzureAdapter implements CloudAdapter<AzureInitContext, string, any> {
  constructor(private options: AzureOptions) {}

  async initiateUpload(file: File): Promise<AzureInitContext> {
    return this.options.getUploadContext(file);
  }

  private generateBlockId(partNumber: number): string {
    const paddedPart = partNumber.toString().padStart(6, '0');
    return typeof btoa !== 'undefined' 
      ? btoa(`block-${paddedPart}`) 
      : Buffer.from(`block-${paddedPart}`).toString('base64');
  }

  async uploadPart(
    chunk: FileChunk,
    context: AzureInitContext,
    signal: AbortSignal,
    onProgress: (loaded: number) => void
  ): Promise<string> {
    const blockId = this.generateBlockId(chunk.partNumber);
    const url = new URL(context.sasUrl);
    url.searchParams.append('comp', 'block');
    url.searchParams.append('blockid', blockId);

    await axios.put(url.toString(), chunk.blob, {
      headers: { 'Content-Type': 'application/octet-stream' },
      signal,
      onUploadProgress: (progressEvent) => {
        if (progressEvent.loaded) {
          onProgress(progressEvent.loaded);
        }
      },
    });

    return blockId;
  }

  async completeUpload(context: AzureInitContext, parts: string[]): Promise<any> {
    return this.options.completeBlockList(context, parts);
  }
}
