import { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { API_BASE_URL } from '../config';
import { calculateCartDelivery, getItemDeliveryConfig } from '../utils/deliveryCalculator';

const CartContext = createContext(null);

const LEGACY_STORAGE_KEY = 'csp_cart_items';
const STORAGE_KEY_PREFIX = 'csp_cart_items_';

function readCartFromStorage(storageKey) {
  if (!storageKey) return [];
  try {
    const saved = localStorage.getItem(storageKey);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Error loading cart from localStorage:', e);
    return [];
  }
}

export function CartProvider({ children }) {
  const { customerUser, isCustomerAuthenticated } = useAuth('customer');

  // Unique storage key per logged-in customer; null for guests or non-customer sessions
  const customerId = isCustomerAuthenticated
    ? String(customerUser?._id || customerUser?.id || customerUser?.email || '').trim()
    : '';
  const storageKey = customerId ? `${STORAGE_KEY_PREFIX}${customerId}` : null;

  const [cartState, setCartState] = useState(() => ({
    ownerKey: storageKey,
    items: readCartFromStorage(storageKey)
  }));

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [lastAddedItem, setLastAddedItem] = useState(null);

  // Remove any legacy shared guest cart key so items never bleed between users
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Reload isolated cart whenever the active customer session changes (login / logout / user switch)
  useEffect(() => {
    setCartState({
      ownerKey: storageKey,
      items: readCartFromStorage(storageKey)
    });
    setLastAddedItem(null);
    if (!storageKey) {
      setIsCartOpen(false);
    }
  }, [storageKey]);

  // Persist cart only when state is synchronized with the active logged-in customer's key
  useEffect(() => {
    if (!storageKey || cartState.ownerKey !== storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(cartState.items));
    } catch (e) {
      console.error('Error saving cart to localStorage:', e);
    }
  }, [cartState, storageKey]);

  // Sync cart across tabs for the SAME logged-in customer only
  useEffect(() => {
    if (!storageKey) return;
    const handleStorage = (e) => {
      if (e.storageArea === localStorage && e.key === storageKey) {
        setCartState({
          ownerKey: storageKey,
          items: readCartFromStorage(storageKey)
        });
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [storageKey]);

  // Expose active customer's cart items immediately (never leak previous user's items for even 1 render)
  const cart = storageKey && cartState.ownerKey === storageKey ? cartState.items : [];

  // Open & Close drawer helpers (only logged-in customers can open cart drawer)
  const openCart = () => {
    if (!isCustomerAuthenticated || !storageKey) return;
    setIsCartOpen(true);
  };
  const closeCart = () => setIsCartOpen(false);

  /**
   * Add a product variant to the logged-in customer's cart
   */
  const addToCart = (product, optionsOrColor = {}, optionalSize, optionalQty = 1, optionalImage, optionalColorCode, optionalSku) => {
    if (!isCustomerAuthenticated || !storageKey) return false;
    if (!product || product.inStock === false) return false;

    // Support both options object and positional arguments
    let selectedColor = '';
    let selectedSize = '';
    let quantity = 1;
    let image = '';
    let colorCode = '#0A305D';
    let sku = '';
    let stockQuantity = 99;

    if (typeof optionsOrColor === 'object' && optionsOrColor !== null && !Array.isArray(optionsOrColor)) {
      selectedColor = optionsOrColor.selectedColor || optionsOrColor.color || product.selectedColor || '';
      selectedSize = optionsOrColor.selectedSize || optionsOrColor.size || product.selectedSize || '';
      quantity = Math.max(1, parseInt(optionsOrColor.quantity, 10) || 1);
      image = optionsOrColor.image || product.image || (Array.isArray(product.images) && product.images[0]) || '';
      colorCode = optionsOrColor.colorCode || product.colorCode || '#0A305D';
      sku = optionsOrColor.sku || product.sku || '';
      stockQuantity = optionsOrColor.stockQuantity ?? product.stockQuantity ?? 99;
    } else {
      selectedColor = typeof optionsOrColor === 'string' ? optionsOrColor : '';
      selectedSize = typeof optionalSize === 'string' ? optionalSize : '';
      quantity = Math.max(1, parseInt(optionalQty, 10) || 1);
      image = optionalImage || product.image || (Array.isArray(product.images) && product.images[0]) || '';
      colorCode = optionalColorCode || product.colorCode || '#0A305D';
      sku = optionalSku || product.sku || '';
      stockQuantity = product.stockQuantity ?? 99;
    }

    if (stockQuantity <= 0) return false;
    quantity = Math.min(stockQuantity, quantity);

    const prodId = String(product.productId || product._id || product.id);
    const colorKey = selectedColor ? selectedColor.toLowerCase().replace(/\s+/g, '_') : 'default';
    const sizeKey = selectedSize ? selectedSize.toLowerCase().replace(/\s+/g, '_') : 'default';
    const compositeId = `${prodId}__c_${colorKey}__s_${sizeKey}`;

    // Calculate effective price with support for variant/size specific pricing
    const optPrice = typeof optionsOrColor === 'object' && optionsOrColor ? optionsOrColor.price : null;
    const optSalePrice = typeof optionsOrColor === 'object' && optionsOrColor ? optionsOrColor.salePrice : null;

    let effectivePrice = 0;
    if (optSalePrice !== undefined && optSalePrice !== null && optSalePrice !== '') {
      effectivePrice = typeof optSalePrice === 'number' ? optSalePrice : parseFloat(String(optSalePrice).replace(/[^0-9.]/g, '')) || 0;
    } else if (optPrice !== undefined && optPrice !== null && optPrice !== '') {
      effectivePrice = typeof optPrice === 'number' ? optPrice : parseFloat(String(optPrice).replace(/[^0-9.]/g, '')) || 0;
    } else if (product.salePrice !== undefined && product.salePrice !== null && product.salePrice !== '') {
      effectivePrice = typeof product.salePrice === 'number' ? product.salePrice : parseFloat(String(product.salePrice).replace(/[^0-9.]/g, '')) || 0;
    } else if (product.price !== undefined && product.price !== null) {
      effectivePrice = typeof product.price === 'number' ? product.price : parseFloat(String(product.price).replace(/[^0-9.]/g, '')) || 0;
    }

    let originalPrice = null;
    const regPrice = (optPrice !== undefined && optPrice !== null && optPrice !== '')
      ? (typeof optPrice === 'number' ? optPrice : parseFloat(String(optPrice).replace(/[^0-9.]/g, '')) || null)
      : (typeof product.price === 'number' ? product.price : parseFloat(String(product.price).replace(/[^0-9.]/g, '')) || null);

    if (product.originalPrice !== undefined && product.originalPrice !== null) {
      originalPrice = typeof product.originalPrice === 'number' ? product.originalPrice : parseFloat(String(product.originalPrice).replace(/[^0-9.]/g, '')) || null;
    } else if (regPrice && regPrice > effectivePrice) {
      originalPrice = regPrice;
    }

    const deliveryCfg = getItemDeliveryConfig(product);

    const newItem = {
      id: compositeId,
      productId: prodId,
      title: product.title || product.name || 'Exquisite Silk Product',
      name: product.name || product.title || 'Exquisite Silk Product',
      price: effectivePrice,
      originalPrice: originalPrice,
      currency: product.currency || 'MYR',
      selectedColor: selectedColor,
      colorCode: colorCode,
      selectedSize: selectedSize,
      image: image,
      sku: sku,
      stockQuantity: stockQuantity,
      category: product.category || '',
      deliveryType: deliveryCfg.deliveryType,
      deliveryCharge: deliveryCfg.deliveryCharge,
      quantity: quantity
    };

    setCartState(prevState => {
      const prevCart = prevState.ownerKey === storageKey ? prevState.items : [];
      const existingIndex = prevCart.findIndex(item => item.id === compositeId);
      if (existingIndex > -1) {
        const updated = [...prevCart];
        const currentQty = updated[existingIndex].quantity || 1;
        const newTotalQty = Math.min(stockQuantity, currentQty + quantity);
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: newTotalQty,
          image: image || updated[existingIndex].image,
          stockQuantity: stockQuantity,
          deliveryType: deliveryCfg.deliveryType,
          deliveryCharge: deliveryCfg.deliveryCharge
        };
        return { ownerKey: storageKey, items: updated };
      }
      return { ownerKey: storageKey, items: [newItem, ...prevCart] };
    });

    setLastAddedItem(newItem);
    setIsCartOpen(true);
    return true;
  };

  /**
   * Update quantity of an item in cart
   */
  const updateQuantity = (itemId, newQty) => {
    if (!isCustomerAuthenticated || !storageKey) return;
    const qty = parseInt(newQty, 10);
    if (isNaN(qty) || qty <= 0) {
      removeFromCart(itemId);
      return;
    }

    setCartState(prevState => {
      const prevCart = prevState.ownerKey === storageKey ? prevState.items : [];
      return {
        ownerKey: storageKey,
        items: prevCart.map(item => {
          if (item.id === itemId) {
            const maxStock = item.stockQuantity || 99;
            return {
              ...item,
              quantity: Math.min(maxStock, Math.max(1, qty))
            };
          }
          return item;
        })
      };
    });
  };

  /**
   * Remove item from cart
   */
  const removeFromCart = (itemId) => {
    if (!isCustomerAuthenticated || !storageKey) return;
    setCartState(prevState => {
      const prevCart = prevState.ownerKey === storageKey ? prevState.items : [];
      return {
        ownerKey: storageKey,
        items: prevCart.filter(item => item.id !== itemId)
      };
    });
  };

  /**
   * Clear all items in cart
   */
  const clearCart = () => {
    if (!storageKey) {
      setCartState({ ownerKey: null, items: [] });
      return;
    }
    setCartState({ ownerKey: storageKey, items: [] });
  };

  // Refresh latest product delivery configurations from backend for items in cart
  const uniqueCartProductIdsKey = useMemo(() => {
    const ids = Array.from(new Set(cart.map(item => String(item.productId || '')).filter(Boolean))).sort();
    return ids.join(',');
  }, [cart]);

  useEffect(() => {
    if (!storageKey || !uniqueCartProductIdsKey) return;
    let cancelled = false;

    const syncDeliveryConfigs = async () => {
      const ids = uniqueCartProductIdsKey.split(',').filter(Boolean);
      const updatesByProductId = new Map();

      await Promise.all(
        ids.map(async (prodId) => {
          try {
            const res = await fetch(`${API_BASE_URL}/products/${prodId}`);
            if (!res.ok) return;
            const json = await res.json();
            const prod = json?.data;
            if (prod) {
              updatesByProductId.set(prodId, getItemDeliveryConfig(prod));
            }
          } catch {
            // Keep existing cart delivery settings if offline
          }
        })
      );

      if (cancelled || updatesByProductId.size === 0) return;

      setCartState(prevState => {
        if (prevState.ownerKey !== storageKey) return prevState;
        let changed = false;
        const nextItems = prevState.items.map(item => {
          const fresh = updatesByProductId.get(String(item.productId || ''));
          if (!fresh) return item;
          if (item.deliveryType !== fresh.deliveryType || Number(item.deliveryCharge || 0) !== fresh.deliveryCharge) {
            changed = true;
            return {
              ...item,
              deliveryType: fresh.deliveryType,
              deliveryCharge: fresh.deliveryCharge
            };
          }
          return item;
        });
        return changed ? { ownerKey: storageKey, items: nextItems } : prevState;
      });
    };

    syncDeliveryConfigs();
    return () => {
      cancelled = true;
    };
  }, [storageKey, uniqueCartProductIdsKey]);

  // Cart total count (sum of all quantities)
  const cartCount = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);

  // Dynamic delivery breakdown & totals
  const deliverySummary = useMemo(() => calculateCartDelivery(cart), [cart]);
  const cartSubtotal = deliverySummary.subtotal;

  return (
    <CartContext.Provider
      value={{
        cart,
        cartCount,
        cartSubtotal,
        deliverySummary,
        isCartOpen: Boolean(isCustomerAuthenticated && isCartOpen),
        setIsCartOpen,
        openCart,
        closeCart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        lastAddedItem
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
