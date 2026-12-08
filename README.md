# The Invoice That Almost Got Paid: AI-Powered Invoice Processing System — M. Akhilesh Naik

## The problem, in my words

Processing invoices manually can be time-consuming and error-prone. Employees need to read invoices, extract important information, verify amounts, identify duplicates and decide whether an invoice is safe to approve.

A small mistake, such as an incorrect total, missing vendor information or duplicate invoice, can result in an incorrect payment.

The goal of this project was to build a system that uses AI to extract invoice information and automatically perform validation checks, helping users identify potentially problematic invoices before approving them.

I wanted to make sure that AI does not make the final payment decision. Instead, it should assist users by extracting information, identifying issues and providing a clear recommendation for human review.

## Questions I asked (and the answers), and questions I'd still ask

During development, I considered the following questions:

**1. Should AI directly approve invoices?**

No. AI should extract information and identify potential issues. The final approval decision should remain with a human.

**2. How do we know whether the extracted information is correct?**

Extracted information is checked using backend validation rules, including required fields, line-item calculations, subtotal, tax and total consistency.

**3. How should duplicate invoices be identified?**

The system checks both the uploaded file hash and the combination of vendor name and invoice number.

**4. Should every validation issue block approval?**

No. Some issues require correction, while others only require manual verification. The system distinguishes between invoices that are safe to approve and those requiring human review.

**5. What happens when AI extracts incorrect information?**

Users can edit invoice details, save corrections and run the validation workflow again.

Questions I'd still ask:

- How should the system handle different invoice formats and languages?
- Should we integrate with accounting or ERP systems?
- How should the system handle invoices containing multiple currencies?
- Should approval workflows support multiple users and approval levels?
- How should we monitor AI extraction accuracy over time?

## Assumptions I made

- Gemini is responsible for extracting structured information from invoices.
- Extracted information must be validated by the backend before it is considered reliable.
- Missing required information and calculation mismatches should be flagged.
- Missing optional information, such as GSTIN, should not automatically make an invoice invalid.
- Duplicate detection should consider both identical files and matching vendor/invoice numbers.
- Human users are responsible for the final approval or rejection decision.
- MongoDB Atlas is used for persistent application data.
- Cloudinary is used for invoice PDF storage.

## What I built and how to run it

I built a full-stack AI-powered invoice processing application using the MERN stack.

### Features

- PDF invoice upload and batch processing.
- AI-powered invoice data extraction using Google Gemini.
- Structured extraction validation using Zod.
- Invoice arithmetic and business-rule validation.
- Duplicate invoice detection.
- Automatic invoice readiness classification:
  - SAFE TO APPROVE
  - NEEDS HUMAN REVIEW
- Editable invoice details and correction workflow.
- Human approval and rejection workflow.
- Audit logging for important invoice actions.
- Dashboard with invoice statistics.
- Invoice listing, search and filtering.
- PDF viewing.

### Technology Stack

**Frontend**
- React.js
- Vite
- Material UI
- Redux Toolkit
- Axios
- React Router

**Backend**
- Node.js
- Express.js
- MongoDB
- Mongoose
- Multer
- Zod

**External Services**
- Google Gemini API
- MongoDB Atlas
- Cloudinary

**Deployment**
- Render (Backend)
- Vercel (Frontend)

### Project Structure

```text
invoice-processing-system/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   │
│   ├── tests/
│   ├── package.json
│   └── .gitignore
│
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── features/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── main.jsx
│   │
│   ├── package.json
│   └── .gitignore
│
└── README.md
```

### Running Locally

**Prerequisites**

- Node.js
- MongoDB Atlas account or local MongoDB instance
- Cloudinary account
- Google Gemini API key

**1. Clone the repository**

```bash
git clone https://github.com/akhilesh90634-star/smartdocs-invoice-processing.git

cd smartdocs-invoice-processing
```

**2. Backend setup**

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` directory:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string

GEMINI_API_KEY=your_gemini_api_key

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

Start the backend:

```bash
npm start
```

**3. Frontend setup**

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the `frontend` directory:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

The frontend will be available at the local Vite development URL, normally:

```text
http://localhost:5173
```

## How I checked it works

I verified the application through backend tests and practical application workflows.

The checks covered:

- Invoice data extraction.
- Required-field validation.
- Invoice calculation validation.
- Duplicate invoice detection.
- Invoice readiness classification.
- Review validation and correction handling.
- Approval and rejection workflow.
- Audit log creation.

I also tested the deployed application in production.

The production smoke tests covered:

1. Dashboard statistics loading.
2. PDF invoice upload.
3. Gemini invoice extraction.
4. Invoice readiness classification.
5. Editing and saving invoice corrections.
6. Invoice approval and rejection.
7. Audit log verification.
8. PDF viewing.

All the above application workflows were tested successfully in the deployed application.

## How I used AI tools

I used AI tools as development assistants throughout the project.

My usage included:

- Understanding the invoice-processing problem and breaking it into manageable tasks.
- Exploring approaches for AI-powered invoice extraction.
- Designing structured extraction schemas.
- Discussing validation rules and duplicate detection strategies.
- Debugging backend and frontend issues.
- Reviewing implementation decisions.
- Understanding deployment and infrastructure configuration.

I used Google Gemini API within the application for invoice data extraction.

However, I did not treat AI-generated extraction results as automatically correct. The backend performs validation, and users retain control over the final approval decision.

## What I'd do next with more time

Given more time, I would focus on improving the application in the following areas:

- Add authentication and role-based access control.
- Implement multi-level invoice approval workflows.
- Improve extraction accuracy for different invoice layouts.
- Add support for multiple currencies and international invoice formats.
- Introduce confidence scores for extracted fields.
- Add more comprehensive automated integration and end-to-end tests.
- Implement background job processing for large invoice batches.
- Add structured logging and application monitoring.
- Integrate with accounting and ERP platforms.

## Demo: <link to a 3–5 minute video>

Demo video: https://youtu.be/rMm4rXeukGs
 
## Live Application

- **Frontend:** https://smartdocs-invoice-processing-fronte.vercel.app/
- **Backend:** https://smartdocs-invoice-processing.onrender.com
- **GitHub Repository:** https://github.com/akhilesh90634-star/smartdocs-invoice-processing
