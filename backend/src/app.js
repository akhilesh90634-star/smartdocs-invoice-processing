import express from "express";
import cors from "cors";
import invoiceRoutes from "./routes/invoiceRoutes.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/invoices", invoiceRoutes);

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Invoice Processing System API is running",
  });
});

export default app;