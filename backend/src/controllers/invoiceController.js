// import { uploadPDF } from "../services/cloudinaryService.js";

// import Batch from "../models/Batch.js";
// import Invoice from "../models/Invoice.js";
// import AuditLog from "../models/AuditLog.js";
// import { generateFileHash } from "../utils/fileHash.js";
// import { processInvoice } from "../services/invoiceProcessingService.js";

// export const uploadInvoices = async (req, res, next) => {
//   try {
//     // 1. Create a batch record
//     const batch = await Batch.create({
//       totalFiles: req.files.length,
//     });

//     // 2. Upload PDFs to Cloudinary
//     const uploadResults = await Promise.allSettled(
//       req.files.map((file) => uploadPDF(file.buffer, file.originalname)),
//     );

//     const successfulUploads = [];
//     const failedUploads = [];

//     // 3. Separate successful and failed uploads
//     uploadResults.forEach((result, index) => {
//       if (result.status === "fulfilled") {
//         successfulUploads.push({
//           file: req.files[index],
//           document: result.value,
//           fileHash: generateFileHash(req.files[index].buffer),
//         });
//       } else {
//         failedUploads.push({
//           filename: req.files[index].originalname,
//           error: result.reason.message,
//         });
//       }
//     });

//     // 4. Create invoice records in MongoDB
// const invoices = await Invoice.insertMany(
//   successfulUploads.map(({ file, document, fileHash }) => ({
//         batchId: batch._id,

//         document: {
//           publicId: document.publicId,
//           secureUrl: document.secureUrl,
//           originalName: document.originalName,
//           format: document.format,
//           resourceType: document.resourceType,
//           bytes: document.bytes,
//           fileHash,
//         },

//         status: "UPLOADED",
//       })),
//     );

//     // 5. Create audit logs
//     if (invoices.length > 0) {
//       await AuditLog.insertMany(
//         invoices.map((invoice) => ({
//           invoiceId: invoice._id,
//           action: "UPLOADED",
//           performedBy: "SYSTEM",
//           remarks: "Invoice uploaded successfully.",
//         })),
//       );
//     }

// let processedFiles = 0;
// const processingFailures = [];

// for (let index = 0; index < invoices.length; index++) {
//   const invoice = invoices[index];
//   const file = successfulUploads[index].file;

//   try {
//     await processInvoice(invoice._id, file.buffer);

//     processedFiles++;

//     console.log(`Processed successfully: ${file.originalname}`);
//   } catch (error) {
//     processingFailures.push({
//       filename: file.originalname,
//       error: error.message,
//     });

//     console.error(`Processing failed: ${file.originalname}`);
//   }
// }


//     // 6. Update batch information
//     batch.uploadedFiles = invoices.length;
//     batch.failedFiles = failedUploads.length;
//     batch.invoices = invoices.map((invoice) => invoice._id);

//     if (failedUploads.length === req.files.length) {
//       batch.status = "FAILED";
//     } else if (failedUploads.length > 0) {
//       batch.status = "PARTIALLY_FAILED";
//     } else {
//       batch.status = "COMPLETED";
//     }

//     await batch.save();

//     // 7. Return response
//     return res.status(201).json({
//       success: true,
//       message: "Invoice upload completed",

//       batch: {
//         id: batch._id,
//         totalFiles: batch.totalFiles,
//         uploadedFiles: batch.uploadedFiles,
//         failedFiles: batch.failedFiles,
//         status: batch.status,
//       },

//       invoices: invoices.map((invoice) => ({
//         id: invoice._id,
//         filename: invoice.document.originalName,
//         status: invoice.status,
//       })),

//       failedUploads,
//     });
//   } catch (error) {
//     next(error);
//   }
// };

import { uploadPDF } from "../services/cloudinaryService.js";
import { processInvoice } from "../services/invoiceProcessingService.js";
import { generateFileHash } from "../utils/fileHash.js";

import Batch from "../models/Batch.js";
import Invoice from "../models/Invoice.js";
import AuditLog from "../models/AuditLog.js";

export const uploadInvoices = async (req, res, next) => {
  try {
    // 1. Create a batch record
    const batch = await Batch.create({
      totalFiles: req.files.length,
    });

    // 2. Upload PDFs to Cloudinary
    const uploadResults = await Promise.allSettled(
      req.files.map((file) => uploadPDF(file.buffer, file.originalname))
    );

    const successfulUploads = [];
    const failedUploads = [];

    uploadResults.forEach((result, index) => {
      if (result.status === "fulfilled") {
        successfulUploads.push({
          file: req.files[index],
          document: result.value,
          fileHash: generateFileHash(req.files[index].buffer),
        });
      } else {
        failedUploads.push({
          filename: req.files[index].originalname,
          error: result.reason.message,
        });
      }
    });

    // 3. Save successfully uploaded invoices in MongoDB
    const invoices = await Invoice.insertMany(
      successfulUploads.map(({ document, fileHash }) => ({
        batchId: batch._id,
        document: {
          publicId: document.publicId,
          secureUrl: document.secureUrl,
          originalName: document.originalName,
          format: document.format,
          resourceType: document.resourceType,
          bytes: document.bytes,
          fileHash,
        },
        status: "UPLOADED",
      }))
    );

    // 4. Record upload activity
    if (invoices.length > 0) {
      await AuditLog.insertMany(
        invoices.map((invoice) => ({
          invoiceId: invoice._id,
          action: "UPLOADED",
          performedBy: "SYSTEM",
          remarks: "Invoice uploaded successfully.",
        }))
      );
    }

    // 5. Process invoices sequentially
    let processedFiles = 0;
    const processingFailures = [];

    for (let index = 0; index < invoices.length; index++) {
      const invoice = invoices[index];
      const file = successfulUploads[index].file;

      try {
        await processInvoice(invoice._id, file.buffer);

        processedFiles++;

        console.log(`Processed successfully: ${file.originalname}`);
      } catch (error) {
        processingFailures.push({
          filename: file.originalname,
          error: error.message,
        });

        console.error(`Processing failed: ${file.originalname}`);
      }
    }

    // 6. Update batch statistics
    const totalFailedFiles =
      failedUploads.length + processingFailures.length;

    batch.uploadedFiles = invoices.length;
    batch.processedFiles = processedFiles;
    batch.failedFiles = totalFailedFiles;
    batch.invoices = invoices.map((invoice) => invoice._id);

    if (totalFailedFiles === req.files.length) {
      batch.status = "FAILED";
    } else if (totalFailedFiles > 0) {
      batch.status = "PARTIALLY_FAILED";
    } else {
      batch.status = "COMPLETED";
    }

    await batch.save();

    // 7. Send response
    return res.status(201).json({
      success: true,
      message: "Invoice upload and processing completed.",
      batch: {
        id: batch._id,
        totalFiles: batch.totalFiles,
        uploadedFiles: batch.uploadedFiles,
        processedFiles: batch.processedFiles,
        failedFiles: batch.failedFiles,
        status: batch.status,
      },
      invoices: await Promise.all(
        invoices.map(async (invoice) => {
          const updatedInvoice = await Invoice.findById(invoice._id);

          return {
            id: updatedInvoice._id,
            filename: updatedInvoice.document.originalName,
            status: updatedInvoice.status,
            isDuplicate: updatedInvoice.duplicate.isDuplicate,
            validation: updatedInvoice.validation,
          };
        })
      ),
      failedUploads,
      processingFailures,
    });
  } catch (error) {
    next(error);
  }
};