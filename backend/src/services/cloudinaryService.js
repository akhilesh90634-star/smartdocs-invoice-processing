import cloudinary from "../config/cloudinary.js";
import { Readable } from "stream";

export const uploadPDF = (fileBuffer, originalName) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "invoice-processing/invoices",
        resource_type: "image",
        type: "authenticated",
        format: "pdf",
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve({
          publicId: result.public_id,
          secureUrl: result.secure_url,
          format: result.format,
          resourceType: result.resource_type,
          originalName,
          bytes: result.bytes,
        });
      }
    );

    Readable.from(fileBuffer).pipe(uploadStream);
  });
};