import { isValidPDF } from "../utils/fileUtils.js";

const validatePDF = (req, res, next) => {
  const files = req.files;

  if (!files || files.length === 0) {
    return res.status(400).json({
      success: false,
      message: "Please upload at least one PDF file.",
    });
  }

  const totalSize = files.reduce((total, file) => {
    return total + file.size;
  }, 0);

  if (totalSize > 50 * 1024 * 1024) {
    return res.status(400).json({
      success: false,
      message: "Total batch size cannot exceed 50 MB.",
    });
  }

  for (const file of files) {
    if (!isValidPDF(file.buffer)) {
      return res.status(400).json({
        success: false,
        message: `${file.originalname} is not a valid PDF file.`,
      });
    }
  }

  next();
};

export default validatePDF;