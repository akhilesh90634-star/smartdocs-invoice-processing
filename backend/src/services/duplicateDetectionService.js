import Invoice from "../models/Invoice.js";

const normalize = (value) => {
  return value?.toLowerCase().replace(/[^a-z0-9]/g, "") || "";
};

export const findDuplicateInvoice = async ({
  fileHash,
  extractedData,
  currentInvoiceId,
}) => {
  // 1. Check whether the exact PDF was uploaded before
  if (fileHash) {
const fileMatch = await Invoice.findOne({
  "document.fileHash": fileHash,
  _id: { $ne: currentInvoiceId },
}).select("_id document.originalName");

    if (fileMatch) {
      return {
        isDuplicate: true,
        matchedInvoice: fileMatch._id,
        reason: "The same PDF file has already been uploaded.",
      };
    }
  }

  // 2. Check vendor name + invoice number
  if (extractedData?.vendorName && extractedData?.invoiceNumber) {
    const invoiceNumber = normalize(extractedData.invoiceNumber);

const candidates = await Invoice.find({
  "extractedData.invoiceNumber": {
    $regex: `^${extractedData.invoiceNumber.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
    $options: "i",
  },
  _id: { $ne: currentInvoiceId },
}).select("_id extractedData.vendorName extractedData.invoiceNumber");

    const identityMatch = candidates.find((invoice) => {
      return (
        normalize(invoice.extractedData.vendorName) ===
          normalize(extractedData.vendorName) &&
        normalize(invoice.extractedData.invoiceNumber) === invoiceNumber
      );
    });

    if (identityMatch) {
      return {
        isDuplicate: true,
        matchedInvoice: identityMatch._id,
        reason: "An invoice with the same vendor and invoice number already exists.",
      };
    }
  }

  return {
    isDuplicate: false,
    matchedInvoice: null,
    reason: null,
  };
};