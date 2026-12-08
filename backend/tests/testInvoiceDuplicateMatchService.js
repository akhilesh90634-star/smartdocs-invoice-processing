import assert from "node:assert/strict";
import { findDuplicateMatchInInvoices } from "../src/services/invoiceDuplicateMatchService.js";

const original = {
  _id: "000000000000000000000001",
  createdAt: "2026-12-01T10:00:00.000Z",
  document: { originalName: "02_good_bluepeak.pdf", fileHash: "hash-original" },
  extractedData: {
    vendorName: "BluePeak IT Peripherals",
    invoiceNumber: "BP-77821",
  },
};

const laterDuplicate = {
  _id: "000000000000000000000009",
  createdAt: "2026-12-02T10:00:00.000Z",
  document: { originalName: "09_bad_duplicate_bluepeak.pdf", fileHash: "hash-duplicate" },
  extractedData: {
    vendorName: " bluepeak it peripherals ",
    invoiceNumber: "BP-77821",
  },
};

assert.equal(findDuplicateMatchInInvoices(original, [laterDuplicate]), null);

const identityMatch = findDuplicateMatchInInvoices(laterDuplicate, [original]);
assert.equal(String(identityMatch.id), original._id);
assert.equal(identityMatch.filename, "02_good_bluepeak.pdf");
assert.match(identityMatch.reason, /vendor and invoice number/i);

const exactFileCopy = {
  ...laterDuplicate,
  document: {
    ...laterDuplicate.document,
    fileHash: "hash-original",
  },
  extractedData: {},
};
const fileMatch = findDuplicateMatchInInvoices(exactFileCopy, [original]);
assert.equal(String(fileMatch.id), original._id);
assert.match(fileMatch.reason, /exact same PDF/i);

console.log("Invoice duplicate matching tests passed.");
