import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { API_BASE_URL as CENTRAL_API_BASE_URL } from '../config';

const AuthContext = createContext(null);

const API_BASE_URL = `${CENTRAL_API_BASE_URL}/auth`;

const CUSTOMER_TOKEN_KEY = 'customerToken';
const CUSTOMER_USER_KEY = 'customerUser';
const ADMIN_TOKEN_KEY = 'adminToken';
const ADMIN_USER_KEY = 'adminUser';

function parseStoredUser(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * One-time migration for any legacy shared `token` / `user` keys in localStorage
 * so existing sessions move into their isolated role bucket and shared keys are removed.
 */
function migrateLegacyAuthStorage() {
  try {
    const legacyToken = localStorage.getItem('token');
    const legacyUser = parseStoredUser(localStorage.getItem('user'));

    if (legacyToken && legacyUser) {
      if (legacyUser.role === 'admin' || legacyUser.role === 'staff') {
        if (!localStorage.getItem(ADMIN_TOKEN_KEY) && !sessionStorage.getItem(ADMIN_TOKEN_KEY)) {
          localStorage.setItem(ADMIN_TOKEN_KEY, legacyToken);
          localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(legacyUser));
        }
      } else if (legacyUser.role === 'customer') {
        if (!localStorage.getItem(CUSTOMER_TOKEN_KEY)) {
          localStorage.setItem(CUSTOMER_TOKEN_KEY, legacyToken);
          localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(legacyUser));
        }
      }
    }

    // Always remove legacy shared keys so Admin and Customer never overwrite each other
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  } catch {
    // Ignore storage access issues
  }
}

export function getStoredAdminToken() {
  return sessionStorage.getItem(ADMIN_TOKEN_KEY) || localStorage.getItem(ADMIN_TOKEN_KEY) || null;
}

function getStoredAdminUser() {
  return (
    parseStoredUser(sessionStorage.getItem(ADMIN_USER_KEY)) ||
    parseStoredUser(localStorage.getItem(ADMIN_USER_KEY)) ||
    null
  );
}

function writeAdminSession(token, user, remember = true) {
  if (remember) {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
    localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(user));
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_USER_KEY);
  } else {
    sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    sessionStorage.setItem(ADMIN_USER_KEY, JSON.stringify(user));
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
  }
}

function updateStoredAdminUser(user) {
  if (sessionStorage.getItem(ADMIN_TOKEN_KEY)) {
    sessionStorage.setItem(ADMIN_USER_KEY, JSON.stringify(user));
  } else {
    localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(user));
  }
}

export function AuthProvider({ children }) {
  // Migrate any legacy shared keys before reading initial state
  useState(() => {
    migrateLegacyAuthStorage();
    return true;
  });

  // 1. Independent Customer Session State
  const [customerToken, setCustomerToken] = useState(() => localStorage.getItem(CUSTOMER_TOKEN_KEY) || null);
  const [customerUser, setCustomerUser] = useState(() => {
    const u = parseStoredUser(localStorage.getItem(CUSTOMER_USER_KEY));
    return u && u.role === 'customer' ? u : null;
  });
  const [customerLoading, setCustomerLoading] = useState(() => Boolean(localStorage.getItem(CUSTOMER_TOKEN_KEY)));

  // 2. Independent Admin Session State
  const [adminToken, setAdminToken] = useState(() => getStoredAdminToken());
  const [adminUser, setAdminUser] = useState(() => {
    const u = getStoredAdminUser();
    return u && (u.role === 'admin' || u.role === 'staff') ? u : null;
  });
  const [adminLoading, setAdminLoading] = useState(() => Boolean(getStoredAdminToken()));

  // Isolated Customer Logout (never touches Admin session)
  const logoutCustomer = useCallback(() => {
    setCustomerToken(null);
    setCustomerUser(null);
    localStorage.removeItem(CUSTOMER_TOKEN_KEY);
    localStorage.removeItem(CUSTOMER_USER_KEY);
  }, []);

  // Isolated Admin Logout (never touches Customer session)
  const logoutAdmin = useCallback(() => {
    setAdminToken(null);
    setAdminUser(null);
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_USER_KEY);
  }, []);

  // Verify Customer Token independently
  useEffect(() => {
    let cancelled = false;

    const verifyCustomer = async () => {
      if (!customerToken) {
        setCustomerLoading(false);
        return;
      }

      try {
        const res = await fetch(`${API_BASE_URL}/me`, {
          headers: {
            'Authorization': `Bearer ${customerToken}`,
            'Content-Type': 'application/json'
          }
        });

        if (cancelled) return;

        if (res.ok) {
          const data = await res.json();
          if (data.success && data.user && data.user.role === 'customer') {
            setCustomerUser(data.user);
            localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(data.user));
          } else {
            logoutCustomer();
          }
        } else {
          logoutCustomer();
        }
      } catch (err) {
        console.warn('Customer auth verification network error:', err);
      } finally {
        if (!cancelled) setCustomerLoading(false);
      }
    };

    verifyCustomer();
    return () => {
      cancelled = true;
    };
  }, [customerToken, logoutCustomer]);

  // Verify Admin Token independently
  useEffect(() => {
    let cancelled = false;

    const verifyAdmin = async () => {
      if (!adminToken) {
        setAdminLoading(false);
        return;
      }

      try {
        const res = await fetch(`${API_BASE_URL}/me`, {
          headers: {
            'Authorization': `Bearer ${adminToken}`,
            'Content-Type': 'application/json'
          }
        });

        if (cancelled) return;

        if (res.ok) {
          const data = await res.json();
          if (data.success && data.user && (data.user.role === 'admin' || data.user.role === 'staff')) {
            setAdminUser(data.user);
            updateStoredAdminUser(data.user);
          } else {
            logoutAdmin();
          }
        } else {
          logoutAdmin();
        }
      } catch (err) {
        console.warn('Admin auth verification network error:', err);
      } finally {
        if (!cancelled) setAdminLoading(false);
      }
    };

    verifyAdmin();
    return () => {
      cancelled = true;
    };
  }, [adminToken, logoutAdmin]);

  // Cross-tab sync: keep Customer and Admin sessions independently synced across browser tabs
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.storageArea !== localStorage) return;

      if (e.key === CUSTOMER_TOKEN_KEY || e.key === CUSTOMER_USER_KEY || e.key === null) {
        const nextCustToken = localStorage.getItem(CUSTOMER_TOKEN_KEY) || null;
        const nextCustUser = parseStoredUser(localStorage.getItem(CUSTOMER_USER_KEY));
        setCustomerToken(nextCustToken);
        setCustomerUser(nextCustToken && nextCustUser?.role === 'customer' ? nextCustUser : null);
      }

      if (e.key === ADMIN_TOKEN_KEY || e.key === ADMIN_USER_KEY || e.key === null) {
        // Only sync from localStorage if this tab isn't holding its own sessionStorage admin token
        if (!sessionStorage.getItem(ADMIN_TOKEN_KEY)) {
          const nextAdmToken = localStorage.getItem(ADMIN_TOKEN_KEY) || null;
          const nextAdmUser = parseStoredUser(localStorage.getItem(ADMIN_USER_KEY));
          setAdminToken(nextAdmToken);
          setAdminUser(
            nextAdmToken && (nextAdmUser?.role === 'admin' || nextAdmUser?.role === 'staff')
              ? nextAdmUser
              : null
          );
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Customer Registration (writes ONLY customer session)
  const register = useCallback(async ({ name, email, password, phone, defaultAddress }) => {
    try {
      const res = await fetch(`${API_BASE_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, phone, defaultAddress })
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        return {
          success: false,
          message: data.message || 'Registration failed. Please check the provided details.'
        };
      }

      setCustomerToken(data.token);
      setCustomerUser(data.user);
      localStorage.setItem(CUSTOMER_TOKEN_KEY, data.token);
      localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(data.user));

      return {
        success: true,
        user: data.user,
        message: data.message,
        matchedOrdersCount: data.matchedOrdersCount || 0
      };
    } catch (err) {
      console.error('Registration request error:', err);
      return {
        success: false,
        message: 'Network error during registration. Please check server connectivity.'
      };
    }
  }, []);

  // Customer Login (writes ONLY customer session; rejects admin/staff accounts)
  const customerLogin = useCallback(async (email, password) => {
    try {
      const res = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        return {
          success: false,
          message: data.message || 'Login failed. Please verify your email and password.'
        };
      }

      if (data.user?.role !== 'customer') {
        return {
          success: false,
          message: 'This is an admin/staff account. Please sign in through the Admin Portal (/admin/login).'
        };
      }

      setCustomerToken(data.token);
      setCustomerUser(data.user);
      localStorage.setItem(CUSTOMER_TOKEN_KEY, data.token);
      localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(data.user));

      return {
        success: true,
        user: data.user,
        message: data.message,
        matchedOrdersCount: data.matchedOrdersCount || 0
      };
    } catch (err) {
      console.error('Customer login request error:', err);
      return {
        success: false,
        message: 'Unable to connect to authentication server. Please check backend.'
      };
    }
  }, []);

  // Admin Login (writes ONLY admin session; rejects customer accounts)
  const adminLogin = useCallback(async (email, password, rememberMe = true) => {
    try {
      const res = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        return {
          success: false,
          message: data.message || 'Login failed. Please verify your email and password.'
        };
      }

      if (data.user?.role !== 'admin' && data.user?.role !== 'staff') {
        return {
          success: false,
          message: 'Access denied. Admin or staff credentials are required for the Admin Portal.'
        };
      }

      setAdminToken(data.token);
      setAdminUser(data.user);
      writeAdminSession(data.token, data.user, rememberMe);

      return {
        success: true,
        user: data.user,
        message: data.message
      };
    } catch (err) {
      console.error('Admin login request error:', err);
      return {
        success: false,
        message: 'Unable to connect to authentication server. Please check backend.'
      };
    }
  }, []);

  // Update Customer Profile & Saved Shipping Address (uses customerToken only)
  const updateProfile = useCallback(async (profileData) => {
    if (!customerToken) return { success: false, message: 'Please login first' };

    try {
      const res = await fetch(`${API_BASE_URL}/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${customerToken}`
        },
        body: JSON.stringify(profileData)
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        return {
          success: false,
          message: data.message || 'Failed to update profile'
        };
      }

      setCustomerUser(data.user);
      localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(data.user));

      return {
        success: true,
        user: data.user,
        message: data.message
      };
    } catch (err) {
      console.error('Profile update error:', err);
      return {
        success: false,
        message: 'Network error updating profile'
      };
    }
  }, [customerToken]);

  // Refresh current customer profile from server (e.g., after first-time checkout address save)
  const refreshCustomer = useCallback(async () => {
    if (!customerToken) return null;

    try {
      const res = await fetch(`${API_BASE_URL}/me`, {
        headers: {
          'Authorization': `Bearer ${customerToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!res.ok) return null;

      const data = await res.json();
      if (data.success && data.user && data.user.role === 'customer') {
        setCustomerUser(data.user);
        localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(data.user));
        return data.user;
      }
      return null;
    } catch (err) {
      console.warn('Customer profile refresh error:', err);
      return null;
    }
  }, [customerToken]);

  // Explicit sync of guest orders to current customer account
  const matchOrders = useCallback(async () => {
    if (!customerToken) return { success: false, message: 'Please login first' };

    try {
      const res = await fetch(`${API_BASE_URL}/match-orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${customerToken}`
        }
      });

      const data = await res.json();
      return data;
    } catch (err) {
      console.error('Match orders error:', err);
      return { success: false, message: 'Network error matching orders' };
    }
  }, [customerToken]);

  const isCustomerAuthenticated = Boolean(customerToken && customerUser && customerUser.role === 'customer');
  const isAdminAuthenticated = Boolean(
    adminToken && adminUser && (adminUser.role === 'admin' || adminUser.role === 'staff')
  );

  const contextValue = useMemo(() => ({
    // Explicit Customer session
    customerToken,
    customerUser,
    isCustomerAuthenticated,
    customerLoading,
    customerLogin,
    logoutCustomer,
    register,
    updateProfile,
    refreshCustomer,
    matchOrders,

    // Explicit Admin session
    adminToken,
    adminUser,
    isAdminAuthenticated,
    adminLoading,
    adminLogin,
    logoutAdmin
  }), [
    customerToken,
    customerUser,
    isCustomerAuthenticated,
    customerLoading,
    customerLogin,
    logoutCustomer,
    register,
    updateProfile,
    refreshCustomer,
    matchOrders,
    adminToken,
    adminUser,
    isAdminAuthenticated,
    adminLoading,
    adminLogin,
    logoutAdmin
  ]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Access isolated authentication state.
 * @param {'auto' | 'customer' | 'admin'} [scope='auto']
 *   When 'auto' (default), `/admin/*` routes automatically bind to the Admin session
 *   and all storefront routes bind to the Customer session.
 */
export function useAuth(scope = 'auto') {
  const context = useContext(AuthContext);
  const location = useLocation();

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  const resolvedScope =
    scope === 'admin' || scope === 'customer'
      ? scope
      : location.pathname.startsWith('/admin')
        ? 'admin'
        : 'customer';

  if (resolvedScope === 'admin') {
    return {
      ...context,
      token: context.adminToken,
      user: context.adminUser,
      isAuthenticated: context.isAdminAuthenticated,
      isAdmin: context.isAdminAuthenticated,
      isCustomer: false,
      loading: context.adminLoading,
      login: context.adminLogin,
      logout: context.logoutAdmin
    };
  }

  return {
    ...context,
    token: context.customerToken,
    user: context.customerUser,
    isAuthenticated: context.isCustomerAuthenticated,
    isCustomer: context.isCustomerAuthenticated,
    isAdmin: false,
    loading: context.customerLoading,
    login: context.customerLogin,
    logout: context.logoutCustomer
  };
}
