const normalizeIdentityValue = (value) =>
  String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");

const getInvoiceData = (invoice) =>
  invoice?.reviewedData || invoice?.extractedData || {};

const isEarlierInvoice = (candidate, current) => {
  const candidateTime = candidate?.createdAt
    ? new Date(candidate.createdAt).getTime()
    : 0;
  const currentTime = current?.createdAt
    ? new Date(current.createdAt).getTime()
    : Number.POSITIVE_INFINITY;

  if (candidateTime < currentTime) return true;
  if (candidateTime > currentTime) return false;

  // ObjectIds are time ordered; the lexical tie-break keeps the earliest
  // record as the original when timestamps are identical.
  return String(candidate?._id || "") < String(current?._id || "");
};

/**
 * Finds an earlier invoice matching either the exact file hash or the
 * normalized vendor + invoice number identity. The earliest record remains
 * the original; later matching records are treated as duplicates.
 */
export const findDuplicateMatchInInvoices = (currentInvoice, invoices = []) => {
  if (!currentInvoice) return null;

  const currentData = getInvoiceData(currentInvoice);
  const currentId = String(currentInvoice._id || "");
  const currentHash = currentInvoice.document?.fileHash || "";
  const currentVendor = normalizeIdentityValue(currentData.vendorName);
  const currentNumber = normalizeIdentityValue(currentData.invoiceNumber);

  if (!currentHash && (!currentVendor || !currentNumber)) return null;

  const matches = invoices.filter((candidate) => {
    if (String(candidate._id || "") === currentId) return false;
    if (!isEarlierInvoice(candidate, currentInvoice)) return false;

    const candidateData = getInvoiceData(candidate);
    const sameFile = Boolean(
      currentHash && candidate.document?.fileHash &&
      currentHash === candidate.document.fileHash
    );

    const candidateVendor = normalizeIdentityValue(candidateData.vendorName);
    const candidateNumber = normalizeIdentityValue(candidateData.invoiceNumber);
    const sameInvoiceIdentity = Boolean(
      currentVendor && currentNumber &&
      candidateVendor === currentVendor &&
      candidateNumber === currentNumber
    );

    return sameFile || sameInvoiceIdentity;
  });

  if (matches.length === 0) return null;

  matches.sort((a, b) => {
    const timeDifference = new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
    if (timeDifference !== 0) return timeDifference;
    return String(a._id).localeCompare(String(b._id));
  });

  const match = matches[0];
  const matchData = getInvoiceData(match);
  const sameFile = Boolean(
    currentHash && match.document?.fileHash &&
    currentHash === match.document.fileHash
  );

  return {
    id: match._id,
    filename: match.document?.originalName || "Existing invoice",
    vendorName: matchData.vendorName || "",
    invoiceNumber: matchData.invoiceNumber || "",
    reason: sameFile
      ? "The exact same PDF has already been uploaded."
      : "The same vendor and invoice number already exist.",
  };
};

export const findDuplicateMatchForInvoice = async (Invoice, currentInvoice, dataOverride = null) => {
  const current = currentInvoice?.toObject
    ? currentInvoice.toObject()
    : { ...currentInvoice };

  if (dataOverride) current.reviewedData = dataOverride;

  const otherInvoices = await Invoice.find({
    _id: { $ne: current._id },
  })
    .select(
      "document.originalName document.fileHash extractedData reviewedData createdAt"
    )
    .lean();

  return findDuplicateMatchInInvoices(current, otherInvoices);
};
