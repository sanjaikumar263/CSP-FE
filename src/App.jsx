import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { WishlistProvider } from './context/WishlistContext';
import { CartProvider } from './context/CartContext';
import CartDrawer from './components/CartDrawer';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import ProductDetailPage from './pages/ProductDetailPage';
import StoreProductListPage from './pages/StoreProductListPage';
import WishlistPage from './pages/WishlistPage';
import CartPage from './pages/CartPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import ProductListPage from './pages/ProductListPage';
import ProductAddPage from './pages/ProductAddPage';
import GenderCollectionPage from './pages/GenderCollectionPage';
import AboutUsPage from './pages/AboutUsPage';
import AdminLoginPage from './pages/AdminLoginPage';
import BannerManagementPage from './pages/BannerManagementPage';
import OfferManagementPage from './pages/OfferManagementPage';
import StoreInfoManagementPage from './pages/StoreInfoManagementPage';
import SendParcelManagementPage from './pages/SendParcelManagementPage';
import OrderTrackingPage from './pages/OrderTrackingPage';
import CheckoutPage from './pages/CheckoutPage';
import MyOrdersPage from './pages/MyOrdersPage';
import AdminOrdersPage from './pages/AdminOrdersPage';
import CustomerAuthPage from './pages/CustomerAuthPage';
import CustomerProfilePage from './pages/CustomerProfilePage';

export default function App() {
  return (
    <AuthProvider>
      <WishlistProvider>
        <CartProvider>
          <CartDrawer />
          <Routes>
            {/* Public Storefront Routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutUsPage />} />
            <Route path="/products" element={<StoreProductListPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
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
          element={
            <ProtectedRoute>
              <SendParcelManagementPage />
            </ProtectedRoute>
          }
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
        </CartProvider>
      </WishlistProvider>
    </AuthProvider>
  );
}
