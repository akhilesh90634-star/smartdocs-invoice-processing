import express from "express";

import upload from "../middleware/upload.js";
import validatePDF from "../middleware/validatePDF.js";

import { uploadInvoices } from "../controllers/invoiceController.js";
import {
  getInvoices,
  getInvoiceById,
} from "../controllers/getInvoicesController.js";
import {
  saveInvoiceCorrections,
  approveInvoice,
  rejectInvoice,
} from "../controllers/reviewInvoiceController.js";
import { getDashboardStats } from "../controllers/dashboardController.js";

const router = express.Router();

// Keep fixed routes above /:id so they are not treated as invoice IDs.
router.get("/dashboard", getDashboardStats);
router.get("/", getInvoices);

router.post(
  "/upload",
  upload.array("invoices", 10),
  validatePDF,
  uploadInvoices
);

router.patch("/:id/review", saveInvoiceCorrections);
router.post("/:id/approve", approveInvoice);
router.post("/:id/reject", rejectInvoice);
router.get("/:id", getInvoiceById);

export default router;
