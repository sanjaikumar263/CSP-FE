const crypto = require('crypto');
const path = require('path');
const dotenv = require(path.resolve('../Clothing Shop BE/node_modules/dotenv'));
dotenv.config({ path: path.resolve('../Clothing Shop BE/.env') });

const API_URL = 'http://localhost:5000/api';
const WEBHOOK_SECRET = process.env.POS_MALAYSIA_WEBHOOK_SECRET || 'csp_pos_webhook_secret_key_2026';

function computeHmac(body, secret) {
  const raw = typeof body === 'string' ? body : JSON.stringify(body);
  return crypto.createHmac('sha256', secret).update(raw).digest('hex');
}

async function runTestSuite() {
  console.log('========================================================================');
  console.log('   TESTING CASH ON DELIVERY CHECKOUT & POS MALAYSIA WEBHOOK TRACKING    ');
  console.log('========================================================================\n');

  let testsPassed = 0;
  let testsFailed = 0;

  function assert(condition, message, details = '') {
    if (condition) {
      console.log(`  [PASS] ${message}`);
      testsPassed++;
    } else {
      console.error(`  [FAIL] ${message} - Details: ${details}`);
      testsFailed++;
    }
  }

  // -------------------------------------------------------------------------
  // STEP 1: FETCH REAL PRODUCT FOR CHECKOUT
  // -------------------------------------------------------------------------
  console.log('--- TEST GROUP 1: CASH ON DELIVERY CHECKOUT FLOW ---');
  const productsRes = await fetch(`${API_URL}/products`);
  const productsData = await productsRes.json();
  const product = (productsData.data && productsData.data[0]) || productsData[0];

  assert(Boolean(product && (product._id || product.id)), 'Fetched existing inventory product from catalog');
  const productId = product._id || product.id;
  const initialStock = product.stockQuantity || 10;
  console.log(`  Target Product: "${product.title || product.name}" (ID: ${productId}, Initial Stock: ${initialStock})`);

  // -------------------------------------------------------------------------
  // STEP 2: CREATE ORDER VIA CASH ON DELIVERY (COD)
  // -------------------------------------------------------------------------
  const idempotencyKey = `idemp_test_${Date.now()}`;
  const codOrderPayload = {
    customerDetails: {
      name: 'Farhan Azman',
      phone: '0178899221',
      email: 'farhan.azman@example.com'
    },
    shippingAddress: {
      address: 'Lot 12, Jalan Sultan Ismail, Bukit Bintang',
      city: 'Kuala Lumpur',
      state: 'Kuala Lumpur',
      postcode: '50250',
      country: 'Malaysia',
      notes: 'Please call before delivery for COD cash readiness'
    },
    items: [
      {
        productId,
        name: product.title || product.name,
        selectedColor: (product.colors && product.colors[0]?.name) || 'Gold',
        colorCode: '#D4AF37',
        selectedSize: (product.sizes && product.sizes[0]?.size) || 'L',
        sku: (product.sizes && product.sizes[0]?.sku) || 'CSP-COD-SKU',
        quantity: 2,
        image: (product.images && product.images[0]) || '',
        unitPrice: product.price
      }
    ],
    paymentMethod: 'COD',
    selectedShippingService: 'POS_LAJU_DOM',
    idempotencyKey
  };

  const createOrderRes = await fetch(`${API_URL}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(codOrderPayload)
  });
  const createOrderData = await createOrderRes.json();

  assert(createOrderRes.status === 201, `POST /api/orders responded with HTTP 201 Created (Actual: ${createOrderRes.status})`);
  assert(createOrderData.success === true, 'Response payload contains success: true');
  
  const createdOrder = createOrderData.order;
  assert(Boolean(createdOrder && createdOrder.orderNumber), `Order Number assigned: ${createdOrder?.orderNumber}`);
  assert(createdOrder.paymentMethod === 'COD', `Payment Method is 'COD' (Actual: ${createdOrder?.paymentMethod})`);
  assert(createdOrder.paymentStatus === 'Pending', `Payment Status initialized to 'Pending' (Actual: ${createdOrder?.paymentStatus})`);
  assert(createdOrder.orderStatus === 'Pending', `Order Status initialized to 'Pending' (Actual: ${createdOrder?.orderStatus})`);
  assert(Boolean(createdOrder.shipment?.trackingNumber), `Initial Pos Laju Tracking Number assigned: ${createdOrder?.shipment?.trackingNumber}`);
  assert(createdOrder.items?.length === 1 && createdOrder.items[0].quantity === 2, 'Verified snapshot items & quantities in order');

  const trackingNumber = createdOrder.shipment.trackingNumber;
  const orderNumber = createdOrder.orderNumber;

  // -------------------------------------------------------------------------
  // STEP 3: IDEMPOTENCY CHECK (PREVENT DUPLICATE CHARGES / STOCK DEDUCTION)
  // -------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 2: IDEMPOTENCY & DUPLICATE SUBMISSION CHECK ---');
  const duplicateRes = await fetch(`${API_URL}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(codOrderPayload)
  });
  const duplicateData = await duplicateRes.json();

  assert(duplicateRes.status === 200, `Re-submitting with identical idempotencyKey returned HTTP 200 (Actual: ${duplicateRes.status})`);
  assert(duplicateData.order.orderNumber === orderNumber, 'Returned original order without duplicate DB record creation');

  // -------------------------------------------------------------------------
  // STEP 4: WEBHOOK SIGNATURE VALIDATION
  // -------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 3: POS MALAYSIA WEBHOOK SIGNATURE VALIDATION ---');
  const webhookUrl = `${API_URL}/webhooks/pos-malaysia/tracking`;

  // Test 4A: Missing signature header
  const testPayload = {
    trackingNumber,
    orderReference: orderNumber,
    statusCode: 'PUP',
    location: 'Klang Processing Hub',
    description: 'Shipment picked up by courier',
    timestamp: new Date().toISOString()
  };

  const noSigRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(testPayload)
  });
  assert(noSigRes.status === 401, `Missing signature header rejected with HTTP 401 (Actual: ${noSigRes.status})`);

  // Test 4B: Invalid HMAC signature
  const badSigRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-pos-signature': 'invalid_forged_hmac_signature_hex_0000000000000000000000000000000000000000'
    },
    body: JSON.stringify(testPayload)
  });
  assert(badSigRes.status === 401, `Forged / Invalid signature rejected with HTTP 401 (Actual: ${badSigRes.status})`);

  // Test 4C: Valid Bearer Auth Token
  const tokenRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${WEBHOOK_SECRET}`
    },
    body: JSON.stringify(testPayload)
  });
  assert(tokenRes.status === 200, `Valid Bearer token accepted with HTTP 200 (Actual: ${tokenRes.status})`);

  // -------------------------------------------------------------------------
  // STEP 5: WEBHOOK SCAN LIFECYCLE & REAL-TIME ORDER STATUS TRANSITIONS
  // -------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 4: POS MALAYSIA SCAN LIFECYCLE (HMAC-SHA256 SIGNED) ---');

  // 5A: Event PUP (Picked Up) -> Expected transition to 'Shipped'
  const pupPayload = {
    trackingNumber,
    orderReference: orderNumber,
    statusCode: 'PUP',
    location: 'Shah Alam Sorting Hub',
    description: 'Shipment picked up by Pos Laju courier driver',
    timestamp: new Date().toISOString()
  };
  const pupHmac = computeHmac(pupPayload, WEBHOOK_SECRET);

  const pupRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-pos-signature': pupHmac
    },
    body: JSON.stringify(pupPayload)
  });
  const pupData = await pupRes.json();
  assert(pupRes.status === 200 && pupData.success === true, 'PUP scan webhook processed successfully');

  // Check Order in DB
  let checkRes = await fetch(`${API_URL}/orders/track/${orderNumber}`);
  let checkData = await checkRes.json();
  let trackInfo = checkData.order || checkData.data;
  assert(trackInfo?.orderStatus === 'Shipped', `Order status updated to 'Shipped' after PUP scan (Actual: ${trackInfo?.orderStatus})`);
  assert(trackInfo?.shipment?.events?.some(e => e.status === 'Picked Up'), 'Shipment timeline includes "Picked Up" checkpoint');

  // 5B: Event DEP (In Transit Hub Departure)
  const depPayload = {
    trackingNumber,
    orderReference: orderNumber,
    statusCode: 'DEP',
    location: 'Kuala Lumpur Mail Centre (KLMC)',
    description: 'Departed processing hub in transit to delivery station',
    timestamp: new Date(Date.now() + 65000).toISOString()
  };
  const depHmac = computeHmac(depPayload, WEBHOOK_SECRET);

  const depRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-sendparcel-signature': `sha256=${depHmac}`
    },
    body: JSON.stringify(depPayload)
  });
  assert(depRes.status === 200, `DEP scan with 'sha256=' prefix signature accepted with HTTP 200 (Actual: ${depRes.status})`);

  // 5C: Event EPC (Out for Delivery) -> Expected transition to 'Out for Delivery'
  const epcPayload = {
    trackingNumber,
    orderReference: orderNumber,
    statusCode: 'EPC',
    location: 'Pos Laju Brickfields Delivery Branch',
    description: 'Parcel is out for delivery with dispatch courier',
    timestamp: new Date(Date.now() + 130000).toISOString()
  };
  const epcHmac = computeHmac(epcPayload, WEBHOOK_SECRET);

  const epcRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-pos-signature': epcHmac
    },
    body: JSON.stringify(epcPayload)
  });
  assert(epcRes.status === 200, 'EPC (Out for Delivery) scan processed successfully');

  checkRes = await fetch(`${API_URL}/orders/track/${trackingNumber}`);
  checkData = await checkRes.json();
  trackInfo = checkData.order || checkData.data;
  assert(trackInfo?.orderStatus === 'Out for Delivery', `Order status transitioned to 'Out for Delivery' (Actual: ${trackInfo?.orderStatus})`);

  // 5D: Event DEL (Delivered) -> Expected transition to 'Delivered'
  const delPayload = {
    trackingNumber,
    orderReference: orderNumber,
    statusCode: 'DEL',
    location: 'Recipient Address, Bukit Bintang',
    description: 'Item successfully delivered to recipient. COD collected.',
    timestamp: new Date(Date.now() + 200000).toISOString()
  };
  const delHmac = computeHmac(delPayload, WEBHOOK_SECRET);

  const delRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-pos-signature': delHmac
    },
    body: JSON.stringify(delPayload)
  });
  assert(delRes.status === 200, 'DEL (Delivered) scan processed successfully');

  checkRes = await fetch(`${API_URL}/orders/track/${orderNumber}`);
  checkData = await checkRes.json();
  trackInfo = checkData.order || checkData.data;
  assert(trackInfo?.orderStatus === 'Delivered', `Final order status is 'Delivered' (Actual: ${trackInfo?.orderStatus})`);
  assert(Boolean(trackInfo?.shipment?.deliveredAt), `Delivered timestamp recorded: ${trackInfo?.shipment?.deliveredAt}`);

  // 5E: Event Deduplication Test
  console.log('\n--- TEST GROUP 5: WEBHOOK EVENT DEDUPLICATION ---');
  const dupWebhookRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-pos-signature': delHmac
    },
    body: JSON.stringify(delPayload)
  });
  const dupWebhookData = await dupWebhookRes.json();
  assert(dupWebhookRes.status === 200, 'Duplicate webhook event accepted safely with HTTP 200');
  assert(dupWebhookData.results?.[0]?.status === 'skipped_duplicate', `Event idempotency verified: status is 'skipped_duplicate'`);

  // -------------------------------------------------------------------------
  // STEP 6: CUSTOMER TRACKING ENDPOINT VERIFICATION
  // -------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 6: CUSTOMER-FACING TRACKING ENDPOINT ---');
  const trackByOrder = await fetch(`${API_URL}/orders/track/${orderNumber}`);
  const trackOrderData = await trackByOrder.json();
  assert(trackByOrder.status === 200 && trackOrderData.success === true, `Tracking by Order Number (${orderNumber}) succeeded`);

  const trackByConnote = await fetch(`${API_URL}/orders/track/${trackingNumber}`);
  const trackConnoteData = await trackByConnote.json();
  assert(trackByConnote.status === 200 && trackConnoteData.success === true, `Tracking by Pos Laju Connote (${trackingNumber}) succeeded`);

  const events = (trackConnoteData.order || trackConnoteData.data)?.shipment?.events || [];
  console.log(`  Total Recorded Checkpoints: ${events.length}`);
  events.forEach((evt, idx) => {
    console.log(`    [${idx + 1}] ${evt.status} | ${evt.location} | ${new Date(evt.timestamp).toLocaleTimeString()} - ${evt.description}`);
  });
  assert(events.length >= 4, 'Complete chronological tracking event history verified');

  console.log('\n========================================================================');
  console.log(`   TEST SUITE EXECUTION COMPLETE: ${testsPassed} PASSED, ${testsFailed} FAILED   `);
  console.log('========================================================================');

  if (testsFailed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch(err => {
  console.error('Test execution unhandled error:', err);
  process.exit(1);
});
