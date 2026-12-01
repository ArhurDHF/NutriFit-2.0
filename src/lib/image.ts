/**
 * Reduz e reconverte a imagem no navegador antes do envio (RNF11):
 * diminui o upload e descarta metadados EXIF, como a localização da foto.
 */
export async function prepareImage(file: File, maxSize = 1024): Promise<{ base64: string; mimeType: 'image/jpeg'; preview: string; bytes: number }> {
  if (!file.type.startsWith('image/')) throw new Error('Selecione um arquivo de imagem');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a imagem');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
  const base64 = dataUrl.split(',')[1];
  return { base64, mimeType: 'image/jpeg', preview: dataUrl, bytes: Math.round((base64.length * 3) / 4) };
}
