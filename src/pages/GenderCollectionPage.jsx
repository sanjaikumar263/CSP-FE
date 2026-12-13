import { useState, useEffect, useMemo } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import Loader from '../components/Loader';
import SafeImage from '../components/SafeImage';
import placeholderSvg from '../assets/placeholder.svg';
import womenBannerFallback from '../assets/women_banner.jpg';
import menBannerFallback from '../assets/men_banner.jpg';
import kidsBannerFallback from '../assets/kids_banner.jpg';
import { API_BASE_URL } from '../config';
import { getTopLevelCategoryTabs, isProductInCategory } from '../data/categoriesData';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { getProductPriceInfo } from '../utils/priceUtils';
import './GenderCollectionPage.css';

const GENDER_HERO_DATA = {
  women: {
    title: "Women's Collection",
    subtitle: "Discover opulent Kanchipuram silks, Banarasi weaves, Designer Lehengas, and Punjabi suits crafted for royalty.",
    eyebrow: "HERITAGE ELEGANCE",
    bgImage: womenBannerFallback,
    badge: "100% Pure Silk & Artisanal Weaves"
  },
  men: {
    title: "Men's Collection",
    subtitle: "Regal silk shirts, traditional pattu dhotis, wedding sherwanis, and royal handcrafted kurta sets tailored for every celebratory occasion.",
    eyebrow: "TRADITIONAL SPLENDOR",
    bgImage: menBannerFallback,
    badge: "Authentic Zari Weaves & Sherwanis"
  },
  kids: {
    title: "Kids' Collection",
    subtitle: "Adorable Pattu Pavadais, royal Boys Sherwanis, traditional dhoti combos, and celebratory lehengas crafted with pure comfort.",
    eyebrow: "FESTIVE INNOCENCE & CHARM",
    bgImage: kidsBannerFallback,
    badge: "100% Child-Friendly Pure Fabrics"
  },
  all: {
    title: "Shop By Collection",
    subtitle: "Explore our complete curated collections tailored for Women, Men, and Kids.",
    eyebrow: "FULL CATALOGUE",
    bgImage: womenBannerFallback,
    badge: "Generations of Heritage & Trust"
  }
};

export default function GenderCollectionPage() {
  const { genderType } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // Normalize active gender tab
  const activeGenderFromParam = (genderType || searchParams.get('gender') || 'all').toLowerCase();
  const [selectedGender, setSelectedGender] = useState(
    ['women', 'men', 'kids'].includes(activeGenderFromParam) ? activeGenderFromParam : 'all'
  );

  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'All');
  const [priceSort, setPriceSort] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { isAuthenticated } = useAuth('customer');
  const [addedFeedbackMap, setAddedFeedbackMap] = useState({});

  const [totalCount, setTotalCount] = useState(0);
  const [serverTotalPages, setServerTotalPages] = useState(1);

  useEffect(() => {
    if (genderType) {
      const g = genderType.toLowerCase();
      if (['women', 'men', 'kids'].includes(g)) {
        setSelectedGender(g);
      }
    }
  }, [genderType]);

  useEffect(() => {
    const cat = searchParams.get('category');
    setSelectedCategory(cat || 'All');
  }, [searchParams]);

  // Fetch catalog with pagination query payload
  useEffect(() => {
    let isCancelled = false;

    const fetchCatalog = async () => {
      try {
        setLoading(true);

        const queryParams = new URLSearchParams();
        queryParams.set('page', currentPage);
        queryParams.set('limit', pageSize);
        queryParams.set('count', pageSize);

        if (selectedGender !== 'all') {
          queryParams.set('gender', selectedGender);
        }
        if (selectedCategory !== 'All') {
          queryParams.set('category', selectedCategory);
        }
        if (searchQuery.trim()) {
          queryParams.set('search', searchQuery.trim());
        }
        if (priceSort === 'price-low-high') {
          queryParams.set('sort', 'price-low-high');
        } else if (priceSort === 'price-high-low') {
          queryParams.set('sort', 'price-high-low');
        } else if (priceSort === 'newest') {
          queryParams.set('sort', 'newest');
        }

        const res = await fetch(`${API_BASE_URL}/products?${queryParams.toString()}`);
        const data = await res.json();

        if (isCancelled) return;

        if (res.ok && data.success && Array.isArray(data.data)) {
          const hasServerPagination = data.totalCount !== undefined || data.totalProducts !== undefined || data.totalPages !== undefined;
          if (hasServerPagination) {
            const total = data.totalCount ?? data.totalProducts ?? data.data.length;
            const pages = data.totalPages ?? Math.max(1, Math.ceil(total / pageSize));
            setAllProducts(data.data);
            setTotalCount(total);
            setServerTotalPages(pages);
          } else {
            // Fallback for non-paginated backend response
            setTotalCount(data.data.length);
            const pages = Math.max(1, Math.ceil(data.data.length / pageSize));
            setServerTotalPages(pages);
            setAllProducts(data.data);
          }
        } else {
          setAllProducts([]);
          setTotalCount(0);
          setServerTotalPages(1);
        }
      } catch (err) {
        console.warn('API error fetching gender products:', err);
        if (!isCancelled) {
          setAllProducts([]);
          setTotalCount(0);
          setServerTotalPages(1);
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    fetchCatalog();

    return () => {
      isCancelled = true;
    };
  }, [selectedGender, selectedCategory, searchQuery, priceSort, currentPage, pageSize]);

  // Products belonging to the selected collection/gender
  const genderProducts = useMemo(() => {
    if (selectedGender === 'all') return allProducts;
    const target = selectedGender.toLowerCase();
    return allProducts.filter(item => {
      const g = (item.gender || '').toLowerCase().trim();
      if (target === 'women') return g === 'women' || g === 'female';
      if (target === 'men') return g === 'men' || g === 'male';
      if (target === 'kids') return g.includes('kid') || g.includes('boy') || g.includes('girl');
      return true;
    });
  }, [allProducts, selectedGender]);

  // Filtered by category, search query, and sorted by price
  const displayedProducts = useMemo(() => {
    let list = genderProducts.filter(item => {
      // 1. Category Filter using intelligent hierarchy matcher
      if (selectedCategory && selectedCategory !== 'All') {
        if (!isProductInCategory(item, selectedCategory)) {
          return false;
        }
      }

      // 2. Search Query Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = (item.name || '').toLowerCase().includes(q);
        const matchCat = (item.category || '').toLowerCase().includes(q);
        const matchDesc = (item.description || '').toLowerCase().includes(q);
        if (!matchName && !matchCat && !matchDesc) return false;
      }

      return true;
    });

    // 3. Sorting
    list = [...list].sort((a, b) => {
      const pInfoA = getProductPriceInfo(a);
      const pInfoB = getProductPriceInfo(b);
      if (priceSort === 'price-low-high') return pInfoA.currentPrice - pInfoB.currentPrice;
      if (priceSort === 'price-high-low') return pInfoB.currentPrice - pInfoA.currentPrice;
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

    return list;
  }, [genderProducts, selectedCategory, searchQuery, priceSort]);

  // Reset page when gender, category, search, or sort changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedGender, selectedCategory, searchQuery, priceSort, pageSize]);

  // Pagination Calculations
  const totalPages = serverTotalPages || Math.max(1, Math.ceil((totalCount || displayedProducts.length) / pageSize));
  const validCurrentPage = totalPages > 0 ? Math.min(Math.max(1, currentPage), totalPages) : 1;
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalCount || displayedProducts.length);
  const paginatedProducts = (serverTotalPages > 1 && allProducts.length <= pageSize)
    ? displayedProducts
    : displayedProducts.slice(startIndex, endIndex);

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (validCurrentPage <= 4) {
      return [1, 2, 3, 4, 5, '...', totalPages];
    }
    if (validCurrentPage >= totalPages - 3) {
      return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, '...', validCurrentPage - 1, validCurrentPage, validCurrentPage + 1, '...', totalPages];
  };

  const handlePageChange = (page) => {
    if (page < 1 || page > totalPages || page === validCurrentPage) return;
    setCurrentPage(page);
    const targetElement = document.querySelector('.gp-controls-bar') || document.querySelector('.gp-product-grid');
    if (targetElement) {
      targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 350, behavior: 'smooth' });
    }
  };

  const handleGenderTabChange = (g) => {
    setSelectedGender(g);
    setSelectedCategory('All');
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('category');
    setSearchParams(newParams);
    if (g === 'all') {
      navigate('/gender');
    } else {
      navigate(`/gender/${g}`);
    }
  };

  const handleAddToCart = (e, product) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated || product.inStock === false || (product.stockQuantity !== undefined && product.stockQuantity <= 0)) return;
    addToCart(product, {
      selectedColor: product.color || (Array.isArray(product.colors) && product.colors[0]?.name) || '',
      selectedSize: (Array.isArray(product.sizes) && product.sizes[0]) || '',
      quantity: 1,
      image: product.image || (Array.isArray(product.images) && product.images[0]) || '',
      sku: product.sku || '',
      stockQuantity: product.stockQuantity ?? 99
    });
    const key = product._id || product.id;
    setAddedFeedbackMap(prev => ({ ...prev, [key]: true }));
    setTimeout(() => {
      setAddedFeedbackMap(prev => ({ ...prev, [key]: false }));
    }, 1800);
  };

  const handleCategoryClick = (cat) => {
    setSelectedCategory(cat);
    const newParams = new URLSearchParams(searchParams);
    if (cat === 'All') {
      newParams.delete('category');
    } else {
      newParams.set('category', cat);
    }
    setSearchParams(newParams);
  };


  const heroInfo = GENDER_HERO_DATA[selectedGender] || GENDER_HERO_DATA.all;

  // Dynamic category tabs for the active gender
  const categoriesList = useMemo(() => {
    const list = getTopLevelCategoryTabs(selectedGender);
    if (selectedCategory && selectedCategory !== 'All' && !list.includes(selectedCategory)) {
      list.splice(1, 0, selectedCategory);
    }
    return list;
  }, [selectedGender, selectedCategory]);

  // Compute live product counts for each category pill
  const categoryCounts = useMemo(() => {
    const counts = {};
    counts['All'] = genderProducts.length;
    categoriesList.forEach(cat => {
      if (cat === 'All') return;
      counts[cat] = genderProducts.filter(item => isProductInCategory(item, cat)).length;
    });
    return counts;
  }, [genderProducts, categoriesList]);

  return (
    <div className="gender-page-container">
      {/* Common Header */}
      <Header />

      {/* Hero Section */}
      <section className="gp-hero" style={{ backgroundImage: `linear-gradient(135deg, rgba(255, 255, 255, 0.88), rgba(248, 244, 236, 0.94)), url(${heroInfo.bgImage})` }}>
        <div className="gp-hero-content">
          <span className="gp-hero-eyebrow">{heroInfo.eyebrow}</span>
          <h1 className="gp-hero-title">{heroInfo.title}</h1>
          <p className="gp-hero-subtitle">{heroInfo.subtitle}</p>
          <div className="gp-hero-badge">{heroInfo.badge}</div>
        </div>
      </section>

      {/* Gender Module Tabs */}
      <div className="gp-tabs-wrapper">
        <div className="gp-tabs-container">
          <button
            className={`gp-gender-tab ${selectedGender === 'all' ? 'active' : ''}`}
            onClick={() => handleGenderTabChange('all')}
          >
            <span className="tab-icon">✨</span>
            All Collections
          </button>
          <button
            className={`gp-gender-tab ${selectedGender === 'women' ? 'active' : ''}`}
            onClick={() => handleGenderTabChange('women')}
          >
            <span className="tab-icon">👗</span>
            Women's Collection
          </button>
          <button
            className={`gp-gender-tab ${selectedGender === 'men' ? 'active' : ''}`}
            onClick={() => handleGenderTabChange('men')}
          >
            <span className="tab-icon">👔</span>
            Men's Collection
          </button>
          <button
            className={`gp-gender-tab ${selectedGender === 'kids' ? 'active' : ''}`}
            onClick={() => handleGenderTabChange('kids')}
          >
            <span className="tab-icon">🧒</span>
            Kids' Collection
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="gp-main-body">
        {/* Controls bar: Sub-category chips & Sort */}
        <div className="gp-controls-bar">
          <div className="gp-category-chips">
            {categoriesList.map(cat => {
              const count = categoryCounts[cat] ?? 0;
              const isActive = (selectedCategory || 'All').toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  className={`gp-chip ${isActive ? 'active' : ''}`}
                  onClick={() => handleCategoryClick(cat)}
                >
                  <span>{cat}</span>
                  <span className="gp-chip-count">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="gp-sort-box">
            <label htmlFor="priceSortSelect">Sort By:</label>
            <select
              id="priceSortSelect"
              value={priceSort}
              onChange={e => setPriceSort(e.target.value)}
            >
              <option value="newest">Newest First</option>
              <option value="price-low-high">Price: Low to High</option>
              <option value="price-high-low">Price: High to Low</option>
            </select>
          </div>

          <div className="gp-sort-box">
            <label htmlFor="gpPageSizeSelect">Show:</label>
            <select
              id="gpPageSizeSelect"
              value={pageSize}
              onChange={e => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
            >
              <option value={8}>8 per page</option>
              <option value={12}>12 per page</option>
              <option value={24}>24 per page</option>
            </select>
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <Loader message={`Loading ${heroInfo.title}...`} />
        ) : displayedProducts.length === 0 ? (
          <div className="gp-empty-state">
            <div className="empty-icon">🛍️</div>
            <h3>No products found</h3>
            <p>We couldn't find any products in this collection matching your criteria.</p>
            <button className="gp-btn-reset" onClick={() => handleCategoryClick('All')}>
              Reset Filters
            </button>
          </div>
        ) : (
          <>
            <div className="gp-product-grid">
              {paginatedProducts.map(product => (
                <div key={product._id || product.id} className="gp-product-card">
                  <div className="gp-card-image-wrap">
                    <SafeImage
                      src={product.image || product.images?.[0] || placeholderSvg}
                      alt={product.name}
                      className="gp-card-img"
                    />
                    <div className="gp-gender-badge">{product.gender || 'Women'}</div>
                    {product.isNewProduct && <div className="gp-new-tag">NEW</div>}

                    <button
                      className={`gp-wishlist-btn ${isWishlisted(product._id || product.id) ? 'active' : ''}`}
                      onClick={() => toggleWishlist(product)}
                      title={isWishlisted(product._id || product.id) ? "Remove from wishlist" : "Add to wishlist"}
                    >
                      ♥
                    </button>
                  </div>

                  <div className="gp-card-details">
                    <span className="gp-card-category">{product.category || 'Traditional'}</span>
                    <h3 className="gp-card-title">
                      <Link to={`/product/${product._id || product.id}`}>{product.name}</Link>
                    </h3>

                    <div className="gp-card-price-row">
                      {(() => {
                        const priceInfo = getProductPriceInfo(product);
                        return (
                          <>
                            <span className={`gp-current-price ${priceInfo.hasOffer ? 'has-offer' : ''}`}>
                              {priceInfo.currency} {priceInfo.priceDisplay}
                            </span>
                            {priceInfo.hasOffer && priceInfo.originalPriceDisplay && (
                              <span className="gp-original-price">
                                {priceInfo.currency} {priceInfo.originalPriceDisplay}
                              </span>
                            )}
                            {priceInfo.hasOffer && priceInfo.discountPercentage && (
                              <span className="gp-discount-badge">
                                {priceInfo.discountPercentage}% OFF
                              </span>
                            )}
                          </>
                        );
                      })()}
                    </div>

                    <div className="gp-card-actions">
                      {isAuthenticated && (
                        <button
                          type="button"
                          className={`gp-btn-cart ${addedFeedbackMap[product._id || product.id] ? 'added-success' : ''}`}
                          disabled={product.inStock === false || (product.stockQuantity !== undefined && product.stockQuantity <= 0)}
                          onClick={(e) => handleAddToCart(e, product)}
                          title={product.inStock === false || (product.stockQuantity !== undefined && product.stockQuantity <= 0) ? 'Out of Stock' : 'Add to Shopping Bag'}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                            <line x1="3" y1="6" x2="21" y2="6" />
                          </svg>
                          {product.inStock === false || (product.stockQuantity !== undefined && product.stockQuantity <= 0)
                            ? 'Out of Stock'
                            : (addedFeedbackMap[product._id || product.id] ? '✓ Added' : 'Add to Cart')}
                        </button>
                      )}
                      <Link to={`/product/${product._id || product.id}`} className="gp-btn-view">
                        {isAuthenticated ? 'View' : 'View Details'}
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Gender Collection Pagination */}
            {totalPages > 1 && (
              <div className="gp-pagination">
                <button
                  className="gp-page-nav-btn"
                  disabled={validCurrentPage === 1}
                  onClick={() => handlePageChange(validCurrentPage - 1)}
                  aria-label="Previous Page"
                  title="Previous Page"
                >
                  ‹
                </button>
                {getPageNumbers().map((item, idx) =>
                  item === '...' ? (
                    <span key={`gp-dots-${idx}`} className="gp-page-dots">
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      className={`gp-page-num-btn ${validCurrentPage === item ? 'active' : ''}`}
                      onClick={() => handlePageChange(item)}
                      aria-label={`Go to page ${item}`}
                    >
                      {item}
                    </button>
                  )
                )}
                <button
                  className="gp-page-nav-btn"
                  disabled={validCurrentPage === totalPages}
                  onClick={() => handlePageChange(validCurrentPage + 1)}
                  aria-label="Next Page"
                  title="Next Page"
                >
                  ›
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
