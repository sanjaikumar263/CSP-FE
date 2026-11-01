import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import logoSvg from '../assets/hero_logo.svg';
import { API_BASE_URL } from '../config';
import { CATEGORY_TREE } from '../data/categoriesData';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import './Header.css';

const NAV_LINKS = [
  { label: 'HOME', href: '/' },
  { label: 'WOMEN', href: '/gender/women', key: 'women' },
  { label: 'MEN', href: '/gender/men', key: 'men' },
  { label: 'KIDS', href: '/gender/kids', key: 'kids' },
  { label: 'ALL COLLECTIONS', href: '/products' },
  { label: 'ABOUT US', href: '/about' },
  { label: 'CONTACT US', href: '#footer' },
];

export default function Header({ initialSearchQuery = '', onSearchSubmit }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { wishlistCount } = useWishlist();
  const { cartCount, openCart } = useCart();
  const { user, isAuthenticated, isCustomer, isAdmin } = useAuth();
  
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery || searchParams.get('search') || '');
  const [storePhone, setStorePhone] = useState('03 33727272');

  useEffect(() => {
    const fetchStoreInfo = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/store-info`);
        const data = await res.json();
        if (res.ok && data.success && data.data && data.data.phone) {
          setStorePhone(data.data.phone);
        }
      } catch (err) {
        console.warn('Using fallback phone in Header:', err);
      }
    };
    fetchStoreInfo();
  }, []);

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) {
      setSearchQuery(q);
    } else if (!initialSearchQuery) {
      setSearchQuery('');
    }
  }, [searchParams, initialSearchQuery]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (onSearchSubmit) {
      onSearchSubmit(searchQuery);
    } else if (searchQuery.trim()) {
      navigate(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate('/products');
    }
  };

  const isLinkActive = (href) => {
    const currentPath = location.pathname;
    const currentHash = location.hash;

    if (href === '/') {
      return currentPath === '/';
    }
    if (href.startsWith('/gender/')) {
      return currentPath === href;
    }
    if (href === '/products') {
      return currentPath === '/products' && !searchParams.get('category');
    }
    if (href === '/about') {
      return currentPath === '/about';
    }
    if (href === '#footer') {
      return currentHash === '#footer';
    }
    return false;
  };

  const handleCategoryClick = (catName, genderVal) => {
    setMobileMenuOpen(false);
    setActiveDropdown(null);
    navigate(`/products?category=${encodeURIComponent(catName)}&gender=${encodeURIComponent(genderVal)}`);
  };

  const renderMegaMenu = (key) => {
    const tree = CATEGORY_TREE[key];
    if (!tree || !tree.groups) return null;

    const isKids = key === 'kids';
    return (
      <div className={`mega-menu-content ${key}-menu`}>
        <div className={`mega-columns-grid ${isKids ? 'kids-grid' : ''}`}>
          {tree.groups.map(group => (
            <div key={group.id} className="mega-column">
              <h4 className="mega-col-heading" onClick={() => handleCategoryClick(group.name, tree.gender)}>
                {group.name}
              </h4>
              <ul className="mega-sub-list">
                {group.items.map(item => (
                  <li key={item}>
                    <button
                      type="button"
                      className="mega-item-link"
                      onClick={() => handleCategoryClick(item, tree.gender)}
                    >
                      {item}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mega-menu-footer">
          <Link
            to={`/gender/${key}`}
            className="mega-footer-link"
            onClick={() => { setActiveDropdown(null); setMobileMenuOpen(false); }}
          >
            Explore All {tree.label}'s Collection →
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className="header-component-wrapper">
      {/* Top Announcement Bar */}
      <div className="top-announce-bar">
        <span>🚚 Free Express Shipping across Malaysia on Orders Over MYR 150+</span>
        <Link to="/track-order" className="announce-track-link" style={{ marginLeft: '16px', color: '#fef08a', textDecoration: 'underline', fontWeight: '600', fontSize: '11.5px' }}>
          📍 Track Pos Laju Parcel
        </Link>
      </div>

      {/* Main Header */}
      <header className="main-header">
        <div className="header-inner">
          {/* Brand Logo Image */}
          <Link to="/" className="brand-text-logo">
            <img src={logoSvg} alt="Chennai Silk Palace" className="brand-logo-img" />
          </Link>

          {/* Search Bar */}
          <form className="header-search-container" onSubmit={handleSearch}>
            <input
              type="text"
              className="search-input"
              placeholder="Search sarees, kurtas, lehengas..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit" className="search-submit-btn" aria-label="Search">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.5" y2="16.5" />
              </svg>
            </button>
          </form>

          {/* Header Action Icons */}
          <div className="header-actions">
            <Link to="/track-order" className="action-btn desktop-only" aria-label="Track Order">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <rect x="1" y="3" width="15" height="13" rx="1.5"></rect>
                <polygon points="16 8 20 8 23 11 23 16 16 16 8"></polygon>
                <circle cx="5.5" cy="18.5" r="2.5"></circle>
                <circle cx="18.5" cy="18.5" r="2.5"></circle>
              </svg>
              <span>Track</span>
            </Link>

            <Link to="/my-orders" className="action-btn desktop-only" aria-label="My Orders">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
                <rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
              </svg>
              <span>Orders</span>
            </Link>

            <Link to="/wishlist" className="action-btn desktop-only" aria-label="Wishlist">
              <div className="cart-icon-wrapper">
                <svg width="22" height="22" viewBox="0 0 24 24" fill={wishlistCount > 0 ? "rgba(185, 28, 28, 0.15)" : "none"} stroke="currentColor" strokeWidth="1.6">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
                {wishlistCount > 0 && <span className="cart-badge">{wishlistCount}</span>}
              </div>
              <span>Wishlist</span>
            </Link>

            {/* Customer Account / Sign In */}
            {isAuthenticated && isCustomer ? (
              <Link to="/profile" className="action-btn desktop-only" aria-label="Customer Profile">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>{user?.name?.split(' ')[0] || 'Profile'}</span>
              </Link>
            ) : isAuthenticated && isAdmin ? (
              <Link to="/admin/orders" className="action-btn desktop-only" aria-label="Admin Portal">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>Admin</span>
              </Link>
            ) : (
              <Link to="/login" className="action-btn desktop-only" aria-label="Customer Sign In">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>Sign In</span>
              </Link>
            )}

            <button
              type="button"
              className="action-btn cart-btn desktop-only"
              aria-label="Shopping Bag"
              onClick={openCart}
            >
              <div className="cart-icon-wrapper">
                <svg width="22" height="22" viewBox="0 0 24 24" fill={cartCount > 0 ? "rgba(10, 48, 93, 0.12)" : "none"} stroke="currentColor" strokeWidth="1.6">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
                {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
              </div>
              <span>Cart</span>
            </button>

            {/* Mobile Hamburger Toggle */}
            <button
              className={`mobile-toggle-btn ${mobileMenuOpen ? 'is-open' : ''}`}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Backdrop overlay on mobile when navigation is open */}
      {mobileMenuOpen && (
        <div
          className="mobile-nav-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Secondary Navigation Bar */}
      <nav className={`secondary-nav ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="nav-inner">
          {/* Mobile Drawer Top: Search Form */}
          <div className="mobile-drawer-search">
            <form className="mobile-search-form" onSubmit={(e) => { handleSearch(e); setMobileMenuOpen(false); }}>
              <input
                type="text"
                className="mobile-search-input"
                placeholder="Search sarees, kurtas, lehengas..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="submit" className="mobile-search-btn" aria-label="Search">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="7" />
                  <line x1="21" y1="21" x2="16.5" y2="16.5" />
                </svg>
              </button>
            </form>
          </div>

          {/* Mobile Drawer Quick Links (Orders, Wishlist, Profile/Admin, Cart) */}
          <div className="mobile-drawer-quick-row">
            <Link to="/my-orders" className="mobile-quick-card" onClick={() => setMobileMenuOpen(false)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
                <rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
              </svg>
              <span>Orders</span>
            </Link>

            <Link to="/wishlist" className="mobile-quick-card" onClick={() => setMobileMenuOpen(false)}>
              <div className="cart-icon-wrapper">
                <svg width="18" height="18" viewBox="0 0 24 24" fill={wishlistCount > 0 ? "rgba(185, 28, 28, 0.15)" : "none"} stroke="currentColor" strokeWidth="1.8">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
                {wishlistCount > 0 && <span className="cart-badge">{wishlistCount}</span>}
              </div>
              <span>Wishlist</span>
            </Link>

            {isAuthenticated && isCustomer ? (
              <Link to="/profile" className="mobile-quick-card" onClick={() => setMobileMenuOpen(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>Profile</span>
              </Link>
            ) : isAuthenticated && isAdmin ? (
              <Link to="/admin/orders" className="mobile-quick-card" onClick={() => setMobileMenuOpen(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>Admin</span>
              </Link>
            ) : (
              <Link to="/login" className="mobile-quick-card" onClick={() => setMobileMenuOpen(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>Sign In</span>
              </Link>
            )}

            <button
              type="button"
              className="mobile-quick-card"
              onClick={() => {
                setMobileMenuOpen(false);
                openCart();
              }}
              aria-label="Shopping Bag"
            >
              <div className="cart-icon-wrapper">
                <svg width="18" height="18" viewBox="0 0 24 24" fill={cartCount > 0 ? "rgba(10, 48, 93, 0.12)" : "none"} stroke="currentColor" strokeWidth="1.8">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
                {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
              </div>
              <span>Cart</span>
            </button>
          </div>

          <ul className="nav-menu">
            {NAV_LINKS.map((item) => {
              const active = isLinkActive(item.href);
              const hasDropdown = Boolean(item.key && CATEGORY_TREE[item.key]);

              return (
                <li
                  key={item.label}
                  className={`nav-item ${active ? 'active' : ''} ${hasDropdown ? 'has-mega' : ''} ${activeDropdown === item.key ? 'dropdown-open' : ''}`}
                  onMouseEnter={() => hasDropdown && setActiveDropdown(item.key)}
                  onMouseLeave={() => hasDropdown && setActiveDropdown(null)}
                >
                  <div className="nav-link-row">
                    {item.href.startsWith('#') ? (
                      <a href={item.href} onClick={() => setMobileMenuOpen(false)}>{item.label}</a>
                    ) : (
                      <Link to={item.href} onClick={() => setMobileMenuOpen(false)}>
                        {item.label}
                        {hasDropdown && (
                          <svg className="dropdown-chevron" width="10" height="6" viewBox="0 0 10 6" fill="currentColor">
                            <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                          </svg>
                        )}
                      </Link>
                    )}
                    {hasDropdown && (
                      <button
                        type="button"
                        className={`mobile-dropdown-toggle ${activeDropdown === item.key ? 'open' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveDropdown(activeDropdown === item.key ? null : item.key);
                        }}
                        aria-label={`Toggle ${item.label} submenu`}
                        aria-expanded={activeDropdown === item.key}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>
                    )}
                  </div>

                  {/* Mega Menu Dropdown */}
                  {hasDropdown && (
                    <div className={`mega-menu-wrapper ${activeDropdown === item.key ? 'visible' : ''}`}>
                      {renderMegaMenu(item.key)}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="nav-contact-phone">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <span>{storePhone}</span>
          </div>
        </div>
      </nav>
    </div>
  );
}
