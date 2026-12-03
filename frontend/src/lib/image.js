// Turn a chosen photo into a small square avatar (data URL) in the browser, so the upload is
// tiny (~20–60 KB) and the API never handles large files. Matches the API limit (≤ 200 KB).
const MAX_INPUT_BYTES = 15 * 1024 * 1024;
const MAX_OUTPUT_CHARS = 270_000;

export async function imageFileToAvatar(file, size = 256) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Choose a JPEG, PNG or WebP photo');
  if (file.size > MAX_INPUT_BYTES) throw new Error('That photo is over 15 MB');

  const bitmap = await createImageBitmap(file); // respects the photo's EXIF rotation
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  // Centre crop to a square, then scale down.
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close?.();

  for (let quality = 0.86; quality >= 0.4; quality -= 0.15) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length <= MAX_OUTPUT_CHARS) return url;
  }
  throw new Error('Could not make that photo small enough. Try another one.');
}
