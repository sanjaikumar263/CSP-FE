import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { API_BASE_URL as CENTRAL_API_BASE_URL } from '../config';

const AuthContext = createContext(null);

const API_BASE_URL = `${CENTRAL_API_BASE_URL}/auth`;

export function AuthProvider({ children }) {
  // Support both unified user storage and legacy admin tokens
  const [token, setToken] = useState(() => {
    return localStorage.getItem('customerToken') || localStorage.getItem('adminToken') || localStorage.getItem('token') || null;
  });

  const [user, setUser] = useState(() => {
    const savedCustomer = localStorage.getItem('customerUser');
    if (savedCustomer) {
      try { return JSON.parse(savedCustomer); } catch (e) { /* ignore */ }
    }
    const savedAdmin = localStorage.getItem('adminUser');
    if (savedAdmin) {
      try { return JSON.parse(savedAdmin); } catch (e) { /* ignore */ }
    }
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      try { return JSON.parse(savedUser); } catch (e) { /* ignore */ }
    }
    return null;
  });

  const [loading, setLoading] = useState(true);

  // Universal Logout
  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('customerToken');
    localStorage.removeItem('customerUser');
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }, []);

  // Sync / verify session on app start
  const verifyToken = useCallback(async (activeToken) => {
    if (!activeToken) {
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/me`, {
        headers: {
          'Authorization': `Bearer ${activeToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success && data.user) {
          setUser(data.user);
          if (data.user.role === 'customer') {
            localStorage.setItem('customerUser', JSON.stringify(data.user));
          } else {
            localStorage.setItem('adminUser', JSON.stringify(data.user));
          }
          localStorage.setItem('user', JSON.stringify(data.user));
        }
      } else {
        // Token invalid or expired
        logout();
      }
    } catch (err) {
      console.warn('Auth verification network error:', err);
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    verifyToken(token);
  }, [verifyToken, token]);

  // Customer / Universal Registration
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

      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('customerToken', data.token);
      localStorage.setItem('customerUser', JSON.stringify(data.user));
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));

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

  // Customer / Universal Login
  const login = useCallback(async (email, password) => {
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

      setToken(data.token);
      setUser(data.user);

      if (data.user.role === 'customer') {
        localStorage.setItem('customerToken', data.token);
        localStorage.setItem('customerUser', JSON.stringify(data.user));
      } else {
        localStorage.setItem('adminToken', data.token);
        localStorage.setItem('adminUser', JSON.stringify(data.user));
      }
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));

      return {
        success: true,
        user: data.user,
        message: data.message,
        matchedOrdersCount: data.matchedOrdersCount || 0
      };
    } catch (err) {
      console.error('Login request error:', err);
      return {
        success: false,
        message: 'Unable to connect to authentication server. Please check backend.'
      };
    }
  }, []);

  // Update Profile & Saved Shipping Address
  const updateProfile = useCallback(async (profileData) => {
    if (!token) return { success: false, message: 'Please login first' };

    try {
      const res = await fetch(`${API_BASE_URL}/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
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

      setUser(data.user);
      if (data.user.role === 'customer') {
        localStorage.setItem('customerUser', JSON.stringify(data.user));
      } else {
        localStorage.setItem('adminUser', JSON.stringify(data.user));
      }
      localStorage.setItem('user', JSON.stringify(data.user));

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
  }, [token]);

  // Explicit sync of guest orders to current account
  const matchOrders = useCallback(async () => {
    if (!token) return { success: false, message: 'Please login first' };

    try {
      const res = await fetch(`${API_BASE_URL}/match-orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await res.json();
      return data;
    } catch (err) {
      console.error('Match orders error:', err);
      return { success: false, message: 'Network error matching orders' };
    }
  }, [token]);

  const isAuthenticated = Boolean(token && user);
  const isCustomer = user?.role === 'customer';
  const isAdmin = user?.role === 'admin' || user?.role === 'staff';

  const contextValue = useMemo(() => ({
    token,
    user,
    isAuthenticated,
    isCustomer,
    isAdmin,
    loading,
    login,
    register,
    updateProfile,
    matchOrders,
    logout
  }), [token, user, isAuthenticated, isCustomer, isAdmin, loading, login, register, updateProfile, matchOrders, logout]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

