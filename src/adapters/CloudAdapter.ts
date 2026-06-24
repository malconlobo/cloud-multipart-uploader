export interface FileChunk {
  blob: Blob;
  partNumber: number;
  size: number;
  offset: number;
  totalSize: number;
}

export interface UploadProgress {
  loaded: number;
  total: number;
  partNumber: number;
}

export interface CloudAdapter<InitContext, UploadContext, FinalResult> {
  initiateUpload(file: File): Promise<InitContext>;
  
  uploadPart(
    chunk: FileChunk,
    context: InitContext,
    signal: AbortSignal,
    onProgress: (loaded: number) => void
  ): Promise<UploadContext>;

  completeUpload(context: InitContext, parts: UploadContext[]): Promise<FinalResult>;
}
