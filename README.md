# ☁️ Cloud Multipart Uploader

A lightweight, framework-agnostic library for effortlessly managing highly concurrent multipart file uploads to AWS S3, Azure Blob Storage, and Google Cloud Storage directly from the browser.

Stop writing complex chunking, retry, and concurrency logic. Let `cloud-multipart-uploader` handle the heavy lifting while you focus on your app!

---

## ✨ Features
* **🚀 Blazing Fast:** Uploads chunks concurrently to maximize bandwidth utilization.
* **🛡️ Bulletproof:** Built-in exponential backoff retries for failed chunks (perfect for spotty mobile networks).
* **🧠 Memory Efficient:** Slices files seamlessly without loading the entire payload into RAM.
* **🌐 Framework Agnostic:** Zero dependencies on React, Vue, or Angular. Works perfectly in vanilla JS.
* **☁️ Any Cloud:** Pluggable adapter architecture supports AWS, Azure, GCP, or your custom on-premise solutions.
* **📊 Real-time Progress:** Built-in progress tracking for beautiful loading bars.

---

## 📦 Installation

Install via NPM or Yarn:

```bash
npm install cloud-multipart-uploader
# or
yarn add cloud-multipart-uploader
```

---

## 💻 Quick Start (AWS S3)

Because you shouldn't ship your AWS Secret Keys to the frontend, this library expects you to generate "Presigned URLs" from your secure backend.

### 1. Initialize the Adapter & Uploader

```javascript
import { MultipartUploader, AWSAdapter } from 'cloud-multipart-uploader';

// 1. Create the AWS Adapter
const awsAdapter = new AWSAdapter({
  // Called before the upload begins. 
  // Call your backend to generate Presigned URLs for each chunk.
  getUploadContext: async (file) => {
    const response = await fetch('/api/upload/initiate', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, size: file.size })
    });
    return await response.json(); // Must return { uploadId, fileKey, presignedUrls: string[] }
  },
  
  // Called after all chunks successfully finish uploading.
  // Call your backend to finalize the file in S3.
  completeMultipartUpload: async (context, parts) => {
    await fetch('/api/upload/complete', {
      method: 'POST',
      body: JSON.stringify({
        uploadId: context.uploadId,
        fileKey: context.fileKey,
        parts // Array of { ETag, PartNumber }
      })
    });
  }
});

// 2. Initialize the Uploader Engine
const uploader = new MultipartUploader(awsAdapter, {
  chunkSize: 5 * 1024 * 1024, // 5MB chunks (Minimum required by AWS)
  maxConcurrency: 3,          // Upload 3 chunks simultaneously
  maxRetries: 3,              // Retry a failed chunk 3 times before giving up
  onProgress: ({ loaded, total }) => {
    console.log(`Upload Progress: ${Math.round((loaded / total) * 100)}%`);
  }
});
```

### 2. Trigger the Upload

```javascript
// Grab a file from an <input type="file" /> or Drag & Drop event
const file = document.getElementById('file-input').files[0];

try {
  await uploader.upload(file);
  console.log("Upload Complete! 🎉");
} catch (error) {
  console.error("Upload Failed:", error);
}
```

---

## 📚 API Reference

### `MultipartUploader(adapter, options)`

The core orchestrator engine.

**Options:**
| Property | Type | Default | Description |
|---|---|---|---|
| `chunkSize` | `number` | `10485760` (10MB) | The size of each slice in bytes. (AWS requires min 5MB). |
| `maxConcurrency` | `number` | `3` | Maximum number of chunks to upload simultaneously. |
| `maxRetries` | `number` | `3` | Number of times to retry a failed chunk using exponential backoff. |
| `onProgress` | `function` | `undefined` | Callback fired when chunks complete. Returns `{ loaded, total }`. |

### `AWSAdapter(config)`

The bridge that connects the core engine to AWS S3.

**Config:**
* `getUploadContext(file: File): Promise<AWSInitContext>`
  Your function to securely fetch an `uploadId`, a `fileKey`, and an array of `presignedUrls` from your backend.
* `completeMultipartUpload(context: AWSInitContext, parts: AWSPart[]): Promise<any>`
  Your function to notify your backend that all chunks are uploaded, providing the `ETags` so AWS can stitch them together.

---

### `AzureAdapter(config)`

Built-in adapter for **Azure Blob Storage**. Designed to utilize Azure SAS URLs and upload chunks as "Blocks" using Block IDs.

```javascript
import { MultipartUploader, AzureAdapter } from 'cloud-multipart-uploader';

const azureAdapter = new AzureAdapter({
  // 1. Fetch an Azure SAS URL and generated Block IDs from your backend
  getUploadContext: async (file) => {
    const response = await fetch('/api/azure/initiate', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name })
    });
    // Must return { sasUrl: string, blockIds: string[] }
    return await response.json(); 
  },
  
  // 2. Call your backend to commit the block list in Azure
  completeMultipartUpload: async (context, parts) => {
    await fetch('/api/azure/commit', {
      method: 'POST',
      body: JSON.stringify({ 
        sasUrl: context.sasUrl, 
        blockList: parts // Array of Block IDs
      })
    });
  }
});

const uploader = new MultipartUploader(azureAdapter, { chunkSize: 4 * 1024 * 1024 });
```

---

### `GCPAdapter(config)`

Built-in adapter for **Google Cloud Storage**. Designed to hook into GCP's native "Resumable Upload Sessions" using byte-range `PUT` requests.

```javascript
import { MultipartUploader, GCPAdapter } from 'cloud-multipart-uploader';

const gcpAdapter = new GCPAdapter({
  // 1. Call your backend to request a GCP Resumable Session URL
  getUploadContext: async (file) => {
    const response = await fetch('/api/gcp/initiate', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, contentType: file.type })
    });
    // Must return { resumableSessionUrl: string }
    return await response.json(); 
  },
  
  // 2. Notify your backend that all byte ranges have successfully uploaded
  completeMultipartUpload: async (context, parts) => {
    await fetch('/api/gcp/complete', {
      method: 'POST',
      body: JSON.stringify({ resumableSessionUrl: context.resumableSessionUrl })
    });
  }
});

const uploader = new MultipartUploader(gcpAdapter, { chunkSize: 5 * 1024 * 1024 });
```

---

## 🤝 Contributing
Pull requests to add custom adapters for on-premise storage solutions (like MinIO or Ceph) or bug fixes are highly encouraged!

## 📄 License
[MIT](LICENSE)
