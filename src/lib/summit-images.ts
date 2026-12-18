import { supabase } from '@/integrations/supabase/client';
export const SUMMIT_IMAGE_BUCKET = 'summit-templates';
export async function uploadSummitImage(summitId: string, file: File, folder: 'backgrounds' | 'sources' = 'backgrounds') {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) throw new Error('Choose a PNG, JPEG or WebP image no larger than 8 MB.');
  const extension = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/webp' ? 'webp' : 'png';
  const path = `${summitId}/${folder}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(SUMMIT_IMAGE_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}
export async function signedSummitImage(path: string) {
  const { data, error } = await supabase.storage.from(SUMMIT_IMAGE_BUCKET).createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}