import { validateReviewedInvoice } from "./invoiceReviewValidationService.js";
import { findDuplicateMatchForInvoice } from "./invoiceDuplicateMatchService.js";

const buildReadiness = (validation, duplicateMatch, status = null) => {
  const issues = [...(validation?.issues || [])];

  if (duplicateMatch) {
    issues.push({
      field: "invoiceNumber",
      message: `Duplicate invoice detected. This matches ${duplicateMatch.filename || "an earlier invoice"} (${duplicateMatch.invoiceNumber || "same invoice identity"}).`,
      severity: "HIGH",
    });
  }

  const isFinal = status === "APPROVED" || status === "REJECTED";
  const isPending = ["UPLOADED", "PROCESSING"].includes(status);
  const isFailed = status === "FAILED";
  const canApprove = !isFinal && !isPending && !isFailed && issues.length === 0 && !duplicateMatch;

  return {
    code: status === "APPROVED"
      ? "APPROVED"
      : status === "REJECTED"
        ? "REJECTED"
        : isPending
          ? "AWAITING_EXTRACTION"
          : canApprove
            ? "SAFE_TO_APPROVE"
            : "NEEDS_HUMAN_REVIEW",
    label: status === "APPROVED"
      ? "APPROVED"
      : status === "REJECTED"
        ? "REJECTED"
        : isPending
          ? "AWAITING EXTRACTION"
          : canApprove
            ? "SAFE TO APPROVE"
            : "NEEDS HUMAN REVIEW",
    canApprove,
    issueCount: issues.length,
    issues,
    checkedAt: new Date().toISOString(),
    message: status === "APPROVED"
      ? "This invoice has already been approved."
      : status === "REJECTED"
        ? "This invoice has already been rejected."
        : isPending
          ? "Invoice extraction is still in progress."
          : isFailed
            ? "Invoice extraction failed. It is not safe to approve."
            : canApprove
              ? "All configured verification checks passed. This invoice is safe to approve."
              : `${issues.length} finding(s) need human attention before approval.`,
  };
};

export const assessInvoiceReadiness = async (InvoiceModel, invoice, data) => {
  const validation = validateReviewedInvoice(data || {});
  const duplicateMatch = await findDuplicateMatchForInvoice(
    InvoiceModel,
    invoice,
    data || {}
  );
  const readiness = buildReadiness(validation, duplicateMatch);

  return { validation, duplicateMatch, readiness };
};

/**
 * Applies the backend decision to a persisted Mongoose invoice document.
 * Use this immediately after Gemini extraction and before the processed
 * invoice is returned to the upload controller.
 */
export const applyInvoiceReadiness = async ({ invoice, data }) => {
  if (!invoice || typeof invoice.save !== "function") {
    throw new TypeError("applyInvoiceReadiness requires a Mongoose Invoice document.");
  }

  const InvoiceModel = invoice.constructor;
  const assessment = await assessInvoiceReadiness(InvoiceModel, invoice, data);

  invoice.validation = assessment.validation;
  invoice.duplicate = {
    isDuplicate: Boolean(assessment.duplicateMatch),
    matchedInvoice: assessment.duplicateMatch?.id || null,
  };

  if (! ["APPROVED", "REJECTED"].includes(invoice.status)) {
    invoice.status = assessment.readiness.canApprove
      ? "READY_FOR_APPROVAL"
      : "NEEDS_REVIEW";
  }

  return assessment;
};

export const createReadinessResult = (validation, duplicateMatch, status = null) =>
  buildReadiness(validation, duplicateMatch, status);
