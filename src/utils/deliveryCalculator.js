export const FREE_DELIVERY_THRESHOLD = 150;

/**
 * Normalize a single product/cart item's delivery configuration.
 */
export function getItemDeliveryConfig(item = {}) {
  const deliveryType = String(item.deliveryType || 'free').trim().toLowerCase() === 'paid' ? 'paid' : 'free';
  const rawCharge = Number(item.deliveryCharge || 0);
  const deliveryCharge =
    deliveryType === 'paid' && Number.isFinite(rawCharge) && rawCharge > 0
      ? Number(rawCharge.toFixed(2))
      : 0;

  return {
    deliveryType: deliveryCharge > 0 ? 'paid' : 'free',
    deliveryCharge
  };
}

/**
 * Calculate cart / checkout delivery breakdown dynamically from cart items.
 * Rules:
 * - Free delivery threshold is RM 150 based strictly on product subtotal (before delivery).
 * - Deduplicates delivery charge by unique productId so increasing quantity or adding
 *   multiple color/size variants of the same product never duplicates its delivery charge.
 * - Free Delivery products contribute RM 0.
 * - When subtotal >= RM 150, final deliveryCharge is RM 0 and freeDeliveryDiscount equals baseDeliveryCharge.
 */
export function calculateCartDelivery(cartItems = []) {
  const safeItems = Array.isArray(cartItems) ? cartItems : [];

  const subtotal = Number(
    safeItems
      .reduce((sum, item) => {
        const unitPrice = Number(item.price || 0);
        const qty = Math.max(1, Number(item.quantity || 1));
        return sum + (Number.isFinite(unitPrice) ? unitPrice * qty : 0);
      }, 0)
      .toFixed(2)
  );

  // Deduplicate delivery charges per unique productId
  const uniqueProductsMap = new Map();
  for (const item of safeItems) {
    const key = String(item.productId || item._id || item.id || '').trim();
    if (!key) continue;

    const { deliveryType, deliveryCharge } = getItemDeliveryConfig(item);
    if (!uniqueProductsMap.has(key)) {
      uniqueProductsMap.set(key, {
        productId: key,
        productName: item.title || item.name || '',
        deliveryType,
        deliveryCharge
      });
    } else if (deliveryCharge > 0 && uniqueProductsMap.get(key).deliveryCharge === 0) {
      // If a duplicate entry has refreshed paid metadata, prefer it without double counting
      uniqueProductsMap.set(key, {
        productId: key,
        productName: item.title || item.name || '',
        deliveryType,
        deliveryCharge
      });
    }
  }

  const productCharges = Array.from(uniqueProductsMap.values());
  const baseDeliveryCharge = Number(
    productCharges.reduce((sum, p) => sum + p.deliveryCharge, 0).toFixed(2)
  );

  const isFreeDeliveryThresholdMet = subtotal >= FREE_DELIVERY_THRESHOLD;
  const freeDeliveryDiscount = isFreeDeliveryThresholdMet ? baseDeliveryCharge : 0;
  const deliveryCharge = isFreeDeliveryThresholdMet ? 0 : baseDeliveryCharge;
  const freeDeliveryRemaining = isFreeDeliveryThresholdMet
    ? 0
    : Number(Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal).toFixed(2));
  const freeDeliveryPercent = Math.min(100, Math.round((subtotal / FREE_DELIVERY_THRESHOLD) * 100));
  const grandTotal = Number((subtotal + deliveryCharge).toFixed(2));

  return {
    freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD,
    subtotal,
    baseDeliveryCharge,
    freeDeliveryDiscount: Number(freeDeliveryDiscount.toFixed(2)),
    deliveryCharge: Number(deliveryCharge.toFixed(2)),
    isFreeDeliveryThresholdMet,
    isFreeDelivery: deliveryCharge === 0,
    freeDeliveryRemaining,
    freeDeliveryPercent,
    grandTotal,
    productCharges
  };
}
