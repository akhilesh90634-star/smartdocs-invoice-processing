import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import RefreshIcon from "@mui/icons-material/Refresh";
import VisibilityIcon from "@mui/icons-material/Visibility";
import FilterAltOffIcon from "@mui/icons-material/FilterAltOff";

import { fetchInvoices } from "../services/invoiceService";

const statusColor = (status) => {
  if (status === "APPROVED") return "success";
  if (status === "READY_FOR_APPROVAL") return "info";
  if (status === "REJECTED" || status === "FAILED") return "error";
  if (status === "NEEDS_REVIEW") return "warning";
  if (status === "PROCESSING") return "secondary";
  return "default";
};

const dashboardFilters = {
  total: {
    label: "All invoices",
    statuses: null,
    duplicates: null,
  },
  pending: {
    label: "Pending work",
    statuses: ["UPLOADED", "PROCESSING", "NEEDS_REVIEW", "READY_FOR_APPROVAL"],
    duplicates: null,
  },
  uploaded: {
    label: "Uploaded",
    statuses: ["UPLOADED"],
    duplicates: null,
  },
  processing: {
    label: "Processing",
    statuses: ["PROCESSING"],
    duplicates: null,
  },
  needsReview: {
    label: "Needs review",
    statuses: ["NEEDS_REVIEW"],
    duplicates: null,
  },
  readyForApproval: {
    label: "Ready for approval",
    statuses: ["READY_FOR_APPROVAL"],
    duplicates: null,
  },
  approved: {
    label: "Approved",
    statuses: ["APPROVED"],
    duplicates: null,
  },
  rejected: {
    label: "Rejected",
    statuses: ["REJECTED"],
    duplicates: null,
  },
  duplicates: {
    label: "Duplicates",
    statuses: null,
    duplicates: true,
  },
  failed: {
    label: "Failed processing",
    statuses: ["FAILED"],
    duplicates: null,
  },
};

const Invoices = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [duplicateFilter, setDuplicateFilter] = useState("ALL");

  const dashboardFilterKey = searchParams.get("filter") || "total";
  const dashboardFilter = dashboardFilters[dashboardFilterKey] || dashboardFilters.total;

  const loadInvoices = async () => {
    try {
      setLoading(true);
      setError("");
      const response = await fetchInvoices();
      setInvoices(response.invoices || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load invoices.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices();
  }, []);

  const filteredInvoices = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return invoices.filter((invoice) => {
      const matchesDashboardPreset =
        !dashboardFilter.statuses || dashboardFilter.statuses.includes(invoice.status);
      const matchesDashboardDuplicate =
        dashboardFilter.duplicates === null || invoice.isDuplicate === dashboardFilter.duplicates;

      const matchesStatus =
        statusFilter === "ALL" || invoice.status === statusFilter;

      const matchesDuplicate =
        duplicateFilter === "ALL" ||
        (duplicateFilter === "DUPLICATE" && invoice.isDuplicate) ||
        (duplicateFilter === "NOT_DUPLICATE" && !invoice.isDuplicate);

      const searchableText = [
        invoice.filename,
        invoice.vendorName,
        invoice.invoiceNumber,
        invoice.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch = !query || searchableText.includes(query);

      return (
        matchesDashboardPreset &&
        matchesDashboardDuplicate &&
        matchesStatus &&
        matchesDuplicate &&
        matchesSearch
      );
    });
  }, [
    invoices,
    searchTerm,
    statusFilter,
    duplicateFilter,
    dashboardFilter,
  ]);

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setDuplicateFilter("ALL");
    setSearchParams({ filter: "total" });
  };

  const hasActiveFilters =
    dashboardFilterKey !== "total" ||
    statusFilter !== "ALL" ||
    duplicateFilter !== "ALL" ||
    Boolean(searchTerm.trim());

  return (
    <Box sx={{ maxWidth: 1440, mx: "auto" }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", sm: "center" }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" fontWeight={750} letterSpacing="-0.04em">
            Invoices
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Search, filter and review your documents.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          color="inherit"
          startIcon={<RefreshIcon />}
          onClick={loadInvoices}
          sx={{ borderColor: "divider", borderRadius: 2, textTransform: "none" }}
        >
          Refresh
        </Button>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Paper
        variant="outlined"
        sx={{ p: { xs: 2, sm: 2.5 }, mb: 2.5, borderRadius: 3, borderColor: "divider" }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.5}
          alignItems={{ xs: "stretch", md: "center" }}
        >
          <TextField
            fullWidth
            size="small"
            placeholder="Search filename, vendor or invoice number..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon color="action" />
                </InputAdornment>
              ),
            }}
            sx={{ flex: 2 }}
          />

          <FormControl size="small" sx={{ minWidth: { xs: "100%", md: 190 } }}>
            <InputLabel id="invoice-status-filter-label">Status</InputLabel>
            <Select
              labelId="invoice-status-filter-label"
              value={statusFilter}
              label="Status"
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <MenuItem value="ALL">All statuses</MenuItem>
              <MenuItem value="UPLOADED">Uploaded</MenuItem>
              <MenuItem value="PROCESSING">Processing</MenuItem>
              <MenuItem value="NEEDS_REVIEW">Needs review</MenuItem>
              <MenuItem value="READY_FOR_APPROVAL">Ready for approval</MenuItem>
              <MenuItem value="APPROVED">Approved</MenuItem>
              <MenuItem value="REJECTED">Rejected</MenuItem>
              <MenuItem value="FAILED">Failed</MenuItem>
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: { xs: "100%", md: 170 } }}>
            <InputLabel id="duplicate-filter-label">Duplicate</InputLabel>
            <Select
              labelId="duplicate-filter-label"
              value={duplicateFilter}
              label="Duplicate"
              onChange={(event) => setDuplicateFilter(event.target.value)}
            >
              <MenuItem value="ALL">All documents</MenuItem>
              <MenuItem value="DUPLICATE">Duplicates only</MenuItem>
              <MenuItem value="NOT_DUPLICATE">Non-duplicates</MenuItem>
            </Select>
          </FormControl>

          <Button
            color="inherit"
            startIcon={<FilterAltOffIcon />}
            onClick={clearFilters}
            disabled={!hasActiveFilters}
            sx={{ whiteSpace: "nowrap", textTransform: "none" }}
          >
            Clear
          </Button>
        </Stack>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", sm: "center" }}
          spacing={1}
          sx={{ mt: 2 }}
        >
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            <Typography variant="body2" color="text.secondary">
              Dashboard view:
            </Typography>
            <Chip
              size="small"
              label={dashboardFilter.label}
              onDelete={dashboardFilterKey !== "total" ? clearFilters : undefined}
              variant="outlined"
            />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            Showing <strong>{filteredInvoices.length}</strong> of <strong>{invoices.length}</strong> invoices
          </Typography>
        </Stack>
      </Paper>

      <TableContainer
        component={Paper}
        variant="outlined"
        sx={{ borderRadius: 3, borderColor: "divider" }}
      >
        <Table sx={{ minWidth: 900 }}>
          <TableHead>
            <TableRow sx={{ bgcolor: "action.hover" }}>
              <TableCell sx={{ fontWeight: 700, width: 70 }}>S.No.</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Document</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Vendor</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Invoice number</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>Total</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Duplicate</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>Action</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 7 }}>
                  <CircularProgress size={28} />
                </TableCell>
              </TableRow>
            ) : filteredInvoices.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 7 }}>
                  <Typography fontWeight={650}>No matching invoices</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    Try changing your search or clearing the filters.
                  </Typography>
                  <Button onClick={clearFilters} sx={{ mt: 1, textTransform: "none" }}>
                    Clear filters
                  </Button>
                </TableCell>
              </TableRow>
            ) : (
              filteredInvoices.map((invoice, index) => (
                <TableRow
                  hover
                  key={invoice.id}
                  sx={{ "&:last-child td": { borderBottom: 0 } }}
                >
                  <TableCell>
                    <Typography variant="body2" color="text.secondary" fontWeight={600}>
                      {index + 1}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ maxWidth: 240, overflowWrap: "anywhere" }}>
                    <Typography variant="body2" fontWeight={600}>
                      {invoice.filename || "Untitled document"}
                    </Typography>
                    {invoice.createdAt && (
                      <Typography variant="caption" color="text.secondary">
                        {new Date(invoice.createdAt).toLocaleDateString("en-IN")}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>{invoice.vendorName || "—"}</TableCell>
                  <TableCell>{invoice.invoiceNumber || "—"}</TableCell>
                  <TableCell align="right">
                    {invoice.totalAmount == null
                      ? "—"
                      : `${invoice.currency || "INR"} ${Number(invoice.totalAmount).toLocaleString("en-IN")}`}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      color={statusColor(invoice.status)}
                      label={(invoice.status || "UNKNOWN").replaceAll("_", " ")}
                    />
                  </TableCell>
                  <TableCell>
                    {invoice.isDuplicate ? (
                      <Chip size="small" color="error" label="Duplicate" />
                    ) : (
                      <Typography variant="body2" color="text.disabled">—</Typography>
                    )}
                  </TableCell>
                  <TableCell align="right">
                    <Button
                      size="small"
                      variant="text"
                      startIcon={<VisibilityIcon />}
                      onClick={() => navigate(`/review/${invoice.id}`)}
                      sx={{ textTransform: "none" }}
                    >
                      Review
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};

export default Invoices;
