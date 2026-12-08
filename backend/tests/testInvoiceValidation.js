import { validateInvoice } from "../src/services/invoiceValidationService.js";

const testInvoice = {
  vendorName: "Northstar Office Supplies Pvt. Ltd.",
  vendorGSTIN: "36AABCN1234F1Z5",
  invoiceNumber: "NS-2026-1048",
  invoiceDate: "2026-12-02",
  dueDate: "2027-01-01",
  buyerName: "SmartDocs Business Solutions Pvt. Ltd.",

  lineItems: [
    {
      description: "A4 Copier Paper",
      quantity: 20,
      unitPrice: 285,
      amount: 5700,
    },
    {
      description: "Blue Ballpoint Pens",
      quantity: 50,
      unitPrice: 12,
      amount: 600,
    },
    {
      description: "Desk Organizers",
      quantity: 5,
      unitPrice: 320,
      amount: 1600,
    },
  ],

  subtotal: 7900,
  taxAmount: 1422,
  totalAmount: 9322,
  currency: "INR",
};

// Test 1: Valid invoice
console.log("\nTEST 1: Valid invoice");
console.log(validateInvoice(testInvoice));

// Test 2: Incorrect total
console.log("\nTEST 2: Incorrect total");

const incorrectInvoice = {
  ...testInvoice,
  totalAmount: 10000,
};

console.log(validateInvoice(incorrectInvoice));

// Test 3: Missing invoice number
console.log("\nTEST 3: Missing invoice number");

const missingInvoiceNumber = {
  ...testInvoice,
  invoiceNumber: null,
};

console.log(validateInvoice(missingInvoiceNumber));

// Test 4: Incorrect line item amount
console.log("\nTEST 4: Incorrect line item amount");

const incorrectLineItem = {
  ...testInvoice,
  lineItems: [
    {
      ...testInvoice.lineItems[0],
      amount: 5000,
    },
    ...testInvoice.lineItems.slice(1),
  ],
};

console.log(validateInvoice(incorrectLineItem));