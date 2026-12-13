"use client";

// The player's own stickers, in the public `stickers` bucket under their
// user id. Uploaded and listed straight from the browser; storage policies
// keep everyone to their own folder.

import { createClient } from "@/utils/supabase/client";

const BUCKET = "stickers";

const userId = async () => {
  const { data } = await createClient().auth.getUser();
  if (!data.user) throw new Error("Not logged in");
  return data.user.id;
};

const urlOf = (path: string) => createClient().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

/** Newest first */
export const listOwnStickers = async () => {
  const uid = await userId();
  const { data, error } = await createClient()
    .storage.from(BUCKET)
    .list(uid, { limit: 500, sortBy: { column: "created_at", order: "desc" } });
  if (error) throw error;
  return data.filter((f) => f.name.endsWith(".webp")).map((f) => ({ path: `${uid}/${f.name}`, src: urlOf(`${uid}/${f.name}`) }));
};

/** A file already shrunk to WebP */
export const uploadOwnSticker = async (file: File) => {
  const path = `${await userId()}/${crypto.randomUUID()}.webp`;
  const { error } = await createClient().storage.from(BUCKET).upload(path, file, {
    contentType: "image/webp",
    cacheControl: "31536000",
  });
  if (error) throw error;
  return { path, src: urlOf(path) };
};

export const deleteOwnSticker = async (path: string) => {
  const { error } = await createClient().storage.from(BUCKET).remove([path]);
  if (error) throw error;
};
