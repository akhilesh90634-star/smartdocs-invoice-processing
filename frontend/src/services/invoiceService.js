import api from "./api";

export const uploadInvoices = async (files) => {
  const formData = new FormData();
  files.forEach((file) => formData.append("invoices", file));

  const response = await api.post("/invoices/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

  return response.data;
};

export const fetchInvoices = async () => {
  const response = await api.get("/invoices");
  return response.data;
};

export const fetchInvoiceById = async (id) => {
  const response = await api.get(`/invoices/${id}`);
  return response.data;
};

export const saveInvoiceCorrections = async (id, data) => {
  const response = await api.patch(`/invoices/${id}/review`, data);
  return response.data;
};

export const approveInvoice = async (id) => {
  const response = await api.post(`/invoices/${id}/approve`);
  return response.data;
};

export const rejectInvoice = async (id, reason) => {
  const response = await api.post(`/invoices/${id}/reject`, { reason });
  return response.data;
};

export const fetchDashboardStats = async () => {
  const response = await api.get("/invoices/dashboard");
  return response.data;
};
