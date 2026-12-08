import "dotenv/config";

import fs from "fs";
import { extractInvoiceData } from "../src/services/geminiService.js";

const testGemini = async () => {
  try {
    // Get PDF path from terminal arguments
    const pdfPath = process.argv[2];

    if (!pdfPath) {
      throw new Error("Please provide a PDF file path.");
    }

    // Read PDF as a Buffer
    const fileBuffer = fs.readFileSync(pdfPath);

    console.log("Sending PDF to Gemini...");

    // Extract invoice information
    const extractedData = await extractInvoiceData(fileBuffer);

    console.log("\nGemini Extraction Result:\n");

    console.log(JSON.stringify(extractedData, null, 2));
  } catch (error) {
    console.error("Test failed:", error.message);
  }
};

testGemini();