import { api } from "./api";


export const uploadImage = async (file) => {
  const sig = await api("/api/uploads/signature");

  const body = new FormData();
  body.append("file", file);
  body.append("api_key", sig.apiKey);
  body.append("timestamp", sig.timestamp);
  body.append("folder", sig.folder);
  body.append("allowed_formats", sig.allowedFormats);
  body.append("signature", sig.signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, {
    method: "POST",
    body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || "Photo upload failed");
  return data.secure_url;
};