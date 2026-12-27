import crypto from "crypto";

const FOLDER = "teampulse/employees";
const ALLOWED_FORMATS = "jpg,jpeg,png,webp";


// GET /api/uploads/signature   (any logged-in user)
export const getUploadSignature = (req, res) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return res.status(503).json({ success: false, message: "Photo upload is not configured on the server" });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  // Cloudinary signs the parameters sorted by name: "a=1&b=2" + api_secret
  const toSign = `allowed_formats=${ALLOWED_FORMATS}&folder=${FOLDER}&timestamp=${timestamp}`;
  const signature = crypto.createHash("sha1").update(toSign + apiSecret).digest("hex");

  res.json({
    success: true,
    cloudName,
    apiKey,
    timestamp,
    folder: FOLDER,
    allowedFormats: ALLOWED_FORMATS,
    signature,
  });
};