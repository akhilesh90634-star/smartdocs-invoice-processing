import "dotenv/config";

import mongoose from "mongoose";

import Invoice from "../src/models/Invoice.js";
import { findDuplicateInvoice } from "../src/services/duplicateDetectionService.js";

const testDuplicateDetection = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    // Find the previously uploaded Bluepeak invoice
    const existingInvoice = await Invoice.findOne({
      "document.originalName": "02_good_bluepeak.pdf",
    });

    if (!existingInvoice?.extractedData?.invoiceNumber) {
      throw new Error(
        "Bluepeak baseline invoice not found or not processed successfully."
      );
    }

    // Simulate a different PDF with the same invoice identity
    const result = await findDuplicateInvoice({
      fileHash: "different-test-file-hash",
      extractedData: existingInvoice.extractedData,
      currentInvoiceId: new mongoose.Types.ObjectId(),
    });

    console.log("\nIdentity-Based Duplicate Detection:\n");
    console.log(result);

  } catch (error) {
    console.error("Test failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

testDuplicateDetection();