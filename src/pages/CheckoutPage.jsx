import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import SafeImage from '../components/SafeImage';
import placeholderSvg from '../assets/placeholder.svg';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config';
import { resolveMalaysiaPostcode, MALAYSIA_STATES } from '../services/sendParcelService';
import { submitIPay88Form } from '../utils/ipay88Submit';
import './CheckoutPage.css';

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { cart, cartSubtotal, deliverySummary, clearCart } = useCart();
  const { user, token, isAuthenticated, loading, refreshCustomer } = useAuth();

  // Form State
  const [formData, setFormData] = useState({
    name: user?.name || '',
    phone: user?.phone || user?.defaultAddress?.phone || '',
    email: user?.email || '',
    address: user?.defaultAddress?.street || '',
    postcode: user?.defaultAddress?.postalCode || '',
    city: user?.defaultAddress?.city || '',
    state: user?.defaultAddress?.state || 'Selangor',
    notes: '',
    paymentMethod: 'IPAY88',
    paymentId: ''
  });

  // Sync user details if user logs in or profile changes
  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        name: prev.name || user.name || '',
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || user.defaultAddress?.phone || '',
        address: prev.address || user.defaultAddress?.street || '',
        postcode: prev.postcode || user.defaultAddress?.postalCode || '',
        city: prev.city || user.defaultAddress?.city || '',
        state: prev.state || user.defaultAddress?.state || 'Selangor'
      }));
      if (user.defaultAddress?.postalCode) {
        handlePostcodeChange(user.defaultAddress.postalCode);
      }
    }
  }, [user]);

  // Postcode Meta State
  const [receiverPostcodeMeta, setReceiverPostcodeMeta] = useState(null);

  // Submission State
  const [submitting, setSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [formError, setFormError] = useState('');

  // Handle Postcode change with live Malaysian state detection
  const handlePostcodeChange = (val) => {
    const cleanPostcode = val.replace(/\D/g, '').slice(0, 5);
    setFormData(prev => ({ ...prev, postcode: cleanPostcode }));

    if (cleanPostcode.length >= 4) {
      const resolved = resolveMalaysiaPostcode(cleanPostcode);
      if (resolved) {
        setReceiverPostcodeMeta(resolved);
        setFormData(prev => ({
          ...prev,
          state: resolved.state,
          city: prev.city || (resolved.stateCode === 'KUL' ? 'Kuala Lumpur' : resolved.state)
        }));
      }
    } else {
      setReceiverPostcodeMeta(null);
    }
  };

  // Product-Based Delivery Charge Calculation (Free >= RM 150 subtotal, else sum of unique product delivery charges)
  const selectedServiceCode = 'POS_LAJU_DOM';
  const isFreeStandardShipping = deliverySummary.isFreeDeliveryThresholdMet;
  const shippingCost = deliverySummary.deliveryCharge;
  const freeDeliveryDiscount = deliverySummary.freeDeliveryDiscount;
  const freeDeliveryRemaining = deliverySummary.freeDeliveryRemaining;
  const grandTotal = deliverySummary.grandTotal;

  // Estimated delivery within 4-5 days calculation with milestone chart
  const getDeliveryDateRange = () => {
    const today = new Date();
    const addDays = (n) => {
      const d = new Date(today);
      d.setDate(d.getDate() + n);
      return d;
    };
    const formatOpt = { weekday: 'short', month: 'short', day: 'numeric' };
    const formatShort = { month: 'short', day: 'numeric' };

    const day1 = today;
    const day2 = addDays(1);
    const day3 = addDays(2);
    const day4 = addDays(4);
    const day5 = addDays(5);

    return {
      daysText: '4-5 Days',
      rangeText: `${day4.toLocaleDateString('en-MY', formatOpt)} – ${day5.toLocaleDateString('en-MY', formatOpt)}`,
      steps: [
        {
          stepNumber: 1,
          day: 'Day 1',
          date: day1.toLocaleDateString('en-MY', formatShort),
          title: 'Order Placed & AWB',
          subtitle: 'Instant tracking generated; Admin receives order',
          icon: '📝',
          status: 'completed'
        },
        {
          stepNumber: 2,
          day: 'Day 2',
          date: day2.toLocaleDateString('en-MY', formatShort),
          title: 'Courier Pickup',
          subtitle: 'Pos Laju pickup booked by Admin from warehouse',
          icon: '🚛',
          status: 'current'
        },
        {
          stepNumber: 3,
          day: 'Day 3',
          date: day3.toLocaleDateString('en-MY', formatShort),
          title: 'Hub Sorting',
          subtitle: 'Processed through Central Malaysia Transit Hub',
          icon: '⚡',
          status: 'upcoming'
        },
        {
          stepNumber: 4,
          day: 'Days 4–5',
          date: `${day4.toLocaleDateString('en-MY', formatShort)} - ${day5.toLocaleDateString('en-MY', formatShort)}`,
          title: 'Doorstep Delivery',
          subtitle: formData.paymentMethod === 'IPAY88'
            ? 'Delivered to your doorstep; Pre-paid online via iPay88'
            : 'Delivered to your doorstep; Cash collected (COD)',
          icon: '🏡',
          status: 'destination'
        }
      ]
    };
  };
  const deliveryRange = getDeliveryDateRange();

  // Handle Order Submit (Cash on Delivery)
  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!isAuthenticated || !token || !user) {
      setFormError('Account required: Please sign up or log in before placing an order.');
      navigate('/register', {
        state: {
          from: { pathname: '/checkout' },
          reason: 'signup_required',
          message: 'Please create an account or sign in to complete your order.'
        }
      });
      return;
    }

    if (!formData.name.trim()) {
      setFormError('Please enter your full recipient name.');
      return;
    }
    if (!formData.phone.trim()) {
      setFormError('Please enter your Malaysian mobile contact number (+60).');
      return;
    }
    if (!formData.address.trim()) {
      setFormError('Please provide your complete delivery street address.');
      return;
    }
    if (!formData.postcode.trim() || formData.postcode.length < 5) {
      setFormError('Please enter a valid 5-digit Malaysian postcode (e.g. 50000, 41000, 93350).');
      return;
    }
    if (!formData.city.trim()) {
      setFormError('Please enter your city/town.');
      return;
    }
    if (formData.paymentMethod === 'IPAY88' && !formData.email.trim()) {
      setFormError('Please enter your email address to receive your iPay88 online payment receipt.');
      return;
    }

    if (cart.length === 0) {
      setFormError('Your cart is empty. Please add items before placing an order.');
      return;
    }

    setSubmitting(true);

    try {
      const idempotencyKey = `idemp_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

      // Prepare order items payload
      const orderItems = cart.map(item => ({
        productId: item.productId || item.id || item._id,
        name: item.title || item.name,
        selectedColor: item.selectedColor || '',
        colorCode: item.colorCode || '#0A305D',
        selectedSize: item.selectedSize || '',
        sku: item.sku || '',
        quantity: Math.max(1, parseInt(item.quantity, 10) || 1),
        image: item.image || (Array.isArray(item.images) && item.images[0]) || '',
        unitPrice: item.price
      }));

      const payload = {
        customerDetails: {
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim()
        },
        shippingAddress: {
          address: formData.address.trim(),
          city: formData.city.trim(),
          state: formData.state.trim(),
          postcode: formData.postcode.trim(),
          country: 'Malaysia',
          notes: formData.notes.trim()
        },
        items: orderItems,
        paymentMethod: formData.paymentMethod || 'COD',
        paymentId: formData.paymentMethod === 'IPAY88' ? (formData.paymentId || '') : '',
        selectedShippingService: selectedServiceCode,
        idempotencyKey
      };

      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      };

      const res = await fetch(`${API_BASE_URL}/orders`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (res.status === 401) {
        setFormError('Your login session has expired. Please sign in again to complete your order.');
        navigate('/login', {
          state: {
            from: { pathname: '/checkout' },
            reason: 'signup_required',
            message: 'Your session expired. Please sign in to finalize your order.'
          }
        });
        return;
      }

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to process your order.');
      }

      const confirmedOrder = data.order;

      // Save order in local storage for customer history
      try {
        const storedOrders = JSON.parse(localStorage.getItem('csp_customer_orders') || '[]');
        storedOrders.unshift({
          orderNumber: confirmedOrder.orderNumber,
          trackingNumber: confirmedOrder.shipment?.trackingNumber,
          placedAt: confirmedOrder.createdAt,
          totalAmount: confirmedOrder.totalAmount,
          paymentMethod: confirmedOrder.paymentMethod,
          paymentStatus: confirmedOrder.paymentStatus,
          orderStatus: confirmedOrder.orderStatus,
          customer: confirmedOrder.customerDetails,
          shippingAddress: confirmedOrder.shippingAddress,
          items: confirmedOrder.items
        });
        localStorage.setItem('csp_customer_orders', JSON.stringify(storedOrders));
      } catch (err) {
        console.warn('Local storage order caching error:', err);
      }

      // Sync customer profile so newly saved first-time shipping address appears immediately
      if (data.addressSavedToProfile && refreshCustomer) {
        refreshCustomer();
      }

      // If Online Payment (iPay88), submit hidden form to iPay88 OPSG gateway
      if (data.requiresRedirect && data.payment) {
        submitIPay88Form(data.payment);
        return;
      }

      // Clear Cart on successful COD order creation
      clearCart();
      setOrderSuccess(confirmedOrder);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Order Placement Error:', err);
      setFormError(err.message || 'Failed to place order. Please verify stock availability and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // ORDER SUCCESS CONFIRMATION VIEW
  if (orderSuccess) {
    const trackingNo = orderSuccess.shipment?.trackingNumber || 'PENDING';
    const grandAmount = Number(orderSuccess.totalAmount || 0).toFixed(2);
    const subAmount = Number(orderSuccess.subtotal || 0).toFixed(2);
    const shipAmount = Number(orderSuccess.shippingFee || 0).toFixed(2);

    return (
      <div className="checkout-page-container">
        <Header />
        <main className="checkout-main-content">
          <div className="container-inner">
            <div className="order-success-card">
              <div className="success-icon-badge">
                <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
              </div>

              <span className="success-eyebrow">ORDER CONFIRMED • CASH ON DELIVERY</span>
              <h1 className="success-main-title">Thank You For Your Order!</h1>
              <p className="success-desc">
                Your order <strong>{orderSuccess.orderNumber}</strong> has been successfully placed. Our fulfillment team is preparing your package for <strong>Pos Malaysia (Pos Laju)</strong> dispatch.
              </p>

              {/* Estimated Delivery 4-5 Days Milestone Chart */}
              <div className="order-delivery-eta-banner">
                <div className="eta-badge-row">
                  <div className="eta-title-wrap">
                    <span className="eta-icon">🚚</span>
                    <div>
                      <span className="eta-label">ESTIMATED DELIVERY SCHEDULE</span>
                      <strong className="eta-time">Within 4-5 Business Days ({deliveryRange.rangeText})</strong>
                    </div>
                  </div>
                  <span className="carrier-pill">Pos Laju Express</span>
                </div>
                <p className="eta-note">
                  Your order has been received by Admin. A live Pos Laju consignment tracking number has been generated below for real-time tracking.
                </p>

                {/* Delivery Progress Chart */}
                <div className="delivery-milestone-chart success-chart-variant">
                  <div className="milestone-track-line">
                    <div className="milestone-progress-fill" style={{ width: '25%' }}></div>
                  </div>
                  <div className="milestone-steps-grid">
                    {deliveryRange.steps.map((st) => (
                      <div key={st.stepNumber} className={`milestone-step-card ${st.status}`}>
                        <div className="step-circle-badge">
                          <span className="step-icon">{st.icon}</span>
                          <span className="step-num-pill">{st.stepNumber}</span>
                        </div>
                        <div className="step-content">
                          <div className="step-day-tag">{st.day} • {st.date}</div>
                          <strong className="step-title">{st.title}</strong>
                          <p className="step-desc">{st.subtitle}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Pos Laju Tracking Banner */}
              <div className="pos-tracking-alert-box">
                <div className="pos-badge-col">
                  <span className="pos-tag">POS LAJU</span>
                  <span className="carrier-sub">EXPRESS</span>
                </div>
                <div className="tracking-num-col">
                  <span className="lbl">Consignment / Tracking Number:</span>
                  <strong className="tracking-id">{trackingNo}</strong>
                  {orderSuccess.shipment?.routingCode && (
                    <span style={{
                      display: 'inline-block',
                      marginLeft: '10px',
                      fontSize: '11px',
                      background: '#dcfce7',
                      color: '#166534',
                      padding: '2px 8px',
                      borderRadius: '4px',
                      fontWeight: 700
                    }}>
                      Routing: {orderSuccess.shipment.routingCode}
                    </span>
                  )}
                </div>
                <div className="track-action-col" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <Link to={`/track-order?tracking=${trackingNo}`} className="track-now-btn">
                    Track Parcel Live →
                  </Link>
                  {orderSuccess.shipment?.consignmentPdf && (
                    <a
                      href={orderSuccess.shipment.consignmentPdf}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="track-now-btn"
                      style={{ background: '#0284c7' }}
                    >
                      Consignment Note (PDF) 📄
                    </a>
                  )}
                </div>
              </div>

              {/* Order Breakdown Grid */}
              <div className="order-receipt-grid">
                <div className="receipt-col">
                  <h3>Delivery Address</h3>
                  <div className="receipt-details-box">
                    <strong>{orderSuccess.customerDetails?.name}</strong>
                    <p>{orderSuccess.shippingAddress?.address}</p>
                    <p>{orderSuccess.shippingAddress?.postcode} {orderSuccess.shippingAddress?.city}, {orderSuccess.shippingAddress?.state}</p>
                    <p>Phone: {orderSuccess.customerDetails?.phone}</p>
                    {orderSuccess.customerDetails?.email && <p>Email: {orderSuccess.customerDetails?.email}</p>}
                    {orderSuccess.shippingAddress?.notes && <p className="notes-txt">Notes: {orderSuccess.shippingAddress.notes}</p>}
                  </div>
                </div>

                <div className="receipt-col">
                  <h3>Payment &amp; Instructions</h3>
                  <div className="receipt-details-box">
                    <div className="cod-badge-row">
                      <span className="cod-pill">💵 Cash on Delivery (COD)</span>
                      <span className="pending-pill">Status: Payment Due on Delivery</span>
                    </div>
                    <p className="cod-instruction">
                      Please prepare <strong>MYR {grandAmount}</strong> in exact cash for the Pos Laju dispatch rider upon delivery of your parcel.
                    </p>
                    <p className="cod-sub">
                      You will receive an SMS delivery notification from Pos Malaysia prior to dispatch.
                    </p>
                  </div>
                </div>
              </div>

              {/* Items Summary */}
              <div className="receipt-items-card">
                <h3>Ordered Items ({orderSuccess.items?.length || 0})</h3>
                <div className="receipt-items-list">
                  {(orderSuccess.items || []).map((item, idx) => (
                    <div key={idx} className="receipt-item-row">
                      <SafeImage
                        src={item.productImage || placeholderSvg}
                        alt={item.productName}
                        className="receipt-item-img"
                      />
                      <div className="receipt-item-info">
                        <strong>{item.productName}</strong>
                        <span className="item-meta-txt">
                          Qty: {item.quantity} {item.selectedSize ? `• Size: ${item.selectedSize}` : ''} {item.selectedColor ? `• Color: ${item.selectedColor}` : ''}
                        </span>
                      </div>
                      <div className="receipt-item-price">
                        MYR {Number(item.subtotal || item.unitPrice * item.quantity).toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="receipt-totals-bar">
                  <div className="total-line">
                    <span>Subtotal:</span>
                    <span>MYR {subAmount}</span>
                  </div>
                  <div className="total-line">
                    <span>Shipping:</span>
                    <span>{Number(shipAmount) === 0 ? 'FREE' : `MYR ${shipAmount}`}</span>
                  </div>
                  <div className="total-line grand-total-line">
                    <strong>Total Due on Handover (MYR):</strong>
                    <strong>MYR {grandAmount}</strong>
                  </div>
                </div>
              </div>

              {/* Next Step Actions */}
              <div className="success-bottom-actions">
                <Link to="/products" className="continue-shopping-btn">
                  Continue Shopping
                </Link>
                <Link to="/my-orders" className="my-orders-btn" style={{ marginLeft: '12px' }}>
                  View My Orders
                </Link>
                <a
                  href={`https://wa.me/60123456789?text=${encodeURIComponent(`Hi Chennai Silk Palace, I have a question regarding my COD Order ${orderSuccess.orderNumber} (Tracking: ${trackingNo}).`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="whatsapp-order-btn"
                >
                  WhatsApp Support
                </a>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // EMPTY CART CHECK
  if (cart.length === 0) {
    return (
      <div className="checkout-page-container">
        <Header />
        <main className="checkout-main-content">
          <div className="container-inner">
            <div className="empty-checkout-box">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5">
                <circle cx="9" cy="21" r="1"></circle>
                <circle cx="20" cy="21" r="1"></circle>
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
              </svg>
              <h2>Your shopping bag is empty</h2>
              <p>Add exquisite sarees and traditional attire to your cart to proceed with checkout.</p>
              <Link to="/products" className="primary-checkout-btn">
                Browse Collections
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // LOADING SESSION CHECK
  if (loading) {
    return (
      <div className="checkout-page-container">
        <Header />
        <main className="checkout-main-content" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
          <div style={{ textAlign: 'center' }}>
            <div className="checkout-auth-spinner"></div>
            <p style={{ marginTop: '16px', color: '#64748b', fontSize: '14px', fontWeight: '500' }}>
              Verifying secure session...
            </p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // SIGNUP REQUIRED CHECK: Gate screen if not authenticated
  if (!isAuthenticated || !token || !user) {
    return (
      <div className="checkout-page-container">
        <Header />
        <main className="checkout-main-content">
          <div className="container-inner">
            <nav className="checkout-breadcrumb" aria-label="Breadcrumb">
              <Link to="/">Home</Link>
              <span className="sep">›</span>
              <Link to="/cart">Cart</Link>
              <span className="sep">›</span>
              <span className="current">Checkout</span>
            </nav>

            <div className="checkout-auth-gate-wrapper">
              <div className="checkout-auth-gate-card">
                <div className="gate-royal-badge">
                  <span className="gate-lock-icon">🔒</span>
                  <span className="gate-badge-text">ACCOUNT REQUIRED TO ORDER</span>
                </div>

                <h1 className="gate-title">Sign Up or Log In to Complete Your Order</h1>

                <p className="gate-description">
                  In accordance with Chennai Silk Palace boutique policy and Pos Malaysia courier consignment verification, an account is required to place an order.
                </p>

                {/* Cart Snapshot Preview */}
                <div className="gate-order-preview-box">
                  <div className="gate-preview-header">
                    <span className="preview-label">
                      Your Shopping Bag ({cart.reduce((s, i) => s + (parseInt(i.quantity, 10) || 1), 0)} items)
                    </span>
                    <span className="preview-total">Total: MYR {grandTotal.toFixed(2)}</span>
                  </div>
                  <div className="gate-preview-thumbnails">
                    {cart.slice(0, 4).map((item, idx) => (
                      <div
                        key={idx}
                        className="gate-preview-thumb-item"
                        title={`${item.title || item.name} (${item.selectedColor || ''} ${item.selectedSize || ''})`}
                      >
                        <SafeImage
                          src={item.image || (Array.isArray(item.images) && item.images[0]) || placeholderSvg}
                          alt={item.title || item.name}
                          className="gate-preview-thumb-img"
                        />
                        <span className="gate-preview-qty">x{item.quantity}</span>
                      </div>
                    ))}
                    {cart.length > 4 && (
                      <div className="gate-preview-more-count">+{cart.length - 4} more</div>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="gate-actions-row">
                  <button
                    type="button"
                    className="gate-action-btn primary-register-btn"
                    onClick={() => navigate('/register', {
                      state: {
                        from: { pathname: '/checkout' },
                        reason: 'signup_required',
                        message: 'Please create an account to finalize your order. Your cart items are saved!'
                      }
                    })}
                  >
                    <span>Create Account / Sign Up</span>
                    <span className="btn-arrow">→</span>
                  </button>

                  <button
                    type="button"
                    className="gate-action-btn secondary-login-btn"
                    onClick={() => navigate('/login', {
                      state: {
                        from: { pathname: '/checkout' },
                        reason: 'signup_required',
                        message: 'Sign in to access your saved address and complete your order.'
                      }
                    })}
                  >
                    <span>Already have an account? Sign In</span>
                  </button>
                </div>

                {/* Trust Pillars */}
                <div className="gate-trust-pillars">
                  <div className="pillar-item">
                    <span className="pillar-icon">🚚</span>
                    <div>
                      <strong>Live Pos Laju Tracking</strong>
                      <span>Official consignment number &amp; live SMS courier updates</span>
                    </div>
                  </div>
                  <div className="pillar-item">
                    <span className="pillar-icon">💎</span>
                    <div>
                      <strong>Silk Mark Certified Guarantee</strong>
                      <span>100% genuine hand-loomed pure silk fabrics</span>
                    </div>
                  </div>
                  <div className="pillar-item">
                    <span className="pillar-icon">🛡️</span>
                    <div>
                      <strong>Saved Address &amp; Order History</strong>
                      <span>Easy 1-click checkout and seamless shipment reordering</span>
                    </div>
                  </div>
                </div>

                <div className="gate-back-link-wrap">
                  <Link to="/cart" className="gate-back-to-cart-link">
                    ← Return to Shopping Bag
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // ACTIVE CHECKOUT FORM
  return (
    <div className="checkout-page-container">
      <Header />

      <main className="checkout-main-content">
        <div className="container-inner">
          {/* Breadcrumb Navigation */}
          <nav className="checkout-breadcrumb" aria-label="Breadcrumb">
            <Link to="/cart">Cart</Link>
            <span className="sep">›</span>
            <span className="current">Shipping &amp; Secure Payment</span>
          </nav>

          <h1 className="checkout-page-title">Secure Checkout (Malaysia)</h1>

          {formError && (
            <div className="checkout-error-banner">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#b91c1c" strokeWidth="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
              <span>{formError}</span>
            </div>
          )}

          <div className="checkout-layout-grid">
            {/* Left Column: Delivery Form & Payment */}
            <form onSubmit={handlePlaceOrder} className="checkout-form-column">
              {/* Customer Account Indicator */}
              <div className="checkout-logged-in-pill">
                <div className="user-info-left">
                  <span className="user-avatar-check">✓</span>
                  <div>
                    <span className="pill-eyebrow">AUTHENTICATED CUSTOMER</span>
                    <strong>{user.name}</strong> • <span>{user.email}</span>
                  </div>
                </div>
                <Link to="/profile" className="edit-profile-link">
                  Manage Saved Address →
                </Link>
              </div>

              {/* Section 1: Customer Contact */}
              <div className="checkout-card-section">
                <div className="section-head">
                  <span className="step-num">1</span>
                  <h2>Contact Information</h2>
                </div>

                <div className="form-grid-2col">
                  <div className="form-group">
                    <label>Full Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Radhika Menon / Mohd Faizal"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Mobile Contact Number (+60) *</label>
                    <input
                      type="tel"
                      placeholder="e.g. 0123456789 or +60123456789"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>
                    Email Address {formData.paymentMethod === 'IPAY88' ? '(Required for iPay88 Receipt) *' : '(For Order Tracking Receipt)'}
                  </label>
                  <input
                    type="email"
                    placeholder="customer@example.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required={formData.paymentMethod === 'IPAY88'}
                  />
                </div>
              </div>

              {/* Section 2: Delivery Address */}
              <div className="checkout-card-section">
                <div className="section-head">
                  <span className="step-num">2</span>
                  <h2>Delivery Address (Malaysia)</h2>
                </div>

                <div className="form-group">
                  <label>House / Unit No, Street &amp; Building Address *</label>
                  <textarea
                    rows="2"
                    placeholder="e.g. No. 12, Jalan Sultan Ismail, Bangsar Baru"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    required
                  />
                </div>

                <div className="form-grid-3col" style={{ marginTop: '12px' }}>
                  <div className="form-group">
                    <label>Postcode *</label>
                    <input
                      type="text"
                      maxLength="5"
                      placeholder="e.g. 50000"
                      value={formData.postcode}
                      onChange={(e) => handlePostcodeChange(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>City *</label>
                    <input
                      type="text"
                      placeholder="e.g. Kuala Lumpur"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>State *</label>
                    <select
                      value={formData.state}
                      onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    >
                      {MALAYSIA_STATES.map(st => (
                        <option key={st.code} value={st.name}>{st.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {receiverPostcodeMeta && (
                  <div className="resolved-zone-tag">
                    ✓ Verified Zone: <strong>{receiverPostcodeMeta.state}</strong> ({receiverPostcodeMeta.region})
                  </div>
                )}

                {/* 4-5 Days Delivery Schedule Chart */}
                <div className="delivery-chart-container">
                  <div className="delivery-chart-header">
                    <div className="chart-title-left">
                      <span className="chart-badge-icon">📊</span>
                      <div>
                        <h3>4-5 Days Delivery Schedule Chart</h3>
                        <p>Estimated doorstep arrival window: <strong>{deliveryRange.rangeText}</strong></p>
                      </div>
                    </div>
                    <span className="courier-partner-pill">Pos Laju Express</span>
                  </div>

                  {/* Horizontal Milestone Tracker Chart */}
                  <div className="delivery-milestone-chart">
                    <div className="milestone-track-line">
                      <div className="milestone-progress-fill" style={{ width: '15%' }}></div>
                    </div>

                    <div className="milestone-steps-grid">
                      {deliveryRange.steps.map((st) => (
                        <div key={st.stepNumber} className={`milestone-step-card ${st.status}`}>
                          <div className="step-circle-badge">
                            <span className="step-icon">{st.icon}</span>
                            <span className="step-num-pill">{st.stepNumber}</span>
                          </div>
                          <div className="step-content">
                            <div className="step-day-tag">{st.day} • {st.date}</div>
                            <strong className="step-title">{st.title}</strong>
                            <p className="step-desc">{st.subtitle}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="chart-footer-guarantee">
                    <span className="shield-icon">🛡️</span>
                    <span>
                      <strong>Admin Pickup Workflow:</strong> When you place your order, an official Pos Laju tracking number is generated immediately. The Admin then creates a courier pickup from our warehouse.
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 3: Payment Method Selection (Malaysian E-Commerce Accordion UI) */}
              <div className="checkout-card-section">
                <div className="section-head">
                  <span className="step-num">3</span>
                  <div>
                    <h2>Payment Method</h2>
                    <p className="section-sub-caption">All transactions are secure and encrypted in Malaysian Ringgit (MYR).</p>
                  </div>
                </div>

                <div className="my-payment-accordion" role="radiogroup" aria-label="Payment Method">
                  {/* Option 1: iPay88 Malaysia Hosted Gateway (FPX / DuitNow / Cards / e-Wallets) */}
                  <div
                    className={`my-pay-item ${formData.paymentMethod === 'IPAY88' ? 'is-selected' : ''}`}
                    onClick={() => setFormData(prev => ({ ...prev, paymentMethod: 'IPAY88', paymentId: '' }))}
                  >
                    <div className="my-pay-header">
                      <div className="my-pay-radio-label">
                        <input
                          type="radio"
                          id="pay-online"
                          name="paymentMethod"
                          value="IPAY88"
                          checked={formData.paymentMethod === 'IPAY88'}
                          onChange={() => setFormData(prev => ({ ...prev, paymentMethod: 'IPAY88', paymentId: '' }))}
                        />
                        <label htmlFor="pay-online" className="my-pay-title">
                          <span>Online Banking (FPX), Cards &amp; e-Wallet</span>
                          <span className="my-pay-sub">via iPay88 Malaysia</span>
                        </label>
                      </div>

                      {/* Recognizable Malaysian Payment Logos Strip */}
                      <div className="my-pay-logos" aria-hidden="true">
                        <span className="my-brand-logo brand-fpx">FPX</span>
                        <span className="my-brand-logo brand-duitnow">DuitNow</span>
                        <span className="my-brand-logo brand-visa">VISA</span>
                        <span className="my-brand-logo brand-mc">
                          <i className="mc-c1" />
                          <i className="mc-c2" />
                        </span>
                        <span className="my-brand-logo brand-tng">TnG</span>
                        <span className="my-brand-more">+12</span>
                      </div>
                    </div>

                    {formData.paymentMethod === 'IPAY88' && (
                      <div className="my-pay-panel" onClick={(e) => e.stopPropagation()}>
                        {/* Standard Malaysian Hosted Gateway Redirect Notice */}
                        <div className="my-gateway-redirect-box">
                          <div className="redirect-window-icon" aria-hidden="true">
                            <svg width="46" height="36" viewBox="0 0 46 36" fill="none">
                              <rect x="1" y="1" width="44" height="34" rx="5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
                              <path d="M1 8.5H45" stroke="#CBD5E1" strokeWidth="1.5" />
                              <circle cx="5.5" cy="4.8" r="1.3" fill="#94A3B8" />
                              <circle cx="9.5" cy="4.8" r="1.3" fill="#94A3B8" />
                              <circle cx="13.5" cy="4.8" r="1.3" fill="#94A3B8" />
                              <path d="M18 21.5H28M28 21.5L24.2 17.8M28 21.5L24.2 25.2" stroke="#0A305D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </div>
                          <p>
                            After clicking <strong>&ldquo;Pay Now&rdquo;</strong>, you will be redirected to <strong>iPay88 Malaysia</strong> to choose your preferred bank, card, or e-wallet and complete your purchase securely.
                          </p>
                        </div>

                        {/* Categorized Malaysian Channels Preview */}
                        <div className="my-channels-grid">
                          <div className="my-channel-group">
                            <span className="my-channel-heading">FPX Online Banking</span>
                            <div className="my-channel-pills">
                              <span className="my-chip bank-maybank">Maybank2u</span>
                              <span className="my-chip bank-cimb">CIMB Clicks</span>
                              <span className="my-chip">Public Bank</span>
                              <span className="my-chip">RHB Now</span>
                              <span className="my-chip">Hong Leong</span>
                              <span className="my-chip">Bank Islam</span>
                              <span className="my-chip muted">+ All FPX Banks</span>
                            </div>
                          </div>

                          <div className="my-channel-group">
                            <span className="my-channel-heading">Cards, QR &amp; e-Wallets</span>
                            <div className="my-channel-pills">
                              <span className="my-chip chip-visa">Visa / Mastercard</span>
                              <span className="my-chip chip-duitnow">DuitNow QR</span>
                              <span className="my-chip chip-tng">Touch &apos;n Go</span>
                              <span className="my-chip chip-grab">GrabPay</span>
                              <span className="my-chip chip-shopee">ShopeePay</span>
                              <span className="my-chip chip-boost">Boost</span>
                            </div>
                          </div>
                        </div>

                        <div className="my-pay-security-foot">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="2.2">
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                          <span>256-bit SSL Encrypted • Official iPay88 (M) Sdn Bhd Payment Switching Gateway</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Option 2: Cash on Delivery (COD) */}
                  <div
                    className={`my-pay-item ${formData.paymentMethod === 'COD' ? 'is-selected is-cod' : ''}`}
                    onClick={() => setFormData(prev => ({ ...prev, paymentMethod: 'COD', paymentId: '' }))}
                  >
                    <div className="my-pay-header">
                      <div className="my-pay-radio-label">
                        <input
                          type="radio"
                          id="pay-cod"
                          name="paymentMethod"
                          value="COD"
                          checked={formData.paymentMethod === 'COD'}
                          onChange={() => setFormData(prev => ({ ...prev, paymentMethod: 'COD', paymentId: '' }))}
                        />
                        <label htmlFor="pay-cod" className="my-pay-title">
                          <span>Cash on Delivery (COD)</span>
                          <span className="my-pay-sub">Pay cash upon doorstep parcel handover</span>
                        </label>
                      </div>

                      <div className="my-pay-logos" aria-hidden="true">
                        <span className="my-brand-logo brand-poslaju">POS LAJU COD</span>
                      </div>
                    </div>

                    {formData.paymentMethod === 'COD' && (
                      <div className="my-pay-panel cod-panel" onClick={(e) => e.stopPropagation()}>
                        <p className="cod-panel-text">
                          Pay in cash directly to the <strong>Pos Laju Malaysia</strong> delivery courier when your package arrives at your doorstep. Please prepare exact change if possible.
                        </p>
                        <div className="cod-highlight-box">
                          <span>Amount Payable to Courier on Delivery:</span>
                          <strong>MYR {grandTotal.toFixed(2)}</strong>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Delivery Instructions (Optional) */}
              <div className="checkout-card-section">
                <div className="form-group">
                  <label>Special Instructions / Guardhouse Notes (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Leave with guardhouse if not home."
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  />
                </div>
              </div>

              {/* Submit Order Action Button */}
              <button
                type="submit"
                className="place-order-submit-btn"
                disabled={submitting}
              >
                {submitting ? (
                  <span>
                    {formData.paymentMethod === 'IPAY88'
                      ? 'Redirecting to iPay88 Secure Payment Gateway...'
                      : 'Securing Order & Generating Consignment...'}
                  </span>
                ) : (
                  <>
                    <span>
                      {formData.paymentMethod === 'IPAY88'
                        ? `Pay Now • MYR ${grandTotal.toFixed(2)}`
                        : `Place COD Order • MYR ${grandTotal.toFixed(2)}`}
                    </span>
                    <span className="btn-arrow">→</span>
                  </>
                )}
              </button>
            </form>

            {/* Right Column: Order Summary */}
            <aside className="checkout-summary-column">
              <div className="summary-sticky-card">
                <h3>Order Summary ({cart.reduce((sum, item) => sum + item.quantity, 0)} items)</h3>

                <div className="summary-items-list">
                  {cart.map((item, index) => (
                    <div key={`${item.id}-${item.selectedColor}-${item.selectedSize}-${index}`} className="checkout-summary-item">
                      <div className="item-thumb-wrapper">
                        <SafeImage
                          src={item.image || item.images?.[0] || placeholderSvg}
                          alt={item.title || item.name}
                          className="thumb-img"
                        />
                        <span className="item-qty-badge">{item.quantity}</span>
                      </div>
                      <div className="item-meta-col">
                        <span className="item-title">{item.title || item.name}</span>
                        <span className="item-specs">
                          {item.selectedSize || 'Free Size'} {item.selectedColor ? `• ${item.selectedColor}` : ''}
                        </span>
                      </div>
                      <div className="item-price-col">
                        MYR {(Number(item.price || 0) * item.quantity).toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Costs Breakdown */}
                <div className="summary-calc-section">
                  <div className="calc-row">
                    <span>Subtotal:</span>
                    <span>RM {cartSubtotal.toFixed(2)}</span>
                  </div>

                  <div className="calc-row">
                    <span>Delivery Charges:</span>
                    <span>
                      {shippingCost === 0 ? (
                        <strong className="text-emerald">FREE (RM 0.00)</strong>
                      ) : (
                        `RM ${shippingCost.toFixed(2)}`
                      )}
                    </span>
                  </div>

                  {isFreeStandardShipping && freeDeliveryDiscount > 0 && (
                    <div className="calc-row" style={{ color: '#059669', fontWeight: 600 }}>
                      <span>Free Delivery Discount:</span>
                      <span>-RM {freeDeliveryDiscount.toFixed(2)}</span>
                    </div>
                  )}

                  <div className="summary-delivery-estimate-pill">
                    <span className="estimate-dot"></span>
                    <span>Delivery: <strong>Within 4-5 Days</strong> ({deliveryRange.rangeText})</span>
                  </div>

                  {isFreeStandardShipping ? (
                    <div className="free-shipping-applied-badge">
                      🎉 Congratulations! You&apos;ve unlocked FREE DELIVERY.
                    </div>
                  ) : (
                    <div
                      className="free-shipping-applied-badge"
                      style={{ backgroundColor: '#FFFBEB', color: '#92400E', borderColor: '#FDE68A' }}
                    >
                      🚚 Add <strong>RM {freeDeliveryRemaining.toFixed(2)}</strong> more to get <strong>FREE DELIVERY!</strong>
                    </div>
                  )}

                  <div className="calc-row grand-total-row">
                    <span>Grand Total ({formData.paymentMethod === 'IPAY88' ? 'iPay88 Online' : 'COD'}):</span>
                    <span className="grand-amount">RM {grandTotal.toFixed(2)}</span>
                  </div>
                </div>

                {/* Trust Highlights */}
                <div className="checkout-trust-perks">
                  <div className="trust-perk">
                    <span className="perk-icon">🛡</span>
                    <span>100% Authentic Silk &amp; Handcrafted Apparel</span>
                  </div>
                  <div className="trust-perk">
                    <span className="perk-icon">📦</span>
                    <span>Fast &amp; Reliable Doorstep Delivery</span>
                  </div>
                  <div className="trust-perk">
                    <span className="perk-icon">{formData.paymentMethod === 'IPAY88' ? '🔒' : '💵'}</span>
                    <span>
                      {formData.paymentMethod === 'IPAY88'
                        ? 'Encrypted Payment Protected by iPay88 Malaysia'
                        : 'Pay Cash on Delivery Directly to Courier'}
                    </span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
