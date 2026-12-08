const TOLERANCE = 0.01;

const isBlank = (value) =>
  value === null || value === undefined || String(value).trim() === "";

const addIssue = (issues, field, message, severity = "HIGH") => {
  const key = `${field}|${message}`;
  if (issues.some((issue) => `${issue.field}|${issue.message}` === key)) return;
  issues.push({ field, message, severity });
};

const isValidIsoDate = (value) => {
  // Mongoose Date fields are returned as native Date objects after a database
  // read. Treat a valid Date as valid instead of converting it with String(),
  // which produces text such as "Wed Dec 02 2026 ..." and false warnings.
  if (value instanceof Date) {
    return Number.isFinite(value.getTime());
  }

  // Also support MongoDB Extended JSON values used by exports and fixtures.
  if (value && typeof value === "object" && "$date" in value) {
    return isValidIsoDate(value.$date);
  }

  const text = String(value ?? "").trim();
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    !Number.isNaN(Date.parse(text))
  );
};

const validateDate = (issues, field, value, required = false) => {
  if (isBlank(value)) {
    if (required) addIssue(issues, field, `${field} is required.`, "HIGH");
    return;
  }

  if (!isValidIsoDate(value)) {
    const text = String(value).trim();
    const parts = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    const ambiguous = parts && Number(parts[1]) <= 12 && Number(parts[2]) <= 12 && parts[1] !== parts[2];

    addIssue(
      issues,
      field,
      ambiguous
        ? "Date format is ambiguous. Compare it with the PDF and save the confirmed date as YYYY-MM-DD."
        : "Date is not in a recognised ISO format. Verify it against the PDF and save it as YYYY-MM-DD.",
      "MEDIUM"
    );
  }
};

/**
 * Returns the invoice's unresolved review findings.
 * SAFE TO APPROVE is deliberately strict: there must be zero findings,
 * including medium-severity verification warnings.
 */
export const validateReviewedInvoice = (data = {}) => {
  const issues = [];

  const requiredFields = [
    ["vendorName", data.vendorName],
    ["invoiceNumber", data.invoiceNumber],
    ["totalAmount", data.totalAmount],
  ];

  for (const [field, value] of requiredFields) {
    if (isBlank(value)) addIssue(issues, field, `${field} is required.`, "HIGH");
  }

  validateDate(issues, "invoiceDate", data.invoiceDate, true);
  validateDate(issues, "dueDate", data.dueDate, false);

  if (isBlank(data.buyerName)) {
    addIssue(
      issues,
      "buyerName",
      "Buyer name was not extracted. Verify the invoice and enter it if present.",
      "MEDIUM"
    );
  }

  // GSTIN is optional, but a supplied GSTIN must have a plausible format.
  if (!isBlank(data.vendorGSTIN)) {
    const gstinPattern = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
    if (!gstinPattern.test(String(data.vendorGSTIN).trim().toUpperCase())) {
      addIssue(
        issues,
        "vendorGSTIN",
        "GSTIN format appears incorrect. Verify it against the original PDF.",
        "MEDIUM"
      );
    }
  }

  const lineItems = Array.isArray(data.lineItems) ? data.lineItems : [];

  if (lineItems.length === 0) {
    addIssue(
      issues,
      "lineItems",
      "No line items were extracted. Verify the invoice PDF before approval.",
      "MEDIUM"
    );
  }

  for (const [index, item] of lineItems.entries()) {
    const prefix = `lineItems[${index}]`;

    if (isBlank(item.description)) {
      addIssue(issues, `${prefix}.description`, "Line-item description is missing. Verify it against the PDF.", "MEDIUM");
    }
    if (isBlank(item.quantity)) {
      addIssue(issues, `${prefix}.quantity`, "Quantity is missing. Verify it against the PDF.", "MEDIUM");
    }
    if (isBlank(item.unitPrice)) {
      addIssue(issues, `${prefix}.unitPrice`, "Unit price is missing. Verify it against the PDF.", "MEDIUM");
    }
    if (isBlank(item.amount)) {
      addIssue(issues, `${prefix}.amount`, "Line amount is missing. Verify it against the PDF.", "MEDIUM");
    }

    const quantityAvailable = !isBlank(item.quantity);
    const unitPriceAvailable = !isBlank(item.unitPrice);
    const amountAvailable = !isBlank(item.amount);

    if (quantityAvailable && unitPriceAvailable && amountAvailable) {
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unitPrice);
      const amount = Number(item.amount);

      if (![quantity, unitPrice, amount].every(Number.isFinite)) {
        addIssue(issues, `${prefix}.amount`, "Line-item values must be valid numbers.", "HIGH");
      } else if (quantity <= 0 || unitPrice < 0 || amount < 0) {
        addIssue(issues, `${prefix}.amount`, "Quantity must be greater than zero; unit price and amount cannot be negative.", "HIGH");
      } else {
        const expected = quantity * unitPrice;
        if (Math.abs(expected - amount) > TOLERANCE) {
          addIssue(
            issues,
            `${prefix}.amount`,
            `Amount should be ${expected.toFixed(2)} (quantity × unit price).`,
            "HIGH"
          );
        }
      }
    }
  }

  if (isBlank(data.subtotal)) {
    addIssue(issues, "subtotal", "Subtotal is missing. Verify it against the PDF.", "MEDIUM");
  }

  if (isBlank(data.taxAmount) && !isBlank(data.subtotal) && !isBlank(data.totalAmount)) {
    addIssue(
      issues,
      "taxAmount",
      "Tax amount was not extracted. Verify the PDF; enter 0 if no tax applies.",
      "MEDIUM"
    );
  }

  const allLineAmountsAvailable =
    lineItems.length > 0 &&
    lineItems.every((item) => !isBlank(item.amount) && Number.isFinite(Number(item.amount)));

  if (allLineAmountsAvailable && !isBlank(data.subtotal)) {
    const calculatedSubtotal = lineItems.reduce((sum, item) => sum + Number(item.amount), 0);
    if (Math.abs(calculatedSubtotal - Number(data.subtotal)) > TOLERANCE) {
      addIssue(
        issues,
        "subtotal",
        `Subtotal should be ${calculatedSubtotal.toFixed(2)} (sum of line items).`,
        "HIGH"
      );
    }
  }

  if (!isBlank(data.subtotal) && !isBlank(data.taxAmount) && !isBlank(data.totalAmount)) {
    const subtotal = Number(data.subtotal);
    const taxAmount = Number(data.taxAmount);
    const totalAmount = Number(data.totalAmount);

    if (![subtotal, taxAmount, totalAmount].every(Number.isFinite)) {
      addIssue(issues, "totalAmount", "Subtotal, tax and total must be valid numbers.", "HIGH");
    } else if (Math.abs(subtotal + taxAmount - totalAmount) > TOLERANCE) {
      addIssue(
        issues,
        "totalAmount",
        `Total should be ${(subtotal + taxAmount).toFixed(2)} (subtotal + tax).`,
        "HIGH"
      );
    }
  }

  const canApprove = issues.length === 0;
  return {
    isValid: canApprove,
    canApprove,
    requiresReview: !canApprove,
    issues,
  };
};
