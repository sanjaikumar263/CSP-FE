import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import SafeImage from '../components/SafeImage';
import placeholderSvg from '../assets/placeholder.svg';
import { API_BASE_URL } from '../config';
import './OrderTrackingPage.css';

export default function OrderTrackingPage() {
  const [searchParams] = useSearchParams();
  const initialTrackingNo = searchParams.get('tracking') || searchParams.get('order') || '';
  const [queryInput, setQueryInput] = useState(initialTrackingNo);
  const [trackingData, setTrackingData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (initialTrackingNo) {
      handleSearch(initialTrackingNo);
    }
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
    const statusHierarchy = [
      'Pending',
      'Confirmed',
      'Processing',
      'Packed',
      'Shipped',
      'Out for Delivery',
      'Delivered'
    ];

    const currentIdx = statusHierarchy.indexOf(currentStatus);

    if (stepKey === 'ORDER_PLACED') return 'step-done';
    if (stepKey === 'PROCESSING') return currentIdx >= 2 ? 'step-done' : (currentIdx >= 1 ? 'step-active' : 'step-pending');
    if (stepKey === 'SHIPPED') return currentIdx >= 4 ? 'step-done' : (currentIdx >= 3 ? 'step-active' : 'step-pending');
    if (stepKey === 'OUT_FOR_DELIVERY') return currentIdx >= 5 ? 'step-done' : (currentIdx >= 4 ? 'step-active' : 'step-pending');
    if (stepKey === 'DELIVERED') return currentIdx >= 6 ? 'step-done' : (currentIdx === 5 ? 'step-active' : 'step-pending');

    return 'step-pending';
  };

  return (
    <div className="tracking-page-wrapper">
      <Header />

      <main className="tracking-main-content">
        {/* Hero Section */}
        <section className="tracking-hero-banner">
          <div className="container-inner">
            <div className="tracking-hero-badge">POS MALAYSIA • SENDPARCEL PRO</div>
            <h1 className="tracking-hero-title">Track Your Order &amp; Delivery</h1>
            <p className="tracking-hero-sub">
              Enter your Pos Laju Consignment Number or Order Reference for real-time Malaysian delivery status.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSearch();
              }}
              className="tracking-search-form"
            >
              <div className="tracking-input-wrapper">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input
                  type="text"
                  placeholder="Enter Tracking No (e.g. ER954641838MY) or Order Ref..."
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                />
                {queryInput && (
                  <button type="button" className="clear-track-btn" onClick={() => setQueryInput('')}>✕</button>
                )}
              </div>
              <button type="submit" className="track-submit-btn" disabled={loading}>
                {loading ? 'Locating...' : 'Track Parcel'}
              </button>
            </form>
          </div>
        </section>

        {/* Error Notification */}
        {errorMsg && (
          <div className="container-inner">
            <div className="track-error-card">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
              <span>{errorMsg}</span>
            </div>
          </div>
        )}

        {/* Tracking Details Results */}
        {trackingData && (
          <section className="tracking-results-section">
            <div className="container-inner">
              <div className="track-result-card">
                {/* Result Top Row */}
                <div className="track-card-header">
                  <div className="header-left">
                    <div className="carrier-brand-badge">
                      <span className="pos-dot"></span>
                      <span>{trackingData.shipment?.provider || 'Pos Malaysia'} • {trackingData.shipment?.serviceName || 'Pos Laju Express'}</span>
                    </div>
                    <h2 className="tracking-code-heading">{trackingData.shipment?.trackingNumber || trackingData.orderNumber}</h2>
                    <span className="order-link-sub">
                      Order Reference: <strong>{trackingData.orderNumber}</strong>
                    </span>
                  </div>

                  <div className="header-right">
                    <span className={`tracking-status-pill ${String(trackingData.orderStatus).toLowerCase().replace(/\s+/g, '-')}`}>
                      {trackingData.orderStatus}
                    </span>
                    <span className="dispatch-date">
                      Ordered on: {new Date(trackingData.createdAt).toLocaleDateString('en-MY', {
                        day: '2-digit', month: 'short', year: 'numeric'
                      })}
                    </span>
                  </div>
                </div>

                {/* Cancelled Alert if applicable */}
                {trackingData.orderStatus === 'Cancelled' && (
                  <div className="cancelled-banner-box">
                    <span className="cancelled-icon">⚠️</span>
                    <div>
                      <strong>Order Cancelled</strong>
                      <p>This order has been cancelled and will not be dispatched for delivery.</p>
                    </div>
                  </div>
                )}

                {/* Visual Step Progress (when not cancelled) */}
                {trackingData.orderStatus !== 'Cancelled' && (
                  <div className="visual-stepper-container">
                    <div className={`step-item ${getStatusStepClass('ORDER_PLACED', trackingData.orderStatus)}`}>
                      <div className="step-circle">✓</div>
                      <div className="step-text">
                        <strong>Order Placed</strong>
                        <span>Cash on Delivery</span>
                      </div>
                    </div>

                    <div className={`step-connector ${getStatusStepClass('PROCESSING', trackingData.orderStatus)}`} />

                    <div className={`step-item ${getStatusStepClass('PROCESSING', trackingData.orderStatus)}`}>
                      <div className="step-circle">📦</div>
                      <div className="step-text">
                        <strong>Processing</strong>
                        <span>Quality Check</span>
                      </div>
                    </div>

                    <div className={`step-connector ${getStatusStepClass('SHIPPED', trackingData.orderStatus)}`} />

                    <div className={`step-item ${getStatusStepClass('SHIPPED', trackingData.orderStatus)}`}>
                      <div className="step-circle">🚚</div>
                      <div className="step-text">
                        <strong>Dispatched</strong>
                        <span>Pos Laju Facility</span>
                      </div>
                    </div>

                    <div className={`step-connector ${getStatusStepClass('OUT_FOR_DELIVERY', trackingData.orderStatus)}`} />

                    <div className={`step-item ${getStatusStepClass('OUT_FOR_DELIVERY', trackingData.orderStatus)}`}>
                      <div className="step-circle">🛵</div>
                      <div className="step-text">
                        <strong>Out for Delivery</strong>
                        <span>Courier On Route</span>
                      </div>
                    </div>

                    <div className={`step-connector ${getStatusStepClass('DELIVERED', trackingData.orderStatus)}`} />

                    <div className={`step-item ${getStatusStepClass('DELIVERED', trackingData.orderStatus)}`}>
                      <div className="step-circle">🏡</div>
                      <div className="step-text">
                        <strong>Delivered</strong>
                        <span>Cash Handover</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Delivery Information Grid */}
                <div className="delivery-info-grid">
                  <div className="info-block">
                    <span className="info-lbl">ORIGIN DISPATCH</span>
                    <strong>Chennai Silk Palace Showroom</strong>
                    <p>Klang, Selangor (41000)</p>
                  </div>

                  <div className="info-block">
                    <span className="info-lbl">DESTINATION</span>
                    <strong>{trackingData.destination?.recipientName}</strong>
                    <p>{trackingData.destination?.city}, {trackingData.destination?.state} ({trackingData.destination?.postcode})</p>
                  </div>

                  <div className="info-block">
                    <span className="info-lbl">PAYMENT DUE (COD)</span>
                    <strong className="cod-amount-highlight">MYR {Number(trackingData.totalAmount || 0).toFixed(2)}</strong>
                    <p>Status: {trackingData.paymentStatus === 'Paid' ? '✅ Payment Collected' : '⏳ Payable on Delivery'}</p>
                  </div>
                </div>

                {/* Checkpoint Timeline */}
                <div className="checkpoint-timeline-container">
                  <div className="checkpoint-head-row">
                    <h3 className="timeline-title">Live Tracking Checkpoints</h3>
                    {trackingData.shipment?.trackingUrl && (
                      <a
                        href={trackingData.shipment.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="official-pos-link-btn"
                      >
                        Official Pos Malaysia Tracking ↗
                      </a>
                    )}
                  </div>

                  <div className="customer-timeline">
                    {Array.isArray(trackingData.shipment?.events) && trackingData.shipment.events.length > 0 ? (
                      trackingData.shipment.events.map((checkpoint, idx) => (
                        <div key={checkpoint.eventId || idx} className="timeline-checkpoint-row">
                          <div className="checkpoint-time">
                            <strong>
                              {new Date(checkpoint.timestamp).toLocaleDateString('en-MY', { day: '2-digit', month: 'short' })}
                            </strong>
                            <span>
                              {new Date(checkpoint.timestamp).toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <div className="checkpoint-bullet-line">
                            <div className="bullet-node"></div>
                            {idx < (trackingData.shipment.events.length - 1) && <div className="connector-line"></div>}
                          </div>
                          <div className="checkpoint-details">
                            <span className="checkpoint-loc">{checkpoint.location || 'Pos Laju Facility'}</span>
                            <p className="checkpoint-desc">{checkpoint.description}</p>
                            <span className="checkpoint-source-tag">Source: {checkpoint.source === 'webhook' ? 'Pos Malaysia Scan' : checkpoint.source}</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="no-checkpoints-msg">
                        <span>📦 Parcel registered. Initial scan event will appear once Pos Laju scans the consignment.</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Items in Parcel */}
                {Array.isArray(trackingData.items) && trackingData.items.length > 0 && (
                  <div className="tracking-items-box">
                    <h4>Items in this Parcel ({trackingData.items.length})</h4>
                    <div className="tracking-items-grid">
                      {trackingData.items.map((item, idx) => (
                        <div key={idx} className="track-item-pill">
                          <SafeImage
                            src={item.image || placeholderSvg}
                            alt={item.name}
                            className="track-item-thumb"
                          />
                          <div className="track-item-meta">
                            <strong>{item.name}</strong>
                            <span>Qty: {item.quantity} {item.selectedSize ? `• ${item.selectedSize}` : ''} {item.selectedColor ? `• ${item.selectedColor}` : ''}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Support Banner */}
                <div className="tracking-help-banner">
                  <div className="help-text">
                    <strong>Need assistance with your delivery?</strong>
                    <span>Our customer support team in Klang is available daily from 10:00 AM to 9:30 PM.</span>
                  </div>
                  <div className="help-actions">
                    <a
                      href={`https://wa.me/60123456789?text=${encodeURIComponent(`Hi Chennai Silk Palace, I am inquiring about tracking for Order ${trackingData.orderNumber} (Tracking: ${trackingData.shipment?.trackingNumber}).`)}`}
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
              </div>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
