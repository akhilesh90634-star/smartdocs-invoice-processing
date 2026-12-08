import test from "node:test";
import assert from "node:assert/strict";
import { validateReviewedInvoice } from "../src/services/invoiceReviewValidationService.js";

const validInvoice = {
  vendorName: "Northstar Office Supplies Pvt. Ltd.",
  vendorGSTIN: "36AABCN1234F1Z5",
  invoiceNumber: "NS-2026-1048",
  invoiceDate: "2026-12-02T00:00:00.000Z",
  dueDate: "2027-01-01T00:00:00.000Z",
  buyerName: "SmartDocs Business Solutions Pvt. Ltd.",
  lineItems: [
    { description: "Paper", quantity: 2, unitPrice: 100, amount: 200 },
    { description: "Pens", quantity: 3, unitPrice: 50, amount: 150 },
  ],
  subtotal: 350,
  taxAmount: 63,
  totalAmount: 413,
  currency: "INR",
};

test("complete and consistent invoice is safe to approve", () => {
  const result = validateReviewedInvoice(validInvoice);
  assert.equal(result.canApprove, true);
  assert.equal(result.requiresReview, false);
  assert.equal(result.issues.length, 0);
});

test("missing required invoice number requires human review", () => {
  const result = validateReviewedInvoice({ ...validInvoice, invoiceNumber: null });
  assert.equal(result.canApprove, false);
  assert.ok(result.issues.some((issue) => issue.field === "invoiceNumber"));
});

test("ambiguous date requires human verification and blocks safe approval", () => {
  const result = validateReviewedInvoice({ ...validInvoice, invoiceDate: "02/12/2026" });
  assert.equal(result.canApprove, false);
  assert.ok(result.issues.some((issue) => issue.field === "invoiceDate"));
});

test("line-item arithmetic mismatch blocks approval", () => {
  const result = validateReviewedInvoice({
    ...validInvoice,
    lineItems: [{ description: "Paper", quantity: 2, unitPrice: 100, amount: 190 }],
    subtotal: 190,
    taxAmount: 0,
    totalAmount: 190,
  });
  assert.equal(result.canApprove, false);
  assert.ok(result.issues.some((issue) => issue.field === "lineItems[0].amount"));
});

test("missing buyer name is a verification warning and still blocks safe approval", () => {
  const result = validateReviewedInvoice({ ...validInvoice, buyerName: null });
  assert.equal(result.canApprove, false);
  assert.ok(result.issues.some((issue) => issue.field === "buyerName" && issue.severity === "MEDIUM"));
});

test("missing GSTIN alone does not block approval", () => {
  const result = validateReviewedInvoice({ ...validInvoice, vendorGSTIN: null });
  assert.equal(result.canApprove, true);
});
