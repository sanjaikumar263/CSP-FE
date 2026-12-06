import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './CustomerProfilePage.css';

const MALAYSIAN_STATES = [
  'Johor', 'Kedah', 'Kelantan', 'Melaka', 'Negeri Sembilan',
  'Pahang', 'Penang', 'Perak', 'Perlis', 'Sabah',
  'Sarawak', 'Selangor', 'Terengganu', 'Kuala Lumpur',
  'Labuan', 'Putrajaya'
];

export default function CustomerProfilePage() {
  const navigate = useNavigate();
  const { user, updateProfile, matchOrders, logout, isAuthenticated, loading } = useAuth('customer');

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    street: '',
    city: '',
    state: 'Selangor',
    postalCode: ''
  });

  const [saving, setSaving] = useState(false);
  const [matching, setMatching] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
  const [syncResult, setSyncResult] = useState(null);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      navigate('/login', { replace: true });
      return;
    }

    if (user) {
      const defAddr = user.defaultAddress || {};
      setFormData({
        name: user.name || '',
        phone: user.phone || defAddr.phone || '',
        street: defAddr.street || '',
        city: defAddr.city || '',
        state: defAddr.state || 'Selangor',
        postalCode: defAddr.postalCode || ''
      });
    }
  }, [user, isAuthenticated, loading, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setStatusMessage({ type: '', text: '' });
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage({ type: '', text: '' });

    const payload = {
      name: formData.name.trim(),
      phone: formData.phone.trim(),
      defaultAddress: {
        fullName: formData.name.trim(),
        phone: formData.phone.trim(),
        street: formData.street.trim(),
        city: formData.city.trim(),
        state: formData.state,
        postalCode: formData.postalCode.trim(),
        country: 'Malaysia'
      }
    };

    const res = await updateProfile(payload);
    setSaving(false);

    if (res.success) {
      setStatusMessage({ type: 'success', text: 'Profile and Default Shipping Address updated successfully!' });
    } else {
      setStatusMessage({ type: 'error', text: res.message || 'Failed to update profile' });
    }
  };

  const handleSyncOrders = async () => {
    setMatching(true);
    setSyncResult(null);

    const res = await matchOrders();
    setMatching(false);

    if (res && res.success) {
      setSyncResult({
        matched: res.matchedOrdersCount || 0,
        message: res.message || `Sync completed! Found and linked ${res.matchedOrdersCount} orders.`
      });
    } else {
      setSyncResult({
        matched: 0,
        message: res?.message || 'Unable to sync orders at this time.'
      });
    }
  };

  if (!user) {
    return null;
  }

  const initials = (user.name || 'User')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  return (
    <div className="profile-page-container">
      <div className="profile-inner">
        {/* Top Navigation: Back / Home */}
        <nav className="profile-top-nav" aria-label="Profile navigation">
          <button
            type="button"
            className="profile-back-btn"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Back
          </button>
          <Link to="/" className="profile-home-link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
            Home
          </Link>
        </nav>

        {/* Profile Top Bar */}
        <div className="profile-header-card">
          <div className="profile-user-summary">
            <div className="profile-avatar">{initials}</div>
            <div className="profile-name-role">
              <h2>{user.name}</h2>
              <p className="user-email">{user.email}</p>
              <span className="customer-badge">
                <span>⭐</span> {user.role === 'customer' ? 'Registered Customer' : user.role.toUpperCase()}
              </span>
            </div>
          </div>

          <div className="profile-header-actions">
            <Link to="/" className="profile-shop-btn">
              Continue Shopping
            </Link>
            <button
              type="button"
              className="profile-logout-btn"
              onClick={() => {
                logout();
                navigate('/');
              }}
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* Alerts */}
        {statusMessage.text && (
          <div
            style={{
              padding: '12px 18px',
              borderRadius: '10px',
              marginBottom: '20px',
              backgroundColor: statusMessage.type === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              border: `1px solid ${statusMessage.type === 'success' ? '#10b981' : '#ef4444'}`,
              color: statusMessage.type === 'success' ? '#6ee7b7' : '#fca5a5',
              fontSize: '14px'
            }}
          >
            {statusMessage.text}
          </div>
        )}

        {/* Main Grid */}
        <div className="profile-grid">
          {/* Left Column: Profile & Saved Shipping Address */}
          <div className="profile-section-card">
            <h3 className="profile-section-title">
              <span>Saved Shipping Address & Details</span>
              <span style={{ fontSize: '12px', color: '#d4af37', fontWeight: '500' }}>Used for 1-Click Checkout</span>
            </h3>

            <form className="profile-form" onSubmit={handleSaveProfile}>
              <div className="profile-form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="profile-form-group">
                <label>Phone Number (Malaysian Mobile / WhatsApp)</label>
                <input
                  type="tel"
                  name="phone"
                  placeholder="e.g. 0123456789 or +60123456789"
                  value={formData.phone}
                  onChange={handleChange}
                />
              </div>

              <div className="profile-form-group">
                <label>Street Address</label>
                <input
                  type="text"
                  name="street"
                  placeholder="No, Street name, Residential / Apartment"
                  value={formData.street}
                  onChange={handleChange}
                />
              </div>

              <div className="profile-city-state-grid">
                <div className="profile-form-group">
                  <label>City</label>
                  <input
                    type="text"
                    name="city"
                    placeholder="e.g. Klang, Shah Alam, KL"
                    value={formData.city}
                    onChange={handleChange}
                  />
                </div>

                <div className="profile-form-group">
                  <label>State</label>
                  <select name="state" value={formData.state} onChange={handleChange}>
                    {MALAYSIAN_STATES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="profile-form-group">
                <label>Postal Code (Pos Laju / Pos Malaysia)</label>
                <input
                  type="text"
                  name="postalCode"
                  placeholder="e.g. 41000"
                  maxLength={5}
                  value={formData.postalCode}
                  onChange={handleChange}
                />
              </div>

              <button type="submit" className="profile-save-btn" disabled={saving}>
                {saving ? 'Saving changes...' : 'Save Profile & Address'}
              </button>
            </form>
          </div>

          {/* Right Column: Order Matching, Quick Navigation & Email Preferences */}
          <div>
            {/* Smart Order Matcher Card */}
            <div className="match-orders-box">
              <h4>
                <span>🔄</span> Smart Order Matching
              </h4>
              <p>
                Did you place orders before registering or using guest checkout? Click below to scan and link any previous orders with <strong>{user.email}</strong> or <strong>{user.phone || 'your phone number'}</strong> directly into your account.
              </p>

              <button
                type="button"
                className="match-sync-btn"
                onClick={handleSyncOrders}
                disabled={matching}
              >
                {matching ? 'Scanning and Linking Orders...' : '🔍 Scan & Sync Past Orders'}
              </button>

              {syncResult && (
                <div
                  style={{
                    marginTop: '12px',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(212, 175, 55, 0.15)',
                    border: '1px solid rgba(212, 175, 55, 0.4)',
                    fontSize: '12.5px',
                    color: '#fef08a'
                  }}
                >
                  {syncResult.message}
                </div>
              )}
            </div>

            {/* Quick Navigation Links */}
            <div className="profile-section-card">
              <h3 className="profile-section-title">
                <span>Account Services</span>
              </h3>

              <div className="quick-links-list">
                <Link to="/my-orders" className="quick-link-card">
                  <div className="card-info">
                    <span className="icon">🛍️</span>
                    <div className="card-text">
                      <h5>My Orders & History</h5>
                      <p>View past purchases, invoices & delivery status</p>
                    </div>
                  </div>
                  <span>→</span>
                </Link>

                <Link to="/track-order" className="quick-link-card">
                  <div className="card-info">
                    <span className="icon">📍</span>
                    <div className="card-text">
                      <h5>Track Pos Laju Parcel</h5>
                      <p>Live tracking checkpoints & shipment progress</p>
                    </div>
                  </div>
                  <span>→</span>
                </Link>

                <Link to="/checkout" className="quick-link-card">
                  <div className="card-info">
                    <span className="icon">💳</span>
                    <div className="card-text">
                      <h5>Express COD Checkout</h5>
                      <p>Continue shopping with your saved address</p>
                    </div>
                  </div>
                  <span>→</span>
                </Link>
              </div>
            </div>

            {/* Email Notification Information */}
            <div className="email-info-card">
              <strong style={{ display: 'block', marginBottom: '4px', color: '#38bdf8' }}>
                ✉️ Automatic Email Notifications Active
              </strong>
              Order confirmations, Pos Laju tracking numbers, and delivery status updates will be sent automatically to <u>{user.email}</u>.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
