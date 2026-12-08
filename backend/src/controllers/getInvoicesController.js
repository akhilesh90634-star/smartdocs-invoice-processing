import mongoose from "mongoose";

import Invoice from "../models/Invoice.js";
import AuditLog from "../models/AuditLog.js";
import { generatePDFUrl } from "../services/pdfUrlService.js";
import { findDuplicateMatchInInvoices } from "../services/invoiceDuplicateMatchService.js";
import { validateReviewedInvoice } from "../services/invoiceReviewValidationService.js";
import { createReadinessResult } from "../services/invoiceReadinessService.js";

const isFinalStatus = (status) => ["APPROVED", "REJECTED"].includes(status);

const getData = (invoice) => invoice.reviewedData || invoice.extractedData || null;

const toListItem = (invoice, allInvoices) => {
  const data = getData(invoice);
  const hasExtraction = Boolean(data);
  const duplicateMatch = hasExtraction
    ? findDuplicateMatchInInvoices(invoice, allInvoices)
    : null;
  const validation = hasExtraction ? validateReviewedInvoice(data) : null;
  const readiness = hasExtraction
    ? createReadinessResult(validation, duplicateMatch, invoice.status)
    : {
        code: "NOT_READY",
        label: "AWAITING EXTRACTION",
        canApprove: false,
        issueCount: 0,
        issues: [],
        message: "Invoice extraction has not completed.",
      };

  let status = invoice.status;
  if (
    hasExtraction &&
    !isFinalStatus(status) &&
    !["FAILED", "UPLOADED", "PROCESSING"].includes(status)
  ) {
    status = readiness.canApprove ? "READY_FOR_APPROVAL" : "NEEDS_REVIEW";
  }

  return {
    id: invoice._id,
    filename: invoice.document?.originalName,
    vendorName: data?.vendorName,
    invoiceNumber: data?.invoiceNumber,
    totalAmount: data?.totalAmount,
    currency: data?.currency,
    validation: validation || invoice.validation,
    readiness,
    isDuplicate: Boolean(duplicateMatch),
    duplicateMatch: duplicateMatch || null,
    status,
    createdAt: invoice.createdAt,
  };
};

export const getInvoices = async (req, res, next) => {
  try {
    const invoices = await Invoice.find()
      .sort({ createdAt: 1, _id: 1 })
      .select(
        "document.originalName document.fileHash extractedData reviewedData validation duplicate status createdAt"
      )
      .lean();

    const rows = invoices
      .map((invoice) => toListItem(invoice, invoices))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    return res.status(200).json({
      success: true,
      count: rows.length,
      invoices: rows,
    });
  } catch (error) {
    next(error);
  }
};

export const getInvoiceById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID.",
      });
    }

    const invoice = await Invoice.findById(id).select("-document.secureUrl");
    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    const otherInvoices = await Invoice.find({ _id: { $ne: invoice._id } })
      .select("document.originalName document.fileHash extractedData reviewedData createdAt")
      .lean();

    const invoiceObject = invoice.toObject();
    const data = getData(invoiceObject);
    const duplicateMatch = data
      ? findDuplicateMatchInInvoices(invoiceObject, otherInvoices)
      : null;
    const validation = data ? validateReviewedInvoice(data) : invoiceObject.validation;
    const readiness = data
      ? createReadinessResult(validation, duplicateMatch, invoice.status)
      : {
          code: "NOT_READY",
          label: "AWAITING EXTRACTION",
          canApprove: false,
          issueCount: 0,
          issues: [],
          message: "Invoice extraction has not completed.",
        };

    invoiceObject.readiness = readiness;
    if (data) {
      invoiceObject.validation = validation;
      invoiceObject.duplicate = {
        ...(invoiceObject.duplicate || {}),
        isDuplicate: Boolean(duplicateMatch),
        matchedInvoice: duplicateMatch?.id || null,
      };

      if (
        !isFinalStatus(invoiceObject.status) &&
        !["FAILED", "UPLOADED", "PROCESSING"].includes(invoiceObject.status)
      ) {
        invoiceObject.status = readiness.canApprove
          ? "READY_FOR_APPROVAL"
          : "NEEDS_REVIEW";
      }
    }

    const pdfUrl = generatePDFUrl(invoice.document.publicId);
    const auditLogs = await AuditLog.find({ invoiceId: invoice._id }).sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      invoice: invoiceObject,
      pdfUrl,
      duplicateMatch: duplicateMatch || null,
      readiness,
      auditLogs,
    });
  } catch (error) {
    next(error);
  }
};
