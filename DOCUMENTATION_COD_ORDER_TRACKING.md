# 📦 Chennai Silk Palace - Complete E-Commerce Architecture & Implementation Guide
### Cash on Delivery (COD), Customer Authentication, Smart Order Matching, Pos Malaysia / SendParcel PRO Tracking & Email Notifications

---

## 📑 Table of Contents
1. [System Architecture & Visual Workflows (Flowcharts)](#1-system-architecture--visual-workflows)
2. [Customer Authentication & Smart Order Matching](#2-customer-authentication--smart-order-matching)
3. [Cash on Delivery (COD) & Extensible Payment Gateway Design](#3-cash-on-delivery-cod--payment-gateway-design)
4. [Pos Malaysia & SendParcel PRO Integration Guide](#4-pos-malaysia--sendparcel-pro-integration-guide)
5. [Automated Email Notification System](#5-automated-email-notification-system)
6. [Live Testing Process (Step-by-Step)](#6-live-testing-process-step-by-step)
7. [Production Deployment Checklist & Environment Variables](#7-production-deployment-checklist)

---

## 1. System Architecture & Visual Workflows

### Master System Flowchart

```mermaid
flowchart TD
    subgraph CustomerStorefront["🛍️ Customer Storefront (React.js)"]
        Browse["Browse Sarees & Kurtas"] --> Cart["Add to Shopping Cart"]
        Cart --> Checkout["Express Checkout (/checkout)"]
        Checkout --> PostcodeDetect["Auto Postcode Detection (Selangor, KL, etc.)"]
        PostcodeDetect --> PlaceOrder["Place COD Order"]
        PlaceOrder --> OrderSuccess["Order Confirmation Screen"]
    end

    subgraph BackendAPI["⚙️ Backend Express API (Node.js)"]
        OrderAPI["POST /api/orders"]
        ValidateStock["Validate Stock & Snapshot Prices"]
        CODService["COD Payment Provider (Pending Payment)"]
        CreateOrderDB["Save Order in MongoDB"]
        EmailConfirm["Trigger Order Confirmation Email"]
        
        OrderAPI --> ValidateStock
        ValidateStock --> CODService
        CODService --> CreateOrderDB
        CreateOrderDB --> EmailConfirm
    end

    subgraph CustomerAuthEngine["👤 Customer Engine & Smart Order Matcher"]
        CustReg["Register / Login (/login, /register)"]
        MatchGuest["linkGuestOrders(user)"]
        ScanDB["Scan Orders with matching Email / Phone"]
        BindUser["Update userId = user._id"]
        ProfileStore["Customer Profile & Address Book (/profile)"]
        
        CustReg --> MatchGuest
        MatchGuest --> ScanDB
        ScanDB --> BindUser
        BindUser --> ProfileStore
    end

    subgraph LogisticsEngine["🚚 Pos Malaysia & SendParcel PRO"]
        AdminAssign["Admin Assigns Tracking (ER...MY)"]
        SendParcelAPI["SendParcel PRO API / Sandbox"]
        CouriersScan["Pos Laju Courier Scans (EMA, PUP, DEP, DEL)"]
        TrackingWebhook["POST /api/webhooks/pos-malaysia/tracking"]
        CustTrack["Customer Live Tracking (/track-order)"]
        
        AdminAssign --> SendParcelAPI
        SendParcelAPI --> CouriersScan
        CouriersScan --> TrackingWebhook
        TrackingWebhook --> CustTrack
    end

    PlaceOrder --> OrderAPI
    OrderSuccess -.-> CustReg
    AdminAssign --> EmailConfirm
```

---

## 2. Customer Authentication & Smart Order Matching

### How It Works:
1. **Guest First Flexibility**: Customers do not have to sign up before buying; they can check out immediately as a guest.
2. **Retrospective Linking (`linkGuestOrders`)**:
   - When a user signs up or signs in, the backend scans all previous orders where `userId == null` or `userId` does not exist.
   - It performs an indexed query on `customerDetails.email` and `customerDetails.phone`.
   - Matching orders are instantly bound to the user's permanent MongoDB ID (`userId: user._id`).
3. **Saved Shipping Address (1-Click Checkout)**:
   - When registered customers visit `/checkout`, their full name, mobile number, street address, city, state, and postcode are **automatically pre-filled**.
4. **On-Demand Order Sync**:
   - Customers have a **"Scan & Sync Past Orders"** button in their Profile (`/profile`) allowing them to re-link orders if they used a different device.

### API Endpoints:
- `POST /api/auth/register` - Create customer account, hash password, send welcome email, auto-link guest orders.
- `POST /api/auth/login` - Verify credentials, return JWT token, auto-link guest orders.
- `GET /api/auth/me` - Fetch profile with formatted addresses and role.
- `PUT /api/auth/profile` - Update name, phone, default shipping address.
- `POST /api/auth/match-orders` - On-demand scan and link of guest orders.

---

## 3. Cash on Delivery (COD) & Payment Gateway Design

### Extensible Payment Provider Architecture:
The system uses an object-oriented Provider Strategy Pattern:
- `BasePaymentProvider` (`services/payment/providers/baseProvider.js`) defines the common interface (`processPayment`, `verifyWebhook`, `handleRefund`).
- `CODProvider` (`services/payment/providers/codProvider.js`) marks transactions as `COD` with payment status `Pending` until cash is collected at doorstep delivery.
- **Future Ready**: When adding Razorpay, Stripe, or iPay88, simply create `StripeProvider.js` implementing `BasePaymentProvider` and register it in `paymentService.js` without rewriting order or inventory logic.

### Server-Side Integrity:
- **Price Tampering Protection**: Prices are never trusted from the browser; unit prices are snapshot from the verified database record.
- **Race Condition Prevention**: Stock is decremented at order placement with checks `quantityInStock: { $gte: qty }`.
- **Idempotency Protection**: Duplicate submissions caused by network retries or double-clicking are rejected safely.
- **Stock Restoration on Cancellation**: If an order is cancelled by the admin or customer, stock is automatically restored to the inventory once (`stockRestored: true`).

---

## 4. Pos Malaysia & SendParcel PRO Integration Guide

### Integration Modes:
1. **Simulation / Sandbox Mode** (Default):
   - Generates valid Pos Laju format domestic consignment notes (`ER...MY`, `EN...MY`).
   - Normalizes scan events (`EMA` Electronic Manifest, `PUP` Picked Up, `DEP` In Transit, `DEL` Delivered).
2. **Live Production Mode**:
   - Communicates with Pos Malaysia SendParcel PRO REST API (`https://sendparcel-api.pos.com.my`).

### Connecting to SendParcel PRO in 3 Steps:
1. **Obtain API Keys**:
   - Sign up at [SendParcel Pos Malaysia](https://sendparcel.pos.com.my).
   - Obtain your **Client ID / API Key**, **Secret Key**, and **Merchant Account Number**.
2. **Configure in Admin Settings**:
   - Open `/admin/login` -> go to **SendParcel Logistics** (`/admin/sendparcel`).
   - Open the **"SendParcel API Settings"** tab.
   - Enter your credentials, select **Production Gateway**, and click **"Save Configuration"**.
3. **Register Tracking Webhook**:
   - Register your webhook URL with Pos Malaysia:
     `https://<your-backend-domain>/api/webhooks/pos-malaysia/tracking`
   - Set `POS_MALAYSIA_WEBHOOK_SECRET` in `Clothing Shop BE/.env` for HMAC validation.

---

## 5. Automated Email Notification System

Built with `nodemailer` with dynamic HTML templates and graceful fallback:

| Notification Type | Trigger Point | Content |
| :--- | :--- | :--- |
| **Welcome Email** | Customer Registration | Welcome message, VIP account privileges, link to store |
| **Order Confirmation** | COD Order Placement | Order number, items, price snapshot, shipping address, COD reminder |
| **Shipment Dispatched** | Tracking Number Assigned | Pos Laju tracking number (`ER...MY`), live SendParcel tracking link |
| **Order Status Update** | Status changed by Admin / Webhook | Progress update (e.g. Processing, Out for Delivery, Delivered) |
| **Order Cancellation** | Admin or Customer Cancellation | Reason for cancellation, confirmation that no charges were incurred |

### Configuring Live SMTP (Gmail / SendGrid / Amazon SES):
Add these keys to [Clothing Shop BE/.env](file:///d:/project/Clothing%20Shop/Clothing%20Shop%20BE/.env):
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-store-email@gmail.com
SMTP_PASS=your-google-app-password
EMAIL_FROM="Chennai Silk Palace <orders@chennaisilkpalace.com>"
```
*(If SMTP credentials are not provided, formatted email previews are safely logged to the backend console).*

---

## 6. Live Testing Process (Step-by-Step)

Follow this exact walkthrough to verify every feature right now on your machine:

```mermaid
sequenceDiagram
    autonumber
    actor Customer as 👤 Customer
    participant FE as 💻 Storefront (Port 5173)
    participant BE as ⚙️ Backend (Port 5000)
    participant DB as 🍃 MongoDB Atlas
    actor Admin as 🛡️ Store Admin

    Customer->>FE: Adds items & goes to /checkout
    Customer->>FE: Enters 41000 postcode (Auto-detects Klang, Selangor)
    Customer->>FE: Submits Cash on Delivery Order
    FE->>BE: POST /api/orders (Snapshot prices, lock stock)
    BE->>DB: Save Order (Status: Pending, Payment: Pending)
    BE-->>Customer: Order Confirmed (CSP-20261010-XXXX)
    
    Customer->>FE: Signs up at /register with same email
    FE->>BE: POST /api/auth/register
    BE->>DB: linkGuestOrders() -> binds CSP-20261010-XXXX to user
    FE-->>Customer: "🎉 We automatically linked 1 previous order!"
    
    Admin->>FE: Logs into /admin/orders
    Admin->>FE: Assigns Tracking (ER123456789MY) & Changes Status
    FE->>BE: PUT /api/admin/orders/:id/tracking
    BE-->>Customer: Sends Dispatch Email with tracking link
    
    Customer->>FE: Visits /track-order with ER123456789MY
    FE-->>Customer: Visual Stepper shows "Dispatched / Pos Laju In Transit"
```

1. **Place a Guest Order**:
   - Go to `http://localhost:5173/checkout`.
   - Enter contact details with email `priya.customer@example.com` and postcode `41000`.
   - Submit COD order. Note the Order Number (e.g., `CSP-20261010-XXXX`).
2. **Register Customer**:
   - Go to `http://localhost:5173/register`.
   - Register with `priya.customer@example.com`.
   - Notice the toast: *"We automatically linked 1 previous order to your profile!"*
3. **Verify Orders & Profile**:
   - Open `/profile` -> see saved address and VIP status.
   - Open `/my-orders` -> see your placed order with full items and tracking status.
4. **Admin Fulfillment**:
   - Go to `http://localhost:5173/admin/login` (`admin@csp.com` / `cspadmin@123`).
   - Open `/admin/orders` -> click **"Manage"** -> assign tracking `ER987654321MY`.
   - Click **"Mark COD Paid"** once cash is collected.
5. **Real-time Tracking**:
   - Open `/track-order` -> enter `ER987654321MY` to view the live timeline.

---

## 7. Production Deployment Checklist

### Frontend (e.g., Vercel / Netlify):
- Set `VITE_API_BASE_URL=https://<your-backend-domain>/api` in production environment variables.

### Backend (e.g., Render / Railway / DigitalOcean):
- Ensure the following variables are defined in production:
  * `PORT=5000`
  * `MONGODB_URI=mongodb+srv://...`
  * `JWT_SECRET=your_production_secure_secret`
  * `JWT_EXPIRE=30d`
  * `BASE_URL=https://<your-backend-domain>`
  * `POS_MALAYSIA_CLIENT_ID=<your-id>`
  * `POS_MALAYSIA_CLIENT_SECRET=<your-secret>`
  * `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
