import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  CircularProgress,
  Grid,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import PendingActionsIcon from "@mui/icons-material/PendingActions";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import ArrowOutwardIcon from "@mui/icons-material/ArrowOutward";

import { fetchDashboardStats } from "../services/invoiceService";

const cards = [
  {
    key: "total",
    title: "Total invoices",
    description: "Every document in the system",
    icon: ReceiptLongIcon,
    accent: "#64748b",
  },
  {
    key: "pending",
    title: "Pending work",
    description: "Invoices still moving through review",
    icon: PendingActionsIcon,
    accent: "#d97706",
  },
  {
    key: "uploaded",
    title: "Uploaded",
    description: "Waiting to be processed",
    icon: ReceiptLongIcon,
    accent: "#2563eb",
  },
  {
    key: "processing",
    title: "Processing",
    description: "Currently being extracted",
    icon: PendingActionsIcon,
    accent: "#7c3aed",
  },
  {
    key: "needsReview",
    title: "Needs review",
    description: "Requires a human check",
    icon: WarningAmberIcon,
    accent: "#d97706",
  },
  {
    key: "readyForApproval",
    title: "Ready for approval",
    description: "Passed checks and awaits a decision",
    icon: FactCheckIcon,
    accent: "#0891b2",
  },
  {
    key: "approved",
    title: "Approved",
    description: "Completed and approved invoices",
    icon: TaskAltIcon,
    accent: "#059669",
  },
  {
    key: "rejected",
    title: "Rejected",
    description: "Invoices declined by a reviewer",
    icon: CancelOutlinedIcon,
    accent: "#dc2626",
  },
  {
    key: "duplicates",
    title: "Duplicates",
    description: "Documents matching an existing invoice",
    icon: WarningAmberIcon,
    accent: "#be123c",
  },
  {
    key: "failed",
    title: "Failed processing",
    description: "Could not be processed successfully",
    icon: CancelOutlinedIcon,
    accent: "#64748b",
  },
];

const Dashboard = () => {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError("");
      const response = await fetchDashboardStats();
      setData(response);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load dashboard statistics."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const stats = data?.stats || {};

  return (
    <Box sx={{ maxWidth: 1440, mx: "auto" }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", sm: "center" }}
        spacing={2}
        sx={{ mb: 3.5 }}
      >
        <Box>
          <Typography variant="h4" fontWeight={750} letterSpacing="-0.04em">
            Dashboard
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            A clear view of your invoice workload.
          </Typography>
        </Box>

        <Button
          variant="outlined"
          color="inherit"
          startIcon={<RefreshIcon />}
          onClick={loadDashboard}
          sx={{ borderColor: "divider", borderRadius: 2, textTransform: "none" }}
        >
          Refresh data
        </Button>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <Grid container spacing={2}>
            {cards.map(({ key, title, description, icon: Icon, accent }) => (
              <Grid item xs={12} sm={6} md={4} lg={3} key={key}>
                <Card
                  variant="outlined"
                  sx={{
                    height: "100%",
                    borderRadius: 3,
                    borderColor: "divider",
                    transition: "transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease",
                    "&:hover": {
                      transform: "translateY(-3px)",
                      borderColor: accent,
                      boxShadow: "0 10px 28px rgba(15, 23, 42, 0.08)",
                    },
                  }}
                >
                  <CardActionArea
                    onClick={() => navigate(`/invoices?filter=${key}`)}
                    sx={{ height: "100%", borderRadius: 3 }}
                    aria-label={`Show ${title.toLowerCase()} invoices`}
                  >
                    <CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                        <Box
                          sx={{
                            width: 42,
                            height: 42,
                            borderRadius: 2.5,
                            display: "grid",
                            placeItems: "center",
                            color: accent,
                            bgcolor: `${accent}14`,
                          }}
                        >
                          <Icon />
                        </Box>
                        <ArrowOutwardIcon sx={{ color: "text.disabled", fontSize: 18 }} />
                      </Stack>

                      <Typography
                        variant="h4"
                        fontWeight={750}
                        letterSpacing="-0.04em"
                        sx={{ mt: 2.2 }}
                      >
                        {stats[key] ?? 0}
                      </Typography>
                      <Typography fontWeight={650} sx={{ mt: 0.4 }}>
                        {title}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {description}
                      </Typography>
                    </CardContent>
                  </CardActionArea>
                </Card>
              </Grid>
            ))}
          </Grid>

          <Paper
            variant="outlined"
            sx={{ mt: 3, p: { xs: 2, sm: 3 }, borderRadius: 3, borderColor: "divider" }}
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
                  Recent activity
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Latest updates across your invoice workflow.
                </Typography>
              </Box>
              <Button
                size="small"
                onClick={() => navigate("/invoices")}
                sx={{ textTransform: "none" }}
              >
                View all invoices
              </Button>
            </Stack>

            {!data?.recentActivity?.length ? (
              <Typography color="text.secondary" sx={{ py: 3 }}>
                No activity recorded yet.
              </Typography>
            ) : (
              <Stack divider={<Box sx={{ borderBottom: 1, borderColor: "divider" }} />}>
                {data.recentActivity.map((activity) => (
                  <Stack
                    key={activity.id}
                    direction={{ xs: "column", sm: "row" }}
                    justifyContent="space-between"
                    alignItems={{ xs: "flex-start", sm: "center" }}
                    spacing={1}
                    sx={{ py: 1.75 }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography fontWeight={650}>
                        {activity.action.replaceAll("_", " ")}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {activity.filename}
                        {activity.invoiceNumber ? ` · ${activity.invoiceNumber}` : ""}
                      </Typography>
                      {activity.remarks && (
                        <Typography variant="body2" color="text.secondary">
                          {activity.remarks}
                        </Typography>
                      )}
                    </Box>
                    <Stack direction="row" alignItems="center" spacing={1.5}>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(activity.createdAt).toLocaleString("en-IN")}
                      </Typography>
                      {activity.invoiceId && (
                        <Button
                          size="small"
                          onClick={() => navigate(`/review/${activity.invoiceId}`)}
                          sx={{ textTransform: "none" }}
                        >
                          Open
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                ))}
              </Stack>
            )}
          </Paper>
        </>
      )}
    </Box>
  );
};

export default Dashboard;
