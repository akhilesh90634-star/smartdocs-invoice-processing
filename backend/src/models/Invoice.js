import mongoose from "mongoose";

const lineItemSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      default: "",
    },
    quantity: {
      type: Number,
      default: 0,
    },
    unitPrice: {
      type: Number,
      default: 0,
    },
    amount: {
      type: Number,
      default: 0,
    },
  },
  { _id: false }
);

const invoiceDataSchema = new mongoose.Schema(
  {
    vendorName: String,
    vendorGSTIN: String,
    invoiceNumber: String,
    invoiceDate: Date,
    dueDate: Date,

    buyerName: String,

    lineItems: [lineItemSchema],

    subtotal: Number,
    taxAmount: Number,
    totalAmount: Number,

    currency: {
      type: String,
      default: "INR",
    },
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
    },

    document: {
      publicId: {
        type: String,
        required: true,
      },
      secureUrl: {
        type: String,
        required: true,
      },
      originalName: {
        type: String,
        required: true,
      },
      format: String,
      resourceType: String,
      bytes: Number,
      fileHash: {
    type: String,
    default: null,
  },
    },

    extractedData: invoiceDataSchema,

    reviewedData: invoiceDataSchema,

    validation: {
      isValid: {
        type: Boolean,
        default: false,
      },
      issues: [
        {
          field: String,
          message: String,
          severity: {
            type: String,
            enum: ["LOW", "MEDIUM", "HIGH"],
          },
        },
      ],
    },

    duplicate: {
      isDuplicate: {
        type: Boolean,
        default: false,
      },
      matchedInvoice: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Invoice",
        default: null,
      },
    },

    status: {
      type: String,
      enum: [
        "UPLOADED",
        "PROCESSING",
        "NEEDS_REVIEW",
        "READY_FOR_APPROVAL",
        "APPROVED",
        "REJECTED",
        "FAILED",
      ],
      default: "UPLOADED",
    },
  },
  {
    timestamps: true,
  }
);

const Invoice = mongoose.model("Invoice", invoiceSchema);

export default Invoice;