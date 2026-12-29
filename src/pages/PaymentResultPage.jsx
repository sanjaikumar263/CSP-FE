import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import SafeImage from '../components/SafeImage';
import placeholderSvg from '../assets/placeholder.svg';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config';
import { submitIPay88Form } from '../utils/ipay88Submit';
import './CheckoutPage.css';
import './PaymentResultPage.css';

export default function PaymentResultPage() {
  const [searchParams] = useSearchParams();
  const { clearCart } = useCart();
  const { token } = useAuth();
  const cartClearedRef = useRef(false);

  const urlStatus = (searchParams.get('status') || '').toLowerCase();
  const orderNumber = (searchParams.get('orderNumber') || '').trim();
  const transIdParam = (searchParams.get('transId') || '').trim();
  const messageParam = (searchParams.get('message') || '').trim();

  const [order, setOrder] = useState(null);
  const [storeWhatsapp, setStoreWhatsapp] = useState('');
  const [loading, setLoading] = useState(Boolean(orderNumber));
  const [retrying, setRetrying] = useState(false);
  const [requerying, setRequerying] = useState(false);
  const [actionError, setActionError] = useState('');

  // Load dynamic store contact (WhatsApp) from StoreInfo API
  useEffect(() => {
    let ignore = false;
    fetch(`${API_BASE_URL}/store-info`)
      .then(r => r.json())
      .then(res => {
        const rawWa = res?.data?.whatsapp || res?.whatsapp || import.meta.env.VITE_WHATSAPP_NUMBER || '';
        const digits = String(rawWa).replace(/\D/g, '');
        if (!ignore && digits) setStoreWhatsapp(digits);
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, []);

  const effectiveStatus = (() => {
    if (order?.paymentStatus === 'Paid') return 'paid';
    if (order?.paymentStatus === 'Failed') return 'failed';
    if (urlStatus === 'paid' || urlStatus === 'failed' || urlStatus === 'pending') return urlStatus;
    return 'pending';
  })();

  // Clear shopping cart once payment is confirmed Paid
  useEffect(() => {
    if (effectiveStatus === 'paid' && !cartClearedRef.current) {
      cartClearedRef.current = true;
      clearCart();
    }
  }, [effectiveStatus, clearCart]);

  // Load order details from backend
  useEffect(() => {
    if (!orderNumber) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    const fetchOrder = async () => {
      setLoading(true);
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const res = await fetch(`${API_BASE_URL}/orders/${encodeURIComponent(orderNumber)}`, {
          headers
        });
        const data = await res.json();
        if (!cancelled && res.ok && data.success && data.order) {
          setOrder(data.order);

          // Update local order cache
          try {
            const stored = JSON.parse(localStorage.getItem('csp_customer_orders') || '[]');
            const filtered = stored.filter(o => o.orderNumber !== data.order.orderNumber);
            filtered.unshift({
              orderNumber: data.order.orderNumber,
              trackingNumber: data.order.shipment?.trackingNumber,
              placedAt: data.order.createdAt,
              totalAmount: data.order.totalAmount,
              paymentMethod: data.order.paymentMethod,
              paymentStatus: data.order.paymentStatus,
              orderStatus: data.order.orderStatus,
              customer: data.order.customerDetails,
              shippingAddress: data.order.shippingAddress,
              items: data.order.items
            });
            localStorage.setItem('csp_customer_orders', JSON.stringify(filtered));
          } catch {
            // ignore storage errors
          }
        }
      } catch (err) {
        console.warn('Could not load order on payment result page:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchOrder();
    return () => {
      cancelled = true;
    };
  }, [orderNumber, token]);

  const handleRequeryStatus = async () => {
    if (!orderNumber) return;
    setRequerying(true);
    setActionError('');
    try {
      const res = await fetch(`${API_BASE_URL}/payments/ipay88/requery/${encodeURIComponent(orderNumber)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (res.ok && data.success && data.order) {
        setOrder(data.order);
      } else {
        setActionError(data.message || 'Unable to verify status with iPay88 right now.');
      }
    } catch (err) {
      setActionError(err.message || 'Network error while checking payment status.');
    } finally {
      setRequerying(false);
    }
  };

  const handleRetryPayment = async () => {
    if (!orderNumber) return;
    setRetrying(true);
    setActionError('');
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API_BASE_URL}/payments/ipay88/retry/${encodeURIComponent(orderNumber)}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.payment) {
        throw new Error(data.message || 'Could not start a new iPay88 payment session.');
      }
      submitIPay88Form(data.payment);
    } catch (err) {
      setActionError(err.message || 'Failed to retry payment.');
      setRetrying(false);
    }
  };

  const trackingNo = order?.shipment?.trackingNumber || '';
  const transactionId = order?.paymentDetails?.transactionId || transIdParam || '';
  const currencyCode = order?.currency || '';
  const grandAmount = Number(order?.totalAmount || 0).toFixed(2);
  const subAmount = Number(order?.subtotal || 0).toFixed(2);
  const shipAmount = Number(order?.shippingFee || 0).toFixed(2);

  return (
    <div className="payment-result-page">
      <Header />
      <main className="payment-result-main">
        <div className="container-inner">
          <div className="payment-result-card">
            {loading ? (
              <div style={{ padding: '36px 0' }}>
                <div className="checkout-auth-spinner" style={{ margin: '0 auto 14px' }} />
                <p style={{ color: '#64748b', fontSize: '14px' }}>Verifying payment &amp; order status...</p>
              </div>
            ) : (
              <>
                {/* Status Icon */}
                <div className={`pr-icon-circle ${effectiveStatus}`}>
                  {effectiveStatus === 'paid' && (
                    <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                      <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                  )}
                  {effectiveStatus === 'failed' && (
                    <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="15" y1="9" x2="9" y2="15" />
                      <line x1="9" y1="9" x2="15" y2="15" />
                    </svg>
                  )}
                  {effectiveStatus === 'pending' && (
                    <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                  )}
                </div>

                <span className={`pr-eyebrow ${effectiveStatus}`}>
                  {effectiveStatus === 'paid'
                    ? 'PAYMENT VERIFIED • iPay88 MALAYSIA'
                    : effectiveStatus === 'failed'
                    ? 'ONLINE PAYMENT NOT COMPLETED'
                    : 'PAYMENT CONFIRMATION PENDING'}
                </span>

                <h1 className="pr-title">
                  {effectiveStatus === 'paid'
                    ? 'Thank You! Your Payment Was Successful'
                    : effectiveStatus === 'failed'
                    ? 'Your Payment Could Not Be Completed'
                    : 'Awaiting Payment Confirmation'}
                </h1>

                <p className="pr-subtitle">
                  {effectiveStatus === 'paid'
                    ? `Your online payment via iPay88 has been confirmed and your order ${orderNumber || ''} is now queued for Pos Malaysia (Pos Laju) dispatch.`
                    : effectiveStatus === 'failed'
                    ? `Your payment for order ${orderNumber || ''} was cancelled or declined by the bank/wallet. No charges were finalized, and you can safely retry below.`
                    : `We are verifying the payment status for order ${orderNumber || ''} with iPay88. Click "Check Payment Status" below to refresh.`}
                </p>

                {/* Meta Chips */}
                <div className="pr-meta-chips">
                  {orderNumber && (
                    <div className="pr-chip">
                      Order Reference: <strong>{orderNumber}</strong>
                    </div>
                  )}
                  {transactionId && (
                    <div className="pr-chip">
                      iPay88 Trans ID: <strong>{transactionId}</strong>
                    </div>
                  )}
                  {order && (
                    <div className="pr-chip">
                      Amount: <strong>{currencyCode} {grandAmount}</strong>
                    </div>
                  )}
                </div>

                {(effectiveStatus === 'failed' && messageParam) && (
                  <div className="pr-error-alert">
                    <strong>Gateway Message:</strong> {messageParam}
                  </div>
                )}

                {actionError && (
                  <div className="pr-error-alert">{actionError}</div>
                )}

                {/* Courier Tracking Banner when Paid */}
                {effectiveStatus === 'paid' && trackingNo && (
                  <div className="pos-tracking-alert-box">
                    <div className="pos-badge-col">
                      <span className="pos-tag">{order?.shipment?.provider || 'COURIER'}</span>
                      <span className="carrier-sub">{order?.shipment?.serviceName || ''}</span>
                    </div>
                    <div className="tracking-num-col">
                      <span className="lbl">Consignment / Tracking Number:</span>
                      <strong className="tracking-id">{trackingNo}</strong>
                    </div>
                    <div className="track-action-col" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <Link to={`/track-order?tracking=${trackingNo}`} className="track-now-btn">
                        Track Parcel Live →
                      </Link>
                      {order?.shipment?.consignmentPdf && (
                        <a
                          href={order.shipment.consignmentPdf}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="track-now-btn"
                        >
                          Consignment Note (PDF) 📄
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Full Order Breakdown if order loaded */}
                {order && (
                  <>
                    <div className="order-receipt-grid">
                      <div className="receipt-col">
                        <h3>Delivery Address</h3>
                        <div className="receipt-details-box">
                          <strong>{order.customerDetails?.name}</strong>
                          <p>{order.shippingAddress?.address}</p>
                          <p>{order.shippingAddress?.postcode} {order.shippingAddress?.city}, {order.shippingAddress?.state}</p>
                          <p>Phone: {order.customerDetails?.phone}</p>
                          {order.customerDetails?.email && <p>Email: {order.customerDetails?.email}</p>}
                        </div>
                      </div>

                      <div className="receipt-col">
                        <h3>Payment Summary</h3>
                        <div className="receipt-details-box">
                          <span
                            className="cod-pill"
                            style={
                              effectiveStatus === 'paid'
                                ? { background: '#dcfce7', color: '#15803d' }
                                : { background: '#fee2e2', color: '#b91c1c' }
                            }
                          >
                            {effectiveStatus === 'paid' ? '✓ Paid Online via iPay88' : `Status: ${order.paymentStatus}`}
                          </span>
                          <p style={{ margin: '6px 0 0', color: '#334155' }}>
                            {effectiveStatus === 'paid'
                              ? `${currencyCode} ${grandAmount} has been paid online. No cash collection is required upon parcel delivery.`
                              : `Order total ${currencyCode} ${grandAmount} is unpaid. Retry online payment below to confirm dispatch.`}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="receipt-items-card">
                      <h3>Ordered Items ({order.items?.length || 0})</h3>
                      <div className="receipt-items-list">
                        {(order.items || []).map((item, idx) => (
                          <div key={idx} className="receipt-item-row">
                            <SafeImage
                              src={item.productImage || placeholderSvg}
                              alt={item.productName}
                              className="receipt-item-img"
                            />
                            <div className="receipt-item-info">
                              <strong>{item.productName}</strong>
                              <span className="item-meta-txt">
                                Qty: {item.quantity}
                                {item.selectedSize ? ` • Size: ${item.selectedSize}` : ''}
                                {item.selectedColor ? ` • Color: ${item.selectedColor}` : ''}
                              </span>
                            </div>
                            <div className="receipt-item-price">
                              {currencyCode} {Number(item.subtotal || item.unitPrice * item.quantity).toFixed(2)}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="receipt-totals-bar">
                        <div className="total-line">
                          <span>Subtotal:</span>
                          <span>{currencyCode} {subAmount}</span>
                        </div>
                        <div className="total-line">
                          <span>Shipping:</span>
                          <span>{Number(shipAmount) === 0 ? 'FREE' : `${currencyCode} ${shipAmount}`}</span>
                        </div>
                        <div className="total-line grand-total-line">
                          <strong>{effectiveStatus === 'paid' ? `Total Paid (${currencyCode}):` : `Order Total (${currencyCode}):`}</strong>
                          <strong>{currencyCode} {grandAmount}</strong>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* Action Buttons */}
                <div className="pr-actions-row">
                  {effectiveStatus === 'failed' && orderNumber && (
                    <button
                      type="button"
                      className="pr-btn primary"
                      onClick={handleRetryPayment}
                      disabled={retrying}
                    >
                      {retrying ? 'Redirecting to iPay88...' : 'Retry Online Payment (iPay88) →'}
                    </button>
                  )}

                  {effectiveStatus === 'pending' && orderNumber && (
                    <button
                      type="button"
                      className="pr-btn primary"
                      onClick={handleRequeryStatus}
                      disabled={requerying}
                    >
                      {requerying ? 'Checking with iPay88...' : 'Check Payment Status'}
                    </button>
                  )}

                  {effectiveStatus === 'failed' && (
                    <Link to="/checkout" className="pr-btn secondary">
                      Return to Checkout
                    </Link>
                  )}

                  <Link to="/my-orders" className="pr-btn secondary">
                    View My Orders
                  </Link>

                  <Link to="/products" className="pr-btn secondary">
                    Continue Shopping
                  </Link>

                  {storeWhatsapp && (
                    <a
                      href={`https://wa.me/${storeWhatsapp}?text=${encodeURIComponent(`Hello, I need assistance regarding Order ${orderNumber || ''}.`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pr-btn whatsapp"
                    >
                      WhatsApp Support
                    </a>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
