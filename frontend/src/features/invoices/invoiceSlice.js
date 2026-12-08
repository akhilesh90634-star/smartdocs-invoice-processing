import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  invoices: [],
  batch: null,
  loading: false,
  error: null,
};

const invoiceSlice = createSlice({
  name: "invoices",
  initialState,
  reducers: {
    setInvoices: (state, action) => {
      state.invoices = action.payload;
    },

    setBatch: (state, action) => {
      state.batch = action.payload;
    },

    setLoading: (state, action) => {
      state.loading = action.payload;
    },

    setError: (state, action) => {
      state.error = action.payload;
    },
  },
});

export const {
  setInvoices,
  setBatch,
  setLoading,
  setError,
} = invoiceSlice.actions;

export default invoiceSlice.reducer;