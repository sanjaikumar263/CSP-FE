import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import SafeImage from '../components/SafeImage';
import placeholderSvg from '../assets/placeholder.svg';
import { API_BASE_URL } from '../config';
import './OrderTrackingPage.css';

const STATUS_HIERARCHY = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered'
];

const STEPS = [
  { key: 'ORDER_PLACED', icon: '✓', title: 'Order Placed', sub: 'Cash on Delivery' },
  { key: 'PROCESSING', icon: '📦', title: 'Processing', sub: 'Quality Check' },
  { key: 'SHIPPED', icon: '🚚', title: 'Dispatched', sub: 'Pos Laju Facility' },
  { key: 'OUT_FOR_DELIVERY', icon: '🛵', title: 'Out for Delivery', sub: 'Courier On Route' },
  { key: 'DELIVERED', icon: '🏡', title: 'Delivered', sub: 'Cash Handover' }
];

const toSlug = (value) => String(value || '').toLowerCase().replace(/[\s_]+/g, '-');

const formatDate = (value, opts) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-MY', opts);
};

const formatTime = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' });
};

export default function OrderTrackingPage() {
  const [searchParams] = useSearchParams();
  const initialTrackingNo = searchParams.get('tracking') || searchParams.get('order') || '';
  const [queryInput, setQueryInput] = useState(initialTrackingNo);
  const [trackingData, setTrackingData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialTrackingNo) {
      handleSearch(initialTrackingNo);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTrackingNo]);

  const handleSearch = async (codeToSearch) => {
    const code = (codeToSearch || queryInput).trim();
    if (!code) {
      setErrorMsg('Please enter your Pos Laju Tracking Number (e.g. ER954641838MY) or Order ID (e.g. CSP-20261010-1234).');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setTrackingData(null);

    try {
      const res = await fetch(`${API_BASE_URL}/orders/track/${encodeURIComponent(code)}`);
      const data = await res.json();

      if (res.ok && data.success && data.data) {
        setTrackingData(data.data);
      } else {
        setErrorMsg(data.message || `No shipment records found matching "${code}". Please check the number.`);
      }
    } catch (err) {
      console.error('Tracking fetch error:', err);
      setErrorMsg('Unable to retrieve tracking details at this moment. Please check your internet connection.');
    } finally {
      setLoading(false);
    }
  };

  // Stepper class helper
  const getStatusStepClass = (stepKey, currentStatus) => {
    const currentIdx = STATUS_HIERARCHY.indexOf(currentStatus);

    if (stepKey === 'ORDER_PLACED') return 'step-done';
    if (stepKey === 'PROCESSING') return currentIdx >= 2 ? 'step-done' : (currentIdx >= 1 ? 'step-active' : 'step-pending');
    if (stepKey === 'SHIPPED') return currentIdx >= 4 ? 'step-done' : (currentIdx >= 3 ? 'step-active' : 'step-pending');
    if (stepKey === 'OUT_FOR_DELIVERY') return currentIdx >= 5 ? 'step-done' : (currentIdx >= 4 ? 'step-active' : 'step-pending');
    if (stepKey === 'DELIVERED') return currentIdx >= 6 ? 'step-done' : (currentIdx === 5 ? 'step-active' : 'step-pending');

    return 'step-pending';
  };

  const trackingNumber = trackingData?.shipment?.trackingNumber || trackingData?.orderNumber || '';
  const events = Array.isArray(trackingData?.shipment?.events) ? trackingData.shipment.events : [];
  const items = Array.isArray(trackingData?.items) ? trackingData.items : [];
  const isCancelled = trackingData?.orderStatus === 'Cancelled';

  const handleCopy = async () => {
    if (!trackingNumber) return;
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="tracking-page-wrapper">
      <Header />

      <main className="tracking-main-content">
        {/* Hero Section */}
        <section className="tracking-hero-banner">
          <div className="ot-container">
            <nav className="ot-breadcrumb" aria-label="Breadcrumb">
              <Link to="/">Home</Link>
              <span aria-hidden="true">›</span>
              <span className="current">Track Order</span>
            </nav>

            <div className="tracking-hero-badge">POS MALAYSIA • SENDPARCEL PRO</div>
            <h1 className="tracking-hero-title">Track Your Order &amp; Delivery</h1>
            <p className="tracking-hero-sub">
              Enter your Pos Laju Consignment Number or Order Reference for real-time delivery status.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSearch();
              }}
              className="tracking-search-form"
            >
              <div className="tracking-input-wrapper">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input
                  type="text"
                  placeholder="Tracking No (ER954641838MY) or Order Ref"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  aria-label="Tracking number or order reference"
                />
                {queryInput && (
                  <button type="button" className="clear-track-btn" onClick={() => setQueryInput('')} aria-label="Clear">
                    ✕
                  </button>
                )}
              </div>
              <button type="submit" className="track-submit-btn" disabled={loading}>
                {loading ? 'Locating…' : 'Track Parcel'}
              </button>
            </form>
          </div>
        </section>

        <div className="ot-container ot-body">
          {/* Error Notification */}
          {errorMsg && (
            <div className="track-error-card" role="alert">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Loading skeleton */}
          {loading && (
            <div className="ot-loading-card">
              <div className="ot-spinner" />
              <span>Fetching the latest Pos Laju scan events…</span>
            </div>
          )}

          {/* Empty state (no search yet) */}
          {!loading && !trackingData && !errorMsg && (
            <div className="ot-empty-grid">
              <div className="ot-empty-card">
                <span className="ot-empty-icon">🔎</span>
                <strong>Find your number</strong>
                <p>Your tracking number is in your order confirmation email and in My Orders.</p>
              </div>
              <div className="ot-empty-card">
                <span className="ot-empty-icon">🚚</span>
                <strong>Live Pos Laju scans</strong>
                <p>Every scan from pickup to your doorstep appears here automatically.</p>
              </div>
              <div className="ot-empty-card">
                <span className="ot-empty-icon">💵</span>
                <strong>Cash on Delivery</strong>
                <p>Pay the courier when your parcel arrives. No online payment needed.</p>
              </div>
            </div>
          )}

          {/* Tracking Details Results */}
          {trackingData && (
            <section className="tracking-results-section">
              {/* Summary Card */}
              <div className="ot-card ot-summary-card">
                <div className="track-card-header">
                  <div className="header-left">
                    <div className="carrier-brand-badge">
                      <span className="pos-dot"></span>
                      <span>{trackingData.shipment?.provider || 'Pos Malaysia'} • {trackingData.shipment?.serviceName || 'Pos Laju Express'}</span>
                    </div>
                    <div className="ot-code-row">
                      <h2 className="tracking-code-heading">{trackingNumber}</h2>
                      <button type="button" className="ot-copy-btn" onClick={handleCopy}>
                        {copied ? '✓ Copied' : 'Copy'}
                      </button>
                    </div>
                    <span className="order-link-sub">
                      Order Reference: <strong>{trackingData.orderNumber}</strong>
                    </span>
                  </div>

                  <div className="header-right">
                    <span className={`tracking-status-pill status-${toSlug(trackingData.orderStatus)}`}>
                      {trackingData.orderStatus}
                    </span>
                    <span className="dispatch-date">
                      Ordered on {formatDate(trackingData.createdAt, { day: '2-digit', month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                </div>

                {/* Cancelled Alert */}
                {isCancelled && (
                  <div className="cancelled-banner-box">
                    <span className="cancelled-icon">⚠️</span>
                    <div>
                      <strong>Order Cancelled</strong>
                      <p>This order has been cancelled and will not be dispatched for delivery.</p>
                    </div>
                  </div>
                )}

                {/* Visual Step Progress */}
                {!isCancelled && (
                  <ol className="visual-stepper-container">
                    {STEPS.map((step) => (
                      <li key={step.key} className={`step-item ${getStatusStepClass(step.key, trackingData.orderStatus)}`}>
                        <div className="step-circle">{step.icon}</div>
                        <div className="step-text">
                          <strong>{step.title}</strong>
                          <span>{step.sub}</span>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* Two-column body */}
              <div className="ot-results-grid">
                {/* Left: Timeline */}
                <div className="ot-card checkpoint-timeline-container">
                  <div className="checkpoint-head-row">
                    <h3 className="timeline-title">Live Tracking Checkpoints</h3>
                    {trackingData.shipment?.trackingUrl && (
                      <a
                        href={trackingData.shipment.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="official-pos-link-btn"
                      >
                        Official Pos Malaysia ↗
                      </a>
                    )}
                  </div>

                  {events.length > 0 ? (
                    <ul className="customer-timeline">
                      {events.map((checkpoint, idx) => (
                        <li
                          key={checkpoint.eventId || idx}
                          className={`timeline-checkpoint-row ${idx === 0 ? 'is-latest' : ''}`}
                        >
                          <div className="checkpoint-bullet-line">
                            <div className="bullet-node"></div>
                          </div>
                          <div className="checkpoint-details">
                            <div className="checkpoint-meta">
                              <span className="checkpoint-loc">{checkpoint.location || 'Pos Laju Facility'}</span>
                              <span className="checkpoint-time">
                                {formatDate(checkpoint.timestamp, { day: '2-digit', month: 'short' })}
                                {formatTime(checkpoint.timestamp) && ` • ${formatTime(checkpoint.timestamp)}`}
                              </span>
                            </div>
                            <p className="checkpoint-desc">{checkpoint.description}</p>
                            <span className="checkpoint-source-tag">
                              Source: {checkpoint.source === 'webhook' ? 'Pos Malaysia Scan' : (checkpoint.source || 'System')}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="no-checkpoints-msg">
                      <span>📦</span>
                      <p>Parcel registered. The first scan will appear once Pos Laju picks up the consignment.</p>
                    </div>
                  )}
                </div>

                {/* Right: Sidebar */}
                <aside className="ot-sidebar">
                  <div className="ot-card delivery-info-grid">
                    <div className="info-block">
                      <span className="info-lbl">Origin</span>
                      <strong>Chennai Silk Palace Showroom</strong>
                      <p>Klang, Selangor (41000)</p>
                    </div>

                    <div className="info-block">
                      <span className="info-lbl">Destination</span>
                      <strong>{trackingData.destination?.recipientName || '—'}</strong>
                      <p>
                        {[trackingData.destination?.city, trackingData.destination?.state].filter(Boolean).join(', ')}
                        {trackingData.destination?.postcode ? ` (${trackingData.destination.postcode})` : ''}
                      </p>
                    </div>

                    <div className="info-block">
                      <span className="info-lbl">Payment Due (COD)</span>
                      <strong className="cod-amount-highlight">MYR {Number(trackingData.totalAmount || 0).toFixed(2)}</strong>
                      <p>{trackingData.paymentStatus === 'Paid' ? '✅ Payment Collected' : '⏳ Payable on Delivery'}</p>
                    </div>
                  </div>

                  {items.length > 0 && (
                    <div className="ot-card tracking-items-box">
                      <h4>Items in this Parcel ({items.length})</h4>
                      <div className="tracking-items-grid">
                        {items.map((item, idx) => (
                          <div key={idx} className="track-item-pill">
                            <div className="track-item-thumb-wrap">
                              <SafeImage
                                src={item.image || placeholderSvg}
                                alt={item.name}
                                className="track-item-thumb"
                              />
                            </div>
                            <div className="track-item-meta">
                              <strong>{item.name}</strong>
                              <span>
                                Qty: {item.quantity}
                                {item.selectedSize ? ` • ${item.selectedSize}` : ''}
                                {item.selectedColor ? ` • ${item.selectedColor}` : ''}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="ot-card tracking-help-banner">
                    <div className="help-text">
                      <strong>Need help with your delivery?</strong>
                      <span>Our Klang support team is available daily, 10:00 AM – 9:30 PM.</span>
                    </div>
                    <div className="help-actions">
                      <a
                        href={`https://wa.me/60123456789?text=${encodeURIComponent(`Hi Chennai Silk Palace, I am inquiring about tracking for Order ${trackingData.orderNumber} (Tracking: ${trackingData.shipment?.trackingNumber || '-'}).`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="wa-help-btn"
                      >
                        WhatsApp Support
                      </a>
                      <Link to="/about" className="contact-help-btn">
                        Showroom Info
                      </Link>
                    </div>
                  </div>
                </aside>
              </div>

              <div className="ot-bottom-actions">
                <Link to="/my-orders" className="ot-secondary-btn">← My Orders</Link>
                <Link to="/" className="ot-primary-btn">Continue Shopping</Link>
              </div>
            </section>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
