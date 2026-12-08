import Invoice from "../models/Invoice.js";
import AuditLog from "../models/AuditLog.js";

export const getDashboardStats = async (req, res, next) => {
  try {
    const [total, uploaded, processing, needsReview, readyForApproval, approved, rejected, failed, duplicates, recentLogs] = await Promise.all([
      Invoice.countDocuments(),
      Invoice.countDocuments({ status: "UPLOADED" }),
      Invoice.countDocuments({ status: "PROCESSING" }),
      Invoice.countDocuments({ status: "NEEDS_REVIEW" }),
      Invoice.countDocuments({ status: "READY_FOR_APPROVAL" }),
      Invoice.countDocuments({ status: "APPROVED" }),
      Invoice.countDocuments({ status: "REJECTED" }),
      Invoice.countDocuments({ status: "FAILED" }),
      Invoice.countDocuments({ "duplicate.isDuplicate": true }),
      AuditLog.find()
        .sort({ createdAt: -1 })
        .limit(8)
        .populate("invoiceId", "document.originalName extractedData.invoiceNumber")
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        total,
        uploaded,
        processing,
        needsReview,
        readyForApproval,
        approved,
        rejected,
        failed,
        duplicates,
        pending: uploaded + processing + needsReview + readyForApproval,
      },
      recentActivity: recentLogs.map((log) => ({
        id: log._id,
        action: log.action,
        remarks: log.remarks,
        performedBy: log.performedBy,
        createdAt: log.createdAt,
        invoiceId: log.invoiceId?._id || null,
        filename: log.invoiceId?.document?.originalName || "Invoice unavailable",
        invoiceNumber: log.invoiceId?.extractedData?.invoiceNumber || "",
      })),
    });
  } catch (error) {
    next(error);
  }
};
