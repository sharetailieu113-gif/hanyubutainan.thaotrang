import { useQuery } from '@tanstack/react-query';
import { supabase } from './supabase';
import { safeName } from './util';

const BUCKET = 'media';

export async function uploadFile(userId: string, folder: string, file: File): Promise<string> {
  const path = `${userId}/${folder}/${crypto.randomUUID()}-${safeName(file.name)}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) throw new Error(`Tải lên thất bại: ${error.message}`);
  return path;
}

export async function removeFile(path: string) {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw new Error(`Xóa file thất bại: ${error.message}`);
}

export async function signedUrl(path: string, expires = 3600): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, expires);
  if (error || !data) throw new Error(error?.message ?? 'Không tạo được liên kết');
  return data.signedUrl;
}

export function useSignedUrl(path?: string | null) {
  return useQuery({
    queryKey: ['signed', path],
    queryFn: () => signedUrl(path!),
    enabled: Boolean(path),
    staleTime: 50 * 60 * 1000
  });
}
