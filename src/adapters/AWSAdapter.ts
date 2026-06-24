import axios from 'axios';
import { CloudAdapter, FileChunk } from './CloudAdapter';

export interface AWSPart {
  PartNumber: number;
  ETag: string;
}

export interface AWSInitContext {
  uploadId: string;
  fileKey: string;
  presignedUrls: string[];
}

export interface AWSOptions {
  getUploadContext: (file: File) => Promise<AWSInitContext>;
  completeMultipartUpload: (context: AWSInitContext, parts: AWSPart[]) => Promise<any>;
}

export class AWSAdapter implements CloudAdapter<AWSInitContext, AWSPart, any> {
  constructor(private options: AWSOptions) {}

  async initiateUpload(file: File): Promise<AWSInitContext> {
    return this.options.getUploadContext(file);
  }

  async uploadPart(
    chunk: FileChunk,
    context: AWSInitContext,
    signal: AbortSignal,
    onProgress: (loaded: number) => void
  ): Promise<AWSPart> {
    const url = context.presignedUrls[chunk.partNumber - 1];
    if (!url) {
      throw new Error(`No presigned URL provided for part ${chunk.partNumber}`);
    }

    const response = await axios.put(url, chunk.blob, {
      headers: { 'Content-Type': 'application/octet-stream' },
      signal,
      onUploadProgress: (progressEvent) => {
        if (progressEvent.loaded) {
          onProgress(progressEvent.loaded);
        }
      },
    });

    const eTag = response.headers.etag || response.headers.ETag;
    if (!eTag) {
      throw new Error(`No ETag returned from AWS for part ${chunk.partNumber}`);
    }

    return {
      PartNumber: chunk.partNumber,
      ETag: eTag,
    };
  }

  async completeUpload(context: AWSInitContext, parts: AWSPart[]): Promise<any> {
    const sortedParts = [...parts].sort((a, b) => a.PartNumber - b.PartNumber);
    return this.options.completeMultipartUpload(context, sortedParts);
  }
}
