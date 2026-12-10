import { appConfig, getResolvedPublicApiConfig } from '../config/appConfig';

export const MAX_PACKING_VIDEO_MB = appConfig.mediaUpload.maxVideoMb;
export const MAX_PACKING_VIDEO_BYTES = MAX_PACKING_VIDEO_MB * 1024 * 1024; // 25 MB

export interface PackingVideoUploadResult {
  secureUrl: string;
  publicId: string;
  fileName: string;
}

/**
 * Uploads a verification or walkthrough video directly to Cloudinary using XMLHttpRequest
 * so we can report real-time upload progress (0% -> 100%).
 */
export function uploadPackingVideoToCloudinary(
  file: File,
  onProgress?: (percent: number) => void
): Promise<PackingVideoUploadResult> {
  return new Promise((resolve, reject) => {
    const resolved = getResolvedPublicApiConfig();
    const cloudName = resolved.cloudinaryCloudName;
    const uploadPreset = resolved.cloudinaryUploadPreset;

    if (!cloudName || !uploadPreset) {
      reject(
        new Error(
          'Media upload is not configured yet. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET in .env or Super Admin API Integrations.'
        )
      );
      return;
    }

    if (file.size > MAX_PACKING_VIDEO_BYTES) {
      reject(
        new Error(
          `Video file exceeds the ${MAX_PACKING_VIDEO_MB} MB limit. Please upload a shorter video.`
        )
      );
      return;
    }

    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
      cloudName
    )}/video/upload`;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', uploadPreset);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(
          99,
          Math.max(1, Math.round((event.loaded / event.total) * 100))
        );
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText) as {
            secure_url?: string;
            url?: string;
            public_id?: string;
          };
          const secureUrl = parsed.secure_url || parsed.url || '';
          const publicId = parsed.public_id || '';
          if (!secureUrl) {
            reject(
              new Error('Video upload did not return a valid playback link.')
            );
            return;
          }
          onProgress?.(100);
          resolve({
            secureUrl,
            publicId,
            fileName: file.name,
          });
        } catch {
          reject(new Error('Unable to process video upload response.'));
        }
      } else {
        reject(
          new Error(
            'Unable to upload video right now. Please check your connection and try again.'
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          'Network error while uploading video. Please try again.'
        )
      );
    };

    xhr.send(formData);
  });
}
