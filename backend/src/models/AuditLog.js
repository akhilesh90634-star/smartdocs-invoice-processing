import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      required: true,
    },

    action: {
      type: String,
      enum: [
        "UPLOADED",
        "EXTRACTION_COMPLETED",
        "VALIDATION_COMPLETED",
        "DUPLICATE_DETECTED",
        "DETAILS_CORRECTED",
        "SUBMITTED_FOR_APPROVAL",
        "APPROVED",
        "REJECTED",
        "PROCESSING_FAILED",
      ],
      required: true,
    },

    performedBy: {
      type: String,
      default: "SYSTEM",
    },

    changes: {
      before: {
        type: mongoose.Schema.Types.Mixed,
        default: null,
      },
      after: {
        type: mongoose.Schema.Types.Mixed,
        default: null,
      },
    },

    remarks: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

const AuditLog = mongoose.model("AuditLog", auditLogSchema);

export default AuditLog;