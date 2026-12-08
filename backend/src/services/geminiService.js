import ai from "../config/gemini.js";
import { invoiceExtractionSchema } from "../schemas/invoiceExtractionSchema.js";

const extractionPrompt = `
You are an invoice data extraction assistant.

Analyze the provided PDF invoice and extract the following information.

Return ONLY valid JSON. Do not include markdown or explanations.

Rules:
1. Extract only information explicitly present in the document.
2. Never invent or assume missing values.
3. Use null for missing or unreadable values.
4. Dates must use YYYY-MM-DD format.
5. Monetary values must be numbers, not strings.
6. Extract every visible line item.
7. Do not correct mathematical inconsistencies.
8. Preserve the values printed on the invoice.

Required JSON structure:

{
  "vendorName": null,
  "vendorGSTIN": null,
  "invoiceNumber": null,
  "invoiceDate": null,
  "dueDate": null,
  "buyerName": null,
  "lineItems": [
    {
      "description": "",
      "quantity": 0,
      "unitPrice": 0,
      "amount": 0
    }
  ],
  "subtotal": null,
  "taxAmount": null,
  "totalAmount": null,
  "currency": "INR"
}
`;

const PRIMARY_MODEL =
  process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const FALLBACK_MODEL =
  process.env.GEMINI_FALLBACK_MODEL || "gemini-3.8-flash";

const wait = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const isTemporaryError = (error) => {
  const status = String(error.status || "").toUpperCase();
  const code = Number(error.code);
  const message = error.message || "";

  return (
    [429, 500, 502, 503, 504].includes(code) ||
    [
      "UNAVAILABLE",
      "RESOURCE_EXHAUSTED",
      "INTERNAL",
    ].includes(status) ||
    /\b(429|500|502|503|504)\b/.test(message)
  );
};

const generateWithRetry = async (model, fileBuffer, delays) => {
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      console.log(`Using Gemini model: ${model}`);

      const response = await ai.models.generateContent({
        model,

        contents: [
          {
            inlineData: {
              mimeType: "application/pdf",
              data: fileBuffer.toString("base64"),
            },
          },
          extractionPrompt,
        ],

        config: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      });

      return response;
    } catch (error) {
      const isLastAttempt = attempt === delays.length;

      if (!isTemporaryError(error) || isLastAttempt) {
        throw error;
      }

      const delay = delays[attempt];

      console.log(
        `${model} temporarily unavailable. Retrying in ${delay / 1000} seconds...`
      );

      await wait(delay);
    }
  }
};

export const extractInvoiceData = async (fileBuffer) => {
  try {
    let response;

    // 1. Try the primary model with retries
    try {
      response = await generateWithRetry(
        PRIMARY_MODEL,
        fileBuffer,
        [2000, 5000]
      );
    } catch (primaryError) {
      // 2. Switch models only for temporary failures
      if (!isTemporaryError(primaryError)) {
        throw primaryError;
      }

      console.warn(
        `Primary model ${PRIMARY_MODEL} failed. Switching to ${FALLBACK_MODEL}.`
      );

      // 3. Try the fallback model with one retry
      response = await generateWithRetry(
        FALLBACK_MODEL,
        fileBuffer,
        [3000]
      );
    }

    // 4. Check Gemini response
    if (!response?.text) {
      throw new Error("Gemini returned an empty response.");
    }

    // 5. Parse extracted JSON
    const extractedData = JSON.parse(response.text);

    // 6. Validate extracted data using Zod
    const validatedData =
      invoiceExtractionSchema.parse(extractedData);

    return validatedData;

  } catch (error) {
    console.error("Gemini extraction failed:", error.message);
    throw error;
  }
};