import { z } from "zod";

const lineItemSchema = z.object({
  description: z.string(),
  quantity: z.number().nullable(),
  unitPrice: z.number().nullable(),
  amount: z.number().nullable(),
});

export const invoiceExtractionSchema = z.object({
  vendorName: z.string().nullable(),
  vendorGSTIN: z.string().nullable(),
  invoiceNumber: z.string().nullable(),
  invoiceDate: z.string().nullable(),
  dueDate: z.string().nullable(),
  buyerName: z.string().nullable(),

  lineItems: z.array(lineItemSchema),

  subtotal: z.number().nullable(),
  taxAmount: z.number().nullable(),
  totalAmount: z.number().nullable(),

  currency: z.string(),
});