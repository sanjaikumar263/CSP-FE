import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import Loader from '../components/Loader';
import SafeImage from '../components/SafeImage';
import placeholderSvg from '../assets/placeholder.svg';
import { API_BASE_URL } from '../config';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import SizeChartModal from '../components/SizeChartModal';
import ShippingCalculatorModal from '../components/ShippingCalculatorModal';
import { getEffectiveSizeChart, inchToCm } from '../data/sizeChartPresets';
import { getProductPriceInfo } from '../utils/priceUtils';
import './ProductDetailPage.css';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [shareFeedback, setShareFeedback] = useState('');
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { addToCart, openCart } = useCart();
  const { isAuthenticated } = useAuth('customer');
  const [apiProduct, setApiProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSizeChartOpen, setIsSizeChartOpen] = useState(false);
  const [isInlineChartOpen, setIsInlineChartOpen] = useState(false);
  const [containedSizeUnit, setContainedSizeUnit] = useState('inch');
  const [isShippingCalcOpen, setIsShippingCalcOpen] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [isMainHovered, setIsMainHovered] = useState(false);
  const [mainHoverPos, setMainHoverPos] = useState({ x: 50, y: 50 });
  const [isModalHovered, setIsModalHovered] = useState(false);
  const [modalHoverPos, setModalHoverPos] = useState({ x: 50, y: 50 });
  const [modalZoomLevel, setModalZoomLevel] = useState(2.5);
  const [isZoomLocked, setIsZoomLocked] = useState(false);

  const handleMainMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setMainHoverPos({ x, y });
  };

  const handleModalMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setModalHoverPos({ x, y });
  };
  const [cartFeedback, setCartFeedback] = useState(false);

  // Scroll to top on load or ID change and fetch product & related products from backend
  useEffect(() => {
    window.scrollTo(0, 0);
    setSelectedImage(0);

    const fetchProductData = async () => {
      try {
        setLoading(true);
        if (id) {
          const res = await fetch(`${API_BASE_URL}/products/${id}`);
          const data = await res.json();
          if (res.ok && data.success && data.data) {
            const prodData = data.data;
            setApiProduct(prodData);

            // Initialize default selected color
            if (Array.isArray(prodData.colors) && prodData.colors.length > 0) {
              const firstC = typeof prodData.colors[0] === 'string' ? prodData.colors[0] : prodData.colors[0].name;
              setSelectedColor(firstC || '');
            } else if (prodData.color) {
              setSelectedColor(prodData.color);
            } else {
              setSelectedColor('');
            }

            // Initialize default selected size
            if (Array.isArray(prodData.sizes) && prodData.sizes.length > 0) {
              setSelectedSize(prodData.sizes[0] || '');
            } else if (Array.isArray(prodData.variants) && prodData.variants.length > 0) {
              setSelectedSize(prodData.variants[0]?.size || '');
            } else {
              setSelectedSize('');
            }

            // Fetch related products from backend
            try {
              const relRes = await fetch(`${API_BASE_URL}/products`);
              const relData = await relRes.json();
              if (relRes.ok && relData.success && Array.isArray(relData.data)) {
                // Exclude current product
                const currentIdStr = String(prodData._id || prodData.id || id);
                let otherProducts = relData.data.filter(
                  p => String(p._id || p.id) !== currentIdStr
                );

                // If same category exists, prioritize same category products
                if (prodData.category) {
                  const sameCat = otherProducts.filter(p => p.category === prodData.category);
                  const diffCat = otherProducts.filter(p => p.category !== prodData.category);
                  otherProducts = [...sameCat, ...diffCat];
                }

                setRelatedProducts(otherProducts.slice(0, 4));
              } else {
                setRelatedProducts([]);
              }
            } catch (rErr) {
              console.warn('Error fetching related products:', rErr);
              setRelatedProducts([]);
            }
          } else {
            setApiProduct(null);
            setRelatedProducts([]);
          }
        }
      } catch (err) {
        console.warn('Error fetching product detail from backend:', err);
        setApiProduct(null);
        setRelatedProducts([]);
      } finally {
        setLoading(false);
      }
    };

    fetchProductData();
  }, [id]);

  // Handle escape key and arrow navigation when zoom modal is active
  useEffect(() => {
    if (!isZoomOpen) {
      setZoomScale(1);
      setIsModalHovered(false);
      setIsZoomLocked(false);
      setModalHoverPos({ x: 50, y: 50 });
      return;
    }

    const imagesCount = (apiProduct?.images && apiProduct.images.length > 0)
      ? apiProduct.images.length
      : 1;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsZoomOpen(false);
      } else if (e.key === 'ArrowRight' && imagesCount > 1) {
        setSelectedImage((prev) => (prev + 1) % imagesCount);
        setZoomScale(1);
      } else if (e.key === 'ArrowLeft' && imagesCount > 1) {
        setSelectedImage((prev) => (prev - 1 + imagesCount) % imagesCount);
        setZoomScale(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isZoomOpen, apiProduct?.images?.length]);

  if (loading) {
    return (
      <div className="product-detail-container">
        <Header />
        <div className="container-inner" style={{ padding: '60px 0', textAlign: 'center' }}>
          <Loader message="Loading Product Details..." />
        </div>
        <Footer />
      </div>
    );
  }

  if (!apiProduct) {
    return (
      <div className="product-detail-container">
        <Header />
        <div className="container-inner" style={{ padding: '80px 20px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🛍️</div>
          <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#1E293B', marginBottom: '8px' }}>Product Not Found</h2>
          <p style={{ color: '#64748B', marginBottom: '24px' }}>The product you are looking for does not exist or has been removed.</p>
          <Link to="/" style={{ display: 'inline-block', background: '#0a305d', color: '#fff', padding: '10px 24px', borderRadius: '6px', textDecoration: 'none', fontWeight: 600 }}>
            Back to Home
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  const rawImages = (apiProduct.images && apiProduct.images.length > 0)
    ? apiProduct.images
    : (apiProduct.image ? [apiProduct.image] : [placeholderSvg]);

  // Color, Size, and Variant Calculations
  const colorsList = Array.isArray(apiProduct.colors) && apiProduct.colors.length > 0
    ? apiProduct.colors.map(c => typeof c === 'string' ? { name: c, code: '#0A305D' } : { name: c.name, code: c.code || '#0A305D' })
    : (apiProduct.color ? [{ name: apiProduct.color, code: '#0A305D' }] : []);

  const variantsList = Array.isArray(apiProduct.variants) ? apiProduct.variants : [];

  const sizesList = Array.isArray(apiProduct.sizes) && apiProduct.sizes.length > 0
    ? apiProduct.sizes
    : (variantsList.length > 0
      ? [...new Set(variantsList.map(v => v.size).filter(Boolean))]
      : []);

  const activeColor = selectedColor || (colorsList[0]?.name || '');
  const activeSize = selectedSize || (sizesList[0] || '');

  // Calculate dynamic color-based gallery photos without calling hooks after early returns
  let activeColorImages = rawImages;
  if (activeColor) {
    if (Array.isArray(apiProduct.colorImages) && apiProduct.colorImages.length > 0) {
      const match = apiProduct.colorImages.find(
        ci => ci.color && ci.color.toLowerCase() === activeColor.toLowerCase()
      );
      if (match && Array.isArray(match.images) && match.images.length > 0) {
        activeColorImages = match.images;
      }
    } else if (Array.isArray(apiProduct.variants) && apiProduct.variants.length > 0) {
      const variantWithImg = apiProduct.variants.find(
        v => v.color && v.color.toLowerCase() === activeColor.toLowerCase() && v.image
      );
      if (variantWithImg && variantWithImg.image) {
        activeColorImages = [variantWithImg.image, ...rawImages.filter(img => img !== variantWithImg.image)];
      }
    }
  }

  const product = {
    id: apiProduct._id || apiProduct.id || id,
    title: apiProduct.name || apiProduct.title || 'Product Details',
    category: Array.isArray(apiProduct.categories) && apiProduct.categories.length > 0
      ? apiProduct.categories.join(', ')
      : (apiProduct.category || ''),
    gender: apiProduct.gender || '',
    price: apiProduct.price ? (typeof apiProduct.price === 'number' ? apiProduct.price : parseFloat(String(apiProduct.price).replace(/[^0-9.]/g, '')) || 0) : 0.00,
    salePrice: (apiProduct.salePrice !== undefined && apiProduct.salePrice !== null && apiProduct.salePrice !== '')
      ? (typeof apiProduct.salePrice === 'number' ? apiProduct.salePrice : parseFloat(String(apiProduct.salePrice).replace(/[^0-9.]/g, '')) || null)
      : null,
    sku: apiProduct.sku || '',
    stockQuantity: apiProduct.stockQuantity ?? (apiProduct.inStock ? 10 : 0),
    inStock: apiProduct.inStock ?? ((apiProduct.stockQuantity ?? 1) > 0),
    images: activeColorImages,
    allImages: rawImages,
    description: apiProduct.description || '',
    fabric: apiProduct.fabric || '',
    color: apiProduct.color || '',
    work: apiProduct.work || '',
    occasion: apiProduct.occasion || '',
    tags: apiProduct.tags || [],
    sizes: sizesList,
    sizeChart: apiProduct.sizeChart || null
  };

  const effectiveSizeChart = getEffectiveSizeChart(product);

  const handleShare = async () => {
    const shareTitle = product.title || 'Product';
    const shareText = `Check out ${shareTitle} at Chennai Silk Palace!`;
    const shareUrl = window.location.href;

    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
        console.warn('Navigator share error, falling back to copy:', err);
      }
    }

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = shareUrl;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      setShareFeedback('Link copied to clipboard!');
      setTimeout(() => setShareFeedback(''), 3000);
    } catch (copyErr) {
      console.warn('Failed to copy link:', copyErr);
      setShareFeedback('Failed to copy link');
      setTimeout(() => setShareFeedback(''), 3000);
    }
  };

  // Find exact matching variant combination
  const currentVariant = variantsList.find(v => {
    const matchC = !activeColor || !v.color || v.color.toLowerCase() === activeColor.toLowerCase();
    const matchS = !activeSize || !v.size || v.size.toLowerCase() === activeSize.toLowerCase();
    return matchC && matchS;
  });

  // Check sizePrices for custom size pricing
  const sizePriceMatch = Array.isArray(apiProduct.sizePrices)
    ? apiProduct.sizePrices.find(sp => sp.size && sp.size.toLowerCase() === activeSize?.toLowerCase())
    : null;

  const currentPrice = (currentVariant?.price !== undefined && currentVariant?.price !== null && currentVariant?.price !== '')
    ? (typeof currentVariant.price === 'number' ? currentVariant.price : parseFloat(String(currentVariant.price).replace(/[^0-9.]/g, '')) || product.price)
    : (sizePriceMatch?.price !== undefined && sizePriceMatch?.price !== null && sizePriceMatch?.price !== ''
      ? (typeof sizePriceMatch.price === 'number' ? sizePriceMatch.price : parseFloat(String(sizePriceMatch.price).replace(/[^0-9.]/g, '')) || product.price)
      : product.price);

  const currentSalePrice = (currentVariant?.salePrice !== undefined && currentVariant?.salePrice !== null && currentVariant?.salePrice !== '')
    ? (typeof currentVariant.salePrice === 'number' ? currentVariant.salePrice : parseFloat(String(currentVariant.salePrice).replace(/[^0-9.]/g, '')) || null)
    : (sizePriceMatch?.salePrice !== undefined && sizePriceMatch?.salePrice !== null && sizePriceMatch?.salePrice !== ''
      ? (typeof sizePriceMatch.salePrice === 'number' ? sizePriceMatch.salePrice : parseFloat(String(sizePriceMatch.salePrice).replace(/[^0-9.]/g, '')) || null)
      : product.salePrice);

  const variantStock = currentVariant
    ? (parseInt(currentVariant.stockQuantity, 10) || 0)
    : (variantsList.length === 0 ? product.stockQuantity : 0);

  const isVariantInStock = variantStock > 0;

  const getSizePriceDiff = (sizeStr) => {
    const sp = Array.isArray(apiProduct.sizePrices)
      ? apiProduct.sizePrices.find(s => s.size && s.size.toLowerCase() === sizeStr.toLowerCase())
      : null;
    const vMatch = variantsList.find(v => {
      const matchC = !activeColor || !v.color || v.color.toLowerCase() === activeColor.toLowerCase();
      const matchS = v.size && v.size.toLowerCase() === sizeStr.toLowerCase();
      return matchC && matchS;
    });

    const sPrice = (vMatch?.price !== undefined && vMatch?.price !== null && vMatch?.price !== '')
      ? (typeof vMatch.price === 'number' ? vMatch.price : parseFloat(String(vMatch.price).replace(/[^0-9.]/g, '')) || product.price)
      : (sp?.price !== undefined && sp?.price !== null && sp?.price !== ''
        ? (typeof sp.price === 'number' ? sp.price : parseFloat(String(sp.price).replace(/[^0-9.]/g, '')) || product.price)
        : product.price);

    const diff = sPrice - product.price;
    return {
      price: sPrice,
      diff: diff,
      hasDiff: Math.abs(diff) > 0.01
    };
  };

  const getSizeStockForColor = (sizeStr) => {
    if (variantsList.length === 0) return product.stockQuantity;
    const match = variantsList.find(v => {
      const matchC = !activeColor || !v.color || v.color.toLowerCase() === activeColor.toLowerCase();
      const matchS = v.size && v.size.toLowerCase() === sizeStr.toLowerCase();
      return matchC && matchS;
    });
    return match ? (parseInt(match.stockQuantity, 10) || 0) : 0;
  };

  const getColorStock = (colorName) => {
    if (variantsList.length === 0) return product.stockQuantity;
    const matches = variantsList.filter(v => v.color && v.color.toLowerCase() === colorName.toLowerCase());
    if (matches.length === 0) return product.stockQuantity;
    return matches.reduce((sum, v) => sum + (parseInt(v.stockQuantity, 10) || 0), 0);
  };

  const activeColorObj = colorsList.find(c => c.name.toLowerCase() === activeColor.toLowerCase());
  const activeSelectedImage = activeColorImages[selectedImage] || activeColorImages[0] || (product.images && product.images[0]) || '';
  const isCurrentVariantWishlisted = isWishlisted(product.id, activeColor, activeSize);

  const handleToggleWishlist = () => {
    toggleWishlist(product, {
      selectedColor: activeColor,
      selectedSize: activeSize,
      colorCode: activeColorObj?.code || '#0A305D',
      image: activeSelectedImage,
      sku: currentVariant?.sku || product.sku,
      stockQuantity: variantStock,
      price: currentPrice,
      salePrice: currentSalePrice
    });
  };

  const handleAddToCart = () => {
    if (!isAuthenticated || !isVariantInStock) return;
    addToCart(product, {
      selectedColor: activeColor,
      selectedSize: activeSize,
      colorCode: activeColorObj?.code || '#0A305D',
      image: activeSelectedImage,
      sku: currentVariant?.sku || product.sku,
      quantity: quantity,
      stockQuantity: variantStock,
      price: currentPrice,
      salePrice: currentSalePrice
    });
    setCartFeedback(true);
    setTimeout(() => setCartFeedback(false), 2500);
  };

  const handleBuyNow = () => {
    if (!isVariantInStock) return;
    addToCart(product, {
      selectedColor: activeColor,
      selectedSize: activeSize,
      colorCode: activeColorObj?.code || '#0A305D',
      image: activeSelectedImage,
      sku: currentVariant?.sku || product.sku,
      quantity: quantity,
      stockQuantity: variantStock,
      price: currentPrice,
      salePrice: currentSalePrice
    });
    if (!isAuthenticated) {
      navigate('/register', {
        state: {
          from: { pathname: '/checkout' },
          reason: 'signup_required',
          message: 'Please create an account or sign in to complete your order.'
        }
      });
    } else {
      navigate('/checkout');
    }
  };

  return (
    <div className="product-detail-container">
      {/* Common Header */}
      <Header />

      {/* Breadcrumbs */}
      <div className="container-inner">
        <div className="pd-breadcrumb">
          <Link to="/">Home</Link>
          <span className="sep">›</span>
          {product.category && (
            <>
              <Link to={`/products?category=${encodeURIComponent(product.category)}`}>{product.category}</Link>
              <span className="sep">›</span>
            </>
          )}
          <span className="current">{product.title}</span>
        </div>

        {/* Main Product Grid */}
        <div className="pd-main-grid">
          {/* Gallery Side */}
          <div className="pd-gallery-section">
            {product.images.length > 1 && (
              <div className="pd-thumb-column">
                {product.images.map((img, idx) => (
                  <div
                    key={idx}
                    className={`pd-thumb-box ${selectedImage === idx ? 'active' : ''}`}
                    onClick={() => setSelectedImage(idx)}
                  >
                    <SafeImage src={img} alt={`Thumbnail ${idx + 1}`} />
                  </div>
                ))}
              </div>
            )}

            <div
              className={`pd-main-image-wrapper ${isMainHovered ? 'is-hover-zoomed' : ''}`}
              onClick={() => setIsZoomOpen(true)}
              onMouseEnter={() => setIsMainHovered(true)}
              onMouseLeave={() => {
                setIsMainHovered(false);
                setMainHoverPos({ x: 50, y: 50 });
              }}
              onMouseMove={handleMainMouseMove}
              title="Hover to zoom • Click for full screen"
            >
              <SafeImage
                src={product.images?.[selectedImage] || product.images?.[0] || placeholderSvg}
                alt={product.title}
                className="pd-main-image"
                style={{
                  transformOrigin: `${mainHoverPos.x}% ${mainHoverPos.y}%`,
                  transform: isMainHovered ? 'scale(2.2)' : 'scale(1)',
                  cursor: isMainHovered ? 'crosshair' : 'zoom-in'
                }}
              />
              {!isMainHovered && (
                <div className="pd-main-hover-hint">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    <line x1="11" y1="8" x2="11" y2="14"></line>
                    <line x1="8" y1="11" x2="14" y2="11"></line>
                  </svg>
                  <span>Hover to Zoom</span>
                </div>
              )}
              {/* Floating Wishlist Button on Top-Right of Main Product Image */}
              <button
                type="button"
                className={`pd-floating-wishlist-btn ${isCurrentVariantWishlisted ? 'active' : ''}`}
                aria-label={isCurrentVariantWishlisted ? "Remove from Wishlist" : "Add to Wishlist"}
                title={isCurrentVariantWishlisted ? "In Wishlist" : "Add to Wishlist"}
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleWishlist();
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill={isCurrentVariantWishlisted ? "#b91c1c" : "none"} stroke={isCurrentVariantWishlisted ? "#b91c1c" : "#1e293b"} strokeWidth="2">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              </button>

              <button
                type="button"
                className="pd-zoom-btn"
                aria-label="Zoom Image"
                title="Click to zoom image"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsZoomOpen(true);
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="7" />
                  <line x1="21" y1="21" x2="16.5" y2="16.5" />
                  <line x1="11" y1="8" x2="11" y2="14" />
                  <line x1="8" y1="11" x2="14" y2="11" />
                </svg>
              </button>
            </div>
          </div>

          {/* Info Side */}
          <div className="pd-info-section">
            {/* Category Badges / Tags & Top Wishlist Button */}
            <div className="pd-badge-row">
              <div className="pd-badge-tags-group">
                {(product.tags.length > 0 ? product.tags : (product.category ? [product.category] : ['New Collection'])).map((tag, i) => (
                  <span key={i} className="pd-tag-pill">{tag}</span>
                ))}
              </div>

              {/* Wishlist Button on Top of Product Info */}
              <button
                type="button"
                className={`pd-top-wishlist-btn ${isCurrentVariantWishlisted ? 'active' : ''}`}
                onClick={handleToggleWishlist}
                title={isCurrentVariantWishlisted ? "Saved in Wishlist" : "Save to Wishlist"}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill={isCurrentVariantWishlisted ? "#b91c1c" : "none"} stroke={isCurrentVariantWishlisted ? "#b91c1c" : "currentColor"} strokeWidth="2">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
                <span>{isCurrentVariantWishlisted ? 'Wishlisted' : 'Wishlist'}</span>
              </button>
            </div>

            {/* Product Title */}
            {product.sku && <div className="pd-sku-header">SKU: {currentVariant?.sku || product.sku}</div>}
            <h1 className="pd-title">{product.title}</h1>

            {/* Price */}
            <div className="pd-price-box">
              <div className="pd-price-amount">
                {currentSalePrice && currentSalePrice > 0 ? (
                  <>
                    <span className="pd-sale-price">MYR {currentSalePrice.toFixed(2)}</span>
                    <span className="pd-regular-strike">MYR {currentPrice.toFixed(2)}</span>
                    {currentPrice > currentSalePrice && (
                      <span className="pd-discount-badge">
                        {Math.round(((currentPrice - currentSalePrice) / currentPrice) * 100)}% OFF
                      </span>
                    )}
                  </>
                ) : (
                  <span className="pd-normal-price">MYR {currentPrice.toFixed(2)}</span>
                )}
              </div>
              <div className="pd-tax-note">Tax included. <Link to="/about" className="tax-shipping-link">Shipping</Link> calculated at checkout.</div>
            </div>

            {/* Wishlist & Share Inline Row */}
            <div className="pd-wishlist-inline-row">
              <button
                type="button"
                className={`pd-kalyan-wishlist-btn ${isCurrentVariantWishlisted ? 'active' : ''}`}
                onClick={handleToggleWishlist}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill={isCurrentVariantWishlisted ? '#dc2626' : 'none'} stroke={isCurrentVariantWishlisted ? '#dc2626' : '#dc2626'} strokeWidth="1.8">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
                <span>{isCurrentVariantWishlisted ? 'Added to wishlist' : 'Add to wishlist'}</span>
              </button>

              <button
                type="button"
                className={`pd-kalyan-share-btn ${shareFeedback ? 'copied' : ''}`}
                onClick={handleShare}
                title="Share this product"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="18" cy="5" r="3"></circle>
                  <circle cx="6" cy="12" r="3"></circle>
                  <circle cx="18" cy="19" r="3"></circle>
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
                </svg>
                <span>{shareFeedback ? 'Copied Link' : 'Share'}</span>
              </button>
            </div>

            {/* ========================================================
                COLOR SELECTION SECTION
                ======================================================== */}
            {colorsList.length > 0 && (
              <div className="pd-variant-picker-section">
                <div className="pd-variant-label-row">
                  <span className="pd-variant-title">
                    Color: <strong className="pd-variant-value">{activeColor}</strong>
                  </span>
                  {activeColor && getColorStock(activeColor) <= 0 && (
                    <span className="pd-variant-out-badge">Out of Stock in this color</span>
                  )}
                </div>
                <div className="pd-color-swatches-list" role="radiogroup" aria-label="Select Color">
                  {colorsList.map(c => {
                    const isSelected = activeColor.toLowerCase() === c.name.toLowerCase();
                    const colorStock = getColorStock(c.name);
                    const isColorOut = colorStock <= 0;
                    return (
                      <button
                        key={c.name}
                        type="button"
                        className={`pd-color-swatch-btn ${isSelected ? 'active' : ''} ${isColorOut ? 'out-of-stock' : ''}`}
                        onClick={() => {
                          setSelectedColor(c.name);
                          setSelectedImage(0);
                        }}
                        title={`${c.name} ${isColorOut ? '(Out of Stock)' : `(${colorStock} in stock)`}`}
                      >
                        <span
                          className="pd-swatch-color-circle"
                          style={{ backgroundColor: c.code || '#0A305D' }}
                        />
                        <span className="pd-swatch-name">{c.name}</span>
                        {isSelected && <span className="pd-swatch-check">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ========================================================
                SIZE SELECTION SECTION
                ======================================================== */}
            {sizesList.length > 0 ? (
              <div className="pd-variant-picker-section">
                <div className="pd-variant-label-row">
                  <span className="pd-variant-title">
                    Size: <strong className="pd-variant-value">{activeSize}</strong>
                  </span>
                  <div className="pd-size-header-right">
                    {activeSize && getSizeStockForColor(activeSize) <= 0 && (
                      <span className="pd-variant-out-badge">Out of Stock for {activeColor}</span>
                    )}
                    <button
                      type="button"
                      className={`pd-size-chart-trigger-btn ${isInlineChartOpen ? 'active' : ''}`}
                      onClick={() => setIsInlineChartOpen(prev => !prev)}
                      title="Toggle Contained Size Guide & Measurements"
                      aria-expanded={isInlineChartOpen}
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21.3 8.7 8.7 21.3c-1 1-2.5 1-3.4 0l-2.6-2.6c-1-1-1-2.5 0-3.4L15.3 2.7c1-1 2.5-1 3.4 0l2.6 2.6c1 1 1 2.5 0 3.4Z"/>
                        <path d="m14.5 3.5 2 2"/>
                        <path d="m11.5 6.5 2 2"/>
                        <path d="m8.5 9.5 2 2"/>
                        <path d="m5.5 12.5 2 2"/>
                      </svg>
                      <span>{isInlineChartOpen ? 'Hide Size Guide ▲' : 'Size Guide ▼'}</span>
                    </button>
                  </div>
                </div>
                <div className="pd-size-pills-list" role="radiogroup" aria-label="Select Size">
                  {sizesList.map(s => {
                    const isSelected = activeSize.toLowerCase() === s.toLowerCase();
                    const sizeStock = getSizeStockForColor(s);
                    const isSizeOut = sizeStock <= 0;
                    const priceInfo = getSizePriceDiff(s);

                    return (
                      <button
                        key={s}
                        type="button"
                        className={`pd-size-pill-btn ${isSelected ? 'active' : ''} ${isSizeOut ? 'out-of-stock' : ''}`}
                        onClick={() => setSelectedSize(s)}
                        title={`${s} ${isSizeOut ? '(Sold out in this combination)' : `(${sizeStock} available)`}`}
                      >
                        
                        <span className="pd-size-text">{s}</span>
                        {priceInfo.hasDiff && (
                          <span className="pd-size-diff-tag">
                            {priceInfo.diff > 0 ? `+MYR ${priceInfo.diff.toFixed(0)}` : `-MYR ${Math.abs(priceInfo.diff).toFixed(0)}`}
                          </span>
                        )}
                        {isSizeOut && (
                          <span className="pd-size-soldout-label">Sold Out</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="pd-freesize-chart-row">
                <button
                  type="button"
                  className={`pd-size-chart-trigger-btn inline-btn ${isInlineChartOpen ? 'active' : ''}`}
                  onClick={() => setIsInlineChartOpen(prev => !prev)}
                  title="Toggle Contained Size Guide & Measurements"
                  aria-expanded={isInlineChartOpen}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21.3 8.7 8.7 21.3c-1 1-2.5 1-3.4 0l-2.6-2.6c-1-1-1-2.5 0-3.4L15.3 2.7c1-1 2.5-1 3.4 0l2.6 2.6c1 1 1 2.5 0 3.4Z"/>
                    <path d="m14.5 3.5 2 2"/>
                    <path d="m11.5 6.5 2 2"/>
                    <path d="m8.5 9.5 2 2"/>
                    <path d="m5.5 12.5 2 2"/>
                  </svg>
                  <span>{isInlineChartOpen ? 'Hide Size Guide ▲' : '📏 View Size Chart & Body Measurements'}</span>
                </button>
              </div>
            )}

            {/* Contained Inline Size Chart Drawer right inside Buy Box (available for all products) */}
            {isInlineChartOpen && effectiveSizeChart && Array.isArray(effectiveSizeChart.sections) && effectiveSizeChart.sections.length > 0 && (
              <div className="pd-inline-chart-box" id="pd-inline-contained-chart">
                <div className="pd-inline-chart-header">
                  <div className="pd-inline-chart-title-area">
                    <span className="pd-inline-badge">SIZE GUIDE</span>
                    <h4 className="pd-inline-title">{effectiveSizeChart.title || 'Body Measurements'}</h4>
                  </div>

                  <div className="pd-inline-actions">
                    {/* Unit Switcher */}
                    <div className="pd-inline-unit-toggle">
                      <button
                        type="button"
                        className={`pd-inline-unit-btn ${containedSizeUnit === 'inch' ? 'active' : ''}`}
                        onClick={() => setContainedSizeUnit('inch')}
                      >
                        in
                      </button>
                      <button
                        type="button"
                        className={`pd-inline-unit-btn ${containedSizeUnit === 'cm' ? 'active' : ''}`}
                        onClick={() => setContainedSizeUnit('cm')}
                      >
                        cm
                      </button>
                    </div>

                    {/* Modal expand */}
                    <button
                      type="button"
                      className="pd-inline-expand-btn"
                      onClick={() => setIsSizeChartOpen(true)}
                      title="Open Fullscreen Dialog"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="15 3 21 3 21 9"></polyline>
                        <polyline points="9 21 3 21 3 15"></polyline>
                        <line x1="21" y1="3" x2="14" y2="10"></line>
                        <line x1="3" y1="21" x2="10" y2="14"></line>
                      </svg>
                    </button>

                    {/* Close inline */}
                    <button
                      type="button"
                      className="pd-inline-close-btn"
                      onClick={() => setIsInlineChartOpen(false)}
                      title="Close Size Chart"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* Inline Measurement Tables */}
                <div className="pd-inline-tables-list">
                  {effectiveSizeChart.sections.map((section, sIdx) => {
                    const sizes = Array.isArray(section.sizes) ? section.sizes : [];
                    const measurements = Array.isArray(section.measurements) ? section.measurements : [];

                    return (
                      <div key={section.id || `inline-sec-${sIdx}`} className="pd-inline-section-wrap">
                        {section.title && (
                          <div className="pd-inline-sec-title">
                            <span>{section.title} DIMENSIONS ({containedSizeUnit === 'inch' ? 'INCHES' : 'CM'})</span>
                          </div>
                        )}

                        <div className="pd-inline-table-scroll">
                          <table className="pd-inline-table">
                            <thead>
                              <tr>
                                <th className="pd-inline-th-metric">Point</th>
                                {sizes.map((sz) => {
                                  const isSelected = activeSize && sz.toLowerCase() === activeSize.toLowerCase();
                                  return (
                                    <th
                                      key={sz}
                                      className={`pd-inline-th-size ${isSelected ? 'active-size' : ''}`}
                                      onClick={() => setSelectedSize(sz)}
                                      title={`Click to select size ${sz}`}
                                    >
                                      <span className="sz-name">{sz}</span>
                                      {isSelected && <span className="sz-check">Selected</span>}
                                    </th>
                                  );
                                })}
                              </tr>
                            </thead>
                            <tbody>
                              {measurements.map((m, mIdx) => (
                                <tr key={m.id || `inline-m-${mIdx}`}>
                                  <td className="pd-inline-td-metric">{m.label}</td>
                                  {sizes.map((sz) => {
                                    const isSelected = activeSize && sz.toLowerCase() === activeSize.toLowerCase();
                                    let displayVal = '';
                                    if (containedSizeUnit === 'inch') {
                                      displayVal = m.inches?.[sz] !== undefined ? m.inches[sz] : '';
                                    } else {
                                      if (m.cms?.[sz] !== undefined && m.cms[sz] !== '') {
                                        displayVal = m.cms[sz];
                                      } else if (m.inches?.[sz] !== undefined && m.inches[sz] !== '') {
                                        displayVal = inchToCm(m.inches[sz]);
                                      }
                                    }
                                    return (
                                      <td
                                        key={sz}
                                        className={`pd-inline-td-val ${isSelected ? 'active-size' : ''}`}
                                        onClick={() => setSelectedSize(sz)}
                                      >
                                        {displayVal || '—'}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom micro note & full link */}
                <div className="pd-inline-chart-footer">
                  <span className="pd-inline-tip">💡 Tip: Sizing up allows room for alteration.</span>
                  <button
                    type="button"
                    className="pd-inline-bottom-link"
                    onClick={() => {
                      const el = document.getElementById('pd-contained-size-chart');
                      if (el) {
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        el.classList.add('pd-contained-highlight');
                        setTimeout(() => el.classList.remove('pd-contained-highlight'), 1800);
                      }
                    }}
                  >
                    View Full Guide ↓
                  </button>
                </div>
              </div>
            )}

            {/* Real-time Combination Stock Highlight */}
            <div className="pd-stock-kalyan-box">
              {isVariantInStock ? (
                <div className={`pd-kalyan-stock-count ${variantStock <= 5 ? 'low-stock-alert' : ''}`}>
                  <span className="stock-indicator-dot in-stock"></span>
                  {variantStock <= 5 ? (
                    <span>Hurry! Only <strong>{variantStock}</strong> items left for <strong>{activeColor} {activeSize ? `(${activeSize})` : ''}</strong></span>
                  ) : (
                    <span><strong>{variantStock}</strong> Items In Stock for <strong>{activeColor} {activeSize ? `(${activeSize})` : ''}</strong></span>
                  )}
                </div>
              ) : (
                <div className="pd-kalyan-stock-out">
                  <span className="stock-indicator-dot out-of-stock"></span>
                  <span>Out of Stock for <strong>{activeColor} {activeSize ? `(${activeSize})` : ''}</strong></span>
                </div>
              )}
            </div>

            {/* Dynamic Specifications Grid */}
            <div className="pd-specs-table">
              {product.sku && (
                <div className="spec-row">
                  <div className="spec-label"><span className="spec-icon">🏷️</span> SKU</div>
                  <div className="spec-value">{currentVariant?.sku || product.sku}</div>
                </div>
              )}
              {product.category && (
                <div className="spec-row">
                  <div className="spec-label"><span className="spec-icon">📁</span> Category</div>
                  <div className="spec-value">{product.category}</div>
                </div>
              )}
              {product.gender && (
                <div className="spec-row">
                  <div className="spec-label"><span className="spec-icon">👤</span> Gender</div>
                  <div className="spec-value">{product.gender}</div>
                </div>
              )}
              {colorsList.length > 0 && (
                <div className="spec-row">
                  <div className="spec-label"><span className="spec-icon">🎨</span> Colors</div>
                  <div className="spec-value spec-colors-list">
                    {colorsList.map(c => (
                      <span key={c.name} className="spec-color-chip">
                        <span className="spec-color-dot" style={{ backgroundColor: c.code || '#0A305D' }}></span>
                        {c.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {sizesList.length > 0 && (
                <div className="spec-row">
                  <div className="spec-label"><span className="spec-icon">📏</span> Sizes</div>
                  <div className="spec-value">{sizesList.join(', ')}</div>
                </div>
              )}
              <div className="spec-row">
                <div className="spec-label"><span className="spec-icon">📦</span> Stock</div>
                <div className="spec-value">
                  {isVariantInStock ? `${variantStock} units available for ${activeColor} (${activeSize})` : `Out of Stock for ${activeColor} (${activeSize})`}
                </div>
              </div>
              {product.fabric && (
                <div className="spec-row">
                  <div className="spec-label"><span className="spec-icon">🧶</span> Fabric</div>
                  <div className="spec-value">{product.fabric}</div>
                </div>
              )}
              {product.work && (
                <div className="spec-row">
                  <div className="spec-label"><span className="spec-icon">⚙️</span> Work</div>
                  <div className="spec-value">{product.work}</div>
                </div>
              )}
              {product.occasion && (
                <div className="spec-row">
                  <div className="spec-label"><span className="spec-icon">💃</span> Occasion</div>
                  <div className="spec-value">{product.occasion}</div>
                </div>
              )}
            </div>

            {/* Quantity Stepper */}
            <div className="pd-quantity-row">
              <span className="qty-title">Quantity</span>
              <div className="qty-stepper-box">
                <button
                  type="button"
                  className="qty-btn"
                  onClick={() => setQuantity(q => Math.max(1, q - 1))}
                  disabled={!isVariantInStock}
                >
                  −
                </button>
                <span className="qty-num">{isVariantInStock ? quantity : 0}</span>
                <button
                  type="button"
                  className="qty-btn"
                  onClick={() => setQuantity(q => Math.min(variantStock, q + 1))}
                  disabled={!isVariantInStock || quantity >= variantStock}
                >
                  +
                </button>
              </div>
            </div>

            {/* Action Buttons: Add to Cart (Logged-in Customer Only) & Buy It Now */}
            <div className="pd-actions-row">
              {isAuthenticated && (
                <button
                  type="button"
                  className={`pd-add-to-cart-btn ${!isVariantInStock ? 'sold-out-btn' : (cartFeedback ? 'added-success' : '')}`}
                  disabled={!isVariantInStock}
                  onClick={handleAddToCart}
                  title={!isVariantInStock ? 'Sold out in this combination' : 'Add to Shopping Bag'}
                >
                  {!isVariantInStock ? 'Out of Stock' : (cartFeedback ? '✓ Added to Cart!' : 'Add to Cart')}
                </button>
              )}

              <button
                type="button"
                className={`pd-buy-now-btn ${!isVariantInStock ? 'sold-out-btn' : ''}`}
                disabled={!isVariantInStock}
                onClick={handleBuyNow}
                title={!isVariantInStock ? 'Sold out in this combination' : 'Proceed to Checkout • Cash on Delivery Available'}
              >
                {!isVariantInStock ? 'Sold Out' : 'Buy It Now (COD Available)'}
              </button>
            </div>

            {/* Shipping & Delivery Perks (Matching Reference Screenshot) */}
            <div className="pd-shipping-perks-list">
              <div className="shipping-perk-item">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="1" y="3" width="15" height="13"></rect>
                  <polygon points="16 8 20 8 23 11 23 16 16 16 8"></polygon>
                  <circle cx="5.5" cy="18.5" r="2.5"></circle>
                  <circle cx="18.5" cy="18.5" r="2.5"></circle>
                </svg>
                <span>
                  {product?.deliveryType === 'paid' && Number(product?.deliveryCharge) > 0
                    ? <>Delivery Charge: <strong>RM {Number(product.deliveryCharge).toFixed(2)}</strong> (FREE on orders RM 150+)</>
                    : <><strong>Free Delivery</strong> on this product • FREE delivery on all orders RM 150+</>}
                </span>
              </div>
              <div className="shipping-perk-item">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <path d="M16 10a4 4 0 0 1-8 0"></path>
                </svg>
                <span>Shipped within 48 business hours</span>
              </div>
              <div className="shipping-perk-item">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                </svg>
                <span>Delivery within 7 business days after dispatch. <Link to="/about" className="shipping-policy-link">View Shipping Policy</Link></span>
              </div>
              <div className="shipping-perk-item">
                <button
                  type="button"
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: '#0a305d',
                    fontWeight: '700',
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                  onClick={() => setIsShippingCalcOpen(true)}
                >
                  🚚 Estimate Pos Laju Shipping Fee by Postcode →
                </button>
              </div>
            </div>

            {/* Guarantees */}
            <div className="pd-guarantee-row">
              <div className="guarantee-item">🔒 <span>100% Secure Payment</span></div>
              <div className="guarantee-item">🔄 <span>Easy Returns & 7 Days Return Policy</span></div>
            </div>
          </div>
        </div>

        {/* Dynamic Product Description Section */}
        <div className="pd-description-card">
          <h3 className="pd-section-heading">Description</h3>
          <div className="pd-description-body">
            {product.description ? (
              product.description.split('\n').map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))
            ) : (
              <p className="no-desc">No description available for this product.</p>
            )}
          </div>
        </div>

        {/* Contained Size Chart & Measurement Guide Card */}
        {effectiveSizeChart && Array.isArray(effectiveSizeChart.sections) && effectiveSizeChart.sections.length > 0 && (
          <div className="pd-contained-chart-card" id="pd-contained-size-chart">
            <div className="pd-contained-chart-header">
              <div className="pd-contained-chart-title-wrap">
                <span className="pd-chart-badge">SIZE GUIDE &amp; MEASUREMENTS</span>
                <h3 className="pd-contained-chart-title">
                  {effectiveSizeChart.title || 'Body Measurements & Size Chart'}
                </h3>
                <p className="pd-contained-chart-sub">
                  Authentic garment &amp; body sizing to ensure an elegant, flawless fit.
                </p>
              </div>

              <div className="pd-contained-header-actions">
                {/* Unit Switcher */}
                <div className="pd-contained-unit-toggle">
                  <button
                    type="button"
                    className={`pd-unit-pill ${containedSizeUnit === 'inch' ? 'active' : ''}`}
                    onClick={() => setContainedSizeUnit('inch')}
                  >
                    ● Inches (in)
                  </button>
                  <button
                    type="button"
                    className={`pd-unit-pill ${containedSizeUnit === 'cm' ? 'active' : ''}`}
                    onClick={() => setContainedSizeUnit('cm')}
                  >
                    ● Centimeters (cm)
                  </button>
                </div>

                {/* Open Modal Button */}
                <button
                  type="button"
                  className="pd-open-modal-link-btn"
                  onClick={() => setIsSizeChartOpen(true)}
                  title="Expand to Fullscreen Dialog"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="15 3 21 3 21 9"></polyline>
                    <polyline points="9 21 3 21 3 15"></polyline>
                    <line x1="21" y1="3" x2="14" y2="10"></line>
                    <line x1="3" y1="21" x2="10" y2="14"></line>
                  </svg>
                  <span>Popup Dialog</span>
                </button>
              </div>
            </div>

            {/* Contained Tables Stack */}
            <div className="pd-contained-tables-stack">
              {effectiveSizeChart.sections.map((section, sIdx) => {
                const sizes = Array.isArray(section.sizes) ? section.sizes : [];
                const measurements = Array.isArray(section.measurements) ? section.measurements : [];

                return (
                  <div key={section.id || `c-sec-${sIdx}`} className="pd-contained-section-box">
                    {section.title && (
                      <div className="pd-contained-section-tag">
                        <span>{section.title} DIMENSIONS</span>
                      </div>
                    )}

                    <div className="pd-contained-table-wrapper">
                      <table className="pd-contained-table">
                        <thead>
                          <tr>
                            <th className="pd-th-metric">Measurement Point</th>
                            {sizes.map((sz) => {
                              const isSelected = activeSize && sz.toLowerCase() === activeSize.toLowerCase();
                              return (
                                <th key={sz} className={`pd-th-size ${isSelected ? 'active-col-header' : ''}`}>
                                  <span>{sz}</span>
                                  {isSelected && <span className="pd-selected-pill">Selected</span>}
                                </th>
                              );
                            })}
                          </tr>
                        </thead>
                        <tbody>
                          {measurements.map((m, mIdx) => (
                            <tr key={m.id || `c-m-${mIdx}`}>
                              <td className="pd-td-metric">{m.label}</td>
                              {sizes.map((sz) => {
                                const isSelected = activeSize && sz.toLowerCase() === activeSize.toLowerCase();
                                let displayVal = '';
                                if (containedSizeUnit === 'inch') {
                                  displayVal = m.inches?.[sz] !== undefined ? m.inches[sz] : '';
                                } else {
                                  if (m.cms?.[sz] !== undefined && m.cms[sz] !== '') {
                                    displayVal = m.cms[sz];
                                  } else if (m.inches?.[sz] !== undefined && m.inches[sz] !== '') {
                                    displayVal = inchToCm(m.inches[sz]);
                                  }
                                }
                                return (
                                  <td key={sz} className={`pd-td-val ${isSelected ? 'active-col-cell' : ''}`}>
                                    {displayVal || '—'}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* How to Measure mini helper note */}
            <div className="pd-contained-guide-note">
              <div className="pd-guide-note-title">
                <span>💡</span> <strong>Fit Guide &amp; Tailoring Advice:</strong>
              </div>
              <p>
                All measurements are in <strong>{containedSizeUnit === 'inch' ? 'inches' : 'centimeters'}</strong>. For ethnic wear such as sarees with unstitched blouses, lehengas, and kurtas, we suggest selecting your exact bust measurement or sizing up by one size for alterations.
              </p>
            </div>
          </div>
        )}

        {/* You May Also Like Section - Only shown when backend related products exist */}
        {relatedProducts.length > 0 && (
          <div className="pd-related-section">
            <div className="pd-related-header">
              <span className="ornament-line">❖</span>
              <h2 className="related-title">You May Also Like</h2>
              <span className="ornament-line">❖</span>
            </div>

            <div className="pd-related-grid">
              {relatedProducts.map((rel) => {
                const relId = rel._id || rel.id;
                const priceInfo = getProductPriceInfo(rel);
                const relImg = rel.image || (Array.isArray(rel.images) && rel.images.length > 0 ? rel.images[0] : placeholderSvg);

                return (
                  <div key={relId} className="pd-rel-card">
                    <Link to={`/product/${relId}`} onClick={() => window.scrollTo(0, 0)}>
                      <div className="rel-img-wrapper">
                        <SafeImage src={relImg} alt={rel.name || rel.title} />
                      </div>
                      <div className="rel-info">
                        <div className="rel-name">{rel.name || rel.title}</div>
                        <div className="rel-price">
                          {priceInfo.hasOffer ? (
                            <>
                              <span className="rel-sale-price">{priceInfo.currency} {priceInfo.priceDisplay}</span>
                              {priceInfo.originalPriceDisplay && (
                                <span className="rel-regular-strike">{priceInfo.currency} {priceInfo.originalPriceDisplay}</span>
                              )}
                              {priceInfo.discountPercentage && (
                                <span className="rel-discount-badge">{priceInfo.discountPercentage}% OFF</span>
                              )}
                            </>
                          ) : (
                            <span>{priceInfo.currency} {priceInfo.priceDisplay}</span>
                          )}
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <Footer />

      {/* Share Toast Notification */}
      {shareFeedback && (
        <div className="pd-share-toast">
          <span>✓</span> {shareFeedback}
        </div>
      )}

      {/* Image Zoom Lightbox Modal */}
      {isZoomOpen && (
        <div
          className="pd-zoom-modal-backdrop"
          onClick={(e) => {
            if (e.target.classList.contains('pd-zoom-modal-backdrop') || e.target.classList.contains('pd-zoom-stage')) {
              setIsZoomOpen(false);
            }
          }}
        >
          {/* Header Controls */}
          <div className="pd-zoom-header">
            <div className="pd-zoom-counter">
              {product.images.length > 1
                ? `${selectedImage + 1} / ${product.images.length}`
                : product.title}
            </div>

            <div className="pd-zoom-hint-badge">
              <span className="pd-hint-pulse"></span>
              <span>Hover image to zoom • Move cursor to inspect details</span>
            </div>

            <div className="pd-zoom-controls">
              <div className="pd-zoom-level-toggle" title="Zoom magnification on hover">
                <span className="pd-zoom-toggle-label">Scale:</span>
                {[1.8, 2.5, 3.2].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    className={`pd-zoom-lvl-btn ${modalZoomLevel === lvl ? 'active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setModalZoomLevel(lvl);
                    }}
                    title={`Set zoom scale to ${lvl}x`}
                  >
                    {lvl}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="pd-zoom-close-btn"
                onClick={() => setIsZoomOpen(false)}
                title="Close (Esc)"
                aria-label="Close Zoom"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Main Zoomed Image Stage */}
          <div className="pd-zoom-stage">
            {product.images.length > 1 && (
              <button
                type="button"
                className="pd-zoom-nav-btn prev"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedImage((prev) => (prev - 1 + product.images.length) % product.images.length);
                  setIsModalHovered(false);
                  setIsZoomLocked(false);
                }}
                aria-label="Previous Image"
              >
                ‹
              </button>
            )}

            <div
              className={`pd-zoom-image-container ${isModalHovered || isZoomLocked ? 'is-zoomed' : ''}`}
              onMouseEnter={() => setIsModalHovered(true)}
              onMouseLeave={() => {
                if (!isZoomLocked) {
                  setIsModalHovered(false);
                  setModalHoverPos({ x: 50, y: 50 });
                }
              }}
              onMouseMove={handleModalMouseMove}
              onClick={() => setIsZoomLocked((prev) => !prev)}
              title={isZoomLocked ? 'Click to unlock hover zoom' : 'Hover to inspect • Click to lock zoom'}
            >
              <SafeImage
                src={product.images?.[selectedImage] || product.images?.[0] || placeholderSvg}
                alt={product.title}
                className="pd-zoom-image"
                style={{
                  transformOrigin: `${modalHoverPos.x}% ${modalHoverPos.y}%`,
                  transform: isModalHovered || isZoomLocked ? `scale(${modalZoomLevel})` : 'scale(1)',
                  cursor: isZoomLocked ? 'zoom-out' : isModalHovered ? 'crosshair' : 'zoom-in'
                }}
              />

              {!isModalHovered && !isZoomLocked && (
                <div className="pd-zoom-floating-tag">
                  🔍 Hover to Zoom ({modalZoomLevel}x)
                </div>
              )}

              {isZoomLocked && (
                <div className="pd-zoom-locked-tag">
                  🔒 Zoom Locked • Click to Unlock
                </div>
              )}
            </div>

            {product.images.length > 1 && (
              <button
                type="button"
                className="pd-zoom-nav-btn next"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedImage((prev) => (prev + 1) % product.images.length);
                  setIsModalHovered(false);
                  setIsZoomLocked(false);
                }}
                aria-label="Next Image"
              >
                ›
              </button>
            )}
          </div>

          {/* Bottom Thumbnails */}
          {product.images.length > 1 && (
            <div className="pd-zoom-thumbs">
              {product.images.map((img, idx) => (
                <div
                  key={idx}
                  className={`pd-zoom-thumb-item ${selectedImage === idx ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedImage(idx);
                    setIsModalHovered(false);
                    setIsZoomLocked(false);
                  }}
                >
                  <SafeImage src={img} alt={`Thumb ${idx + 1}`} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Interactive Dual-Unit (Inch & Cm) Size Chart Modal */}
      <SizeChartModal
        isOpen={isSizeChartOpen}
        onClose={() => setIsSizeChartOpen(false)}
        sizeChart={getEffectiveSizeChart(product)}
        productTitle={product?.title || product?.name || 'Product'}
        selectedSize={activeSize}
      />

      {/* SendParcel PRO / Pos Laju Shipping Estimator Modal */}
      <ShippingCalculatorModal
        isOpen={isShippingCalcOpen}
        onClose={() => setIsShippingCalcOpen(false)}
        defaultWeight={0.95}
        defaultItemValue={product?.price || 150}
      />
    </div>
  );
}
