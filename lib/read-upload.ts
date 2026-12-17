/**
 * Reads a picked file for upload to Supabase Storage.
 *
 * On iOS/Android the picker returns a file:// path, so the extension comes from the path, as it
 * always has. In the browser it returns a blob: or data: URI with no extension, so the type is
 * read from the file itself.
 */
export async function readUpload(
  uri: string,
  kind: "image" | "video",
  fallbackExtension: string
): Promise<{ body: ArrayBuffer; extension: string; contentType: string }> {
  const response = await fetch(uri);

  if (uri.startsWith("blob:") || uri.startsWith("data:")) {
    const blob = await response.blob();
    const contentType = blob.type || `${kind}/${fallbackExtension}`;
    const subtype = contentType.split("/")[1]?.split(";")[0] || fallbackExtension;
    const extension = subtype === "jpeg" ? "jpg" : subtype === "quicktime" ? "mov" : subtype;
    return { body: await blob.arrayBuffer(), extension, contentType };
  }

  const body = await response.arrayBuffer();
  const extension = uri.split(".").pop()?.toLowerCase() || fallbackExtension;
  const contentType = kind === "image" ? `image/${extension === "jpg" ? "jpeg" : extension}` : `video/${extension}`;
  return { body, extension, contentType };
}
