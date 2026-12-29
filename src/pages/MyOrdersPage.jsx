import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import SafeImage from '../components/SafeImage';
import placeholderSvg from '../assets/placeholder.svg';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config';
import { submitIPay88Form } from '../utils/ipay88Submit';
import './MyOrdersPage.css';

export default function MyOrdersPage() {
  const navigate = useNavigate();
  const { user, token } = useAuth();

  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'lookup'
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Selected Order for Details Modal
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [retryingOrderNo, setRetryingOrderNo] = useState('');

  const handleRetryOnlinePayment = async (orderNo) => {
    if (!orderNo) return;
    setRetryingOrderNo(orderNo);
    setErrorMsg('');
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${API_BASE_URL}/payments/ipay88/retry/${encodeURIComponent(orderNo)}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.payment) {
        throw new Error(data.message || 'Unable to initiate iPay88 payment retry.');
      }
      submitIPay88Form(data.payment);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to retry online payment.');
      setRetryingOrderNo('');
    }
  };

  // Guest Lookup State
  const [lookupForm, setLookupForm] = useState({
    orderNumber: '',
    phoneOrEmail: ''
  });
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupError, setLookupError] = useState('');

  // Filter State
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch authenticated customer orders on mount or tab change
  useEffect(() => {
    if (token) {
      fetchCustomerOrders();
    } else {
      // Load cached orders from localStorage for guests
      try {
        const local = JSON.parse(localStorage.getItem('csp_customer_orders') || '[]');
        if (local && local.length > 0) {
          setOrders(local);
        }
      } catch (err) {
        console.warn('Error reading local orders:', err);
      }
    }
  }, [token]);

  const fetchCustomerOrders = async () => {
    if (!token) return;
    setLoading(true);
    setErrorMsg('');

    try {
      const res = await fetch(`${API_BASE_URL}/orders/my-orders`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setOrders(data.orders || []);
      } else {
        setErrorMsg(data.message || 'Failed to load order history.');
      }
    } catch (err) {
      console.error('Fetch orders error:', err);
      setErrorMsg('Network error while retrieving order history.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Guest Lookup
  const handleGuestLookup = async (e) => {
    e.preventDefault();
    setLookupError('');
    setLookupResult(null);

    if (!lookupForm.orderNumber.trim()) {
      setLookupError('Please enter your Order Number (e.g. CSP-20261010-1234).');
      return;
    }
    if (!lookupForm.phoneOrEmail.trim()) {
      setLookupError('Please enter the mobile number or email used during checkout.');
      return;
    }

    setLookupLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/orders/lookup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: lookupForm.orderNumber.trim(),
          phoneOrEmail: lookupForm.phoneOrEmail.trim()
        })
      });
      const data = await res.json();

      if (res.ok && data.success && data.order) {
        setLookupResult(data.order);
      } else {
        setLookupError(data.message || 'No order found matching the provided details.');
      }
    } catch (err) {
      console.error('Lookup error:', err);
      setLookupError('Unable to connect to order verification service.');
    } finally {
      setLookupLoading(false);
    }
  };

  // Filter orders
  const filteredOrders = orders.filter(order => {
    const matchesStatus = statusFilter === 'ALL' || order.orderStatus === statusFilter;
    const matchesSearch = !searchQuery || (
      (order.orderNumber && order.orderNumber.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (order.shipment?.trackingNumber && order.shipment.trackingNumber.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (Array.isArray(order.items) && order.items.some(i => (i.productName || i.name || '').toLowerCase().includes(searchQuery.toLowerCase())))
    );
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="my-orders-page-container">
      <Header />

      <main className="my-orders-main-content">
        <div className="container-inner">
          {/* Breadcrumb */}
          <nav className="orders-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span className="sep">›</span>
            <span className="current">My Orders &amp; Purchases</span>
          </nav>

          <div className="orders-header-row">
            <div>
              <h1 className="orders-page-title">Order History &amp; Purchases</h1>
              <p className="orders-page-sub">
                Track your silk apparel orders, view Pos Malaysia shipment status, and check Cash on Delivery receipts.
              </p>
            </div>

            <div className="orders-tab-switcher">
              <button
                type="button"
                className={`tab-switch-btn ${activeTab === 'orders' ? 'active' : ''}`}
                onClick={() => setActiveTab('orders')}
              >
                📦 Recent Orders ({orders.length})
              </button>
              <button
                type="button"
                className={`tab-switch-btn ${activeTab === 'lookup' ? 'active' : ''}`}
                onClick={() => setActiveTab('lookup')}
              >
                🔍 Guest Order Lookup
              </button>
            </div>
          </div>

          {/* TAB 1: ORDER HISTORY */}
          {activeTab === 'orders' && (
            <div className="orders-tab-content">
              {/* Filter and Search Bar */}
              <div className="orders-controls-bar">
                <div className="search-order-input-wrapper">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                  </svg>
                  <input
                    type="text"
                    placeholder="Search by Order #, Product, or Tracking..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button type="button" className="clear-btn" onClick={() => setSearchQuery('')}>✕</button>
                  )}
                </div>

                <div className="status-filter-pills">
                  {['ALL', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(st => (
                    <button
                      key={st}
                      type="button"
                      className={`filter-pill ${statusFilter === st ? 'active' : ''}`}
                      onClick={() => setStatusFilter(st)}
                    >
                      {st === 'ALL' ? 'All Orders' : st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Error Message */}
              {errorMsg && (
                <div className="orders-error-alert">
                  <span>{errorMsg}</span>
                  <button type="button" onClick={fetchCustomerOrders}>Retry</button>
                </div>
              )}

              {/* Loading State */}
              {loading ? (
                <div className="orders-loading-box">
                  <div className="order-spinner"></div>
                  <span>Loading your orders...</span>
                </div>
              ) : filteredOrders.length > 0 ? (
                <div className="orders-cards-list">
                  {filteredOrders.map(order => {
                    const trackingNo = order.shipment?.trackingNumber || order.trackingNumber;
                    const grandTotal = Number(order.totalAmount || order.grandTotal || 0).toFixed(2);
                    const orderDate = new Date(order.createdAt || order.placedAt || Date.now()).toLocaleDateString('en-MY', {
                      day: '2-digit', month: 'short', year: 'numeric'
                    });

                    return (
                      <div key={order.orderNumber || order._id} className="customer-order-card">
                        {/* Card Top Header */}
                        <div className="order-card-top">
                          <div className="top-col">
                            <span className="col-lbl">ORDER NUMBER</span>
                            <strong className="order-num-txt">{order.orderNumber || order.orderId}</strong>
                          </div>

                          <div className="top-col">
                            <span className="col-lbl">DATE PLACED</span>
                            <span className="col-val">{orderDate}</span>
                          </div>

                          <div className="top-col">
                            <span className="col-lbl">
                              TOTAL ({String(order.paymentMethod || 'COD').toUpperCase() === 'COD' ? 'COD' : 'iPay88'})
                            </span>
                            <strong className="order-total-val">MYR {grandTotal}</strong>
                          </div>

                          <div className="top-col status-col">
                            <span className={`status-pill ${String(order.orderStatus || 'Pending').toLowerCase().replace(/\s+/g, '-')}`}>
                              {order.orderStatus || 'Pending'}
                            </span>
                            <span className={`pay-pill ${(order.paymentStatus || '').toLowerCase()}`}>
                              {order.paymentStatus === 'Paid'
                                ? '✓ Paid'
                                : String(order.paymentMethod || 'COD').toUpperCase() === 'COD'
                                ? '💵 Pay on Delivery'
                                : order.paymentStatus === 'Failed'
                                ? '❌ Payment Failed'
                                : '⏳ Payment Pending'}
                            </span>
                          </div>
                        </div>

                        {/* Shipment Info Banner if available */}
                        {trackingNo && (
                          <div className="order-shipment-strip">
                            <div className="carrier-badge">
                              <span className="pos-dot"></span>
                              <span>Pos Laju Malaysia (SendParcel PRO)</span>
                            </div>
                            <div className="consignment-tag">
                              <span>Tracking: </span>
                              <strong>{trackingNo}</strong>
                            </div>
                            <Link to={`/track-order?tracking=${trackingNo}`} className="track-link-pill">
                              Live Track ↗
                            </Link>
                          </div>
                        )}

                        {/* Items Preview */}
                        <div className="order-items-preview-list">
                          {(order.items || []).map((item, idx) => (
                            <div key={idx} className="order-item-row">
                              <SafeImage
                                src={item.productImage || item.image || placeholderSvg}
                                alt={item.productName || item.name || item.title}
                                className="item-thumb"
                              />
                              <div className="item-details-col">
                                <strong className="item-name">{item.productName || item.name || item.title}</strong>
                                <div className="item-specs-tags">
                                  {item.selectedSize && <span className="spec-tag">Size: {item.selectedSize}</span>}
                                  {item.selectedColor && <span className="spec-tag">Color: {item.selectedColor}</span>}
                                  <span className="spec-tag">Qty: {item.quantity}</span>
                                </div>
                              </div>
                              <div className="item-price-col">
                                MYR {(Number(item.unitPrice || item.price || 0) * item.quantity).toFixed(2)}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Card Bottom Actions */}
                        <div className="order-card-bottom-actions">
                          <button
                            type="button"
                            className="view-details-btn"
                            onClick={() => setSelectedOrder(order)}
                          >
                            View Order Details
                          </button>

                          {String(order.paymentMethod || 'COD').toUpperCase() !== 'COD' &&
                            order.paymentStatus !== 'Paid' &&
                            order.orderStatus !== 'Cancelled' && (
                              <button
                                type="button"
                                className="track-order-btn"
                                onClick={() => handleRetryOnlinePayment(order.orderNumber || order.orderId)}
                                disabled={retryingOrderNo === (order.orderNumber || order.orderId)}
                              >
                                {retryingOrderNo === (order.orderNumber || order.orderId) ? 'Redirecting...' : 'Pay Now (iPay88)'}
                              </button>
                            )}

                          {trackingNo && (
                            <Link to={`/track-order?tracking=${trackingNo}`} className="track-order-btn">
                              Track Parcel
                            </Link>
                          )}

                          <a
                            href={`https://wa.me/60123456789?text=${encodeURIComponent(`Hi Chennai Silk Palace, I have an inquiry regarding Order ${order.orderNumber || order.orderId}.`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="help-btn"
                          >
                            Help / Support
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-orders-view">
                  <svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5">
                    <rect x="2" y="3" width="20" height="14" rx="2"></rect>
                    <line x1="8" y1="21" x2="16" y2="21"></line>
                    <line x1="12" y1="17" x2="12" y2="21"></line>
                  </svg>
                  <h3>No orders found</h3>
                  <p>
                    {statusFilter !== 'ALL' || searchQuery
                      ? 'No orders match your filter criteria. Try resetting your search filters.'
                      : 'You have not placed any orders yet. Discover our handcrafted pure silk collections.'}
                  </p>
                  <Link to="/products" className="shop-now-btn">
                    Browse Silk Collections
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: GUEST ORDER LOOKUP */}
          {activeTab === 'lookup' && (
            <div className="lookup-tab-content">
              <div className="lookup-card">
                <h2>Guest Order &amp; COD Verification</h2>
                <p>
                  If you placed an order as a guest without creating an account, enter your Order Number and checkout Mobile Number or Email below to view complete details.
                </p>

                {lookupError && (
                  <div className="lookup-error-box">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#b91c1c" strokeWidth="2">
                      <circle cx="12" cy="12" r="10"></circle>
                      <line x1="12" y1="8" x2="12" y2="12"></line>
                      <line x1="12" y1="16" x2="12.01" y2="16"></line>
                    </svg>
                    <span>{lookupError}</span>
                  </div>
                )}

                <form onSubmit={handleGuestLookup} className="guest-lookup-form">
                  <div className="form-group">
                    <label>Order Number *</label>
                    <input
                      type="text"
                      placeholder="e.g. CSP-20261010-1234 or CSP-1791643111842"
                      value={lookupForm.orderNumber}
                      onChange={(e) => setLookupForm({ ...lookupForm, orderNumber: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Mobile Contact Number or Email Address *</label>
                    <input
                      type="text"
                      placeholder="e.g. 0123456789 or customer@example.com"
                      value={lookupForm.phoneOrEmail}
                      onChange={(e) => setLookupForm({ ...lookupForm, phoneOrEmail: e.target.value })}
                      required
                    />
                  </div>

                  <button type="submit" className="lookup-submit-btn" disabled={lookupLoading}>
                    {lookupLoading ? 'Verifying Order...' : 'Lookup Order Details'}
                  </button>
                </form>

                {/* Lookup Result View */}
                {lookupResult && (
                  <div className="lookup-result-container">
                    <div className="result-header">
                      <div>
                        <span className="result-tag">ORDER FOUND</span>
                        <h3>{lookupResult.orderNumber}</h3>
                      </div>
                      <span className={`status-pill ${String(lookupResult.orderStatus).toLowerCase().replace(/\s+/g, '-')}`}>
                        {lookupResult.orderStatus}
                      </span>
                    </div>

                    <div className="result-details-grid">
                      <div className="detail-col">
                        <span>Recipient</span>
                        <strong>{lookupResult.customerDetails?.name}</strong>
                        <p>{lookupResult.shippingAddress?.address}, {lookupResult.shippingAddress?.city}, {lookupResult.shippingAddress?.state}</p>
                      </div>

                      <div className="detail-col">
                        <span>Payment (COD)</span>
                        <strong>MYR {Number(lookupResult.totalAmount || 0).toFixed(2)}</strong>
                        <p>Status: {lookupResult.paymentStatus}</p>
                      </div>

                      <div className="detail-col">
                        <span>Pos Laju Consignment</span>
                        <strong>{lookupResult.shipment?.trackingNumber || 'Manifest Created'}</strong>
                        {lookupResult.shipment?.trackingNumber && (
                          <Link to={`/track-order?tracking=${lookupResult.shipment.trackingNumber}`} className="track-res-btn">
                            Live Tracking →
                          </Link>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="view-full-modal-btn"
                      onClick={() => setSelectedOrder(lookupResult)}
                    >
                      View Full Itemized Receipt
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* FULL ORDER DETAILS MODAL */}
      {selectedOrder && (
        <div className="order-details-modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="order-details-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="modal-eyebrow">ORDER DETAILS</span>
                <h2>{selectedOrder.orderNumber || selectedOrder.orderId}</h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="modal-body-scroll">
              {/* Order Status & Payment Strip */}
              <div className="modal-status-strip">
                <div className="status-item">
                  <span>Order Status:</span>
                  <strong className={`status-tag ${String(selectedOrder.orderStatus).toLowerCase().replace(/\s+/g, '-')}`}>
                    {selectedOrder.orderStatus}
                  </strong>
                </div>
                <div className="status-item">
                  <span>Payment Method:</span>
                  <strong>
                    {String(selectedOrder.paymentMethod || 'COD').toUpperCase() === 'COD'
                      ? '💵 Cash on Delivery (COD)'
                      : '💳 Online Payment (iPay88)'}
                  </strong>
                </div>
                <div className="status-item">
                  <span>Payment Status:</span>
                  <strong className={`pay-tag ${String(selectedOrder.paymentStatus).toLowerCase()}`}>
                    {selectedOrder.paymentStatus === 'Paid'
                      ? '✓ Paid'
                      : String(selectedOrder.paymentMethod || 'COD').toUpperCase() === 'COD'
                      ? '⏳ Payable on Delivery'
                      : `⏳ ${selectedOrder.paymentStatus || 'Pending'}`}
                  </strong>
                </div>
              </div>

              {/* Pos Laju Consignment Box */}
              {selectedOrder.shipment?.trackingNumber && (
                <div className="modal-consignment-box">
                  <div className="consignment-left">
                    <span className="carrier-title">Pos Malaysia SendParcel PRO</span>
                    <strong className="tracking-code">{selectedOrder.shipment.trackingNumber}</strong>
                  </div>
                  <Link
                    to={`/track-order?tracking=${selectedOrder.shipment.trackingNumber}`}
                    className="modal-track-btn"
                    onClick={() => setSelectedOrder(null)}
                  >
                    Track Live Shipment ↗
                  </Link>
                </div>
              )}

              {/* Customer & Delivery Information */}
              <div className="modal-info-grid">
                <div className="info-card">
                  <h4>Delivery Address</h4>
                  <p><strong>{selectedOrder.customerDetails?.name || selectedOrder.customer?.name}</strong></p>
                  <p>{selectedOrder.shippingAddress?.address || selectedOrder.customer?.address}</p>
                  <p>
                    {selectedOrder.shippingAddress?.postcode || selectedOrder.customer?.postcode}{' '}
                    {selectedOrder.shippingAddress?.city || selectedOrder.customer?.city},{' '}
                    {selectedOrder.shippingAddress?.state || selectedOrder.customer?.state}
                  </p>
                  <p>Phone: {selectedOrder.customerDetails?.phone || selectedOrder.customer?.phone}</p>
                  {(selectedOrder.customerDetails?.email || selectedOrder.customer?.email) && (
                    <p>Email: {selectedOrder.customerDetails?.email || selectedOrder.customer?.email}</p>
                  )}
                  {selectedOrder.shippingAddress?.notes && (
                    <p className="modal-notes">Notes: {selectedOrder.shippingAddress.notes}</p>
                  )}
                </div>

                <div className="info-card">
                  <h4>Payment Information</h4>
                  <div className="cod-modal-highlight">
                    <span>
                      {String(selectedOrder.paymentMethod || 'COD').toUpperCase() === 'COD'
                        ? 'Total Due on Delivery:'
                        : selectedOrder.paymentStatus === 'Paid'
                        ? 'Total Paid Online:'
                        : 'Order Amount:'}
                    </span>
                    <strong>MYR {Number(selectedOrder.totalAmount || selectedOrder.grandTotal || 0).toFixed(2)}</strong>
                  </div>
                  <p className="cod-modal-tip">
                    {String(selectedOrder.paymentMethod || 'COD').toUpperCase() === 'COD'
                      ? 'Please prepare the exact cash amount for the Pos Laju dispatch rider upon delivery of your parcel.'
                      : selectedOrder.paymentStatus === 'Paid'
                      ? `Paid securely via iPay88${selectedOrder.paymentDetails?.transactionId ? ` (Ref: ${selectedOrder.paymentDetails.transactionId})` : ''}. No cash collection on delivery.`
                      : 'Online payment has not been completed yet. You can retry payment from your order card.'}
                  </p>
                </div>
              </div>

              {/* Items Table */}
              <div className="modal-items-section">
                <h4>Ordered Items ({selectedOrder.items?.length || 0})</h4>
                <div className="modal-items-table">
                  {(selectedOrder.items || []).map((item, idx) => (
                    <div key={idx} className="modal-item-row">
                      <SafeImage
                        src={item.productImage || item.image || placeholderSvg}
                        alt={item.productName || item.name || item.title}
                        className="modal-item-thumb"
                      />
                      <div className="modal-item-info">
                        <strong>{item.productName || item.name || item.title}</strong>
                        <span className="modal-item-specs">
                          {item.selectedSize && `Size: ${item.selectedSize}`}
                          {item.selectedColor && ` • Color: ${item.selectedColor}`}
                          {item.sku && ` • SKU: ${item.sku}`}
                        </span>
                      </div>
                      <div className="modal-item-qty">
                        Qty: {item.quantity}
                      </div>
                      <div className="modal-item-total">
                        MYR {Number(item.subtotal || (item.unitPrice || item.price || 0) * item.quantity).toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Price Breakdown */}
                <div className="modal-totals-box">
                  <div className="calc-line">
                    <span>Subtotal:</span>
                    <span>MYR {Number(selectedOrder.subtotal || 0).toFixed(2)}</span>
                  </div>
                  <div className="calc-line">
                    <span>Shipping Fee (Pos Laju):</span>
                    <span>
                      {Number(selectedOrder.shippingFee || 0) === 0 ? 'FREE' : `MYR ${Number(selectedOrder.shippingFee).toFixed(2)}`}
                    </span>
                  </div>
                  <div className="calc-line grand-line">
                    <strong>
                      Total ({String(selectedOrder.paymentMethod || 'COD').toUpperCase() === 'COD' ? 'COD' : 'iPay88'}):
                    </strong>
                    <strong>MYR {Number(selectedOrder.totalAmount || selectedOrder.grandTotal || 0).toFixed(2)}</strong>
                  </div>
                </div>
              </div>

              {/* Tracking History if exists */}
              {Array.isArray(selectedOrder.shipment?.events) && selectedOrder.shipment.events.length > 0 && (
                <div className="modal-tracking-events-box">
                  <h4>Shipment Events Log</h4>
                  <div className="events-mini-timeline">
                    {selectedOrder.shipment.events.map((evt, idx) => (
                      <div key={idx} className="mini-event-row">
                        <span className="event-date">
                          {new Date(evt.timestamp).toLocaleString('en-MY', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <div className="event-content">
                          <strong>{evt.status}</strong>
                          <p>{evt.description} ({evt.location || 'Pos Laju Facility'})</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer-actions">
              <button type="button" className="close-action-btn" onClick={() => setSelectedOrder(null)}>
                Close
              </button>
              <a
                href={`https://wa.me/60123456789?text=${encodeURIComponent(`Hi Chennai Silk Palace, I am inquiring about Order ${selectedOrder.orderNumber || selectedOrder.orderId}.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="modal-whatsapp-btn"
              >
                WhatsApp Showroom Support
              </a>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
