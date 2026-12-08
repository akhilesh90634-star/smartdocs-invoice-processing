import test from "node:test";
import assert from "node:assert/strict";
import { createReadinessResult } from "../src/services/invoiceReadinessService.js";

const cleanValidation = { isValid: true, canApprove: true, issues: [] };

test("returns SAFE_TO_APPROVE only when there are no findings or duplicates", () => {
  const result = createReadinessResult(cleanValidation, null, "NEEDS_REVIEW");
  assert.equal(result.code, "SAFE_TO_APPROVE");
  assert.equal(result.canApprove, true);
  assert.equal(result.issueCount, 0);
});

test("a duplicate always requires human review", () => {
  const result = createReadinessResult(cleanValidation, {
    filename: "original.pdf",
    invoiceNumber: "INV-1",
  });
  assert.equal(result.code, "NEEDS_HUMAN_REVIEW");
  assert.equal(result.canApprove, false);
  assert.equal(result.issueCount, 1);
});

test("a medium verification warning prevents safe approval", () => {
  const result = createReadinessResult({
    issues: [{ field: "buyerName", message: "Verify buyer", severity: "MEDIUM" }],
  }, null);
  assert.equal(result.canApprove, false);
});

test("an invoice still processing cannot be labelled safe", () => {
  const result = createReadinessResult(cleanValidation, null, "PROCESSING");
  assert.equal(result.code, "AWAITING_EXTRACTION");
  assert.equal(result.canApprove, false);
});

test("a failed extraction cannot be labelled safe", () => {
  const result = createReadinessResult(cleanValidation, null, "FAILED");
  assert.equal(result.code, "NEEDS_HUMAN_REVIEW");
  assert.equal(result.canApprove, false);
});
