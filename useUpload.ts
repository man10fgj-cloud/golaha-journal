import { useState } from "react";
import { trpc } from "@/_core/trpc";

/**
 * Three-step upload through the platform's storage: ask for a signed URL, PUT
 * the bytes straight to storage, then commit so the file is indexed.
 */
export function useScreenshotUpload() {
  const uploadUrl = trpc.files.uploadUrl.useMutation();
  const commit = trpc.files.commit.useMutation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File): Promise<string | null> {
    setBusy(true);
    setError(null);
    try {
      const { key, uploadUrl: url, publicPath } = await uploadUrl.mutateAsync({
        name: file.name,
        contentType: file.type || "image/png",
      });
      const res = await fetch(url, { method: "PUT", body: file, headers: { "Content-Type": file.type || "image/png" } });
      if (!res.ok) throw new Error("The upload did not complete. Please try again.");
      await commit.mutateAsync({ key, name: file.name });
      return publicPath;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  return { upload, busy, error };
}
