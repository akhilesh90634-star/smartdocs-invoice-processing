export const isValidPDF = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) {
    return false;
  }

  const pdfSignature = buffer.subarray(0, 5).toString("ascii");

  return pdfSignature === "%PDF-";
};