// import Invoice from "../models/Invoice.js";
// import AuditLog from "../models/AuditLog.js";

// import { extractInvoiceData } from "./geminiService.js";
// import { validateInvoice } from "./invoiceValidationService.js";
// import { findDuplicateInvoice } from "./duplicateDetectionService.js";

// export const processInvoice = async (invoiceId, fileBuffer) => {
//   try {
//     // 1. Mark invoice as processing
//     await Invoice.findByIdAndUpdate(invoiceId, {
//       status: "PROCESSING",
//     });

//     // 2. Extract invoice information using Gemini
//     const extractedData = await extractInvoiceData(fileBuffer);

//     // 3. Validate extracted invoice information
//     const validation = validateInvoice(extractedData);

//     // 4. Check for duplicate invoices
//     const invoice = await Invoice.findById(invoiceId);

// const duplicate = await findDuplicateInvoice({
//   fileHash: invoice.document.fileHash,
//   extractedData,
//   currentInvoiceId: invoice._id,
// });

//     // 5. Save processing results
//     invoice.extractedData = extractedData;
//     invoice.validation = validation;
//     invoice.duplicate = {
//       isDuplicate: duplicate.isDuplicate,
//       matchedInvoice: duplicate.matchedInvoice,
//     };

//     // 6. Determine invoice status
//     if (duplicate.isDuplicate || !validation.isValid) {
//       invoice.status = "NEEDS_REVIEW";
//     } else {
//       invoice.status = "NEEDS_REVIEW";
//     }

//     await invoice.save();

//     // 7. Record extraction completion
//     await AuditLog.create({
//       invoiceId: invoice._id,
//       action: "EXTRACTION_COMPLETED",
//       performedBy: "SYSTEM",
//       remarks: "Gemini invoice extraction completed.",
//     });

//     // 8. Record validation completion
//     await AuditLog.create({
//       invoiceId: invoice._id,
//       action: "VALIDATION_COMPLETED",
//       performedBy: "SYSTEM",
//       remarks: "Invoice business validation completed.",
//     });

//     if (duplicate.isDuplicate) {
//       await AuditLog.create({
//         invoiceId: invoice._id,
//         action: "DUPLICATE_DETECTED",
//         performedBy: "SYSTEM",
//         remarks: duplicate.reason,
//       });
//     }

//     return invoice;
//   } catch (error) {
//     await Invoice.findByIdAndUpdate(invoiceId, {
//       status: "FAILED",
//     });

//     await AuditLog.create({
//       invoiceId,
//       action: "PROCESSING_FAILED",
//       performedBy: "SYSTEM",
//       remarks: error.message,
//     });

//     throw error;
//   }
// };

import Invoice from "../models/Invoice.js";
import AuditLog from "../models/AuditLog.js";

import { extractInvoiceData } from "./geminiService.js";
import { validateInvoice } from "./invoiceValidationService.js";
import { findDuplicateInvoice } from "./duplicateDetectionService.js";

export const processInvoice = async (invoiceId, fileBuffer) => {
  try {
    // 1. Mark invoice as processing
    const invoice = await Invoice.findByIdAndUpdate(
      invoiceId,
      { status: "PROCESSING" },
      { returnDocument: "after" },
    );

    if (!invoice) {
      throw new Error("Invoice not found.");
    }

    // 2. Extract invoice information using Gemini
    const extractedData = await extractInvoiceData(fileBuffer);

    // 3. Validate extracted information
    const validation = validateInvoice(extractedData);

    // 4. Check for duplicate invoices
    const duplicate = await findDuplicateInvoice({
      fileHash: invoice.document.fileHash,
      extractedData,
      currentInvoiceId: invoice._id,
    });

    // 5. Save processing results
    invoice.extractedData = extractedData;
    invoice.validation = validation;

    invoice.duplicate = {
      isDuplicate: duplicate.isDuplicate,
      matchedInvoice: duplicate.matchedInvoice,
    };

    // All extracted invoices require human review
    invoice.status = "NEEDS_REVIEW";

    await invoice.save();

    // 6. Record extraction completion
    await AuditLog.create({
      invoiceId: invoice._id,
      action: "EXTRACTION_COMPLETED",
      performedBy: "SYSTEM",
      remarks: "Gemini invoice extraction completed.",
    });

    // 7. Record validation completion
    await AuditLog.create({
      invoiceId: invoice._id,
      action: "VALIDATION_COMPLETED",
      performedBy: "SYSTEM",
      remarks: "Invoice business validation completed.",
    });

    // 8. Record duplicate detection
    if (duplicate.isDuplicate) {
      await AuditLog.create({
        invoiceId: invoice._id,
        action: "DUPLICATE_DETECTED",
        performedBy: "SYSTEM",
        remarks: duplicate.reason,
      });
    }

    return invoice;
  } catch (error) {
    // Mark invoice as failed
    await Invoice.findByIdAndUpdate(invoiceId, {
      status: "FAILED",
    });

    // Record processing failure
    await AuditLog.create({
      invoiceId,
      action: "PROCESSING_FAILED",
      performedBy: "SYSTEM",
      remarks: error.message,
    });

    throw error;
  }
};
