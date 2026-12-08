import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import CloseIcon from "@mui/icons-material/Close";
import RemoveIcon from "@mui/icons-material/Remove";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";

import {
  approveInvoice,
  fetchInvoiceById,
  fetchInvoices,
  rejectInvoice,
  saveInvoiceCorrections,
} from "../services/invoiceService";

const statusColor = (status) => {
  if (status === "APPROVED") return "success";
  if (status === "READY_FOR_APPROVAL") return "info";
  if (status === "REJECTED" || status === "FAILED") return "error";
  return "warning";
};

const canonicalField = (field = "") =>
  String(field)
    .replace(/\[(\d+)\]/g, ".$1")
    .replace(/\s+/g, "");

const fieldId = (field) =>
  `review-field-${canonicalField(field).replace(/[^a-zA-Z0-9_-]/g, "-")}`;

const isBlank = (value) =>
  value === null || value === undefined || String(value).trim() === "";

const normalizeDuplicateValue = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const isValidIsoDate = (value) => {
  const text = String(value ?? "").trim();
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    !Number.isNaN(Date.parse(text))
  );
};

const getDateReviewMessage = (value, label) => {
  if (isBlank(value) || isValidIsoDate(value)) return null;

  const text = String(value).trim();
  const match = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const ambiguous = match && Number(match[1]) <= 12 && Number(match[2]) <= 12 && match[1] !== match[2];

  return ambiguous
    ? `${label} format is ambiguous. Compare it with the PDF and enter the confirmed date as YYYY-MM-DD.`
    : `${label} is not in a recognised ISO format. Verify it against the PDF and enter it as YYYY-MM-DD.`;
};

const collectReviewIssues = (data, invoice, duplicateMatch) => {
  if (!data) return [];

  const issues = [];
  const seen = new Set();

  const addIssue = (field, message, severity = "MEDIUM") => {
    const normalizedField = canonicalField(field);
    const key = `${normalizedField}|${message}`;

    if (seen.has(key)) return;
    seen.add(key);

    issues.push({
      field: normalizedField,
      message,
      severity: severity === "HIGH" ? "HIGH" : "MEDIUM",
    });
  };

  // Preserve validation findings from other backend rules. The fields checked
  // below are recalculated from the current form so their highlights clear as
  // soon as the reviewer corrects the value.
  const isLocallyRecalculatedField = (field) => {
    const normalized = canonicalField(field);
    return (
      [
        "vendorName",
        "vendorGSTIN",
        "invoiceNumber",
        "invoiceDate",
        "dueDate",
        "totalAmount",
        "subtotal",
        "taxAmount",
        "lineItems",
      ].includes(normalized) ||
      /^lineItems\.\d+\.(description|quantity|unitPrice|amount)$/.test(
        normalized,
      )
    );
  };

  (invoice?.validation?.issues || []).forEach((issue) => {
    if (!isLocallyRecalculatedField(issue.field)) {
      addIssue(
        issue.field || "invoice",
        issue.message || "Review this value.",
        issue.severity,
      );
    }
  });

  const requiredFields = [
    ["vendorName", data.vendorName, "Vendor name is missing."],
    ["invoiceNumber", data.invoiceNumber, "Invoice number is missing."],
    ["invoiceDate", data.invoiceDate, "Invoice date is missing."],
    ["totalAmount", data.totalAmount, "Total amount is missing."],
  ];

  requiredFields.forEach(([field, value, message]) => {
    if (isBlank(value)) addIssue(field, message, "HIGH");
  });

  const invoiceDateMessage = getDateReviewMessage(data.invoiceDate, "Invoice date");
  if (invoiceDateMessage) addIssue("invoiceDate", invoiceDateMessage, "MEDIUM");

  const dueDateMessage = getDateReviewMessage(data.dueDate, "Due date");
  if (dueDateMessage) addIssue("dueDate", dueDateMessage, "MEDIUM");

  if (isBlank(data.buyerName)) {
    addIssue(
      "buyerName",
      "Buyer name was not extracted. Verify whether it appears on the PDF.",
      "MEDIUM",
    );
  }

  if (!isBlank(data.vendorGSTIN)) {
    const gstinPattern = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
    if (!gstinPattern.test(String(data.vendorGSTIN).trim().toUpperCase())) {
      addIssue(
        "vendorGSTIN",
        "GSTIN format looks incorrect. Verify it against the original document.",
        "MEDIUM",
      );
    }
  }

  const lineItems = Array.isArray(data.lineItems) ? data.lineItems : [];

  if (lineItems.length === 0) {
    addIssue(
      "lineItems",
      "No line items were extracted. Verify the invoice PDF before approval.",
      "MEDIUM",
    );
  }

  lineItems.forEach((item, index) => {
    const prefix = `lineItems.${index}`;

    if (isBlank(item.description)) {
      addIssue(
        `${prefix}.description`,
        "Description was not extracted. Verify it against the PDF.",
      );
    }

    if (
      item.quantity === null ||
      item.quantity === undefined ||
      item.quantity === ""
    ) {
      addIssue(
        `${prefix}.quantity`,
        "Quantity was not extracted. Verify it against the PDF.",
      );
    }

    if (
      item.unitPrice === null ||
      item.unitPrice === undefined ||
      item.unitPrice === ""
    ) {
      addIssue(
        `${prefix}.unitPrice`,
        "Unit price was not extracted. Verify it against the PDF.",
      );
    }

    if (
      item.amount === null ||
      item.amount === undefined ||
      item.amount === ""
    ) {
      addIssue(
        `${prefix}.amount`,
        "Line amount was not extracted. Verify it against the PDF.",
      );
    }

    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unitPrice);
    const amount = Number(item.amount);

    if (
      !isBlank(item.quantity) &&
      !isBlank(item.unitPrice) &&
      !isBlank(item.amount)
    ) {
      if (
        !Number.isFinite(quantity) ||
        !Number.isFinite(unitPrice) ||
        !Number.isFinite(amount) ||
        quantity <= 0 ||
        unitPrice < 0 ||
        amount < 0
      ) {
        addIssue(
          `${prefix}.amount`,
          "Quantity must be greater than zero; unit price and amount must be valid non-negative numbers.",
          "HIGH",
        );
      } else if (Math.abs(quantity * unitPrice - amount) > 0.01) {
        addIssue(
          `${prefix}.amount`,
          `Amount should be ${(quantity * unitPrice).toFixed(2)} (quantity × unit price).`,
          "HIGH",
        );
      }
    }
  });

  const allLineAmountsAvailable =
    lineItems.length > 0 &&
    lineItems.every(
      (item) => !isBlank(item.amount) && Number.isFinite(Number(item.amount)),
    );

  if (allLineAmountsAvailable && !isBlank(data.subtotal)) {
    const calculatedSubtotal = lineItems.reduce(
      (sum, item) => sum + Number(item.amount),
      0,
    );

    if (Math.abs(calculatedSubtotal - Number(data.subtotal)) > 0.01) {
      addIssue(
        "subtotal",
        `Subtotal should be ${calculatedSubtotal.toFixed(2)} (sum of line items).`,
        "HIGH",
      );
    }
  } else if (isBlank(data.subtotal)) {
    addIssue("subtotal", "Subtotal is missing. Verify it against the PDF.");
  }

  if (isBlank(data.taxAmount) && !isBlank(data.subtotal) && !isBlank(data.totalAmount)) {
    addIssue(
      "taxAmount",
      "Tax amount was not extracted. Verify the PDF; enter 0 if no tax applies.",
      "MEDIUM",
    );
  }

  if (
    !isBlank(data.subtotal) &&
    !isBlank(data.taxAmount) &&
    !isBlank(data.totalAmount)
  ) {
    const calculatedTotal = Number(data.subtotal) + Number(data.taxAmount);

    if (Math.abs(calculatedTotal - Number(data.totalAmount)) > 0.01) {
      addIssue(
        "totalAmount",
        `Total should be ${calculatedTotal.toFixed(2)} (subtotal + tax).`,
        "HIGH",
      );
    }
  }

  if (invoice?.duplicate?.isDuplicate || duplicateMatch) {
    const matchingFile = duplicateMatch?.filename
      ? ` Existing record: ${duplicateMatch.filename}.`
      : " An earlier invoice has the same vendor and invoice number.";

    addIssue(
      "invoiceNumber",
      `Duplicate invoice detected.${matchingFile} This invoice cannot be approved until the duplicate is resolved.`,
      "HIGH",
    );
  }

  return issues;
};

const displayFieldName = (field) => {
  const match = canonicalField(field).match(/^lineItems\.(\d+)\.(.+)$/);

  if (match) {
    const labels = {
      description: "Description",
      quantity: "Quantity",
      unitPrice: "Unit price",
      amount: "Amount",
    };
    return `Line item ${Number(match[1]) + 1} · ${labels[match[2]] || match[2]}`;
  }

  const labels = {
    lineItems: "Line items",
    vendorName: "Vendor name",
    vendorGSTIN: "Vendor GSTIN",
    invoiceNumber: "Invoice number",
    invoiceDate: "Invoice date",
    dueDate: "Due date",
    buyerName: "Buyer name",
    subtotal: "Subtotal",
    taxAmount: "Tax amount",
    totalAmount: "Total amount",
  };

  return labels[field] || field;
};

const Review = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [invoice, setInvoice] = useState(null);
  const [formData, setFormData] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [invoiceList, setInvoiceList] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  const [error, setError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");

  const [pdfWindows, setPdfWindows] = useState([]);
  const [minimizedWindows, setMinimizedWindows] = useState([]);
  const [dragging, setDragging] = useState(null);

  const isFinalized = ["APPROVED", "REJECTED"].includes(invoice?.status);

  // Some older invoice records were extracted before duplicate detection was
  // working. Recheck the current vendor + invoice number against the invoice
  // list so the review screen can still flag those stale records correctly.
  const duplicateMatch = useMemo(() => {
    const savedMatchId =
      invoice?.duplicate?.matchedInvoice?._id ||
      invoice?.duplicate?.matchedInvoice;

    if (savedMatchId) {
      const savedMatch = invoiceList.find(
        (item) => String(item.id) === String(savedMatchId),
      );
      if (savedMatch) return savedMatch;
    }

    const vendorKey = normalizeDuplicateValue(formData?.vendorName);
    const invoiceNumberKey = normalizeDuplicateValue(formData?.invoiceNumber);
    if (!vendorKey || !invoiceNumberKey) return null;

    return (
      invoiceList.find((item) => {
        if (String(item.id) === String(invoice?._id)) return false;

        const currentCreatedAt = invoice?.createdAt
          ? new Date(invoice.createdAt).getTime()
          : Number.POSITIVE_INFINITY;
        const candidateCreatedAt = item.createdAt
          ? new Date(item.createdAt).getTime()
          : 0;
        const isEarlier =
          candidateCreatedAt < currentCreatedAt ||
          (candidateCreatedAt === currentCreatedAt &&
            String(item.id) < String(invoice?._id || ""));
        if (!isEarlier) return false;

        return (
          normalizeDuplicateValue(item.vendorName) === vendorKey &&
          normalizeDuplicateValue(item.invoiceNumber) === invoiceNumberKey
        );
      }) || null
    );
  }, [invoice, invoiceList, formData]);

  const isDuplicate = Boolean(
    invoice?.duplicate?.isDuplicate || duplicateMatch,
  );

  const reviewIssues = useMemo(
    () => collectReviewIssues(formData, invoice, duplicateMatch),
    [formData, invoice, duplicateMatch],
  );

  const issueMap = useMemo(() => {
    return reviewIssues.reduce((result, issue) => {
      if (!result[issue.field]) result[issue.field] = [];
      result[issue.field].push(issue);
      return result;
    }, {});
  }, [reviewIssues]);

  const highIssueCount = reviewIssues.filter(
    (issue) => issue.severity === "HIGH",
  ).length;
  const verifyIssueCount = reviewIssues.length - highIssueCount;

  // Backend readiness is authoritative. Local issues are also checked so an
  // unsaved edit can never accidentally enable approval.
  const backendCanApprove = invoice?.readiness?.canApprove === true;
  const isSafeToApprove = Boolean(
    backendCanApprove &&
      invoice?.status === "READY_FOR_APPROVAL" &&
      reviewIssues.length === 0 &&
      !isDuplicate &&
      !isDirty &&
      !isFinalized,
  );

  const getFieldUiProps = (field) => {
    const fieldIssues = issueMap[canonicalField(field)] || [];
    const primaryIssue =
      fieldIssues.find((issue) => issue.severity === "HIGH") || fieldIssues[0];
    const isHigh = primaryIssue?.severity === "HIGH";
    const borderColor = isHigh ? "#d32f2f" : "#ed6c02";
    const backgroundColor = isHigh
      ? "rgba(211, 47, 47, 0.08)"
      : "rgba(237, 108, 2, 0.07)";

    return {
      error: isHigh,
      helperText: primaryIssue?.message || " ",
      sx: primaryIssue
        ? {
            "& .MuiOutlinedInput-root": {
              backgroundColor,
              "& fieldset": {
                borderColor,
                borderWidth: 2,
              },
              "&:hover fieldset": {
                borderColor,
                borderWidth: 2,
              },
              "&.Mui-focused fieldset": {
                borderColor,
                borderWidth: 2,
              },
            },
            "& .MuiInputLabel-root": {
              color: isHigh ? "#b71c1c" : "#b45309",
              fontWeight: 600,
            },
            "& .MuiFormHelperText-root": {
              color: isHigh ? "#b71c1c" : "#b45309",
              fontWeight: 600,
              marginLeft: 0,
            },
          }
        : undefined,
    };
  };

  const scrollToIssue = (field) => {
    const element = document.getElementById(fieldId(field));
    if (!element) return;

    element.scrollIntoView({ behavior: "smooth", block: "center" });
    const input = element.querySelector("input, textarea");
    if (input) window.setTimeout(() => input.focus(), 350);
  };

  const sectionIssueCount = (prefix) =>
    reviewIssues.filter((issue) => {
      if (prefix === "invoice") {
        return (
          !issue.field.startsWith("lineItems.") &&
          !["subtotal", "taxAmount", "totalAmount"].includes(issue.field)
        );
      }
      if (prefix === "lineItems") return issue.field.startsWith("lineItems.");
      return ["subtotal", "taxAmount", "totalAmount"].includes(issue.field);
    }).length;

  useEffect(() => {
    let active = true;

    const loadInvoice = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetchInvoiceById(id);
        if (!active) return;

        const invoiceData = response.invoice;
        setInvoice(invoiceData);
        setFormData(invoiceData.reviewedData || invoiceData.extractedData);
        setAuditLogs(response.auditLogs || []);
        setIsDirty(false);
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message || "Unable to load invoice details.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadInvoice();
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    const loadInvoiceList = async () => {
      try {
        const response = await fetchInvoices();
        setInvoiceList(response.invoices || []);
      } catch (err) {
        console.error("Unable to load invoice list:", err);
      }
    };

    loadInvoiceList();
  }, []);

  const appendAuditLog = (auditLog) => {
    if (!auditLog) return;
    setAuditLogs((previous) => [...previous, auditLog]);
  };

  const handleFieldChange = (field, value) => {
    setFormData((previous) => ({ ...previous, [field]: value }));
    setIsDirty(true);
    setSaveMessage("");
    setSaveError("");
  };

  const handleLineItemChange = (index, field, value) => {
    setFormData((previous) => ({
      ...previous,
      lineItems: previous.lineItems.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]:
                field === "description"
                  ? value
                  : value === ""
                    ? null
                    : Number(value),
            }
          : item,
      ),
    }));
    setIsDirty(true);
    setSaveMessage("");
    setSaveError("");
  };

  const handleSaveCorrections = async () => {
    try {
      setSaving(true);
      setSaveError("");
      setSaveMessage("");

      const response = await saveInvoiceCorrections(id, formData);
      setInvoice(response.invoice);
      setFormData(response.invoice.reviewedData || formData);
      setIsDirty(false);
      appendAuditLog(response.auditLog);
      setSaveMessage(response.message);
    } catch (err) {
      const validationErrors = err.response?.data?.errors;
      setSaveError(
        validationErrors?.length
          ? validationErrors
              .map((item) => `${item.field}: ${item.message}`)
              .join(" | ")
          : err.response?.data?.message ||
              "Unable to save invoice corrections.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    try {
      setApproving(true);
      setSaveError("");
      setSaveMessage("");

      const response = await approveInvoice(id);
      setInvoice(response.invoice);
      setFormData(response.invoice.reviewedData || formData);
      setIsDirty(false);
      appendAuditLog(response.auditLog);
      setSaveMessage(response.message);
    } catch (err) {
      setSaveError(err.response?.data?.message || "Unable to approve invoice.");
      if (err.response?.data?.invoice) {
        setInvoice(err.response.data.invoice);
      } else if (err.response?.data?.validation) {
        setInvoice((previous) => ({
          ...previous,
          status: "NEEDS_REVIEW",
          validation: err.response.data.validation,
          readiness: err.response.data.readiness,
        }));
      }
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    try {
      setRejecting(true);
      setSaveError("");
      setSaveMessage("");

      const response = await rejectInvoice(id, rejectionReason);
      setInvoice(response.invoice);
      appendAuditLog(response.auditLog);
      setRejectDialogOpen(false);
      setRejectionReason("");
      setSaveMessage(response.message);
    } catch (err) {
      setSaveError(err.response?.data?.message || "Unable to reject invoice.");
    } finally {
      setRejecting(false);
    }
  };

  const openPDF = async (invoiceId, filename) => {
    const existing = pdfWindows.find((item) => item.id === invoiceId);
    if (existing) {
      setMinimizedWindows((previous) =>
        previous.filter((windowId) => windowId !== invoiceId),
      );
      setPdfWindows((previous) => {
        const maxZ = Math.max(10, ...previous.map((item) => item.zIndex));
        return previous.map((item) =>
          item.id === invoiceId ? { ...item, zIndex: maxZ + 1 } : item,
        );
      });
      return;
    }

    try {
      const response = await fetchInvoiceById(invoiceId);
      if (!response.pdfUrl) throw new Error("PDF URL is unavailable.");

      setPdfWindows((previous) => {
        const offset = previous.length * 28;
        const maxZ = Math.max(10, ...previous.map((item) => item.zIndex));
        return [
          ...previous,
          {
            id: invoiceId,
            filename,
            url: response.pdfUrl,
            x: Math.min(80 + offset, Math.max(0, window.innerWidth - 360)),
            y: Math.min(80 + offset, Math.max(0, window.innerHeight - 300)),
            width: 650,
            height: 520,
            zIndex: maxZ + 1,
          },
        ];
      });
    } catch (err) {
      setSaveError(
        err.response?.data?.message || "Unable to open the PDF document.",
      );
    }
  };

  const closePDF = (windowId) => {
    setPdfWindows((previous) =>
      previous.filter((item) => item.id !== windowId),
    );
    setMinimizedWindows((previous) =>
      previous.filter((item) => item !== windowId),
    );
  };

  const startDragging = (event, windowId) => {
    if (event.target.closest("button")) return;
    const pdfWindow = pdfWindows.find((item) => item.id === windowId);
    if (!pdfWindow) return;

    setDragging({
      id: windowId,
      offsetX: event.clientX - pdfWindow.x,
      offsetY: event.clientY - pdfWindow.y,
    });

    setPdfWindows((previous) => {
      const maxZ = Math.max(10, ...previous.map((item) => item.zIndex));
      return previous.map((item) =>
        item.id === windowId ? { ...item, zIndex: maxZ + 1 } : item,
      );
    });
  };

  useEffect(() => {
    if (!dragging) return undefined;

    const handleMouseMove = (event) => {
      setPdfWindows((previous) =>
        previous.map((item) =>
          item.id === dragging.id
            ? {
                ...item,
                x: Math.max(0, event.clientX - dragging.offsetX),
                y: Math.max(0, event.clientY - dragging.offsetY),
              }
            : item,
        ),
      );
    };

    const handleMouseUp = () => setDragging(null);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [dragging]);

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", p: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !invoice || !formData) {
    return (
      <Box>
        <Alert severity="error">
          {error || "Invoice details are unavailable."}
        </Alert>
        <Button sx={{ mt: 2 }} onClick={() => navigate("/invoices")}>
          Back to Invoices
        </Button>
      </Box>
    );
  }

  const invoiceFields = [
    { label: "Vendor Name", field: "vendorName" },
    { label: "Vendor GSTIN", field: "vendorGSTIN" },
    { label: "Invoice Number", field: "invoiceNumber" },
    { label: "Invoice Date", field: "invoiceDate" },
    { label: "Due Date", field: "dueDate" },
    { label: "Buyer Name", field: "buyerName" },
  ];

  const totalFields = [
    { label: "Subtotal", field: "subtotal" },
    { label: "Tax Amount", field: "taxAmount" },
    { label: "Total Amount", field: "totalAmount" },
  ];

  return (
    <Box>
      <Stack
        direction={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", md: "center" }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Button
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate("/invoices")}
            sx={{ mb: 1 }}
          >
            Back to Invoices
          </Button>
          <Typography variant="h4" fontWeight={700}>
            Review Invoice
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            {invoice.document.originalName}
          </Typography>
        </Box>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          alignItems={{ xs: "stretch", sm: "center" }}
        >
          <Select
            size="small"
            displayEmpty
            value=""
            onChange={(event) => {
              const selected = invoiceList.find(
                (item) => item.id === event.target.value,
              );
              if (selected) openPDF(selected.id, selected.filename);
            }}
            renderValue={() => "Open another PDF"}
            sx={{ minWidth: 180 }}
          >
            {invoiceList.map((item) => (
              <MenuItem key={item.id} value={item.id}>
                {item.filename}
              </MenuItem>
            ))}
          </Select>
          <Button
            variant="outlined"
            startIcon={<PictureAsPdfIcon />}
            onClick={() => openPDF(invoice._id, invoice.document.originalName)}
          >
            View PDF
          </Button>
          <Chip
            label={(invoice.status || "UNKNOWN").replaceAll("_", " ")}
            color={statusColor(invoice.status)}
          />
        </Stack>
      </Stack>

      {saveMessage && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {saveMessage}
        </Alert>
      )}
      {saveError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {saveError}
        </Alert>
      )}

      {!isFinalized && (
        isDirty ? (
          <Alert severity="warning" sx={{ mb: 2 }}>
            <Typography fontWeight={800}>CORRECTIONS NOT SAVED</Typography>
            Save your changes to recalculate the backend approval decision.
          </Alert>
        ) : invoice.readiness?.code === "AWAITING_EXTRACTION" ? (
          <Alert severity="info" sx={{ mb: 2 }}>
            <Typography fontWeight={800}>AWAITING EXTRACTION</Typography>
            {invoice.readiness.message}
          </Alert>
        ) : isSafeToApprove ? (
          <Alert severity="success" sx={{ mb: 2, border: "1px solid", borderColor: "success.main" }}>
            <Typography fontWeight={800}>SAFE TO APPROVE</Typography>
            All configured verification checks passed. No duplicates or outstanding review findings were detected.
          </Alert>
        ) : (
          <Alert severity="error" sx={{ mb: 2, border: "1px solid", borderColor: "error.main" }}>
            <Typography fontWeight={800}>NEEDS HUMAN REVIEW</Typography>
            {invoice.readiness?.message || `${reviewIssues.length} finding(s) need attention before this invoice can be approved.`}
          </Alert>
        )
      )}

      {isDuplicate && (
        <Alert
          severity="error"
          sx={{ mb: 2, border: "1px solid", borderColor: "error.main" }}
          action={
            duplicateMatch?.id ? (
              <Button
                color="error"
                size="small"
                onClick={() =>
                  openPDF(duplicateMatch.id, duplicateMatch.filename)
                }
                sx={{ whiteSpace: "nowrap", fontWeight: 700 }}
              >
                Open matching invoice
              </Button>
            ) : null
          }
        >
          <Stack direction="row" spacing={1} alignItems="flex-start">
            <WarningAmberIcon />
            <Box>
              <Typography fontWeight={700}>
                Duplicate invoice detected — Invoice Number needs attention.
              </Typography>
              <Typography variant="body2">
                {duplicateMatch?.filename
                  ? `This invoice matches ${duplicateMatch.filename} (${duplicateMatch.invoiceNumber || formData.invoiceNumber}).`
                  : "An earlier invoice has the same vendor and invoice number."}{" "}
                The Invoice Number field is highlighted in red. This invoice
                cannot be approved as a duplicate.
              </Typography>
            </Box>
          </Stack>
        </Alert>
      )}

      {/* Field-level review checklist */}
      <Paper
        sx={{
          p: 2.5,
          mb: 3,
          borderRadius: 2,
          border: "1px solid",
          borderColor: reviewIssues.length ? "warning.light" : "success.light",
        }}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", sm: "center" }}
          spacing={1}
          sx={{ mb: 1.5 }}
        >
          <Box>
            <Typography variant="h6" fontWeight={700}>
              Review checklist
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Select an item to jump directly to the field that needs attention.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Chip size="small" color="error" label={`${highIssueCount} fix`} />
            <Chip
              size="small"
              color="warning"
              label={`${verifyIssueCount} verify`}
            />
          </Stack>
        </Stack>

        {reviewIssues.length === 0 ? (
          <Alert severity="success" icon={<TaskAltIcon />}>
            No issues were detected by the available validation rules. Still
            compare the extracted information with the original PDF before
            approval.
          </Alert>
        ) : (
          <Stack spacing={0.75}>
            {reviewIssues.map((issue, index) => (
              <Button
                key={`${issue.field}-${issue.message}-${index}`}
                onClick={() => scrollToIssue(issue.field)}
                color="inherit"
                sx={{
                  justifyContent: "flex-start",
                  textAlign: "left",
                  textTransform: "none",
                  px: 1.25,
                  py: 1,
                  borderRadius: 1.5,
                  bgcolor:
                    issue.severity === "HIGH" ? "error.50" : "warning.50",
                  border: "1px solid",
                  borderColor:
                    issue.severity === "HIGH" ? "error.100" : "warning.100",
                  "&:hover": {
                    bgcolor:
                      issue.severity === "HIGH" ? "error.100" : "warning.100",
                  },
                }}
              >
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="flex-start"
                  sx={{ width: "100%" }}
                >
                  {issue.severity === "HIGH" ? (
                    <WarningAmberIcon
                      color="error"
                      fontSize="small"
                      sx={{ mt: 0.2 }}
                    />
                  ) : (
                    <WarningAmberIcon
                      color="warning"
                      fontSize="small"
                      sx={{ mt: 0.2 }}
                    />
                  )}
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="body2" fontWeight={700}>
                      {displayFieldName(issue.field)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {issue.message}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    color={issue.severity === "HIGH" ? "error" : "warning"}
                    label={issue.severity === "HIGH" ? "Fix" : "Verify"}
                  />
                </Stack>
              </Button>
            ))}
          </Stack>
        )}
      </Paper>

      <Paper sx={{ p: 3, mb: 3, borderRadius: 2 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{ mb: 3 }}
        >
          <Typography variant="h6" fontWeight={700}>
            Invoice Information
          </Typography>
          {sectionIssueCount("invoice") > 0 && (
            <Chip
              size="small"
              color="warning"
              label={`${sectionIssueCount("invoice")} need attention`}
            />
          )}
        </Stack>
        <Grid container spacing={2}>
          {invoiceFields.map(({ label, field }) => (
            <Grid item xs={12} sm={6} key={field}>
              <Box id={fieldId(field)}>
                <TextField
                  fullWidth
                  disabled={isFinalized}
                  label={label}
                  value={formData[field] || ""}
                  onChange={(event) =>
                    handleFieldChange(field, event.target.value)
                  }
                  size="small"
                  {...getFieldUiProps(field)}
                />
              </Box>
            </Grid>
          ))}
        </Grid>
      </Paper>

      <Paper id={fieldId("lineItems")} sx={{ p: 3, mb: 3, borderRadius: 2 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{ mb: 3 }}
        >
          <Typography variant="h6" fontWeight={700}>
            Line Items
          </Typography>
          {sectionIssueCount("lineItems") > 0 && (
            <Chip
              size="small"
              color="warning"
              label={`${sectionIssueCount("lineItems")} need attention`}
            />
          )}
        </Stack>

        {(formData.lineItems || []).length === 0 && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            No line items were extracted. Verify the invoice PDF and add the
            details before approval.
          </Alert>
        )}

        {(formData.lineItems || []).map((item, index) => (
          <Box
            key={index}
            sx={{
              mb: 2.5,
              p: 2,
              borderRadius: 1.5,
              bgcolor: "background.default",
              border: "1px solid",
              borderColor: "divider",
            }}
          >
            <Typography
              variant="subtitle2"
              color="text.secondary"
              sx={{ mb: 1.5 }}
            >
              Line item {index + 1}
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} md={4}>
                <Box id={fieldId(`lineItems.${index}.description`)}>
                  <TextField
                    fullWidth
                    disabled={isFinalized}
                    label="Description"
                    value={item.description || ""}
                    onChange={(event) =>
                      handleLineItemChange(
                        index,
                        "description",
                        event.target.value,
                      )
                    }
                    size="small"
                    {...getFieldUiProps(`lineItems.${index}.description`)}
                  />
                </Box>
              </Grid>
              <Grid item xs={4} md={2}>
                <Box id={fieldId(`lineItems.${index}.quantity`)}>
                  <TextField
                    fullWidth
                    disabled={isFinalized}
                    label="Quantity"
                    type="number"
                    value={item.quantity ?? ""}
                    onChange={(event) =>
                      handleLineItemChange(
                        index,
                        "quantity",
                        event.target.value,
                      )
                    }
                    size="small"
                    {...getFieldUiProps(`lineItems.${index}.quantity`)}
                  />
                </Box>
              </Grid>
              <Grid item xs={4} md={3}>
                <Box id={fieldId(`lineItems.${index}.unitPrice`)}>
                  <TextField
                    fullWidth
                    disabled={isFinalized}
                    label="Unit Price"
                    type="number"
                    value={item.unitPrice ?? ""}
                    onChange={(event) =>
                      handleLineItemChange(
                        index,
                        "unitPrice",
                        event.target.value,
                      )
                    }
                    size="small"
                    {...getFieldUiProps(`lineItems.${index}.unitPrice`)}
                  />
                </Box>
              </Grid>
              <Grid item xs={4} md={3}>
                <Box id={fieldId(`lineItems.${index}.amount`)}>
                  <TextField
                    fullWidth
                    disabled={isFinalized}
                    label="Amount"
                    type="number"
                    value={item.amount ?? ""}
                    onChange={(event) =>
                      handleLineItemChange(index, "amount", event.target.value)
                    }
                    size="small"
                    {...getFieldUiProps(`lineItems.${index}.amount`)}
                  />
                </Box>
              </Grid>
            </Grid>
          </Box>
        ))}
      </Paper>

      <Paper sx={{ p: 3, mb: 3, borderRadius: 2 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{ mb: 3 }}
        >
          <Typography variant="h6" fontWeight={700}>
            Invoice Totals
          </Typography>
          {sectionIssueCount("totals") > 0 && (
            <Chip
              size="small"
              color="warning"
              label={`${sectionIssueCount("totals")} need attention`}
            />
          )}
        </Stack>
        <Grid container spacing={2}>
          {totalFields.map(({ label, field }) => (
            <Grid item xs={12} sm={4} key={field}>
              <Box id={fieldId(field)}>
                <TextField
                  fullWidth
                  disabled={isFinalized}
                  label={label}
                  type="number"
                  value={formData[field] ?? ""}
                  onChange={(event) =>
                    handleFieldChange(
                      field,
                      event.target.value === ""
                        ? null
                        : Number(event.target.value),
                    )
                  }
                  size="small"
                  {...getFieldUiProps(field)}
                />
              </Box>
            </Grid>
          ))}
        </Grid>
      </Paper>

      {!isFinalized && (
        <Paper sx={{ p: 2, mb: 3 }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            justifyContent="space-between"
            spacing={2}
          >
            <Button
              variant="outlined"
              color="error"
              startIcon={<CancelIcon />}
              onClick={() => setRejectDialogOpen(true)}
            >
              Reject Invoice
            </Button>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
              <Button
                variant="contained"
                startIcon={
                  saving ? (
                    <CircularProgress size={18} color="inherit" />
                  ) : (
                    <SaveIcon />
                  )
                }
                onClick={handleSaveCorrections}
                disabled={saving || approving || rejecting}
              >
                {saving ? "Saving..." : "Save Corrections"}
              </Button>
              <Button
                variant="contained"
                color="success"
                startIcon={
                  approving ? (
                    <CircularProgress size={18} color="inherit" />
                  ) : (
                    <TaskAltIcon />
                  )
                }
                onClick={handleApprove}
                disabled={
                  !isSafeToApprove ||
                  saving ||
                  approving ||
                  rejecting
                }
              >
                {approving ? "Approving..." : "Approve Invoice"}
              </Button>
            </Stack>
          </Stack>
          {invoice.status !== "READY_FOR_APPROVAL" && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: "block", mt: 1 }}
            >
              The backend must mark this invoice SAFE TO APPROVE before approval becomes available. All fix and verify findings must be cleared and saved.
            </Typography>
          )}
        </Paper>
      )}

      <Paper sx={{ p: 3, borderRadius: 2 }}>
        <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
          Audit History
        </Typography>
        {auditLogs.length === 0 ? (
          <Typography color="text.secondary">
            No audit history available.
          </Typography>
        ) : (
          auditLogs.map((log) => (
            <Box key={log._id} sx={{ mb: 2 }}>
              <Typography fontWeight={600}>
                {(log.action || "ACTIVITY").replaceAll("_", " ")}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {log.remarks || ""}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {new Date(log.createdAt).toLocaleString("en-IN")}
              </Typography>
              <Divider sx={{ mt: 1 }} />
            </Box>
          ))
        )}
      </Paper>

      <Dialog
        open={rejectDialogOpen}
        onClose={() => !rejecting && setRejectDialogOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Reject Invoice</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Provide a reason. This will be stored in the invoice audit history.
          </Typography>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            label="Rejection reason"
            value={rejectionReason}
            onChange={(event) => setRejectionReason(event.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setRejectDialogOpen(false)}
            disabled={rejecting}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleReject}
            disabled={rejecting || rejectionReason.trim().length < 5}
          >
            {rejecting ? "Rejecting..." : "Confirm Rejection"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Minimized PDF windows */}
      {minimizedWindows.map((windowId, index) => {
        const pdfWindow = pdfWindows.find((item) => item.id === windowId);
        if (!pdfWindow) return null;
        return (
          <Paper
            key={windowId}
            onClick={() =>
              setMinimizedWindows((previous) =>
                previous.filter((item) => item !== windowId),
              )
            }
            sx={{
              position: "fixed",
              bottom: 16,
              left: 16 + index * 220,
              zIndex: 1500,
              p: 1.5,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 1,
              boxShadow: 4,
            }}
          >
            <PictureAsPdfIcon color="error" />
            <Typography variant="body2">{pdfWindow.filename}</Typography>
          </Paper>
        );
      })}

      {/* Floating, draggable and resizable PDF windows */}
      {pdfWindows
        .filter((item) => !minimizedWindows.includes(item.id))
        .map((pdfWindow) => (
          <Paper
            key={pdfWindow.id}
            elevation={12}
            sx={{
              position: "fixed",
              top: pdfWindow.y,
              left: pdfWindow.x,
              width: pdfWindow.width,
              height: pdfWindow.height,
              minWidth: 300,
              minHeight: 250,
              maxWidth: "95vw",
              maxHeight: "90vh",
              resize: "both",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              zIndex: pdfWindow.zIndex,
              border: "1px solid",
              borderColor: "divider",
            }}
          >
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              onMouseDown={(event) => startDragging(event, pdfWindow.id)}
              sx={{
                p: 1,
                bgcolor: "grey.900",
                color: "white",
                cursor: "move",
                userSelect: "none",
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                sx={{ overflow: "hidden" }}
              >
                <DragIndicatorIcon fontSize="small" />
                <PictureAsPdfIcon fontSize="small" />
                <Typography variant="body2" noWrap sx={{ maxWidth: 400 }}>
                  {pdfWindow.filename}
                </Typography>
              </Stack>
              <Stack direction="row">
                <IconButton
                  size="small"
                  onClick={() =>
                    setMinimizedWindows((previous) => [
                      ...previous,
                      pdfWindow.id,
                    ])
                  }
                  sx={{ color: "white" }}
                >
                  <RemoveIcon fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  onClick={() => closePDF(pdfWindow.id)}
                  sx={{ color: "white" }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Stack>
            </Stack>
            <Box sx={{ flex: 1, minHeight: 0 }}>
              <iframe
                title={pdfWindow.filename}
                src={pdfWindow.url}
                width="100%"
                height="100%"
                style={{ border: "none" }}
              />
            </Box>
          </Paper>
        ))}
    </Box>
  );
};

export default Review;
