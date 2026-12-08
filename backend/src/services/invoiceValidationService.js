const addIssue = (issues, field, message, severity) => {
  issues.push({
    field,
    message,
    severity,
  });
};

export const validateInvoice = (invoice) => {
  const issues = [];

  // 1. Check mandatory invoice information
  if (!invoice.vendorName) {
    addIssue(
      issues,
      "vendorName",
      "Vendor name is missing.",
      "HIGH"
    );
  }

  if (!invoice.invoiceNumber) {
    addIssue(
      issues,
      "invoiceNumber",
      "Invoice number is missing.",
      "HIGH"
    );
  }

  if (!invoice.invoiceDate) {
    addIssue(
      issues,
      "invoiceDate",
      "Invoice date is missing.",
      "MEDIUM"
    );
  }

  if (invoice.totalAmount === null) {
    addIssue(
      issues,
      "totalAmount",
      "Invoice total is missing.",
      "HIGH"
    );
  }

  // 2. Validate individual line items
  invoice.lineItems.forEach((item, index) => {
    if (
      item.quantity !== null &&
      item.unitPrice !== null &&
      item.amount !== null
    ) {
      const expectedAmount = item.quantity * item.unitPrice;

      if (Math.abs(expectedAmount - item.amount) > 0.01) {
        addIssue(
          issues,
          `lineItems.${index}.amount`,
          "Line item amount does not match quantity × unit price.",
          "HIGH"
        );
      }
    }
  });

  // 3. Validate subtotal
  const canCalculateSubtotal =
    invoice.lineItems.length > 0 &&
    invoice.lineItems.every((item) => item.amount !== null);

  if (canCalculateSubtotal && invoice.subtotal !== null) {
    const calculatedSubtotal = invoice.lineItems.reduce(
      (sum, item) => sum + item.amount,
      0
    );

    if (Math.abs(calculatedSubtotal - invoice.subtotal) > 0.01) {
      addIssue(
        issues,
        "subtotal",
        "Subtotal does not match the sum of line items.",
        "HIGH"
      );
    }
  }

  // 4. Validate final total
  if (
    invoice.subtotal !== null &&
    invoice.taxAmount !== null &&
    invoice.totalAmount !== null
  ) {
    const calculatedTotal = invoice.subtotal + invoice.taxAmount;

    if (Math.abs(calculatedTotal - invoice.totalAmount) > 0.01) {
      addIssue(
        issues,
        "totalAmount",
        "Total amount does not match subtotal + tax.",
        "HIGH"
      );
    }
  }

  return {
    isValid: issues.length === 0,
    issues,
  };
};