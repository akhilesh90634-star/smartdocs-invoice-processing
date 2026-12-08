import cloudinary from "../config/cloudinary.js";

export const generatePDFUrl = (publicId) => {
  return cloudinary.utils.private_download_url(publicId, "pdf", {
    resource_type: "image",
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + 3600,
  });
};
