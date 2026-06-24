import { MultipartUploader } from '../src/core/uploader';
import { CloudAdapter, FileChunk } from '../src/adapters/CloudAdapter';

class MockAdapter implements CloudAdapter<string, number, string> {
  initiateUpload = jest.fn().mockResolvedValue('mock-init-context');
  uploadPart = jest.fn().mockImplementation(async (chunk: FileChunk) => {
    return chunk.partNumber;
  });
  completeUpload = jest.fn().mockResolvedValue('success');
}

describe('MultipartUploader', () => {
  it('should orchestrate file chunking and uploading', async () => {
    const mockFile = {
      size: 25 * 1024 * 1024, // 25MB
      slice: jest.fn().mockReturnValue(new Blob()),
    } as unknown as File;

    const adapter = new MockAdapter();
    const uploader = new MultipartUploader(adapter, { chunkSize: 10 * 1024 * 1024, maxConcurrency: 2 });

    const result = await uploader.upload(mockFile);

    expect(result).toBe('success');
    expect(adapter.initiateUpload).toHaveBeenCalledWith(mockFile);
    expect(adapter.uploadPart).toHaveBeenCalledTimes(3); // 10MB, 10MB, 5MB
    expect(adapter.completeUpload).toHaveBeenCalledWith('mock-init-context', [1, 2, 3]);
  });
});
