import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { WishlistProvider } from './context/WishlistContext';
import { CartProvider } from './context/CartContext';
import { DialogProvider } from './context/DialogContext';
import { ToastProvider } from './context/ToastContext';
import CartDrawer from './components/CartDrawer';
import ProtectedRoute from './components/ProtectedRoute';
import Loader from './components/Loader';
import HomePage from './pages/HomePage';

const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));
const StoreProductListPage = lazy(() => import('./pages/StoreProductListPage'));
const WishlistPage = lazy(() => import('./pages/WishlistPage'));
const CartPage = lazy(() => import('./pages/CartPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const ProductListPage = lazy(() => import('./pages/ProductListPage'));
const ProductAddPage = lazy(() => import('./pages/ProductAddPage'));
const GenderCollectionPage = lazy(() => import('./pages/GenderCollectionPage'));
const AboutUsPage = lazy(() => import('./pages/AboutUsPage'));
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage'));
const BannerManagementPage = lazy(() => import('./pages/BannerManagementPage'));
const OfferManagementPage = lazy(() => import('./pages/OfferManagementPage'));
const StoreInfoManagementPage = lazy(() => import('./pages/StoreInfoManagementPage'));
const OrderTrackingPage = lazy(() => import('./pages/OrderTrackingPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const PaymentResultPage = lazy(() => import('./pages/PaymentResultPage'));
const MyOrdersPage = lazy(() => import('./pages/MyOrdersPage'));
const AdminOrdersPage = lazy(() => import('./pages/AdminOrdersPage'));
const CustomerAuthPage = lazy(() => import('./pages/CustomerAuthPage'));
const CustomerProfilePage = lazy(() => import('./pages/CustomerProfilePage'));

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <DialogProvider>
        <WishlistProvider>
          <CartProvider>
            <CartDrawer />
            <Suspense fallback={<Loader fullScreen />}>
              <Routes>
                {/* Public Storefront Routes */}
                <Route path="/" element={<HomePage />} />
                <Route path="/about" element={<AboutUsPage />} />
                <Route path="/products" element={<StoreProductListPage />} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/payment/result" element={<PaymentResultPage />} />
                <Route path="/track-order" element={<OrderTrackingPage />} />
                <Route path="/my-orders" element={<MyOrdersPage />} />
                <Route path="/orders" element={<MyOrdersPage />} />
                <Route path="/login" element={<CustomerAuthPage defaultMode="login" />} />
                <Route path="/register" element={<CustomerAuthPage defaultMode="register" />} />
                <Route path="/profile" element={<CustomerProfilePage />} />
                <Route path="/account" element={<CustomerProfilePage />} />
                <Route path="/gender" element={<GenderCollectionPage />} />
                <Route path="/gender/:genderType" element={<GenderCollectionPage />} />
                <Route path="/product/:id" element={<ProductDetailPage />} />

                {/* Admin Login Route */}
                <Route path="/admin/login" element={<AdminLoginPage />} />

                {/* Protected Admin Routes */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute>
                      <AdminDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/orders"
                  element={
                    <ProtectedRoute>
                      <AdminOrdersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/products"
                  element={
                    <ProtectedRoute>
                      <ProductListPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/products/add"
                  element={
                    <ProtectedRoute>
                      <ProductAddPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/products/edit/:id"
                  element={
                    <ProtectedRoute>
                      <ProductAddPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/banners"
                  element={
                    <ProtectedRoute>
                      <BannerManagementPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/offers"
                  element={
                    <ProtectedRoute>
                      <OfferManagementPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/sendparcel"
                  element={<Navigate to="/admin/settings" replace />}
                />
                <Route
                  path="/admin/settings"
                  element={
                    <ProtectedRoute>
                      <StoreInfoManagementPage />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </Suspense>
          </CartProvider>
        </WishlistProvider>
      </DialogProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
