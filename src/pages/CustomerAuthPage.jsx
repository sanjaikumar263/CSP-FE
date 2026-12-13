import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './CustomerAuthPage.css';

const MALAYSIAN_STATES = [
  'Johor', 'Kedah', 'Kelantan', 'Melaka', 'Negeri Sembilan',
  'Pahang', 'Penang', 'Perak', 'Perlis', 'Sabah',
  'Sarawak', 'Selangor', 'Terengganu', 'Kuala Lumpur',
  'Labuan', 'Putrajaya'
];

export default function CustomerAuthPage({ defaultMode = 'login' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, register, isAuthenticated, user } = useAuth('customer');

  const [mode, setMode] = useState(() => {
    if (location.state?.reason === 'signup_required') return 'register';
    return defaultMode;
  }); // 'login' or 'register'
  const [showPassword, setShowPassword] = useState(false);
  const [showAddressFields, setShowAddressFields] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Form Fields
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    street: '',
    city: '',
    state: 'Selangor',
    postalCode: ''
  });

  // Redirect if already authenticated as a customer
  useEffect(() => {
    if (isAuthenticated && user) {
      const fromPath = location.state?.from?.pathname;
      const safeFrom = (
        fromPath &&
        fromPath !== '/login' &&
        fromPath !== '/register' &&
        !fromPath.startsWith('/admin')
      ) ? fromPath : null;
      const redirectPath = safeFrom || '/profile';
      if (location.pathname !== redirectPath) {
        navigate(redirectPath, { replace: true });
      }
    }
  }, [isAuthenticated, user, location.pathname, location.state, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrorMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setLoading(true);

    try {
      if (mode === 'login') {
        if (!formData.email || !formData.password) {
          setErrorMessage('Please enter both email and password');
          setLoading(false);
          return;
        }

        const result = await login(formData.email.trim(), formData.password);
        if (!result.success) {
          setErrorMessage(result.message);
          setLoading(false);
          return;
        }

        if (result.matchedOrdersCount > 0) {
          setSuccessMessage(`Welcome back! We automatically synced ${result.matchedOrdersCount} past orders to your account.`);
        } else {
          setSuccessMessage('Welcome back!');
        }

        // Navigate after brief delay for pleasant UX
        setTimeout(() => {
          const target = location.state?.from?.pathname || '/profile';
          navigate(target, { replace: true });
        }, 600);

      } else {
        // Registration
        if (!formData.name.trim()) {
          setErrorMessage('Please enter your full name');
          setLoading(false);
          return;
        }
        if (!formData.email.trim() || !formData.email.includes('@')) {
          setErrorMessage('Please enter a valid email address');
          setLoading(false);
          return;
        }
        const trimmedPhone = formData.phone.trim();
        if (!trimmedPhone) {
          setErrorMessage('Please enter your phone number');
          setLoading(false);
          return;
        }
        const phoneDigits = trimmedPhone.replace(/\D/g, '');
        if (phoneDigits.length < 7 || phoneDigits.length > 15) {
          setErrorMessage('Please enter a valid phone number');
          setLoading(false);
          return;
        }
        if (!formData.password || formData.password.length < 6) {
          setErrorMessage('Password must be at least 6 characters long');
          setLoading(false);
          return;
        }

        const defaultAddress = showAddressFields && formData.street.trim() ? {
          fullName: formData.name.trim(),
          phone: formData.phone.trim(),
          street: formData.street.trim(),
          city: formData.city.trim(),
          state: formData.state,
          postalCode: formData.postalCode.trim(),
          country: 'Malaysia'
        } : null;

        const result = await register({
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
          phone: formData.phone.trim(),
          defaultAddress
        });

        if (!result.success) {
          setErrorMessage(result.message);
          setLoading(false);
          return;
        }

        if (result.matchedOrdersCount > 0) {
          setSuccessMessage(`Account created! We matched and linked ${result.matchedOrdersCount} previous orders to your profile!`);
        } else {
          setSuccessMessage('Account created successfully! Welcome to Chennai Silk Palace.');
        }

        setTimeout(() => {
          const target = location.state?.from?.pathname || '/profile';
          navigate(target, { replace: true });
        }, 800);
      }
    } catch (err) {
      setErrorMessage(err.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="customer-auth-container">
      <div className="auth-ambient-glow"></div>
      <div className="auth-ambient-glow-2"></div>

      <div className="auth-card">
        <div className="auth-top-nav">
          <Link to="/" className="auth-home-link">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Back to Store
          </Link>
        </div>

        <div className="auth-brand-badge">
          <div style={{ fontSize: '28px' }}>✨</div>
          <h1 className="auth-brand-title">Chennai Silk Palace</h1>
          <p className="auth-brand-subtitle">
            {mode === 'login' ? 'Sign in to access your orders, track parcels, and saved addresses' : 'Create an account to track orders and enjoy seamless checkout'}
          </p>
        </div>

        {/* Auth Mode Tabs */}
        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => { setMode('login'); setErrorMessage(''); setSuccessMessage(''); }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`auth-tab-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => { setMode('register'); setErrorMessage(''); setSuccessMessage(''); }}
          >
            Create Account
          </button>
        </div>

        {/* Checkout Required Order Notice */}
        {(location.state?.reason === 'signup_required' || location.state?.from?.pathname === '/checkout' || location.state?.message) && (
          <div className="auth-alert checkout-notice">
            <span className="checkout-notice-icon">🛍️</span>
            <div className="checkout-notice-content">
              <strong>Account Required to Complete Order</strong>
              <p>{location.state?.message || 'Please create an account or sign in to finalize your purchase. Your cart items are saved and ready for checkout!'}</p>
            </div>
          </div>
        )}

        {/* Alerts */}
        {errorMessage && (
          <div className="auth-alert error">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="auth-alert success">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
            <span>{successMessage}</span>
          </div>
        )}

        {/* Smart Order Match Banner */}
        <div className="auth-order-match-info">
          <span className="icon">📦</span>
          <div>
            <strong>Smart Order Matching:</strong> All previous guest orders placed with your email or phone will be automatically linked to your account.
          </div>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="form-group-customer">
              <label htmlFor="reg-name">Full Name *</label>
              <div className="input-wrapper">
                <span className="input-icon">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                  </svg>
                </span>
                <input
                  id="reg-name"
                  type="text"
                  name="name"
                  placeholder="e.g. Priya Sharma"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>
          )}

          <div className="form-group-customer">
            <label htmlFor="auth-email">Email Address *</label>
            <div className="input-wrapper">
              <span className="input-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                  <polyline points="22,6 12,13 2,6"></polyline>
                </svg>
              </span>
              <input
                id="auth-email"
                type="email"
                name="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          {mode === 'register' && (
            <div className="form-group-customer">
              <label htmlFor="reg-phone">Phone Number *</label>
              <div className="input-wrapper">
                <span className="input-icon">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                  </svg>
                </span>
                <input
                  id="reg-phone"
                  type="tel"
                  name="phone"
                  placeholder="e.g. 0123456789 or +60123456789"
                  value={formData.phone}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>
          )}

          <div className="form-group-customer">
            <label htmlFor="auth-password">Password *</label>
            <div className="input-wrapper">
              <span className="input-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                </svg>
              </span>
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                value={formData.password}
                onChange={handleChange}
                required
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                    <line x1="1" y1="1" x2="23" y2="23"></line>
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Optional Saved Address in Registration */}
          {mode === 'register' && (
            <div className="address-toggle-section">
              <div
                className="address-toggle-header"
                onClick={() => setShowAddressFields(!showAddressFields)}
              >
                <span>{showAddressFields ? '− Hide Default Shipping Address' : '+ Add Default Shipping Address (Optional)'}</span>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>For 1-click COD checkout</span>
              </div>

              {showAddressFields && (
                <div className="address-collapsible-fields">
                  <div className="form-group-customer">
                    <label>Street Address</label>
                    <input
                      type="text"
                      name="street"
                      placeholder="e.g. No 15, Jalan Tengku Kelana"
                      value={formData.street}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="address-row-grid">
                    <div className="form-group-customer">
                      <label>City</label>
                      <input
                        type="text"
                        name="city"
                        placeholder="e.g. Klang"
                        value={formData.city}
                        onChange={handleChange}
                      />
                    </div>
                    <div className="form-group-customer">
                      <label>State</label>
                      <select name="state" value={formData.state} onChange={handleChange}>
                        {MALAYSIAN_STATES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-group-customer">
                    <label>Postcode (Pos Laju)</label>
                    <input
                      type="text"
                      name="postalCode"
                      placeholder="e.g. 41000"
                      maxLength={5}
                      value={formData.postalCode}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <button type="submit" className="auth-submit-btn" disabled={loading}>
            {loading ? (
              <span>Processing...</span>
            ) : mode === 'login' ? (
              <>
                <span>Sign In to My Account</span>
                <span>→</span>
              </>
            ) : (
              <>
                <span>Create Customer Account</span>
                <span>✨</span>
              </>
            )}
          </button>
        </form>

        <div className="auth-footer-links">
          {mode === 'login' ? (
            <p>
              Don't have an account yet?{' '}
              <button type="button" onClick={() => { setMode('register'); setErrorMessage(''); }}>
                Create one here
              </button>
            </p>
          ) : (
            <p>
              Already registered?{' '}
              <button type="button" onClick={() => { setMode('login'); setErrorMessage(''); }}>
                Sign in to your account
              </button>
            </p>
          )}
        </div>

        <Link to="/admin/login" className="admin-portal-link">
          Store Administrator or Staff? Access Admin Portal →
        </Link>
      </div>
    </div>
  );
}
