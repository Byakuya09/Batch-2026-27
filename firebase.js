const CLOUD_NAME = "goc0efqy";
const UPLOAD_PRESET = "batch_videos";

export async function upload(folder, file) {
  if (folder === "videos") {
    if (!file.type.startsWith("video/")) throw Error("Choose a video file.");
    if (file.size > 100 * 1048576) throw Error("Video is too large (limit 100 MB).");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("upload_preset", UPLOAD_PRESET);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/video/upload`, {
      method: "POST",
      body: fd
    });
    const data = await res.json();
    if (!res.ok) throw Error(data.error?.message || "Video upload failed.");
    return { url: data.secure_url, path: data.public_id };
  }
  if (!file.type.startsWith("image/")) throw Error("Choose an image file.");
  if (file.size > 15 * 1048576) throw Error("File is too large (limit 15 MB).");
  return compressImage(file);
}
