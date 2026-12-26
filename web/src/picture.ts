import { t } from './i18n';

// Shrinks a photo in the browser before upload: phone photos are far larger than a website needs
export async function pictureData(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(t('This picture cannot be read. Use a JPEG, PNG or WebP file.'));
  });
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  // White behind see-through pictures, which JPEG cannot keep
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
}
