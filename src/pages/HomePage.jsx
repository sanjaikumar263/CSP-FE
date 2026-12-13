import { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import productsData from '../data/products.json';
import shopImg from '../assets/shop_image_optimized.jpg';
import womenBannerFallback from '../assets/women_banner.jpg';
import menBannerFallback from '../assets/men_banner.jpg';
import kidsBannerFallback from '../assets/kids_banner.jpg';
import Header from '../components/Header';
import Footer from '../components/Footer';
import Loader from '../components/Loader';
import SafeImage from '../components/SafeImage';
import placeholderSvg from '../assets/placeholder.svg';
import { API_BASE_URL } from '../config';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { getProductPriceInfo } from '../utils/priceUtils';
import './HomePage.css';

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialQuery = searchParams.get('search') || '';
  
  const [currentSlide, setCurrentSlide] = useState(0);
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { isAuthenticated } = useAuth('customer');
  const [addedFeedbackMap, setAddedFeedbackMap] = useState({});
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [trendingProducts, setTrendingProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [heroSlides, setHeroSlides] = useState([]);
  const [offers, setOffers] = useState([]);
  const [genderImages, setGenderImages] = useState({
    women: womenBannerFallback,
    men: menBannerFallback,
    kids: kidsBannerFallback
  });

  useEffect(() => {
    const fetchBanners = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/banners`);
        const data = await res.json();
        if (res.ok && data.success && Array.isArray(data.data)) {
          const validSlides = data.data.filter(slide => (slide.image && slide.image.trim() !== '') || (slide.title && slide.title.trim() !== ''));
          setHeroSlides(validSlides);
        } else {
          setHeroSlides([]);
        }
      } catch (err) {
        console.warn('Hero slides fetch error:', err);
        setHeroSlides([]);
      }
    };

    const fetchOffers = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/offers`);
        const data = await res.json();
        if (res.ok && data.success && Array.isArray(data.data)) {
          setOffers(data.data);
        }
      } catch (err) {
        console.warn('Using static fallback for offers:', err);
      }
    };

    const fetchGenderImages = async () => {
      try {
        const [womenRes, menRes, kidRes] = await Promise.all([
          fetch(`${API_BASE_URL}/products?gender=Women`),
          fetch(`${API_BASE_URL}/products?gender=Men`),
          fetch(`${API_BASE_URL}/products?gender=Kids`)
        ]);

        const womenData = await womenRes.json();
        const menData = await menRes.json();
        const kidData = await kidRes.json();

        let womenImg = '';
        let menImg = '';
        let kidImg = '';

        if (womenRes.ok && womenData.success && Array.isArray(womenData.data)) {
          const firstWomen = womenData.data.find(p => (p.image && p.image.trim() !== '') || (Array.isArray(p.images) && p.images.length > 0));
          if (firstWomen) {
            womenImg = (firstWomen.image && firstWomen.image.trim() !== '') ? firstWomen.image : firstWomen.images[0];
          }
        }

        if (menRes.ok && menData.success && Array.isArray(menData.data)) {
          const firstMen = menData.data.find(p => (p.image && p.image.trim() !== '') || (Array.isArray(p.images) && p.images.length > 0));
          if (firstMen) {
            menImg = (firstMen.image && firstMen.image.trim() !== '') ? firstMen.image : firstMen.images[0];
          }
        }

        if (kidRes.ok && kidData.success && Array.isArray(kidData.data)) {
          const firstKid = kidData.data.find(p => (p.image && p.image.trim() !== '') || (Array.isArray(p.images) && p.images.length > 0));
          if (firstKid) {
            kidImg = (firstKid.image && firstKid.image.trim() !== '') ? firstKid.image : firstKid.images[0];
          }
        }

        setGenderImages(prev => ({
          women: womenImg || prev?.women || womenBannerFallback,
          men: menImg || prev?.men || menBannerFallback,
          kids: kidImg || prev?.kids || kidsBannerFallback
        }));
      } catch (err) {
        console.warn('Error fetching gender images from backend API:', err);
      }
    };

    fetchBanners();
    fetchOffers();
    fetchGenderImages();
  }, []);

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) {
      setSearchQuery(q);
    }
  }, [searchParams]);

  useEffect(() => {
    const fetchLatestProducts = async () => {
      try {
        setLoadingProducts(true);
        const res = await fetch(`${API_BASE_URL}/products/latest?limit=6`);
        const data = await res.json();
        if (res.ok && data.success && Array.isArray(data.data) && data.data.length > 0) {
          const mapped = data.data.slice(0, 6).map((item, idx) => {
            const priceInfo = getProductPriceInfo(item);

            return {
              id: item._id || item.id || idx + 1,
              _id: item._id,
              name: item.name,
              category: item.category || 'Soft Silk',
              price: priceInfo.currentPrice,
              priceDisplay: priceInfo.priceDisplay,
              originalPrice: priceInfo.originalPrice,
              originalPriceDisplay: priceInfo.originalPriceDisplay,
              hasOffer: priceInfo.hasOffer,
              discountPercentage: priceInfo.discountPercentage,
              salePrice: item.salePrice,
              currency: item.currency || 'MYR',
              image: item.image || item.images?.[0] || placeholderSvg,
              images: item.images,
              isNew: item.isNewProduct !== undefined ? item.isNewProduct : true,
              rating: item.rating || 5.0,
              stockQuantity: item.stockQuantity ?? 99,
              inStock: item.inStock ?? true,
              variants: item.variants || [],
              colors: item.colors || [],
              sizes: item.sizes || [],
              color: item.color || '',
              sku: item.sku || '',
              sizePrices: item.sizePrices,
              variants: item.variants
            };
          });
          setTrendingProducts(mapped);
        } else {
          setTrendingProducts([]);
        }
      } catch (err) {
        console.warn('Error fetching latest products from backend API:', err);
        setTrendingProducts([]);
      } finally {
        setLoadingProducts(false);
      }
    };

    fetchLatestProducts();
  }, []);

  const trustBadges = productsData.trustBadges || [];
  const featuredCategories = (productsData.featuredCategories || []).filter(cat => cat.image && cat.image.trim() !== '');
  const lehengaCollection = (productsData.lehengaCollection || []).filter(item => item.image && item.image.trim() !== '');
  const shopByCategories = (productsData.shopByCategories || []).filter(cat => cat.image && cat.image.trim() !== '');
  const heritageInfo = productsData.heritageInfo;

  // Auto-slide Hero Banner Carousel on timer (every 5 seconds)
  useEffect(() => {
    if (heroSlides.length <= 1) return;

    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [heroSlides.length, currentSlide]);

  const handleNextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
  };


  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setSearchParams({});
  };

  const handleAddToCart = (e, prod) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated || prod.inStock === false || prod.stockQuantity <= 0) return;
    addToCart(prod, {
      selectedColor: prod.color || (Array.isArray(prod.colors) && prod.colors[0]?.name) || '',
      selectedSize: (Array.isArray(prod.sizes) && prod.sizes[0]) || '',
      quantity: 1,
      image: prod.image,
      sku: prod.sku || '',
      stockQuantity: prod.stockQuantity ?? 99
    });
    setAddedFeedbackMap(prev => ({ ...prev, [prod.id]: true }));
    setTimeout(() => {
      setAddedFeedbackMap(prev => ({ ...prev, [prod.id]: false }));
    }, 1800);
  };

  const filteredTrendingProducts = trendingProducts.filter((prod) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      prod.name.toLowerCase().includes(q) ||
      (prod.category && prod.category.toLowerCase().includes(q))
    );
  });

  const activeSlide = heroSlides[currentSlide] || heroSlides[0] || {};
  const hasHeroContent = heroSlides.length > 0 && heroSlides.some(slide => (slide.image && slide.image.trim() !== '') || (slide.title && slide.title.trim() !== ''));

  const handleBannerClick = () => {
    const link = activeSlide.ctaLink || '/products';
    if (link.startsWith('http')) {
      window.location.href = link;
    } else if (link.startsWith('#')) {
      const el = document.querySelector(link);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      } else {
        navigate('/products');
      }
    } else {
      navigate(link);
    }
  };

  return (
    <div className="home-page-container">
      {/* Common Header */}
      <Header />

      {/* Hero Banner Section (Full Screen Edge-to-Edge) */}
      {hasHeroContent && (
        <section className="hero-banner-section">
          <div className="hero-slide-wrapper">
            {/* Clickable Full Banner Slide */}
            <div
              className="hero-fullscreen-banner"
              onClick={handleBannerClick}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleBannerClick();
                }
              }}
              aria-label={`View ${activeSlide.title || 'Hero Banner'}`}
            >
              {/* Responsive Full-Screen Banner Image (Native HTML5 Picture) */}
              <picture className="hero-fullscreen-picture">
                {activeSlide.mobileImage && activeSlide.mobileImage.trim() !== '' && (
                  <source media="(max-width: 768px)" srcSet={activeSlide.mobileImage} />
                )}
                <img
                  src={activeSlide.image || placeholderSvg}
                  alt={activeSlide.title || 'Chennai Silk Palace Hero Banner'}
                  className="hero-banner-img"
                  onError={(e) => {
                    e.currentTarget.src = placeholderSvg;
                  }}
                  loading="eager"
                />
              </picture>

              {/* Optional Text Overlay (Only rendered if title, subtitle or eyebrow exists) */}
              {(activeSlide.title || activeSlide.subtitle || activeSlide.eyebrow) && (
                <div className="hero-banner-overlay">
                  <div className="hero-banner-text">
                    {activeSlide.eyebrow && (
                      <span className="hero-banner-badge">{activeSlide.eyebrow}</span>
                    )}
                    {activeSlide.title && (
                      <h2 className="hero-title-main">{activeSlide.title}</h2>
                    )}
                    {activeSlide.titleHighlight && (
                      <h2 className="hero-title-highlight">{activeSlide.titleHighlight}</h2>
                    )}
                    {activeSlide.subtitle && (
                      <p className="hero-subtitle">{activeSlide.subtitle}</p>
                    )}
                  </div>
                </div>
              )}
            </div> 

            {/* Slider Indicator Dots */}
            {heroSlides.length > 1 && (
              <div className="hero-dots" onClick={(e) => e.stopPropagation()}>
                {heroSlides.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    className={`dot ${index === currentSlide ? 'active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentSlide(index);
                    }}
                    aria-label={`Go to slide ${index + 1}`}
                  />
                ))}
              </div>
            )}
          </div>

        </section>
      )}

      {/* 4 Feature Category Cards */}
      {featuredCategories.length > 0 && (
        <section className="featured-categories-section" id="categories">
          <div className="container-inner">
            <div className="category-cards-grid">
              {featuredCategories.map((cat) => (
                <div key={cat.id} className="featured-cat-card">
                  <SafeImage src={cat.image || placeholderSvg} alt={cat.title} className="cat-card-bg" />
                  <div className="cat-card-overlay">
                    <div className="cat-card-info">
                      <h3 className="cat-title">{cat.title}</h3>
                      <p className="cat-subtitle">{cat.subtitle}</p>
                      <Link to={`/products?category=${encodeURIComponent(cat.title + ' ' + cat.subtitle)}`} className="cat-explore-btn">
                        EXPLORE →
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Shop By Gender Module Section */}
      <section className="shop-by-gender-section" id="gender-module">
        <div className="container-inner">
          <div className="section-header-centered">
            <div className="ornament-eyebrow">❖ CURATED FOR EVERYONE ❖</div>
            <h2 className="section-main-title">Shop By Gender</h2>
            <p className="section-sub-desc">Explore tailored collections handcrafted with pure silk and timeless elegance.</p>
          </div>

          <div className="gender-cards-grid">
            <div className="gender-card women-card">
              <div
                className="gender-card-bg"
                style={{ backgroundImage: genderImages?.women ? `url(${genderImages.women})` : undefined }}
              ></div>
              <div className="gender-card-content">
                <span className="gender-tag">HERITAGE SAREES &amp; LEHENGAS</span>
                <h3 className="gender-title">Women's Collection</h3>
                <p className="gender-desc">Exquisite Banarasi, Kanchipuram &amp; Soft Silk Sarees crafted for timeless grace.</p>
                <Link to="/gender/women" className="gender-cta-btn">EXPLORE WOMEN →</Link>
              </div>
            </div>

            <div className="gender-card men-card">
              <div
                className="gender-card-bg"
                style={{ backgroundImage: genderImages?.men ? `url(${genderImages.men})` : undefined }}
              ></div>
              <div className="gender-card-content">
                <span className="gender-tag">ROYAL TRADITIONAL WEAR</span>
                <h3 className="gender-title">Men's Collection</h3>
                <p className="gender-desc">Pure Silk Shirts, Gold Zari Dhotis &amp; Handcrafted Kurta Sets for regal style.</p>
                <Link to="/gender/men" className="gender-cta-btn">EXPLORE MEN →</Link>
              </div>
            </div>

            <div className="gender-card kids-card">
              <div
                className="gender-card-bg"
                style={{ backgroundImage: genderImages?.kids ? `url(${genderImages.kids})` : undefined }}
              ></div>
              <div className="gender-card-content">
                <span className="gender-tag">FESTIVE BOYS &amp; GIRLS</span>
                <h3 className="gender-title">Kids' Collection</h3>
                <p className="gender-desc">Pattu Pavadais, Royal Sherwanis, Boys Dhotis &amp; Lehengas crafted for kids.</p>
                <Link to="/gender/kids" className="gender-cta-btn">EXPLORE KIDS →</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trending Products Section */}
      <section className="trending-products-section" id="trending">
        <div className="container-inner">
          <div className="section-header-centered">
            <div className="ornament-eyebrow">❖ {searchQuery ? 'SEARCH RESULTS' : 'TRENDING NOW'} ❖</div>
            <h2 className="section-main-title">
              {searchQuery ? `Products matching "${searchQuery}"` : 'Trending Products'}
            </h2>
            {searchQuery ? (
              <button className="clear-search-link" onClick={handleClearSearch}>
                Clear Search ✕
              </button>
            ) : (
              <Link to="/products" className="view-all-link">VIEW ALL →</Link>
            )}
          </div>

          {searchQuery && (
            <div className="search-summary-bar">
              <span>Showing {filteredTrendingProducts.length} product(s) for <strong>"{searchQuery}"</strong></span>
            </div>
          )}

          {loadingProducts ? (
            <Loader message="Loading Latest Products..." />
          ) : filteredTrendingProducts.length > 0 ? (
            <div className="products-grid">
              {(searchQuery ? filteredTrendingProducts : filteredTrendingProducts.slice(0, 6)).map((prod) => (
                <div key={prod.id} className="product-card">
                  <div className="product-image-container">
                    <Link to={`/product/${prod.id}`}>
                      <SafeImage src={prod.image || placeholderSvg} alt={prod.name} className="product-img" />
                    </Link>
                    <button
                      className={`wishlist-icon-btn ${isWishlisted(prod.id) ? 'active' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWishlist(prod);
                      }}
                      aria-label="Add to Wishlist"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill={isWishlisted(prod.id) ? '#b91c1c' : 'none'} stroke={isWishlisted(prod.id) ? '#b91c1c' : '#555'} strokeWidth="1.8">
                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                      </svg>
                    </button>
                    {prod.isNew && <span className="product-tag-badge">NEW</span>}
                  </div>
                  <div className="product-info-body">
                    <Link to={`/product/${prod.id}`} className="product-title-link">
                      <div className="product-title">{prod.name}</div>
                    </Link>
                    <div className="product-price-row">
                      <span className={`price-current ${prod.hasOffer ? 'has-offer' : ''}`}>
                        {prod.currency} {prod.priceDisplay || (prod.price ? Number(prod.price).toFixed(2) : '0.00')}
                      </span>
                      {prod.hasOffer && prod.originalPriceDisplay && (
                        <span className="price-original">
                          {prod.currency} {prod.originalPriceDisplay}
                        </span>
                      )}
                      {prod.hasOffer && prod.discountPercentage && (
                        <span className="product-discount-badge">
                          {prod.discountPercentage}% OFF
                        </span>
                      )}
                    </div>
                    {isAuthenticated && (
                      <button
                        type="button"
                        className={`home-add-to-cart-btn ${addedFeedbackMap[prod.id] ? 'added-success' : ''}`}
                        disabled={prod.inStock === false || prod.stockQuantity <= 0}
                        onClick={(e) => handleAddToCart(e, prod)}
                        title={prod.inStock === false || prod.stockQuantity <= 0 ? 'Out of Stock' : 'Add to Shopping Bag'}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                          <line x1="3" y1="6" x2="21" y2="6" />
                        </svg>
                        {prod.inStock === false || prod.stockQuantity <= 0
                          ? 'Out of Stock'
                          : (addedFeedbackMap[prod.id] ? '✓ Added' : 'Add to Cart')}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="no-results-box">
              <div className="no-results-icon">🔍</div>
              <h3>No products found</h3>
              <p>We couldn't find any products matching <strong>"{searchQuery}"</strong>.</p>
              <button className="reset-search-btn" onClick={handleClearSearch}>
                View All Collections
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Lehenga Collection Showcase (Only shown if items exist) */}
      {lehengaCollection.length > 0 && (
        <section className="lehenga-showcase-section" id="lehenga">
          <div className="container-inner">
            <div className="lehenga-layout-grid">
              <div className="lehenga-info-box">
                <span className="lehenga-tag">NEW COLLECTION</span>
                <h2 className="lehenga-heading">Lehenga Collection</h2>
                <p className="lehenga-subtext">
                  From classic elegance to modern grace - find the perfect lehenga for every celebration.
                </p>
                <Link to="/products?category=Lehengas" className="lehenga-btn">
                  EXPLORE COLLECTION
                </Link>
              </div>

              <div className="lehenga-slider-area">
                <div className="lehenga-items-row">
                  {lehengaCollection.map((item) => (
                    <div key={item.id} className="lehenga-card">
                      <Link to={`/product/${item.id}`}>
                        <div className="lehenga-img-wrapper">
                          <img src={item.image} alt={item.title} />
                        </div>
                      </Link>
                    </div>
                  ))}
                </div>
                <button className="lehenga-slide-arrow" aria-label="Next Lehenga">
                  ›
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Special Offers Section (Only rendered when offer status is ON / active) */}
      {offers && offers.length > 0 && (
        <section className="special-offers-banner-section" id="special-offers">
          <div className="container-inner">
            {offers.map((offer) => (
              <div key={offer._id || offer.id} className="special-offer-card">
                <div className="offer-banner-image-wrap">
                  <img src={offer.image} alt={offer.title} className="offer-banner-img" />
                  <div className="offer-banner-overlay"></div>
                </div>
                <div className="offer-banner-content">
                  <div className="offer-badge-tag">{offer.badge || 'SPECIAL OFFER'}</div>
                  <h2 className="offer-banner-title">{offer.title}</h2>
                  <p className="offer-banner-desc">{offer.subtitle}</p>

                  <div className="offer-promotions-row">
                    {offer.discountText && (
                      <div className="offer-discount-badge">{offer.discountText}</div>
                    )}
                    {offer.code && (
                      <div className="offer-coupon-box">
                        <span>Use Code:</span>
                        <strong>{offer.code}</strong>
                      </div>
                    )}
                    {offer.validTill && (
                      <div className="offer-validity-text">⏰ {offer.validTill}</div>
                    )}
                  </div>

                  <Link to={offer.ctaLink || '/products'} className="offer-cta-button">
                    <span>{offer.ctaText || 'SHOP THE OFFER'}</span>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Service Highlights Bar */}
      <section className="service-highlights-bar">
        <div className="container-inner">
          <div className="service-grid">
            <div className="service-item">
              <div className="service-icon">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <rect x="1" y="3" width="15" height="13" />
                  <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                  <circle cx="5.5" cy="18.5" r="2.5" />
                  <circle cx="18.5" cy="18.5" r="2.5" />
                </svg>
              </div>
              <div className="service-text">
                <div className="title">Free Shipping</div>
                <div className="desc">On orders over MYR 150</div>
              </div>
            </div>

            <div className="service-item">
              <div className="service-icon">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M23 4v6h-6" />
                  <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                </svg>
              </div>
              <div className="service-text">
                <div className="title">Easy Returns</div>
                <div className="desc">7 Days return policy</div>
              </div>
            </div>

            <div className="service-item">
              <div className="service-icon">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <line x1="2" y1="10" x2="22" y2="10" />
                </svg>
              </div>
              <div className="service-text">
                <div className="title">Secure Payment</div>
                <div className="desc">100% Secure checkout</div>
              </div>
            </div>

            <div className="service-item">
              <div className="service-icon">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
              </div>
              <div className="service-text">
                <div className="title">Support 24/7</div>
                <div className="desc">We're here to help</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Shop By Category (Circular Collections - Only shown if items exist) */}
      {shopByCategories.length > 0 && (
        <section className="shop-by-category-section">
          <div className="container-inner">
            <div className="section-header-centered">
              <div className="ornament-eyebrow">SHOP BY CATEGORY</div>
              <h2 className="section-main-title">Explore Our Collections</h2>
            </div>

            <div className="circle-categories-grid">
              {shopByCategories.map((item) => (
                <Link key={item.id} to={`/products?category=${encodeURIComponent(item.name)}`} className="circle-cat-item">
                  <div className="circle-img-container">
                    <img src={item.image} alt={item.name} />
                  </div>
                  <span className="circle-cat-label">{item.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Our Heritage Section */}
      <section className="heritage-section" id="heritage">
        <div className="heritage-container">
          <div className="heritage-image-wrapper">
            <img src={shopImg} alt="Chennai Silk Palace Storefront" className="heritage-store-img" />
            
            {/* White Layer Overlay in Center */}
            <div className="heritage-white-overlay">
              <div className="heritage-overlay-badge">OUR HERITAGE</div>
              <h2 className="heritage-overlay-title">{heritageInfo?.heading || "A Legacy Woven with Trust"}</h2>
              <p className="heritage-overlay-desc">
                {heritageInfo?.description || "For over five decades, Chennai Silk Palace has been a symbol of purity, quality and tradition."}
              </p>
              
              <Link to="/about" className="heritage-about-btn">
                <span>Show About Us</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer Section */}
      <Footer />
    </div>
  );
}
