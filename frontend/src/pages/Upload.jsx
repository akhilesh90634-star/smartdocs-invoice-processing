import { useState } from "react";
import { useDispatch } from "react-redux";

import {
Box,
Typography,
Card,
CardContent,
Button,
Stack,
List,
ListItem,
ListItemText,
ListItemIcon,
IconButton,
Alert,
CircularProgress,
Divider,
} from "@mui/material";

import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import DeleteIcon from "@mui/icons-material/Delete";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";

import { uploadInvoices as uploadInvoicesApi } from "../services/invoiceService";

import {
setInvoices,
setBatch,
setLoading,
setError as setReduxError,
} from "../features/invoices/invoiceSlice";

const Upload = () => {
const dispatch = useDispatch();

const [files, setFiles] = useState([]);
const [error, setError] = useState("");
const [result, setResult] = useState(null);

const [loading, setLocalLoading] = useState(false);

const handleFileChange = (event) => {
const selectedFiles = Array.from(event.target.files);

setError("");
setResult(null);

if (files.length + selectedFiles.length > 10) {
  setError("You can upload a maximum of 10 PDF files at a time.");
  event.target.value = "";
  return;
}

const invalidFile = selectedFiles.find(
  (file) => file.type !== "application/pdf"
);

if (invalidFile) {
  setError("Only PDF files are allowed.");
  event.target.value = "";
  return;
}

const oversizedFile = selectedFiles.find(
  (file) => file.size > 5 * 1024 * 1024
);

if (oversizedFile) {
  setError("Each PDF file must be smaller than 5 MB.");
  event.target.value = "";
  return;
}

const totalSize = [...files, ...selectedFiles].reduce(
  (total, file) => total + file.size,
  0
);

if (totalSize > 50 * 1024 * 1024) {
  setError("Total upload size cannot exceed 50 MB.");
  event.target.value = "";
  return;
}

setFiles((previousFiles) => [...previousFiles, ...selectedFiles]);

event.target.value = "";

};

const removeFile = (indexToRemove) => {
setFiles((previousFiles) =>
previousFiles.filter((_, index) => index !== indexToRemove)
);
};

const clearFiles = () => {
setFiles([]);
setError("");
setResult(null);
};

const formatFileSize = (bytes) => {
return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const handleUpload = async () => {
if (files.length === 0) {
setError("Please select at least one PDF file.");
return;
}

try {
  setLocalLoading(true);
  setError("");
  setResult(null);

  dispatch(setLoading(true));
  dispatch(setReduxError(null));

  const response = await uploadInvoicesApi(files);

  dispatch(setInvoices(response.invoices || []));
  dispatch(setBatch(response.batch || null));

  setResult(response);
  setFiles([]);

} catch (error) {
  const message =
    error.response?.data?.message ||
    error.message ||
    "Something went wrong while uploading invoices.";

  setError(message);
  dispatch(setReduxError(message));

} finally {
  setLocalLoading(false);
  dispatch(setLoading(false));
}

};

return (
<Box>
<Typography variant="h4" fontWeight={700} gutterBottom>
Upload Invoices
</Typography>

  <Typography color="text.secondary" mb={4}>
    Upload PDF invoices for automatic data extraction and verification.
  </Typography>

  <Card
    elevation={0}
    sx={{
      border: "1px solid #e2e8f0",
      borderRadius: 3,
      maxWidth: 800,
    }}
  >
    <CardContent sx={{ p: 4 }}>
      <Box
        sx={{
          border: "2px dashed #94a3b8",
          borderRadius: 3,
          p: 5,
          textAlign: "center",
          backgroundColor: "#f8fafc",
        }}
      >
        <CloudUploadIcon
          sx={{ fontSize: 60, color: "primary.main", mb: 2 }}
        />

        <Typography variant="h6" fontWeight={600}>
          Select your invoice PDFs
        </Typography>

        <Typography color="text.secondary" variant="body2" mt={1} mb={3}>
          Maximum 10 files · 5 MB per file · 50 MB per batch
        </Typography>

        <Button
          variant="contained"
          component="label"
          startIcon={<CloudUploadIcon />}
          disabled={loading}
        >
          Browse Files

          <input
            type="file"
            hidden
            multiple
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
          />
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mt: 3 }}>
          {error}
        </Alert>
      )}

      <Box mt={4}>
        <Typography variant="h6" fontWeight={600} mb={2}>
          Selected Files ({files.length}/10)
        </Typography>

        {files.length > 0 ? (
          <List>
            {files.map((file, index) => (
              <ListItem
                key={`${file.name}-${index}`}
                divider
                secondaryAction={
                  <IconButton
                    edge="end"
                    color="error"
                    disabled={loading}
                    onClick={() => removeFile(index)}
                  >
                    <DeleteIcon />
                  </IconButton>
                }
              >
                <ListItemIcon>
                  <PictureAsPdfIcon color="error" />
                </ListItemIcon>

                <ListItemText
                  primary={file.name}
                  secondary={formatFileSize(file.size)}
                />
              </ListItem>
            ))}
          </List>
        ) : (
          <Typography color="text.secondary" variant="body2">
            No files selected yet.
          </Typography>
        )}
      </Box>

      <Divider sx={{ my: 3 }} />

      <Stack direction="row" justifyContent="flex-end" spacing={2}>
        <Button
          variant="outlined"
          color="inherit"
          disabled={files.length === 0 || loading}
          onClick={clearFiles}
        >
          Clear All
        </Button>

        <Button
          variant="contained"
          disabled={files.length === 0 || loading}
          onClick={handleUpload}
          startIcon={
            loading ? (
              <CircularProgress size={18} color="inherit" />
            ) : (
              <CloudUploadIcon />
            )
          }
        >
          {loading ? "Processing..." : "Upload Invoices"}
        </Button>
      </Stack>

      {loading && (
        <Alert severity="info" sx={{ mt: 3 }}>
          Uploading and processing invoices. Please wait. Processing may
          take some time because each PDF is analysed by Gemini.
        </Alert>
      )}

      {result && (
        <Alert
          severity={
            result.batch?.failedFiles > 0 ? "warning" : "success"
          }
          icon={<CheckCircleIcon />}
          sx={{ mt: 3 }}
        >
          <Typography fontWeight={600}>
            {result.message}
          </Typography>

          <Typography variant="body2" mt={1}>
            Total files: {result.batch?.totalFiles}
          </Typography>

          <Typography variant="body2">
            Successfully uploaded: {result.batch?.uploadedFiles}
          </Typography>

          <Typography variant="body2">
            Successfully processed: {result.batch?.processedFiles}
          </Typography>

          <Typography variant="body2">
            Failed files: {result.batch?.failedFiles}
          </Typography>

          <Typography variant="body2">
            Batch status: {result.batch?.status}
          </Typography>
        </Alert>
      )}
    </CardContent>
  </Card>
</Box>

);
};

export default Upload;