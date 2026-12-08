import mongoose from "mongoose";

import Invoice from "../models/Invoice.js";
import AuditLog from "../models/AuditLog.js";

import { invoiceExtractionSchema } from "../schemas/invoiceExtractionSchema.js";
import { assessInvoiceReadiness } from "../services/invoiceReadinessService.js";

const normalizeString = (value) => {
  if (value === null || value === undefined || String(value).trim() === "") {
    return null;
  }
  return String(value).trim();
};

const normalizeNumber = (value) => {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : value;
};

const getInvoiceData = (invoice) => {
  const source = invoice.reviewedData || invoice.extractedData;
  return source?.toObject ? source.toObject() : source;
};

const validateId = (id) => mongoose.Types.ObjectId.isValid(id);

const serializeInvoice = (invoice, readiness = null) => {
  const result = invoice.toObject();
  if (result.document) delete result.document.secureUrl;
  if (readiness) result.readiness = readiness;
  return result;
};

const applyAssessment = (invoice, assessment) => {
  invoice.validation = assessment.validation;
  invoice.duplicate = {
    isDuplicate: Boolean(assessment.duplicateMatch),
    matchedInvoice: assessment.duplicateMatch?.id || null,
  };
  invoice.status = assessment.readiness.canApprove
    ? "READY_FOR_APPROVAL"
    : "NEEDS_REVIEW";
};

const createDuplicateAuditLog = async (invoice, duplicateMatch, wasDuplicate) => {
  if (!duplicateMatch || wasDuplicate) return null;

  return AuditLog.create({
    invoiceId: invoice._id,
    action: "DUPLICATE_DETECTED",
    performedBy: "SYSTEM",
    changes: {
      before: { isDuplicate: false },
      after: { isDuplicate: true, matchedInvoice: duplicateMatch.id },
    },
    remarks: duplicateMatch.reason,
  });
};

export const saveInvoiceCorrections = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!validateId(id)) {
      return res.status(400).json({ success: false, message: "Invalid invoice ID." });
    }

    const invoice = await Invoice.findById(id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found." });
    }

    if (["APPROVED", "REJECTED"].includes(invoice.status)) {
      return res.status(409).json({
        success: false,
        message: `A ${invoice.status.toLowerCase()} invoice cannot be edited.`,
      });
    }

    const payload = req.body || {};
    const normalizedData = {
      vendorName: normalizeString(payload.vendorName),
      vendorGSTIN: normalizeString(payload.vendorGSTIN),
      invoiceNumber: normalizeString(payload.invoiceNumber),
      invoiceDate: normalizeString(payload.invoiceDate),
      dueDate: normalizeString(payload.dueDate),
      buyerName: normalizeString(payload.buyerName),
      lineItems: Array.isArray(payload.lineItems)
        ? payload.lineItems.map((item) => ({
            description: String(item.description ?? "").trim(),
            quantity: normalizeNumber(item.quantity),
            unitPrice: normalizeNumber(item.unitPrice),
            amount: normalizeNumber(item.amount),
          }))
        : [],
      subtotal: normalizeNumber(payload.subtotal),
      taxAmount: normalizeNumber(payload.taxAmount),
      totalAmount: normalizeNumber(payload.totalAmount),
      currency: normalizeString(payload.currency) || invoice.extractedData?.currency || "INR",
    };

    const parsed = invoiceExtractionSchema.safeParse(normalizedData);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Please correct the invalid invoice data.",
        errors: parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const beforeSource = getInvoiceData(invoice);
    const before = beforeSource?.toObject
      ? beforeSource.toObject()
      : beforeSource;
    const wasDuplicate = Boolean(invoice.duplicate?.isDuplicate);

    const assessment = await assessInvoiceReadiness(Invoice, invoice, parsed.data);
    invoice.reviewedData = parsed.data;
    applyAssessment(invoice, assessment);
    await invoice.save();

    await createDuplicateAuditLog(invoice, assessment.duplicateMatch, wasDuplicate);

    const auditLog = await AuditLog.create({
      invoiceId: invoice._id,
      action: "DETAILS_CORRECTED",
      performedBy: "SYSTEM",
      changes: { before: before || null, after: parsed.data },
      remarks: assessment.readiness.canApprove
        ? "Corrections saved. All configured checks passed; invoice is safe to approve."
        : "Corrections saved. Invoice still requires human review.",
    });

    return res.status(200).json({
      success: true,
      message: assessment.readiness.canApprove
        ? "Corrections saved. SAFE TO APPROVE."
        : `Corrections saved. ${assessment.readiness.issueCount} finding(s) still require human attention.`,
      invoice: serializeInvoice(invoice, assessment.readiness),
      readiness: assessment.readiness,
      duplicateMatch: assessment.duplicateMatch || null,
      auditLog,
    });
  } catch (error) {
    next(error);
  }
};

export const approveInvoice = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!validateId(id)) {
      return res.status(400).json({ success: false, message: "Invalid invoice ID." });
    }

    const invoice = await Invoice.findById(id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found." });
    }

    if (["APPROVED", "REJECTED"].includes(invoice.status)) {
      return res.status(409).json({
        success: false,
        message: `This invoice is already ${invoice.status.toLowerCase()}.`,
      });
    }

    const reviewData = getInvoiceData(invoice) || {};
    const wasDuplicate = Boolean(invoice.duplicate?.isDuplicate);
    const assessment = await assessInvoiceReadiness(Invoice, invoice, reviewData);

    // Recompute on the server at approval time. The client cannot bypass this
    // by changing its displayed status or manipulating the request payload.
    applyAssessment(invoice, assessment);

    if (!assessment.readiness.canApprove) {
      await invoice.save();
      await createDuplicateAuditLog(invoice, assessment.duplicateMatch, wasDuplicate);

      return res.status(409).json({
        success: false,
        message: "This invoice is not safe to approve. Resolve every finding first.",
        validation: assessment.validation,
        readiness: assessment.readiness,
        duplicateMatch: assessment.duplicateMatch || null,
        invoice: serializeInvoice(invoice, assessment.readiness),
      });
    }

    // Only the server-side assessment can move an invoice into approval.
    invoice.status = "APPROVED";
    await invoice.save();

    const auditLog = await AuditLog.create({
      invoiceId: invoice._id,
      action: "APPROVED",
      performedBy: "SYSTEM",
      changes: {
        before: { status: "READY_FOR_APPROVAL" },
        after: { status: "APPROVED" },
      },
      remarks: "Invoice approved after all configured checks passed and human approval was given.",
    });

    return res.status(200).json({
      success: true,
      message: "Invoice approved successfully.",
      invoice: serializeInvoice(invoice, {
        ...assessment.readiness,
        code: "APPROVED",
        label: "APPROVED",
        canApprove: false,
      }),
      auditLog,
    });
  } catch (error) {
    next(error);
  }
};

export const rejectInvoice = async (req, res, next) => {
  try {
    const { id } = req.params;
    const reason = String(req.body?.reason || "").trim();

    if (!validateId(id)) {
      return res.status(400).json({ success: false, message: "Invalid invoice ID." });
    }

    if (reason.length < 5) {
      return res.status(400).json({
        success: false,
        message: "Please provide a rejection reason of at least 5 characters.",
      });
    }

    const invoice = await Invoice.findById(id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found." });
    }

    if (["APPROVED", "REJECTED"].includes(invoice.status)) {
      return res.status(409).json({
        success: false,
        message: `This invoice is already ${invoice.status.toLowerCase()}.`,
      });
    }

    const previousStatus = invoice.status;
    invoice.status = "REJECTED";
    await invoice.save();

    const auditLog = await AuditLog.create({
      invoiceId: invoice._id,
      action: "REJECTED",
      performedBy: "SYSTEM",
      changes: {
        before: { status: previousStatus },
        after: { status: "REJECTED", reason },
      },
      remarks: reason,
    });

    return res.status(200).json({
      success: true,
      message: "Invoice rejected successfully.",
      invoice: serializeInvoice(invoice, {
        code: "REJECTED",
        label: "REJECTED",
        canApprove: false,
        issueCount: invoice.validation?.issues?.length || 0,
        issues: invoice.validation?.issues || [],
      }),
      auditLog,
    });
  } catch (error) {
    next(error);
  }
};
