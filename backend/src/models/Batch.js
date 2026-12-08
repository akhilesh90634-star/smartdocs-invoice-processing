import mongoose from "mongoose";

const batchSchema = new mongoose.Schema(
  {
    totalFiles: {
      type: Number,
      required: true,
    },

    uploadedFiles: {
      type: Number,
      default: 0,
    },

    processedFiles: {
      type: Number,
      default: 0,
    },

    failedFiles: {
      type: Number,
      default: 0,
    },

    invoices: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Invoice",
      },
    ],

    status: {
      type: String,
      enum: [
        "PROCESSING",
        "COMPLETED",
        "PARTIALLY_FAILED",
        "FAILED",
      ],
      default: "PROCESSING",
    },
  },
  {
    timestamps: true,
  }
);

const Batch = mongoose.model("Batch", batchSchema);

export default Batch;