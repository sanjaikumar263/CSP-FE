import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AdminSidebar from '../components/AdminSidebar';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config';
import { compressImage } from '../utils/imageCompressor';
import { getDepartmentHierarchy, findCategoryHierarchy } from '../data/categoriesData';
import SizeChartEditor from '../components/SizeChartEditor';
import { DEFAULT_SIZE_CHART, syncSizeChartWithSizes } from '../data/sizeChartPresets';
import './ProductAddPage.css';

let nextId = 100;

const PRESET_COLORS = [
  { name: 'Navy Blue', code: '#0A305D' },
  { name: 'Maroon', code: '#800000' },
  { name: 'Crimson Red', code: '#DC2626' },
  { name: 'Royal Blue', code: '#1D4ED8' },
  { name: 'Emerald Green', code: '#059669' },
  { name: 'Mustard Gold', code: '#D97706' },
  { name: 'Rose Pink', code: '#DB2777' },
  { name: 'Royal Purple', code: '#7C3AED' },
  { name: 'Classic Black', code: '#18181B' },
  { name: 'Pure White', code: '#FFFFFF' },
  { name: 'Cream / Beige', code: '#F5F5DC' },
  { name: 'Teal', code: '#0D9488' },
  { name: 'Olive Green', code: '#556B2F' },
  { name: 'Wine / Burgundy', code: '#722F37' },
  { name: 'Sunset Orange', code: '#EA580C' },
  { name: 'Lavender', code: '#A855F7' },
  { name: 'Peacock Blue', code: '#005F73' },
  { name: 'Coral Pink', code: '#F43F5E' },
  { name: 'Magenta', code: '#C026D3' },
  { name: 'Copper Rust', code: '#B45309' }
];

const PRESET_SIZES = [
  'Free Size', 'Unstitched', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL',
  '32', '34', '36', '38', '40', '42', '44', '46'
];

const SIZE_BUNDLES = [
  { label: 'Saree / Shawl', items: ['Free Size', 'Unstitched'] },
  { label: 'Standard Apparel (S - 2XL)', items: ['S', 'M', 'L', 'XL', '2XL'] },
  { label: 'Plus Sizes (3XL - 5XL)', items: ['3XL', '4XL', '5XL'] },
  { label: 'Kurta / Blouse (36 - 44)', items: ['36', '38', '40', '42', '44'] }
];

function generateVariantList(currentColors, currentSizes, existingVariants = [], baseSku = '', currentSizePrices = {}, basePrice = '', baseSalePrice = '') {
  if (currentColors.length === 0 && currentSizes.length === 0) {
    return [];
  }

  const cleanBaseSku = (baseSku || 'CSP').trim();
  const results = [];

  const getSizePrice = (sizeName) => {
    if (currentSizePrices && currentSizePrices[sizeName] && currentSizePrices[sizeName].price !== undefined && currentSizePrices[sizeName].price !== '') {
      return currentSizePrices[sizeName].price;
    }
    return basePrice || '';
  };

  const getSizeSalePrice = (sizeName) => {
    if (currentSizePrices && currentSizePrices[sizeName] && currentSizePrices[sizeName].salePrice !== undefined && currentSizePrices[sizeName].salePrice !== '') {
      return currentSizePrices[sizeName].salePrice;
    }
    return baseSalePrice || '';
  };

  // Case 1: Colors exist, no sizes selected (e.g. Sarees or Shawls with Free Size)
  if (currentColors.length > 0 && currentSizes.length === 0) {
    currentColors.forEach(c => {
      const match = existingVariants.find(
        v => v.color?.toLowerCase() === c.name?.toLowerCase()
      );
      const colorClean = c.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
      const defaultVariantSku = `${cleanBaseSku}-${colorClean}-FS`;

      if (match) {
        results.push({
          ...match,
          color: c.name,
          colorCode: c.code || '#0A305D',
          size: match.size || 'Free Size',
          price: match.price !== undefined && match.price !== '' ? match.price : getSizePrice(match.size || 'Free Size'),
          salePrice: match.salePrice !== undefined && match.salePrice !== '' ? match.salePrice : getSizeSalePrice(match.size || 'Free Size')
        });
      } else {
        results.push({
          id: `var-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
          color: c.name,
          colorCode: c.code || '#0A305D',
          size: 'Free Size',
          price: getSizePrice('Free Size'),
          salePrice: getSizeSalePrice('Free Size'),
          stockQuantity: 0,
          sku: defaultVariantSku,
          inStock: false
        });
      }
    });
    return results;
  }

  // Case 2: Sizes exist, no colors selected
  if (currentColors.length === 0 && currentSizes.length > 0) {
    currentSizes.forEach(s => {
      const match = existingVariants.find(
        v => v.size?.toLowerCase() === s?.toLowerCase()
      );
      const sizeClean = s.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
      const defaultVariantSku = `${cleanBaseSku}-STD-${sizeClean}`;

      if (match) {
        results.push({
          ...match,
          color: match.color || 'Standard Color',
          colorCode: match.colorCode || '#0A305D',
          size: s,
          price: match.price !== undefined && match.price !== '' ? match.price : getSizePrice(s),
          salePrice: match.salePrice !== undefined && match.salePrice !== '' ? match.salePrice : getSizeSalePrice(s)
        });
      } else {
        results.push({
          id: `var-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
          color: 'Standard Color',
          colorCode: '#0A305D',
          size: s,
          price: getSizePrice(s),
          salePrice: getSizeSalePrice(s),
          stockQuantity: 0,
          sku: defaultVariantSku,
          inStock: false
        });
      }
    });
    return results;
  }

  // Case 3: Both Colors and Sizes exist (Full Matrix)
  currentColors.forEach(c => {
    currentSizes.forEach(s => {
      const match = existingVariants.find(
        v => v.color?.toLowerCase() === c.name?.toLowerCase() && v.size?.toLowerCase() === s?.toLowerCase()
      );

      const colorClean = c.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
      const sizeClean = s.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
      const defaultVariantSku = `${cleanBaseSku}-${colorClean}-${sizeClean}`;

      if (match) {
        results.push({
          ...match,
          color: c.name,
          colorCode: c.code || '#0A305D',
          size: s,
          price: match.price !== undefined && match.price !== '' ? match.price : getSizePrice(s),
          salePrice: match.salePrice !== undefined && match.salePrice !== '' ? match.salePrice : getSizeSalePrice(s)
        });
      } else {
        results.push({
          id: `var-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
          color: c.name,
          colorCode: c.code || '#0A305D',
          size: s,
          price: getSizePrice(s),
          salePrice: getSizeSalePrice(s),
          stockQuantity: 0,
          sku: defaultVariantSku,
          inStock: false
        });
      }
    });
  });

  return results;
}

export default function ProductAddPage() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const replaceFileInputRef = useRef(null);
  const colorDirectInputRef = useRef(null);
  const toastTimeoutRef = useRef(null);
  const submitHandlerRef = useRef(null);
  const isSubmittingRef = useRef(false);

  const [isDragging, setIsDragging] = useState(false);
  const [thumbs, setThumbs] = useState([]);
  const [tags, setTags] = useState(['New Collection']);
  const [tagInput, setTagInput] = useState('');
  const [status, setStatus] = useState('published');
  const [activePart, setActivePart] = useState('seller'); // 'seller' | 'size' | 'delivery'
  const [toast, setToast] = useState({ show: false, msg: '', type: 'success' });
  const [editingThumbId, setEditingThumbId] = useState(null);

  // Active color tab in the Image Gallery: 'ALL' or Color Name
  const [activeImageColorTab, setActiveImageColorTab] = useState('ALL');
  // Store which color is being directly uploaded to via color section
  const [directColorTarget, setDirectColorTarget] = useState('');

  // Controlled Form State
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [deliveryType, setDeliveryType] = useState('free'); // 'free' | 'paid'
  const [deliveryCharge, setDeliveryCharge] = useState('');
  const [parcelWeight, setParcelWeight] = useState('1');
  const [parcelLength, setParcelLength] = useState('20');
  const [parcelWidth, setParcelWidth] = useState('15');
  const [parcelHeight, setParcelHeight] = useState('10');
  const [parcelNotes, setParcelNotes] = useState('Handle with care');
  const [parcelItemCategory, setParcelItemCategory] = useState('02');
  const [parcelHscode, setParcelHscode] = useState('');
  // Per-size parcel overrides: { [sizeStr]: { weight, length, width, height } }
  const [sizeParcelDetails, setSizeParcelDetails] = useState({});
  const [sku, setSku] = useState('');
  const [stockQuantity, setStockQuantity] = useState(0);
  const [gender, setGender] = useState('Women');
  const [selectedMainCat, setSelectedMainCat] = useState('Sarees');
  const [primaryCategory, setPrimaryCategory] = useState('Soft Silk & Pure Silks Sarees');
  const [selectedCategories, setSelectedCategories] = useState(['Soft Silk & Pure Silks Sarees']);
  const [showExtraTags, setShowExtraTags] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { token } = useAuth('admin');

  // Color & Size Variant Management State
  const [colors, setColors] = useState([]);
  const [sizes, setSizes] = useState([]);
  const [variants, setVariants] = useState([]);
  // Size-level price mapping: { [sizeStr]: { price: string, salePrice: string } }
  const [sizePrices, setSizePrices] = useState({});
  const [customColorName, setCustomColorName] = useState('');
  const [customColorCode, setCustomColorCode] = useState('#0A305D');
  const [customSizeInput, setCustomSizeInput] = useState('');
  const [bulkStockInput, setBulkStockInput] = useState('0');
  const [bulkPriceInput, setBulkPriceInput] = useState('');
  const [bulkSalePriceInput, setBulkSalePriceInput] = useState('');
  const [sizeChart, setSizeChart] = useState(DEFAULT_SIZE_CHART);

  // Fetch product by ID if in Edit Mode
  useEffect(() => {
    if (id) {
      const fetchProductDetails = async () => {
        try {
          const res = await fetch(`${API_BASE_URL}/products/${id}`);
          const data = await res.json();
          if (res.ok && data.success && data.data) {
            const p = data.data;
            setName(p.name || '');
            setDescription(p.description || '');
            const baseP = p.price !== undefined && p.price !== null ? p.price.toString() : '';
            const baseSp = p.salePrice !== undefined && p.salePrice !== null ? p.salePrice.toString() : '';
            setPrice(baseP);
            setSalePrice(baseSp);
            setSku(p.sku || '');
            setStockQuantity(p.stockQuantity ?? 0);
            const resolved = findCategoryHierarchy(p.category || (p.categories && p.categories[0]), p.gender || 'Women');
            setGender(resolved.gender);
            setSelectedMainCat(resolved.mainCategory);
            setPrimaryCategory(resolved.subCategory);
            setSelectedCategories(p.categories && p.categories.length > 0 ? p.categories : [resolved.subCategory]);
            setTags(p.tags || []);
            setStatus(p.status || 'published');

            // Handle colors
            let loadedColors = [];
            if (p.colors && Array.isArray(p.colors) && p.colors.length > 0) {
              loadedColors = p.colors.map((c, i) =>
                typeof c === 'string'
                  ? { id: `c-${i}`, name: c, code: '#0A305D' }
                  : { id: `c-${i}`, name: c.name || '', code: c.code || '#0A305D' }
              );
            } else if (p.color) {
              loadedColors = [{ id: 'c-1', name: p.color, code: '#0A305D' }];
            }
            setColors(loadedColors);

            // Handle sizes
            let loadedSizes = [];
            if (p.sizes && Array.isArray(p.sizes) && p.sizes.length > 0) {
              loadedSizes = p.sizes;
            } else if (p.variants && Array.isArray(p.variants) && p.variants.length > 0) {
              loadedSizes = [...new Set(p.variants.map(v => v.size).filter(Boolean))];
            }
            setSizes(loadedSizes);

            // Handle size prices
            const loadedSizePrices = {};
            if (Array.isArray(p.sizePrices)) {
              p.sizePrices.forEach(sp => {
                if (sp.size) {
                  loadedSizePrices[sp.size] = {
                    price: sp.price !== undefined && sp.price !== null ? sp.price.toString() : '',
                    salePrice: sp.salePrice !== undefined && sp.salePrice !== null ? sp.salePrice.toString() : ''
                  };
                }
              });
            }

            // Also check variants for per-size prices if sizePrices was not explicitly defined
            if (p.variants && Array.isArray(p.variants) && p.variants.length > 0) {
              p.variants.forEach(v => {
                if (v.size && !loadedSizePrices[v.size] && (v.price !== undefined || v.salePrice !== undefined)) {
                  loadedSizePrices[v.size] = {
                    price: v.price !== undefined && v.price !== null ? v.price.toString() : '',
                    salePrice: v.salePrice !== undefined && v.salePrice !== null ? v.salePrice.toString() : ''
                  };
                }
              });
            }

            // Default any missing loaded sizes to product base price
            loadedSizes.forEach(s => {
              if (!loadedSizePrices[s]) {
                loadedSizePrices[s] = {
                  price: baseP,
                  salePrice: baseSp
                };
              }
            });
            setSizePrices(loadedSizePrices);

            // Handle variants
            if (p.variants && Array.isArray(p.variants) && p.variants.length > 0) {
              setVariants(p.variants.map((v, i) => {
                const varPrice = v.price !== undefined && v.price !== null && v.price !== ''
                  ? v.price.toString()
                  : (loadedSizePrices[v.size]?.price || baseP);
                const varSalePrice = v.salePrice !== undefined && v.salePrice !== null && v.salePrice !== ''
                  ? v.salePrice.toString()
                  : (loadedSizePrices[v.size]?.salePrice || baseSp);

                return {
                  id: v.id || v._id || `v-${i}`,
                  color: v.color || '',
                  colorCode: v.colorCode || '#0A305D',
                  size: v.size || 'Free Size',
                  price: varPrice,
                  salePrice: varSalePrice,
                  stockQuantity: v.stockQuantity ?? 0,
                  sku: v.sku || '',
                  inStock: (v.stockQuantity ?? 0) > 0,
                  image: v.image || ''
                };
              }));
            } else {
              setVariants(generateVariantList(loadedColors, loadedSizes, [], p.sku || '', loadedSizePrices, baseP, baseSp));
            }

            // Build Thumbs with Color Association from colorImages and images
            const builtThumbs = [];
            const processedUrls = new Set();
            let thumbCounter = 1;

            if (p.colorImages && Array.isArray(p.colorImages)) {
              p.colorImages.forEach(ci => {
                const cName = ci.color || '';
                if (Array.isArray(ci.images)) {
                  ci.images.forEach(imgUrl => {
                    if (imgUrl && !processedUrls.has(imgUrl)) {
                      processedUrls.add(imgUrl);
                      builtThumbs.push({
                        id: thumbCounter++,
                        src: imgUrl,
                        public_id: imgUrl,
                        primary: builtThumbs.length === 0,
                        color: cName,
                        uploading: false
                      });
                    }
                  });
                }
              });
            }

            // Add any general images from p.images not already in colorImages
            const allImagesList = p.images && p.images.length > 0 ? p.images : (p.image ? [p.image] : []);
            allImagesList.forEach(imgUrl => {
              if (imgUrl && !processedUrls.has(imgUrl)) {
                processedUrls.add(imgUrl);
                builtThumbs.push({
                  id: thumbCounter++,
                  src: imgUrl,
                  public_id: imgUrl,
                  primary: builtThumbs.length === 0,
                  color: '',
                  uploading: false
                });
              }
            });

            if (p.sizeChart && p.sizeChart.sections) {
              setSizeChart(p.sizeChart);
            }

            const loadedDeliveryType = p.deliveryType === 'paid' ? 'paid' : 'free';
            setDeliveryType(loadedDeliveryType);
            setDeliveryCharge(
              loadedDeliveryType === 'paid' && p.deliveryCharge !== undefined && p.deliveryCharge !== null
                ? String(p.deliveryCharge)
                : ''
            );

            const loadedParcel = p.parcelDetails || {};
            setParcelWeight(loadedParcel.weight !== undefined && loadedParcel.weight !== null ? String(loadedParcel.weight) : '1');
            setParcelLength(loadedParcel.length !== undefined && loadedParcel.length !== null ? String(loadedParcel.length) : '20');
            setParcelWidth(loadedParcel.width !== undefined && loadedParcel.width !== null ? String(loadedParcel.width) : '15');
            setParcelHeight(loadedParcel.height !== undefined && loadedParcel.height !== null ? String(loadedParcel.height) : '10');
            setParcelNotes(loadedParcel.parcelNotes || 'Handle with care');
            setParcelItemCategory(loadedParcel.itemCategoryDetails || '02');
            setParcelHscode(loadedParcel.hscode || '');

            const loadedSizeParcels = {};
            if (Array.isArray(p.sizeParcelDetails)) {
              p.sizeParcelDetails.forEach(sp => {
                if (sp && sp.size) {
                  loadedSizeParcels[sp.size] = {
                    weight: sp.weight !== undefined && sp.weight !== null ? String(sp.weight) : '',
                    length: sp.length !== undefined && sp.length !== null ? String(sp.length) : '',
                    width: sp.width !== undefined && sp.width !== null ? String(sp.width) : '',
                    height: sp.height !== undefined && sp.height !== null ? String(sp.height) : ''
                  };
                }
              });
            }
            setSizeParcelDetails(loadedSizeParcels);

            setThumbs(builtThumbs);
          }
        } catch (err) {
          console.warn('API error fetching product details:', err);
          showToast('Failed to load product details', 'error', false);
        }
      };
      fetchProductDetails();
    }
  }, [id]);

  // Color Management Handlers
  const handleToggleColorPreset = (preset) => {
    const exists = colors.some(c => c.name.toLowerCase() === preset.name.toLowerCase());
    let nextColors;
    if (exists) {
      nextColors = colors.filter(c => c.name.toLowerCase() !== preset.name.toLowerCase());
      // Revert thumbs assigned to this removed color to general
      setThumbs(ts => ts.map(t => (t.color?.toLowerCase() === preset.name.toLowerCase() ? { ...t, color: '' } : t)));
      if (activeImageColorTab.toLowerCase() === preset.name.toLowerCase()) {
        setActiveImageColorTab('ALL');
      }
    } else {
      nextColors = [...colors, { id: `c-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`, name: preset.name, code: preset.code }];
    }
    setColors(nextColors);
    setVariants(prev => generateVariantList(nextColors, sizes, prev, sku, sizePrices, price, salePrice));
  };

  const handleAddCustomColor = (e) => {
    if (e) e.preventDefault();
    const raw = customColorName.trim();
    if (!raw) return;

    // Support comma-separated multiple colors entry (e.g. "Royal Blue, Emerald, Peach")
    const parts = raw.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
    let addedCount = 0;
    let nextColors = [...colors];

    parts.forEach(part => {
      const exists = nextColors.some(c => c.name.toLowerCase() === part.toLowerCase());
      if (!exists) {
        const matchingPreset = PRESET_COLORS.find(p => p.name.toLowerCase() === part.toLowerCase());
        const code = matchingPreset ? matchingPreset.code : (parts.length === 1 ? customColorCode : '#0A305D');
        nextColors.push({
          id: `c-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          name: part,
          code: code || '#0A305D'
        });
        addedCount++;
      }
    });

    if (addedCount === 0) {
      setToast({ show: true, msg: 'Color(s) already added!' });
      setTimeout(() => setToast({ show: false, msg: '' }), 1500);
      return;
    }

    setColors(nextColors);
    setVariants(prev => generateVariantList(nextColors, sizes, prev, sku, sizePrices, price, salePrice));
    setCustomColorName('');
    setToast({ show: true, msg: `Added ${addedCount} color${addedCount > 1 ? 's' : ''}!` });
    setTimeout(() => setToast({ show: false, msg: '' }), 1500);
  };

  const handleRemoveColor = (colorName) => {
    const nextColors = colors.filter(c => c.name.toLowerCase() !== colorName.toLowerCase());
    setColors(nextColors);
    setVariants(prev => generateVariantList(nextColors, sizes, prev, sku, sizePrices, price, salePrice));
    // Reset images assigned to removed color to unassigned
    setThumbs(ts => ts.map(t => (t.color?.toLowerCase() === colorName.toLowerCase() ? { ...t, color: '' } : t)));
    if (activeImageColorTab.toLowerCase() === colorName.toLowerCase()) {
      setActiveImageColorTab('ALL');
    }
  };

  const handleClearAllColors = () => {
    if (colors.length === 0) return;
    setColors([]);
    setVariants(prev => generateVariantList([], sizes, prev, sku, sizePrices, price, salePrice));
    setThumbs(ts => ts.map(t => ({ ...t, color: '' })));
    setActiveImageColorTab('ALL');
    setToast({ show: true, msg: 'Cleared all colors' });
    setTimeout(() => setToast({ show: false, msg: '' }), 1500);
  };

  // Size Management Handlers
  const handleScrollToSizes = () => {
    const el = document.getElementById('available-sizes-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('highlight-pulse');
      setTimeout(() => el.classList.remove('highlight-pulse'), 1800);
      const input = document.getElementById('custom-size-input');
      if (input) {
        setTimeout(() => input.focus(), 350);
      }
    }
  };

  const handleToggleSizePreset = (sizeStr) => {
    const exists = sizes.includes(sizeStr);
    let nextSizes;
    const nextSizePrices = { ...sizePrices };

    if (exists) {
      nextSizes = sizes.filter(s => s !== sizeStr);
      delete nextSizePrices[sizeStr];
    } else {
      nextSizes = [...sizes, sizeStr];
      if (!nextSizePrices[sizeStr]) {
        nextSizePrices[sizeStr] = { price: price || '', salePrice: salePrice || '' };
      }
    }
    setSizes(nextSizes);
    setSizePrices(nextSizePrices);
    setVariants(prev => generateVariantList(colors, nextSizes, prev, sku, nextSizePrices, price, salePrice));
    setSizeChart(prev => syncSizeChartWithSizes(prev, nextSizes));
  };

  const handleAddCustomSize = (e) => {
    if (e) e.preventDefault();
    const raw = customSizeInput.trim();
    if (!raw) return;

    // Support comma-separated multiple sizes (e.g. "38, 40, 42, 44" or "S, M, L, XL")
    const parts = raw.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
    let addedCount = 0;
    let nextSizes = [...sizes];
    const nextSizePrices = { ...sizePrices };

    parts.forEach(part => {
      if (!nextSizes.includes(part)) {
        nextSizes.push(part);
        if (!nextSizePrices[part]) {
          nextSizePrices[part] = { price: price || '', salePrice: salePrice || '' };
        }
        addedCount++;
      }
    });

    if (addedCount === 0) {
      setToast({ show: true, msg: 'Size(s) already added!' });
      setTimeout(() => setToast({ show: false, msg: '' }), 1500);
      return;
    }

    setSizes(nextSizes);
    setSizePrices(nextSizePrices);
    setVariants(prev => generateVariantList(colors, nextSizes, prev, sku, nextSizePrices, price, salePrice));
    setSizeChart(prev => syncSizeChartWithSizes(prev, nextSizes));
    setCustomSizeInput('');
    setToast({ show: true, msg: `Added ${addedCount} size${addedCount > 1 ? 's' : ''}!` });
    setTimeout(() => setToast({ show: false, msg: '' }), 1500);
  };

  const handleApplySizeBundle = (bundleItems) => {
    let nextSizes = [...sizes];
    const nextSizePrices = { ...sizePrices };
    let addedCount = 0;

    bundleItems.forEach(item => {
      if (!nextSizes.includes(item)) {
        nextSizes.push(item);
        if (!nextSizePrices[item]) {
          nextSizePrices[item] = { price: price || '', salePrice: salePrice || '' };
        }
        addedCount++;
      }
    });

    setSizes(nextSizes);
    setSizePrices(nextSizePrices);
    setVariants(prev => generateVariantList(colors, nextSizes, prev, sku, nextSizePrices, price, salePrice));
    setSizeChart(prev => syncSizeChartWithSizes(prev, nextSizes));
    setToast({ show: true, msg: `Added ${addedCount} size${addedCount > 1 ? 's' : ''} from bundle!` });
    setTimeout(() => setToast({ show: false, msg: '' }), 1500);
  };

  const handleRemoveSize = (sizeStr) => {
    const nextSizes = sizes.filter(s => s !== sizeStr);
    const nextSizePrices = { ...sizePrices };
    delete nextSizePrices[sizeStr];
    setSizes(nextSizes);
    setSizePrices(nextSizePrices);
    setVariants(prev => generateVariantList(colors, nextSizes, prev, sku, nextSizePrices, price, salePrice));
    setSizeChart(prev => syncSizeChartWithSizes(prev, nextSizes));
  };

  const handleClearAllSizes = () => {
    if (sizes.length === 0) return;
    setSizes([]);
    setSizePrices({});
    setVariants(prev => generateVariantList(colors, [], prev, sku, {}, price, salePrice));
    setSizeChart(prev => syncSizeChartWithSizes(prev, []));
    setToast({ show: true, msg: 'Cleared all sizes' });
    setTimeout(() => setToast({ show: false, msg: '' }), 1500);
  };

  // Size-Level Price Customization Handlers
  const handleSizePriceChange = (sizeName, val) => {
    setSizePrices(prev => ({
      ...prev,
      [sizeName]: {
        ...(prev[sizeName] || {}),
        price: val
      }
    }));
    // Synchronize all variant combinations that have this size
    setVariants(prev => prev.map(v => (v.size === sizeName ? { ...v, price: val } : v)));
  };

  const handleSizeSalePriceChange = (sizeName, val) => {
    setSizePrices(prev => ({
      ...prev,
      [sizeName]: {
        ...(prev[sizeName] || {}),
        salePrice: val
      }
    }));
    // Synchronize all variant combinations that have this size
    setVariants(prev => prev.map(v => (v.size === sizeName ? { ...v, salePrice: val } : v)));
  };

  const handleQuickPriceAdjustment = (sizeName, delta) => {
    const currentPrice = sizePrices[sizeName]?.price !== undefined && sizePrices[sizeName]?.price !== ''
      ? parseFloat(sizePrices[sizeName].price)
      : (parseFloat(price) || 0);
    const newPrice = Math.max(0, currentPrice + delta).toFixed(2);
    handleSizePriceChange(sizeName, newPrice);
    showToast(`Set ${sizeName} price to MYR ${newPrice}`, 'success', false);
  };

  const handleResetSizePrice = (sizeName) => {
    setSizePrices(prev => ({
      ...prev,
      [sizeName]: {
        price: price || '',
        salePrice: salePrice || ''
      }
    }));
    setVariants(prev => prev.map(v => (v.size === sizeName ? { ...v, price: price || '', salePrice: salePrice || '' } : v)));
    showToast(`Reset ${sizeName} to base price (MYR ${price || '0.00'})`, 'success', false);
  };

  const handleApplyBasePriceToAllSizes = () => {
    const updated = {};
    sizes.forEach(s => {
      updated[s] = { price: price || '', salePrice: salePrice || '' };
    });
    setSizePrices(updated);
    setVariants(prev => prev.map(v => ({ ...v, price: price || '', salePrice: salePrice || '' })));
    showToast(`Applied base price (MYR ${price || '0.00'}) to all sizes!`, 'success', false);
  };

  const PLUS_SIZES = ['3XL', '4XL', '5XL', '42', '44', '46'];

  const handleApplyPlusSizeSurcharge = (surcharge = 20) => {
    const baseNum = parseFloat(price) || 0;
    let affectedCount = 0;
    const updated = { ...sizePrices };

    sizes.forEach(s => {
      if (PLUS_SIZES.includes(s)) {
        const current = updated[s]?.price !== undefined && updated[s].price !== '' ? parseFloat(updated[s].price) : baseNum;
        const newPrice = (current + surcharge).toFixed(2);
        updated[s] = {
          ...(updated[s] || {}),
          price: newPrice
        };
        affectedCount++;
      }
    });

    if (affectedCount === 0) {
      showToast('No Plus Sizes (3XL, 4XL, 5XL, 42, 44, 46) found in selected sizes.', 'error', false);
      return;
    }

    setSizePrices(updated);
    setVariants(prev => prev.map(v => {
      if (PLUS_SIZES.includes(v.size) && updated[v.size]?.price) {
        return { ...v, price: updated[v.size].price };
      }
      return v;
    }));
    showToast(`Added +MYR ${surcharge} surcharge to ${affectedCount} plus size${affectedCount > 1 ? 's' : ''}!`, 'success', false);
  };

  // Variant Stock, Price & SKU Management
  const handleVariantStockChange = (varId, val) => {
    const num = Math.max(0, parseInt(val, 10) || 0);
    setVariants(prev => prev.map(v => v.id === varId ? { ...v, stockQuantity: num, inStock: num > 0 } : v));
  };

  const handleVariantPriceChange = (varId, val) => {
    setVariants(prev => prev.map(v => v.id === varId ? { ...v, price: val } : v));
  };

  const handleVariantSalePriceChange = (varId, val) => {
    setVariants(prev => prev.map(v => v.id === varId ? { ...v, salePrice: val } : v));
  };

  const handleVariantSkuChange = (varId, val) => {
    setVariants(prev => prev.map(v => v.id === varId ? { ...v, sku: val } : v));
  };

  const handleDeleteVariant = (varId) => {
    setVariants(prev => prev.filter(v => v.id !== varId));
  };

  const handleApplyBulkStock = () => {
    const num = Math.max(0, parseInt(bulkStockInput, 10) || 0);
    setVariants(prev => prev.map(v => ({ ...v, stockQuantity: num, inStock: num > 0 })));
    showToast(`Set stock to ${num} for all combinations!`, 'success', false);
  };

  const handleApplyBulkPrice = () => {
    if (!bulkPriceInput || isNaN(parseFloat(bulkPriceInput))) {
      showToast('Please enter a valid price to apply in bulk', 'error', false);
      return;
    }
    const formatted = parseFloat(bulkPriceInput).toFixed(2);
    const updatedSizePrices = {};
    sizes.forEach(s => {
      updatedSizePrices[s] = {
        price: formatted,
        salePrice: bulkSalePriceInput ? parseFloat(bulkSalePriceInput).toFixed(2) : (sizePrices[s]?.salePrice || '')
      };
    });
    setSizePrices(updatedSizePrices);
    setVariants(prev => prev.map(v => ({
      ...v,
      price: formatted,
      salePrice: bulkSalePriceInput ? parseFloat(bulkSalePriceInput).toFixed(2) : v.salePrice
    })));
    showToast(`Set regular price to MYR ${formatted} for all combinations!`, 'success', false);
  };

  // Calculate dynamic price range across all sizes and combinations
  const getPriceRangeSummary = () => {
    const allPrices = [];
    if (price && !isNaN(parseFloat(price)) && parseFloat(price) > 0) {
      allPrices.push(parseFloat(price));
    }
    sizes.forEach(s => {
      const sp = sizePrices[s];
      if (sp?.price && !isNaN(parseFloat(sp.price)) && parseFloat(sp.price) > 0) {
        allPrices.push(parseFloat(sp.price));
      }
    });
    variants.forEach(v => {
      if (v.price && !isNaN(parseFloat(v.price)) && parseFloat(v.price) > 0) {
        allPrices.push(parseFloat(v.price));
      }
    });

    if (allPrices.length === 0) return null;
    const min = Math.min(...allPrices);
    const max = Math.max(...allPrices);
    const hasMultiplePrices = max > min + 0.001;

    return {
      min: min.toFixed(2),
      max: max.toFixed(2),
      hasMultiplePrices
    };
  };

  const priceRange = getPriceRangeSummary();

  // Category Cascading Handlers
  const currentGroups = getDepartmentHierarchy(gender);
  const activeGroup = currentGroups.find(g => g.name === selectedMainCat) || currentGroups[0];
  const availableSubCategories = activeGroup?.items || [];

  const handleGenderChange = (newGender) => {
    setGender(newGender);
    const groups = getDepartmentHierarchy(newGender);
    const firstGroup = groups[0];
    const firstSub = firstGroup ? firstGroup.items[0] : '';
    setSelectedMainCat(firstGroup?.name || '');
    setPrimaryCategory(firstSub);
    setSelectedCategories([firstSub]);
  };

  const handleMainCatChange = (mainCatName) => {
    setSelectedMainCat(mainCatName);
    const group = currentGroups.find(g => g.name === mainCatName);
    const firstSub = group ? group.items[0] : '';
    setPrimaryCategory(firstSub);
    setSelectedCategories([firstSub]);
  };

  const handleSubCatChange = (subCatName) => {
    setPrimaryCategory(subCatName);
    setSelectedCategories(prev => {
      if (prev.includes(subCatName)) return prev;
      return [subCatName, ...prev.filter(c => c !== primaryCategory)];
    });
  };

  const toggleCategory = (cat) => {
    setSelectedCategories(prev => {
      if (prev.includes(cat)) {
        if (cat === primaryCategory) return prev;
        return prev.filter(c => c !== cat);
      }
      return [...prev, cat];
    });
  };

  // Color-Based Image Upload and Management
  const makePrimary = (id) => {
    setThumbs(ts => {
      const found = ts.find(t => t.id === id);
      const rest = ts.filter(t => t.id !== id).map(t => ({ ...t, primary: false }));
      return [{ ...found, primary: true }, ...rest];
    });
  };

  const handleImageColorChange = (thumbId, newColor) => {
    setThumbs(ts => ts.map(t => (t.id === thumbId ? { ...t, color: newColor } : t)));
    setToast({ show: true, msg: newColor ? `Assigned to ${newColor}` : 'Set to General photo' });
    setTimeout(() => setToast({ show: false, msg: '' }), 1200);
  };

  const triggerDirectColorUpload = (colorName) => {
    setDirectColorTarget(colorName);
    setActiveImageColorTab(colorName);
    if (colorDirectInputRef.current) {
      colorDirectInputRef.current.value = '';
      colorDirectInputRef.current.click();
    }
  };

  // Upload new images (optionally assigned to a specific color)
  const addThumbs = async (files, assignedColor = '') => {
    const targetColor = assignedColor || (activeImageColorTab !== 'ALL' ? activeImageColorTab : '');

    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;

      const reader = new FileReader();
      reader.onload = async (e) => {
        const localSrc = e.target.result;
        const tempId = nextId++;

        setThumbs(ts => {
          const isFirst = ts.length === 0;
          return [...ts, {
            id: tempId,
            src: localSrc,
            primary: isFirst,
            color: targetColor,
            uploading: true
          }];
        });

        try {
          const compressedFile = await compressImage(file);
          const formData = new FormData();
          formData.append('image', compressedFile);

          const res = await fetch(`${API_BASE_URL}/upload`, {
            method: 'POST',
            headers: {
              ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            },
            body: formData
          });

          const data = await res.json();
          if (res.ok && data.success && data.url) {
            setThumbs(ts => ts.map(t => t.id === tempId ? {
              ...t,
              src: data.url,
              public_id: data.public_id || data.url,
              color: targetColor,
              uploading: false
            } : t));
          } else {
            setThumbs(ts => ts.map(t => t.id === tempId ? { ...t, uploading: false } : t));
          }
        } catch (err) {
          console.warn('Upload API warning, using local preview:', err);
          setThumbs(ts => ts.map(t => t.id === tempId ? { ...t, uploading: false } : t));
        }
      };
      reader.readAsDataURL(file);
    });
  };

  // DELETE Image from server & local state
  const removeThumb = async (thumbId) => {
    const targetThumb = thumbs.find(t => t.id === thumbId);

    if (targetThumb && (targetThumb.public_id || (targetThumb.src && targetThumb.src.startsWith('http')))) {
      try {
        await fetch(`${API_BASE_URL}/upload`, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ public_id: targetThumb.public_id || targetThumb.src })
        });
      } catch (err) {
        console.warn('API warning deleting image:', err);
      }
    }

    setThumbs(ts => {
      const next = ts.filter(t => t.id !== thumbId);
      if (next.length && ts.find(t => t.id === thumbId)?.primary) {
        return next.map((t, i) => ({ ...t, primary: i === 0 }));
      }
      return next;
    });
  };

  // Edit / Replace Image
  const triggerReplaceThumb = (thumbId) => {
    setEditingThumbId(thumbId);
    if (replaceFileInputRef.current) {
      replaceFileInputRef.current.value = '';
      replaceFileInputRef.current.click();
    }
  };

  const handleReplaceFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !editingThumbId) return;
    if (!file.type.startsWith('image/')) return;

    const targetThumb = thumbs.find(t => t.id === editingThumbId);
    if (!targetThumb) return;

    setThumbs(ts => ts.map(t => t.id === editingThumbId ? { ...t, uploading: true } : t));

    try {
      const compressedFile = await compressImage(file);
      const formData = new FormData();
      formData.append('image', compressedFile);
      if (targetThumb.public_id || targetThumb.src) {
        formData.append('old_public_id', targetThumb.public_id || targetThumb.src);
      }

      const res = await fetch(`${API_BASE_URL}/upload`, {
        method: 'PUT',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: formData
      });

      const data = await res.json();
      if (res.ok && data.success && data.url) {
        setThumbs(ts => ts.map(t => t.id === editingThumbId ? {
          ...t,
          src: data.url,
          public_id: data.public_id || data.url,
          uploading: false
        } : t));
        showToast('Image replaced on Cloudinary!', false);
      } else {
        setThumbs(ts => ts.map(t => t.id === editingThumbId ? { ...t, uploading: false } : t));
        showToast(data.message || 'Failed to replace image', 'error', false);
      }
    } catch (err) {
      console.warn('Error replacing image:', err);
      setThumbs(ts => ts.map(t => t.id === editingThumbId ? { ...t, uploading: false } : t));
      showToast('Error uploading replacement image', 'error', false);
    } finally {
      setEditingThumbId(null);
    }
  };

  const handleTagKey = (e) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault();
      setTags(t => [...t, tagInput.trim()]);
      setTagInput('');
    }
  };

  const showToast = (msg, type = 'success', shouldNavigate = false) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToast({ show: true, msg, type });
    toastTimeoutRef.current = setTimeout(() => {
      setToast({ show: false, msg: '', type: 'success' });
      // Only navigate on success, NEVER on error
      if (shouldNavigate && type === 'success') {
        navigate('/admin/products');
      }
    }, type === 'error' ? 3500 : 1500);
  };

  const closeToast = () => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToast({ show: false, msg: '', type: 'success' });
  };

  const switchPart = (partKey) => {
    setActivePart(partKey);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Submit Product to Backend
  const handleSubmitProduct = async (targetStatus = status) => {
    // 1. Validation for Published status
    if (targetStatus === 'published') {
      if (!name.trim()) {
        setActivePart('seller');
        showToast('Please enter a product name before publishing', 'error', false);
        return;
      }
      if (!price || isNaN(parseFloat(price)) || parseFloat(price) <= 0) {
        setActivePart('seller');
        showToast('Please enter a valid base price before publishing', 'error', false);
        return;
      }

      // Validate size-level prices if specified
      for (const s of sizes) {
        const sp = sizePrices[s];
        if (sp?.price && (isNaN(parseFloat(sp.price)) || parseFloat(sp.price) <= 0)) {
          setActivePart('size');
          showToast(`Please enter a valid regular price for size ${s}`, 'error', false);
          return;
        }
        if (sp?.salePrice && (isNaN(parseFloat(sp.salePrice)) || parseFloat(sp.salePrice) < 0)) {
          setActivePart('size');
          showToast(`Sale price for size ${s} must be a valid positive number`, 'error', false);
          return;
        }
        if (sp?.salePrice && sp?.price && parseFloat(sp.salePrice) > parseFloat(sp.price)) {
          setActivePart('size');
          showToast(`Sale price for size ${s} cannot be greater than its regular price`, 'error', false);
          return;
        }
      }
    } else if (targetStatus === 'draft') {
      if (price && (isNaN(parseFloat(price)) || parseFloat(price) < 0)) {
        setActivePart('seller');
        showToast('Please enter a valid price for the draft', 'error', false);
        return;
      }
    }

    if (salePrice && (isNaN(parseFloat(salePrice)) || parseFloat(salePrice) < 0)) {
      setActivePart('seller');
      showToast('Sale price must be a valid positive number', 'error', false);
      return;
    }

    if (salePrice && price && parseFloat(salePrice) > parseFloat(price)) {
      setActivePart('seller');
      showToast('Sale price cannot be greater than the regular price', 'error', false);
      return;
    }

    if (deliveryType === 'paid') {
      const parsedDelivery = parseFloat(deliveryCharge);
      if (!deliveryCharge || isNaN(parsedDelivery) || parsedDelivery <= 0) {
        setActivePart('delivery');
        showToast('Please enter a valid delivery charge amount in RM (greater than 0)', 'error', false);
        return;
      }
    }

    setIsSubmitting(true);
    setStatus(targetStatus);

    const imageUrls = thumbs.map(t => t.src).filter(Boolean);
    const primaryImg = thumbs.find(t => t.primary)?.src || (imageUrls.length > 0 ? imageUrls[0] : '');
    const mainCat = primaryCategory || selectedCategories[0] || 'Soft Silk & Pure Silks Sarees';

    const totalVariantStock = variants.length > 0
      ? variants.reduce((sum, v) => sum + (parseInt(v.stockQuantity, 10) || 0), 0)
      : (parseInt(stockQuantity, 10) || 0);

    // Build sizePrices mapping
    const sizePricesPayload = sizes.map(s => {
      const sp = sizePrices[s];
      const sPrice = sp?.price !== undefined && sp.price !== ''
        ? parseFloat(sp.price)
        : (parseFloat(price) || 0);
      const sSalePrice = sp?.salePrice !== undefined && sp.salePrice !== ''
        ? parseFloat(sp.salePrice)
        : (salePrice ? parseFloat(salePrice) : null);

      return {
        size: s,
        price: sPrice,
        salePrice: sSalePrice
      };
    });

    // Build colorImages mapping
    const colorImagesPayload = colors.map(c => {
      const matchingImgs = thumbs
        .filter(t => t.color && t.color.toLowerCase() === c.name.toLowerCase() && t.src)
        .map(t => t.src);
      return {
        color: c.name,
        colorCode: c.code || '#0A305D',
        images: matchingImgs
      };
    }).filter(ci => ci.images.length > 0);

    // Build variants with linked color images and size/variant prices
    const cleanSku = (sku || 'CSP').trim();
    const formattedVariants = variants.map(v => {
      const colorImgs = thumbs.filter(t => t.color && t.color.toLowerCase() === v.color.toLowerCase() && t.src);
      const varImg = colorImgs.length > 0 ? colorImgs[0].src : primaryImg;

      const vPrice = v.price !== undefined && v.price !== '' && v.price !== null
        ? parseFloat(v.price)
        : (sizePrices[v.size]?.price !== undefined && sizePrices[v.size].price !== ''
          ? parseFloat(sizePrices[v.size].price)
          : (parseFloat(price) || 0));

      const vSalePrice = v.salePrice !== undefined && v.salePrice !== '' && v.salePrice !== null
        ? parseFloat(v.salePrice)
        : (sizePrices[v.size]?.salePrice !== undefined && sizePrices[v.size].salePrice !== ''
          ? parseFloat(sizePrices[v.size].salePrice)
          : (salePrice ? parseFloat(salePrice) : null));

      return {
        id: v.id,
        color: v.color,
        colorCode: v.colorCode || '#0A305D',
        size: v.size,
        price: vPrice,
        salePrice: vSalePrice,
        stockQuantity: Math.max(0, parseInt(v.stockQuantity, 10) || 0),
        sku: v.sku || `${cleanSku}-${v.color.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase()}-${v.size.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase()}`,
        inStock: (parseInt(v.stockQuantity, 10) || 0) > 0,
        image: varImg
      };
    });

    const productPayload = {
      name: name.trim() || (targetStatus === 'draft' ? 'Untitled Draft Product' : 'New Product'),
      description: description.trim(),
      price: parseFloat(price) || 0,
      salePrice: salePrice ? parseFloat(salePrice) : null,
      sku: cleanSku || `CSP-${Date.now().toString().slice(-6)}`,
      stockQuantity: totalVariantStock,
      category: mainCat,
      categories: selectedCategories.length > 0 ? selectedCategories : [mainCat],
      gender: gender || 'Women',
      images: imageUrls,
      image: primaryImg,
      tags: tags,
      status: targetStatus,
      currency: 'MYR',
      inStock: totalVariantStock > 0,
      color: colors.length > 0 ? colors[0].name : '',
      colors: colors.map(c => ({ name: c.name, code: c.code || '#0A305D' })),
      sizes: sizes,
      sizePrices: sizePricesPayload,
      colorImages: colorImagesPayload,
      variants: formattedVariants,
      sizeChart: sizeChart,
      deliveryType: deliveryType,
      deliveryCharge: deliveryType === 'paid' ? Number(parseFloat(deliveryCharge).toFixed(2)) : 0,
      parcelDetails: {
        weight: parseFloat(parcelWeight) > 0 ? Number(parseFloat(parcelWeight).toFixed(2)) : 1,
        length: parseFloat(parcelLength) > 0 ? Number(parseFloat(parcelLength).toFixed(2)) : 20,
        width: parseFloat(parcelWidth) > 0 ? Number(parseFloat(parcelWidth).toFixed(2)) : 15,
        height: parseFloat(parcelHeight) > 0 ? Number(parseFloat(parcelHeight).toFixed(2)) : 10,
        parcelNotes: (parcelNotes || 'Handle with care').trim(),
        itemCategoryDetails: (parcelItemCategory || '02').trim(),
        hscode: (parcelHscode || '').trim()
      },
      sizeParcelDetails: sizes
        .map(s => {
          const sp = sizeParcelDetails[s] || {};
          const toOptNum = (v) => (v !== undefined && v !== '' && parseFloat(v) > 0 ? Number(parseFloat(v).toFixed(2)) : null);
          const w = toOptNum(sp.weight);
          const l = toOptNum(sp.length);
          const wd = toOptNum(sp.width);
          const h = toOptNum(sp.height);
          if (w === null && l === null && wd === null && h === null) return null;
          return { size: s, weight: w, length: l, width: wd, height: h };
        })
        .filter(Boolean)
    };

    const url = isEditMode ? `${API_BASE_URL}/products/${id}` : `${API_BASE_URL}/products`;
    const method = isEditMode ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(productPayload)
      });

      const data = await res.json();

      if (res.ok && data.success) {
        showToast(
          isEditMode
            ? 'Product updated successfully!'
            : (targetStatus === 'draft' ? 'Draft saved to database!' : 'Product published successfully!'),
          'success',
          true // Only navigate on success
        );
      } else {
        // Backend API returned error response - show in RED toast and DO NOT navigate
        const errorMsg = data.message || data.error || (isEditMode ? 'Failed to update product' : 'Failed to save product');
        showToast(errorMsg, 'error', false);
      }
    } catch (err) {
      console.error('Backend API connection error:', err);
      // Network or connection error - show in RED toast and DO NOT navigate
      const errorMsg = err.message ? `Connection error: ${err.message}` : 'Failed to connect to backend server. Please try again.';
      showToast(errorMsg, 'error', false);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Keep latest submit handler and submitting flag synced for Ctrl+S / Cmd+S shortcut
  submitHandlerRef.current = () => handleSubmitProduct(status);
  isSubmittingRef.current = isSubmitting;

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (isSubmittingRef.current) return;
        submitHandlerRef.current?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Filtered thumbnails according to selected color tab
  const displayedThumbs = activeImageColorTab === 'ALL'
    ? thumbs
    : thumbs.filter(t => t.color && t.color.toLowerCase() === activeImageColorTab.toLowerCase());

  const getColorCode = (colorName) => {
    if (!colorName) return '#94A3B8';
    const found = colors.find(c => c.name.toLowerCase() === colorName.toLowerCase())
      || PRESET_COLORS.find(p => p.name.toLowerCase() === colorName.toLowerCase());
    return found ? found.code : '#0A305D';
  };

  return (
    <div className="shell">
      <AdminSidebar />
      <main>
        <Link className="back-link" to="/admin/products">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M11 18l-6-6 6-6"/>
          </svg>
          Back to Products
        </Link>

        <div className="topbar">
          <div>
            <h1>{isEditMode ? 'Edit Product' : 'Add New Product'}</h1>
            <div className="sub">
              {isEditMode
                ? 'Update product details, color-based images, pricing, and stock.'
                : 'Fill in the details below to list a new saree or garment.'}
            </div>
          </div>
          <div className="top-actions">
            <button
              className="btn-outline"
              disabled={isSubmitting}
              onClick={() => handleSubmitProduct('draft')}
            >
              {isSubmitting ? 'Saving...' : 'Save as Draft'}
            </button>
            <button
              className="btn-gold"
              disabled={isSubmitting}
              onClick={() => handleSubmitProduct('published')}
              title={isEditMode ? 'Update Product (Ctrl+S)' : 'Publish Product (Ctrl+S)'}
            >
              {isSubmitting
                ? (isEditMode ? 'Updating...' : 'Publishing...')
                : (isEditMode ? 'Update Product' : 'Publish Product')}
            </button>
          </div>
        </div>

        {/* 3-Part Stepper Navigation */}
        <div className="part-stepper-bar" role="tablist" aria-label="Product form sections">
          <button
            type="button"
            role="tab"
            aria-selected={activePart === 'seller'}
            className={`part-step-btn ${activePart === 'seller' ? 'active' : ''} ${name.trim() && price ? 'completed' : ''}`}
            onClick={() => switchPart('seller')}
          >
            <span className="part-step-num">{name.trim() && price && activePart !== 'seller' ? '✓' : '1'}</span>
            <span className="part-step-text">
              <span className="part-step-title">Seller Part</span>
              <span className="part-step-sub">Product Info, Photos, Price &amp; Category</span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activePart === 'size'}
            className={`part-step-btn ${activePart === 'size' ? 'active' : ''} ${variants.length > 0 ? 'completed' : ''}`}
            onClick={() => switchPart('size')}
          >
            <span className="part-step-num">{variants.length > 0 && activePart !== 'size' ? '✓' : '2'}</span>
            <span className="part-step-text">
              <span className="part-step-title">
                Size Part {sizes.length > 0 ? `(${sizes.length})` : ''}
              </span>
              <span className="part-step-sub">Colors, Sizes, Stock &amp; Size Chart</span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activePart === 'delivery'}
            className={`part-step-btn ${activePart === 'delivery' ? 'active' : ''}`}
            onClick={() => switchPart('delivery')}
          >
            <span className="part-step-num">3</span>
            <span className="part-step-text">
              <span className="part-step-title">
                Delivery Part ({deliveryType === 'paid' && deliveryCharge ? `RM ${deliveryCharge}` : 'Free'})
              </span>
              <span className="part-step-sub">Delivery Charges &amp; Pos Malaysia Parcel</span>
            </span>
          </button>
        </div>

        {/* Keep file inputs mounted across all parts so uploads work from any tab */}
        <input
          type="file" ref={fileInputRef} accept="image/*" multiple style={{ display: 'none' }}
          onChange={e => { addThumbs(e.target.files); e.target.value = ''; }}
        />
        <input
          type="file" ref={replaceFileInputRef} accept="image/*" style={{ display: 'none' }}
          onChange={handleReplaceFileChange}
        />
        <input
          type="file" ref={colorDirectInputRef} accept="image/*" multiple style={{ display: 'none' }}
          onChange={e => {
            if (directColorTarget) {
              addThumbs(e.target.files, directColorTarget);
            }
            e.target.value = '';
          }}
        />

        <div className="grid" style={activePart !== 'seller' ? { gridTemplateColumns: '1fr' } : undefined}>
          {/* Main Column */}
          <div>
            {activePart === 'seller' && (
              <>
            {/* General Info Panel */}
            <div className="panel">
              <h3>General Information</h3>
              <div className="phint">The name and description customers will see on the product page.</div>
              <div className="field">
                <label htmlFor="pname">Product name *</label>
                <input
                  type="text"
                  id="pname"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Pure Kanchipuram Soft Silk Saree…"
                />
              </div>
              <div className="field">
                <label htmlFor="pdesc">Description</label>
                <textarea
                  id="pdesc"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Enter product detailed description..."
                />
              </div>
            </div>

            {/* Product Images Panel with COLOR-BASED UPLOADER */}
            <div className="panel image-master-panel">
              <div className="panel-header-row">
                <div>
                  <h3>Product Images &amp; Color Photo Gallery</h3>
                  <div className="phint" style={{ marginBottom: 0 }}>
                    Upload photos and assign them to specific colors so shoppers see the right photo when switching colors.
                  </div>
                </div>
                <div className="combination-count-pill">
                  {thumbs.length} {thumbs.length === 1 ? 'Photo' : 'Photos'}
                </div>
              </div>

              {/* Color Image Filter Tabs */}
              <div className="color-gallery-tabs-wrap">
                <div className="color-gallery-tabs-label">Filter &amp; Upload by Color:</div>
                <div className="color-gallery-tabs-list">
                  <button
                    type="button"
                    className={`color-img-tab-btn ${activeImageColorTab === 'ALL' ? 'active' : ''}`}
                    onClick={() => setActiveImageColorTab('ALL')}
                  >
                    <span>All Images ({thumbs.length})</span>
                  </button>

                  {colors.map(c => {
                    const countForColor = thumbs.filter(t => t.color && t.color.toLowerCase() === c.name.toLowerCase()).length;
                    const isActive = activeImageColorTab.toLowerCase() === c.name.toLowerCase();
                    return (
                      <button
                        key={c.id || c.name}
                        type="button"
                        className={`color-img-tab-btn ${isActive ? 'active' : ''}`}
                        onClick={() => setActiveImageColorTab(c.name)}
                      >
                        <span className="tab-color-dot" style={{ backgroundColor: c.code || '#0A305D' }}></span>
                        <span>{c.name}</span>
                        <span className="tab-color-count">({countForColor})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dropzone with Dynamic Context */}
              <div
                className={`dropzone${isDragging ? ' drag' : ''}`}
                onClick={() => fileInputRef.current.click()}
                onDragEnter={e => { e.preventDefault(); setIsDragging(true); }}
                onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={e => { e.preventDefault(); setIsDragging(false); }}
                onDrop={e => { e.preventDefault(); setIsDragging(false); addThumbs(e.dataTransfer.files); }}
              >
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ margin: '0 auto 10px', display: 'block' }}>
                  <path d="M12 16V4M12 4l-4 4M12 4l4 4"/>
                  <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>
                </svg>
                <div className="t1">
                  {activeImageColorTab === 'ALL'
                    ? 'Drag images here, or click to browse'
                    : (
                      <span>
                        Upload photos for <strong style={{ color: getColorCode(activeImageColorTab) }}>{activeImageColorTab}</strong>
                      </span>
                    )
                  }
                </div>
                <div className="t2">
                  {activeImageColorTab === 'ALL'
                    ? 'PNG, JPG, or WEBP up to 10MB each. Assign to specific colors anytime below.'
                    : `Any photos dropped here will be linked to ${activeImageColorTab}.`}
                </div>
              </div>

              {/* Thumbnails Grid with Color Tag Selector on each image */}
              {displayedThumbs.length > 0 ? (
                <div className="thumb-grid">
                  {displayedThumbs.map(t => (
                    <div key={t.id} className="thumb-card" data-primary={t.primary}>
                      <div className="thumb-img-wrapper">
                        {t.src
                          ? <img src={t.src} alt="" className="thumb-img" />
                          : <div className="swatch-fill" style={{ background: '#CBD5E1' }}></div>
                        }

                        {t.uploading && (
                          <div className="thumb-loading-overlay">
                            <div className="spinner"></div>
                            <span>Uploading...</span>
                          </div>
                        )}

                        {t.primary && <span className="primary-badge">★ Main Photo</span>}

                        <div className="thumb-actions-overlay">
                          {!t.primary && (
                            <button
                              type="button"
                              className="set-primary-btn"
                              onClick={() => makePrimary(t.id)}
                            >
                              Set Main
                            </button>
                          )}
                          <button
                            type="button"
                            className="edit-image-btn"
                            title="Replace Image"
                            onClick={(e) => { e.stopPropagation(); triggerReplaceThumb(t.id); }}
                          >
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                            </svg>
                            Edit
                          </button>
                        </div>

                        <button
                          type="button"
                          className="remove-btn"
                          aria-label="Remove image"
                          title="Delete Image"
                          onClick={(e) => { e.stopPropagation(); removeThumb(t.id); }}
                        >
                          ×
                        </button>
                      </div>

                      {/* Color Selector for each individual image */}
                      <div className="thumb-color-control">
                        <span
                          className="thumb-color-indicator-dot"
                          style={{ backgroundColor: getColorCode(t.color) }}
                          title={t.color || 'General / All Colors'}
                        />
                        <select
                          className="thumb-color-dropdown-select"
                          value={t.color || ''}
                          onChange={(e) => handleImageColorChange(t.id, e.target.value)}
                          title="Assign this photo to a specific color"
                        >
                          <option value="">General (All Colors)</option>
                          {colors.map(c => (
                            <option key={c.id || c.name} value={c.name}>
                              ● {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-thumbs-notice">
                  {activeImageColorTab === 'ALL' ? (
                    <span>No product images uploaded yet. Drag &amp; drop photos above.</span>
                  ) : (
                    <span>No photos uploaded for <strong>{activeImageColorTab}</strong> yet. Click the upload area above to add photos for this color.</span>
                  )}
                </div>
              )}
            </div>

            {/* Pricing & Stock Panel */}
            <div className="panel">
              <div className="panel-header-row">
                <div>
                  <h3>Pricing &amp; Inventory</h3>
                  <div className="phint" style={{ marginBottom: 0 }}>Set base retail pricing and inventory quantity.</div>
                </div>
                {priceRange && priceRange.hasMultiplePrices && (
                  <div className="combination-count-pill" style={{ background: '#FEF3C7', color: '#92400E', borderColor: '#FDE68A' }}>
                    🏷️ Size Pricing: MYR {priceRange.min} – MYR {priceRange.max}
                  </div>
                )}
              </div>

              {priceRange && priceRange.hasMultiplePrices && (
                <div className="pricing-range-alert">
                  <span className="alert-icon">💡</span>
                  <span>
                    <strong>Different pricing for sizes is active:</strong> Customer prices will dynamically adjust between <strong>MYR {priceRange.min}</strong> and <strong>MYR {priceRange.max}</strong> depending on their selected size.
                  </span>
                </div>
              )}

              <div className="two-col" style={{ marginTop: '14px' }}>
                <div className="field">
                  <label htmlFor="pprice">Base Regular Price *</label>
                  <div className="prefix-input">
                    <span className="prefix-span">MYR</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      id="pprice"
                      value={price}
                      onChange={e => {
                        const val = e.target.value;
                        if (val === '' || /^\d*\.?\d*$/.test(val)) {
                          setPrice(val);
                        }
                      }}
                      placeholder="0.00"
                      style={{ paddingLeft: '58px' }}
                    />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="psale">Base Sale Price <span style={{ fontWeight: 400, color: 'var(--ink-faint)' }}>(optional)</span></label>
                  <div className="prefix-input">
                    <span className="prefix-span">MYR</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      id="psale"
                      value={salePrice}
                      onChange={e => {
                        const val = e.target.value;
                        if (val === '' || /^\d*\.?\d*$/.test(val)) {
                          setSalePrice(val);
                        }
                      }}
                      placeholder="0.00"
                      style={{ paddingLeft: '58px' }}
                    />
                  </div>
                </div>
              </div>
              <div className="two-col">
                <div className="field">
                  <label htmlFor="psku">Base SKU</label>
                  <input
                    type="text"
                    id="psku"
                    value={sku}
                    onChange={e => setSku(e.target.value)}
                    placeholder="e.g. CSP-SLK-100"
                  />
                </div>
                <div className="field">
                  <label htmlFor="pstock">Total Stock Quantity</label>
                  <input
                    type="number"
                    id="pstock"
                    value={variants.length > 0 ? variants.reduce((sum, v) => sum + (parseInt(v.stockQuantity, 10) || 0), 0) : stockQuantity}
                    onChange={e => setStockQuantity(e.target.value)}
                    readOnly={variants.length > 0}
                    style={variants.length > 0 ? { backgroundColor: '#F8FAFC', color: '#0A305D', fontWeight: 700 } : {}}
                  />
                  {variants.length > 0 && (
                    <div style={{ fontSize: '11px', color: '#059669', fontWeight: 600, marginTop: '5px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>✓</span> Synced with {variants.length} color &amp; size combinations below
                    </div>
                  )}
                </div>
              </div>
            </div>
              </>
            )}

            {activePart === 'delivery' && (
              <>
            {/* Delivery Charges Panel */}
            <div className="panel">
              <h3>Delivery Charges</h3>
              <div className="phint">
                Choose whether this product includes Free Delivery or a specific delivery charge in Malaysian Ringgit (RM). Orders reaching RM 150 or more automatically qualify for FREE DELIVERY.
              </div>
              <div className="two-col" style={{ marginBottom: deliveryType === 'paid' ? '16px' : '4px' }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '14px 16px',
                    borderRadius: '10px',
                    border: deliveryType === 'free' ? '2px solid #0A305D' : '1px solid #CBD5E1',
                    backgroundColor: deliveryType === 'free' ? '#F0F9FF' : '#FFFFFF',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="radio"
                    name="deliveryType"
                    value="free"
                    checked={deliveryType === 'free'}
                    onChange={() => {
                      setDeliveryType('free');
                      setDeliveryCharge('');
                    }}
                    style={{ marginTop: '3px' }}
                  />
                  <div>
                    <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '14px' }}>Free Delivery</div>
                    <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                      No additional delivery charge (RM 0) will be applied for this product.
                    </div>
                  </div>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '14px 16px',
                    borderRadius: '10px',
                    border: deliveryType === 'paid' ? '2px solid #0A305D' : '1px solid #CBD5E1',
                    backgroundColor: deliveryType === 'paid' ? '#F0F9FF' : '#FFFFFF',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="radio"
                    name="deliveryType"
                    value="paid"
                    checked={deliveryType === 'paid'}
                    onChange={() => setDeliveryType('paid')}
                    style={{ marginTop: '3px' }}
                  />
                  <div>
                    <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '14px' }}>Delivery Charges</div>
                    <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                      Apply a custom delivery charge in RM for this product (waived if cart subtotal reaches RM 150+).
                    </div>
                  </div>
                </label>
              </div>

              {deliveryType === 'paid' && (
                <div className="field" style={{ maxWidth: '320px', marginTop: '8px' }}>
                  <label htmlFor="pdeliverycharge">Delivery Charge Amount (RM) *</label>
                  <div className="prefix-input">
                    <span className="prefix-span">RM</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      id="pdeliverycharge"
                      value={deliveryCharge}
                      onChange={e => {
                        const val = e.target.value;
                        if (val === '' || /^\d*\.?\d*$/.test(val)) {
                          setDeliveryCharge(val);
                        }
                      }}
                      placeholder="10.00"
                      style={{ paddingLeft: '54px' }}
                    />
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '5px' }}>
                    Charged once per unique product when cart subtotal is below RM 150.
                  </div>
                </div>
              )}
            </div>

            {/* Parcel Details (Pos Malaysia Create Order API) */}
            <div className="panel" style={{ borderTop: '3px solid #0A305D' }}>
              <div className="panel-header-row">
                <div>
                  <h3>Parcel Details (Pos Malaysia)</h3>
                  <div className="phint" style={{ marginBottom: 0 }}>
                    Weight, dimensions, and shipping metadata sent in <code>parcel_details</code> when creating a Pos Malaysia consignment.
                  </div>
                </div>
                <div className="combination-count-pill" style={{ background: '#EFF6FF', color: '#0A305D', borderColor: '#BFDBFE' }}>
                  📦 Shipping Specs
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: '12px',
                  marginTop: '14px'
                }}
              >
                <div className="field">
                  <label htmlFor="pparcelweight">Weight (kg) *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    id="pparcelweight"
                    value={parcelWeight}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) setParcelWeight(val);
                    }}
                    placeholder="1"
                  />
                </div>
                <div className="field">
                  <label htmlFor="pparcellength">Length (cm) *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    id="pparcellength"
                    value={parcelLength}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) setParcelLength(val);
                    }}
                    placeholder="20"
                  />
                </div>
                <div className="field">
                  <label htmlFor="pparcelwidth">Width (cm) *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    id="pparcelwidth"
                    value={parcelWidth}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) setParcelWidth(val);
                    }}
                    placeholder="15"
                  />
                </div>
                <div className="field">
                  <label htmlFor="pparcelheight">Height (cm) *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    id="pparcelheight"
                    value={parcelHeight}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) setParcelHeight(val);
                    }}
                    placeholder="10"
                  />
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '12px',
                  marginTop: '12px'
                }}
              >
                <div className="field">
                  <label htmlFor="pparcelcategory">Item Category Code</label>
                  <select
                    id="pparcelcategory"
                    className="cat-select"
                    value={parcelItemCategory}
                    onChange={e => setParcelItemCategory(e.target.value)}
                  >
                    <option value="02">02 — Apparel / Fashion / Textiles</option>
                    <option value="01">01 — Documents</option>
                    <option value="03">03 — Electronics</option>
                    <option value="04">04 — Accessories / General</option>
                    <option value="05">05 — Health &amp; Beauty</option>
                    <option value="06">06 — Home &amp; Living</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="pparcelhscode">HS Code (Optional)</label>
                  <input
                    type="text"
                    id="pparcelhscode"
                    value={parcelHscode}
                    onChange={e => setParcelHscode(e.target.value)}
                    placeholder="Leave blank if domestic"
                  />
                </div>
              </div>

              <div className="field" style={{ marginTop: '12px' }}>
                <label htmlFor="pparcelnotes">Parcel Notes</label>
                <input
                  type="text"
                  id="pparcelnotes"
                  maxLength={200}
                  value={parcelNotes}
                  onChange={e => setParcelNotes(e.target.value)}
                  placeholder="Handle with care"
                />
              </div>

              {sizes.length > 0 && (
                <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid #E2E8F0' }}>
                  <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0F172A', marginBottom: '4px' }}>
                    Size-Specific Parcel Dimensions (Optional)
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '10px' }}>
                    Set different Weight, Length, Width, or Height for each size. Leave blank to inherit the default values above.
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                      <thead>
                        <tr style={{ background: '#F8FAFC', textAlign: 'left', color: '#475569' }}>
                          <th style={{ padding: '8px 10px', borderBottom: '1px solid #E2E8F0' }}>Size</th>
                          <th style={{ padding: '8px 10px', borderBottom: '1px solid #E2E8F0' }}>Weight (kg)</th>
                          <th style={{ padding: '8px 10px', borderBottom: '1px solid #E2E8F0' }}>Length (cm)</th>
                          <th style={{ padding: '8px 10px', borderBottom: '1px solid #E2E8F0' }}>Width (cm)</th>
                          <th style={{ padding: '8px 10px', borderBottom: '1px solid #E2E8F0' }}>Height (cm)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sizes.map(sz => {
                          const cur = sizeParcelDetails[sz] || { weight: '', length: '', width: '', height: '' };
                          const updateField = (field, rawVal) => {
                            if (rawVal === '' || /^\d*\.?\d*$/.test(rawVal)) {
                              setSizeParcelDetails(prev => ({
                                ...prev,
                                [sz]: { ...(prev[sz] || {}), [field]: rawVal }
                              }));
                            }
                          };
                          return (
                            <tr key={sz} style={{ borderBottom: '1px solid #F1F5F9' }}>
                              <td style={{ padding: '8px 10px', fontWeight: 700, color: '#0A305D', whiteSpace: 'nowrap' }}>
                                {sz}
                              </td>
                              <td style={{ padding: '6px 8px' }}>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={cur.weight || ''}
                                  onChange={e => updateField('weight', e.target.value)}
                                  placeholder={parcelWeight || '1'}
                                  style={{ width: '100%', minWidth: '72px', padding: '6px 8px', border: '1px solid #CBD5E1', borderRadius: '6px' }}
                                />
                              </td>
                              <td style={{ padding: '6px 8px' }}>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={cur.length || ''}
                                  onChange={e => updateField('length', e.target.value)}
                                  placeholder={parcelLength || '20'}
                                  style={{ width: '100%', minWidth: '72px', padding: '6px 8px', border: '1px solid #CBD5E1', borderRadius: '6px' }}
                                />
                              </td>
                              <td style={{ padding: '6px 8px' }}>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={cur.width || ''}
                                  onChange={e => updateField('width', e.target.value)}
                                  placeholder={parcelWidth || '15'}
                                  style={{ width: '100%', minWidth: '72px', padding: '6px 8px', border: '1px solid #CBD5E1', borderRadius: '6px' }}
                                />
                              </td>
                              <td style={{ padding: '6px 8px' }}>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={cur.height || ''}
                                  onChange={e => updateField('height', e.target.value)}
                                  placeholder={parcelHeight || '10'}
                                  style={{ width: '100%', minWidth: '72px', padding: '6px 8px', border: '1px solid #CBD5E1', borderRadius: '6px' }}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
              </>
            )}

            {activePart === 'size' && (
              <>
            {/* Colors, Sizes & Separate Stock Combinations Master Panel */}
            <div className="panel variants-master-panel">
              <div className="panel-header-row">
                <div>
                  <h3>Colors, Sizes, Pricing &amp; Stock Tracking</h3>
                  <div className="phint" style={{ marginBottom: 0 }}>
                    Configure multiple colors and sizes, assign different prices for sizes, upload color photos, and track separate stock.
                  </div>
                </div>
                <div className="combination-count-pill">
                  {variants.length} {variants.length === 1 ? 'Combination' : 'Combinations'}
                </div>
              </div>

              {/* 1. Colors Section */}
              <div className="var-section">
                <div className="var-section-header">
                  <div>
                    <label className="var-label">1. Available Colors ({colors.length})</label>
                    <span className="var-hint">Select preset colors or type custom color names</span>
                  </div>
                  {colors.length > 0 && (
                    <button
                      type="button"
                      className="clear-all-link-btn"
                      onClick={handleClearAllColors}
                    >
                      Clear All Colors
                    </button>
                  )}
                </div>

                {/* Active Colors Chips with Photo Preview & Quick Upload */}
                {colors.length > 0 ? (
                  <div className="active-color-cards-grid">
                    {colors.map(c => {
                      const colorImagesCount = thumbs.filter(t => t.color && t.color.toLowerCase() === c.name.toLowerCase()).length;
                      return (
                        <div key={c.id || c.name} className="active-color-card">
                          <div className="color-card-top">
                            <span className="color-swatch-dot" style={{ backgroundColor: c.code }}></span>
                            <span className="color-name-text">{c.name}</span>
                            <button
                              type="button"
                              className="chip-remove-btn"
                              onClick={() => handleRemoveColor(c.name)}
                              title={`Remove ${c.name}`}
                            >
                              ×
                            </button>
                          </div>
                          <div className="color-card-bottom">
                            <button
                              type="button"
                              className="color-upload-mini-btn"
                              onClick={() => triggerDirectColorUpload(c.name)}
                              title={`Upload photos for ${c.name}`}
                            >
                              <span>📷</span>
                              <span>{colorImagesCount > 0 ? `${colorImagesCount} photos` : '+ Upload Photo'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="no-items-warning">
                    ⚠️ No colors selected. Click preset colors below or type a custom color.
                  </div>
                )}

                <div className="preset-label">Quick Color Presets (Click to toggle):</div>
                <div className="preset-chips-grid">
                  {PRESET_COLORS.map(p => {
                    const isSelected = colors.some(c => c.name.toLowerCase() === p.name.toLowerCase());
                    return (
                      <button
                        key={p.name}
                        type="button"
                        className={`preset-color-btn ${isSelected ? 'active' : ''}`}
                        onClick={() => handleToggleColorPreset(p)}
                      >
                        <span className="preset-swatch-circle" style={{ backgroundColor: p.code }}></span>
                        <span>{p.name}</span>
                        {isSelected && <span className="preset-check">✓</span>}
                      </button>
                    );
                  })}
                </div>

                <form className="custom-input-bar" onSubmit={handleAddCustomColor}>
                  <input
                    type="text"
                    placeholder="Custom color(s) — comma separated allowed (e.g. Peacock Blue, Rose Gold)"
                    value={customColorName}
                    onChange={e => setCustomColorName(e.target.value)}
                    className="custom-text-input"
                  />
                  <div className="color-picker-wrapper" title="Pick color swatch hex">
                    <input
                      type="color"
                      value={customColorCode}
                      onChange={e => setCustomColorCode(e.target.value)}
                      className="native-color-picker"
                    />
                    <span className="color-preview-box" style={{ backgroundColor: customColorCode }}></span>
                  </div>
                  <button type="submit" className="add-btn-secondary">
                    + Add Color(s)
                  </button>
                </form>
              </div>

              {/* 2. Sizes Section */}
              <div className="var-section" id="available-sizes-section">
                <div className="var-section-header">
                  <div>
                    <label className="var-label">2. Available Sizes &amp; Size Pricing ({sizes.length})</label>
                    <span className="var-hint">Select preset sizes or bundles, and configure custom pricing for each size</span>
                  </div>
                  {sizes.length > 0 && (
                    <button
                      type="button"
                      className="clear-all-link-btn"
                      onClick={handleClearAllSizes}
                    >
                      Clear All Sizes
                    </button>
                  )}
                </div>

                {/* Quick Size Bundles */}
                <div className="size-bundles-bar">
                  <span className="bundles-title">⚡ Quick Size Bundles:</span>
                  <div className="bundles-chips-group">
                    {SIZE_BUNDLES.map(b => (
                      <button
                        key={b.label}
                        type="button"
                        className="bundle-pill-btn"
                        onClick={() => handleApplySizeBundle(b.items)}
                      >
                        + {b.label}
                      </button>
                    ))}
                  </div>
                </div>

                {sizes.length > 0 ? (
                  <div className="active-chips-row">
                    {sizes.map(s => (
                      <span key={s} className="active-size-badge">
                        <span className="size-name-text">{s}</span>
                        {sizePrices[s]?.price && parseFloat(sizePrices[s].price) !== parseFloat(price || 0) && (
                          <span className="size-price-mini-tag">
                            MYR {parseFloat(sizePrices[s].price).toFixed(2)}
                          </span>
                        )}
                        <button
                          type="button"
                          className="chip-remove-btn"
                          onClick={() => handleRemoveSize(s)}
                          title={`Remove ${s}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="no-items-warning">
                    ⚠️ No sizes selected yet. Pick from presets below or add custom.
                  </div>
                )}

                <div className="preset-label">Quick Individual Sizes:</div>
                <div className="preset-chips-grid">
                  {PRESET_SIZES.map(s => {
                    const isSelected = sizes.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        className={`preset-size-btn ${isSelected ? 'active' : ''}`}
                        onClick={() => handleToggleSizePreset(s)}
                      >
                        <span>{s}</span>
                        {isSelected && <span className="preset-check">✓</span>}
                      </button>
                    );
                  })}
                </div>

                <form className="custom-input-bar" onSubmit={handleAddCustomSize}>
                  <input
                    type="text"
                    id="custom-size-input"
                    placeholder="Custom size(s) — comma separated allowed (e.g. 38, 40, 42, 44 or 5.5m)"
                    value={customSizeInput}
                    onChange={e => setCustomSizeInput(e.target.value)}
                    className="custom-text-input"
                  />
                  <button type="submit" className="add-btn-secondary">
                    + Add Size(s)
                  </button>
                </form>

                {/* ========================================================
                    SIZE-BASED PRICING MANAGER TABLE
                    ======================================================== */}
                {sizes.length > 0 && (
                  <div className="size-pricing-block">
                    <div className="size-pricing-header">
                      <div>
                        <div className="size-pricing-title">
                          <span className="size-pricing-icon">🏷️</span>
                          <span>Different Price for Each Size</span>
                          <span className="badge-pill-gold">Size Pricing Matrix</span>
                        </div>
                        <div className="size-pricing-hint">
                          Set unique regular and sale prices for specific sizes. E.g. Plus sizes (3XL - 5XL) or custom blouse sizes can have higher pricing.
                        </div>
                      </div>
                      <div className="size-pricing-quick-actions">
                        <button
                          type="button"
                          className="size-pricing-action-btn"
                          onClick={handleApplyBasePriceToAllSizes}
                          title="Reset all sizes to product base regular & sale price"
                        >
                          <span>↺</span> Apply Base Price to All
                        </button>
                        <button
                          type="button"
                          className="size-pricing-action-btn surcharge-btn"
                          onClick={() => handleApplyPlusSizeSurcharge(20)}
                          title="Add +MYR 20.00 to 3XL, 4XL, 5XL, 42, 44, 46"
                        >
                          <span>⚡</span> +MYR 20 on Plus Sizes
                        </button>
                      </div>
                    </div>

                    <div className="size-pricing-table-container">
                      <table className="size-pricing-table">
                        <thead>
                          <tr>
                            <th style={{ width: '110px' }}>Size</th>
                            <th style={{ width: '180px' }}>Regular Price (MYR) *</th>
                            <th style={{ width: '180px' }}>Sale Price (MYR)</th>
                            <th>Price vs Base</th>
                            <th>Quick Surcharges</th>
                            <th style={{ width: '80px', textAlign: 'center' }}>Reset</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sizes.map(s => {
                            const currentSizePrice = sizePrices[s]?.price !== undefined ? sizePrices[s].price : (price || '');
                            const currentSizeSale = sizePrices[s]?.salePrice !== undefined ? sizePrices[s].salePrice : (salePrice || '');
                            const numCurrent = parseFloat(currentSizePrice) || 0;
                            const numBase = parseFloat(price) || 0;
                            const diff = numCurrent - numBase;
                            const isBase = !price || Math.abs(diff) < 0.001;

                            return (
                              <tr key={s}>
                                <td>
                                  <span className="size-pricing-tag-pill">{s}</span>
                                </td>
                                <td>
                                  <div className="table-prefix-input">
                                    <span className="table-prefix-span">MYR</span>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      className="size-price-input"
                                      placeholder={price || '0.00'}
                                      value={currentSizePrice}
                                      onChange={e => {
                                        const val = e.target.value;
                                        if (val === '' || /^\d*\.?\d*$/.test(val)) {
                                          handleSizePriceChange(s, val);
                                        }
                                      }}
                                    />
                                  </div>
                                </td>
                                <td>
                                  <div className="table-prefix-input">
                                    <span className="table-prefix-span">MYR</span>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      className="size-price-input"
                                      placeholder={salePrice || 'Optional'}
                                      value={currentSizeSale}
                                      onChange={e => {
                                        const val = e.target.value;
                                        if (val === '' || /^\d*\.?\d*$/.test(val)) {
                                          handleSizeSalePriceChange(s, val);
                                        }
                                      }}
                                    />
                                  </div>
                                </td>
                                <td>
                                  {isBase ? (
                                    <span className="price-diff-badge base">
                                      Base {numBase > 0 ? `(MYR ${numBase.toFixed(2)})` : ''}
                                    </span>
                                  ) : diff > 0 ? (
                                    <span className="price-diff-badge higher">
                                      +MYR {diff.toFixed(2)} ({numBase > 0 ? `+${Math.round((diff / numBase) * 100)}%` : 'higher'})
                                    </span>
                                  ) : (
                                    <span className="price-diff-badge lower">
                                      -MYR {Math.abs(diff).toFixed(2)} ({numBase > 0 ? `-${Math.round((Math.abs(diff) / numBase) * 100)}%` : 'lower'})
                                    </span>
                                  )}
                                </td>
                                <td>
                                  <div className="quick-adjust-group">
                                    {[10, 20, 30, 50].map(amt => (
                                      <button
                                        key={amt}
                                        type="button"
                                        className="quick-adjust-btn"
                                        onClick={() => handleQuickPriceAdjustment(s, amt)}
                                        title={`Add +MYR ${amt} to ${s}`}
                                      >
                                        +{amt}
                                      </button>
                                    ))}
                                  </div>
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <button
                                    type="button"
                                    className="size-price-reset-btn"
                                    onClick={() => handleResetSizePrice(s)}
                                    title={`Reset ${s} to base product price`}
                                  >
                                    ↺ Reset
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Combinations Matrix & Separate Stock */}
              <div className="var-section combinations-matrix-block">
                <div className="var-section-header">
                  <div>
                    <label className="var-label">3. Combinations, Pricing &amp; Stock Inventory</label>
                    <span className="var-hint">Set exact price, sale price, and stock count for each color and size combination</span>
                  </div>
                </div>

                {variants.length > 0 && (
                  <div className="bulk-stock-bar">
                    <div className="bulk-stock-left">
                      <div className="bulk-sub-group">
                        <span className="bulk-label">⚡ Bulk Stock:</span>
                        <div className="bulk-input-group">
                          <input
                            type="number"
                            min="0"
                            placeholder="Stock"
                            value={bulkStockInput}
                            onChange={e => setBulkStockInput(e.target.value)}
                            className="bulk-stock-input"
                          />
                          <button
                            type="button"
                            className="bulk-apply-btn"
                            onClick={handleApplyBulkStock}
                          >
                            Set Stock
                          </button>
                        </div>
                      </div>

                      <div className="bulk-sub-group">
                        <span className="bulk-label">⚡ Bulk Regular Price:</span>
                        <div className="bulk-input-group">
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="Price"
                            value={bulkPriceInput}
                            onChange={e => {
                              const val = e.target.value;
                              if (val === '' || /^\d*\.?\d*$/.test(val)) setBulkPriceInput(val);
                            }}
                            className="bulk-price-input"
                          />
                          <button
                            type="button"
                            className="bulk-apply-btn"
                            onClick={handleApplyBulkPrice}
                          >
                            Set Price
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="bulk-stock-right">
                      {priceRange && priceRange.hasMultiplePrices && (
                        <span className="price-range-summary-badge">
                          🏷️ Price Range: <strong>MYR {priceRange.min} – MYR {priceRange.max}</strong>
                        </span>
                      )}
                      <span className="total-stock-badge">
                        Total Stock: <strong>{variants.reduce((sum, v) => sum + (parseInt(v.stockQuantity, 10) || 0), 0)}</strong> units
                      </span>
                    </div>
                  </div>
                )}

                {variants.length > 0 ? (
                  <div className="var-table-container">
                    <table className="var-table">
                      <thead>
                        <tr>
                          <th>Color</th>
                          <th>Size</th>
                          <th>Combination SKU</th>
                          <th style={{ width: '135px' }}>Price (MYR)</th>
                          <th style={{ width: '135px' }}>Sale Price (MYR)</th>
                          <th style={{ width: '100px' }}>Stock</th>
                          <th>Status</th>
                          <th style={{ width: '45px', textAlign: 'center' }}>Remove</th>
                        </tr>
                      </thead>
                      <tbody>
                        {variants.map(v => {
                          const currentStock = parseInt(v.stockQuantity, 10) || 0;
                          const isInStock = currentStock > 0;
                          const varPrice = v.price !== undefined && v.price !== null && v.price !== ''
                            ? v.price
                            : (sizePrices[v.size]?.price || price || '');
                          const varSalePrice = v.salePrice !== undefined && v.salePrice !== null && v.salePrice !== ''
                            ? v.salePrice
                            : (sizePrices[v.size]?.salePrice || salePrice || '');

                          return (
                            <tr key={v.id || `${v.color}-${v.size}`}>
                              <td>
                                <div className="table-color-cell">
                                  <span className="table-color-dot" style={{ backgroundColor: v.colorCode || '#0A305D' }}></span>
                                  <span className="table-color-name">{v.color}</span>
                                </div>
                              </td>
                              <td>
                                <span className="table-size-badge">{v.size}</span>
                              </td>
                              <td>
                                <input
                                  type="text"
                                  className="table-sku-input"
                                  value={v.sku || ''}
                                  onChange={e => handleVariantSkuChange(v.id, e.target.value)}
                                  placeholder="e.g. CSP-RED-M"
                                />
                              </td>
                              <td>
                                <div className="table-prefix-input compact">
                                  <span className="table-prefix-span">MYR</span>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    className="table-mini-price-input"
                                    value={varPrice}
                                    onChange={e => {
                                      const val = e.target.value;
                                      if (val === '' || /^\d*\.?\d*$/.test(val)) {
                                        handleVariantPriceChange(v.id, val);
                                      }
                                    }}
                                    placeholder={price || '0.00'}
                                  />
                                </div>
                              </td>
                              <td>
                                <div className="table-prefix-input compact">
                                  <span className="table-prefix-span">MYR</span>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    className="table-mini-price-input"
                                    value={varSalePrice}
                                    onChange={e => {
                                      const val = e.target.value;
                                      if (val === '' || /^\d*\.?\d*$/.test(val)) {
                                        handleVariantSalePriceChange(v.id, val);
                                      }
                                    }}
                                    placeholder={salePrice || '—'}
                                  />
                                </div>
                              </td>
                              <td>
                                <input
                                  type="number"
                                  min="0"
                                  className="table-stock-input"
                                  value={v.stockQuantity}
                                  onChange={e => handleVariantStockChange(v.id, e.target.value)}
                                />
                              </td>
                              <td>
                                {isInStock ? (
                                  <span className="var-status-badge in-stock">
                                    <span className="status-dot"></span> In Stock ({currentStock})
                                  </span>
                                ) : (
                                  <span className="var-status-badge out-stock">
                                    <span className="status-dot"></span> Out of Stock
                                  </span>
                                )}
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className="var-delete-btn"
                                  onClick={() => handleDeleteVariant(v.id)}
                                  title={`Remove ${v.color} - ${v.size} combination`}
                                >
                                  ×
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="empty-combinations-card">
                    <div style={{ fontSize: '24px', marginBottom: '8px' }}>🎨 📏</div>
                    <div style={{ fontWeight: 700, color: '#1E293B', marginBottom: '4px' }}>No combinations generated yet</div>
                    <div style={{ fontSize: '12.5px', color: '#64748B' }}>
                      Select at least one Color or Size above. Combinations with individual pricing &amp; stock controls will appear here automatically.
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Size Chart & Body Measurements Master Panel */}
            <div className="panel size-chart-panel" style={{ borderTop: '3px solid #0A305D' }}>
              <div className="panel-header-row">
                <div>
                  <h3>Size Chart &amp; Body Measurements</h3>
                  <div className="phint" style={{ marginBottom: 0 }}>
                    Configure body measurements and garment dimensions in both <strong>inches (in)</strong> and <strong>centimeters (cm)</strong>. Shoppers can switch units on the product page.
                  </div>
                </div>
                <div className="combination-count-pill" style={{ background: '#EFF6FF', color: '#0A305D', borderColor: '#BFDBFE' }}>
                  📏 Dual Unit (Inch &amp; Cm)
                </div>
              </div>

              <div style={{ marginTop: '16px' }}>
                <SizeChartEditor
                  sizeChart={sizeChart}
                  onChange={setSizeChart}
                  productSizes={sizes}
                  onScrollToSizes={handleScrollToSizes}
                />
              </div>
            </div>
              </>
            )}
          </div>

          {/* Sidebar Column (shown in Part 1: Seller Part) */}
          {activePart === 'seller' && (
          <div>
            {/* Unified Clear Cascading Category Selector */}
            <div className="panel organize-panel">
              <div className="panel-header-row">
                <h3>Product Category</h3>
                <span className="step-badge">Step-by-Step</span>
              </div>
              <div className="phint">Choose the department and category this product belongs to.</div>

              {/* 1. Target Department */}
              <div className="cat-step-block">
                <label className="cat-step-label">1. Department (Gender)</label>
                <div className="gender-pill-group">
                  {[
                    { id: 'Women', label: 'Women', icon: '👗' },
                    { id: 'Men', label: 'Men', icon: '👔' },
                    { id: 'Kids', label: 'Kids', icon: '🧒' }
                  ].map(g => (
                    <button
                      key={g.id}
                      type="button"
                      className={`gender-pill-btn ${gender === g.id ? 'active' : ''}`}
                      onClick={() => handleGenderChange(g.id)}
                    >
                      <span className="pill-icon">{g.icon}</span>
                      <span className="pill-name">{g.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Main Category */}
              <div className="cat-step-block">
                <label className="cat-step-label" htmlFor="mainCatSelect">2. Main Category</label>
                <select
                  id="mainCatSelect"
                  className="cat-select"
                  value={selectedMainCat}
                  onChange={(e) => handleMainCatChange(e.target.value)}
                >
                  {currentGroups.map(grp => (
                    <option key={grp.id || grp.name} value={grp.name}>
                      {grp.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Sub-Category / Style */}
              <div className="cat-step-block">
                <label className="cat-step-label" htmlFor="subCatSelect">3. Sub-Category / Style</label>
                <select
                  id="subCatSelect"
                  className="cat-select"
                  value={primaryCategory}
                  onChange={(e) => handleSubCatChange(e.target.value)}
                >
                  {availableSubCategories.map(item => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              {/* Category Path Breadcrumb Preview */}
              <div className="selected-category-summary">
                <div className="summary-eyebrow">Assigned Category Path:</div>
                <div className="summary-path">
                  <span className="path-node path-gender">{gender}</span>
                  <span className="path-sep">›</span>
                  <span className="path-node path-main">{selectedMainCat}</span>
                  <span className="path-sep">›</span>
                  <span className="path-node path-sub">{primaryCategory}</span>
                </div>
              </div>

              {/* Optional: Extra Collections / Tags */}
              <div className="extra-tags-section">
                <button
                  type="button"
                  className="extra-tags-toggle"
                  onClick={() => setShowExtraTags(!showExtraTags)}
                >
                  <span>Additional Collections / Tags ({selectedCategories.length})</span>
                  <span>{showExtraTags ? '▲ Hide' : '▼ Expand'}</span>
                </button>

                {showExtraTags && (
                  <div className="extra-tags-body">
                    <div className="extra-tags-hint">
                      Click to tag this product with any additional collections:
                    </div>
                    <div className="tag-chips-picker">
                      {availableSubCategories.map(item => {
                        const isChecked = selectedCategories.includes(item);
                        return (
                          <button
                            key={item}
                            type="button"
                            className={`tag-chip-choice ${isChecked ? 'selected' : ''}`}
                            onClick={() => toggleCategory(item)}
                          >
                            {isChecked ? '✓ ' : '+ '}
                            {item}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="panel">
              <h3>Tags</h3>
              <div className="phint">Press Enter to add a tag.</div>
              <div className="tag-input-wrap">
                {tags.map((tag, i) => (
                  <span key={i} className="tag-chip">
                    {tag}
                    <button aria-label="Remove tag" onClick={() => setTags(t => t.filter((_, j) => j !== i))}>×</button>
                  </span>
                ))}
                <input
                  type="text" placeholder="Add a tag…"
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={handleTagKey}
                />
              </div>
            </div>

            <div className="panel">
              <h3>Status</h3>
              <div className="phint">Draft products stay hidden from the storefront.</div>
              <div className="status-toggle">
                <button
                  type="button"
                  className={status === 'published' ? 'active' : ''}
                  onClick={() => setStatus('published')}
                >Published</button>
                <button
                  type="button"
                  className={status === 'draft' ? 'active' : ''}
                  onClick={() => setStatus('draft')}
                >Draft</button>
              </div>
            </div>
          </div>
          )}
        </div>

        {/* Bottom Part-by-Part Footer Navigation */}
        <div className="part-footer-nav">
          <div>
            {activePart === 'size' && (
              <button type="button" className="btn-outline" onClick={() => switchPart('seller')}>
                ← Back: Seller Part
              </button>
            )}
            {activePart === 'delivery' && (
              <button type="button" className="btn-outline" onClick={() => switchPart('size')}>
                ← Back: Size Part
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            {activePart === 'seller' && (
              <button type="button" className="btn-gold" onClick={() => switchPart('size')}>
                Next: Size Part →
              </button>
            )}
            {activePart === 'size' && (
              <button type="button" className="btn-gold" onClick={() => switchPart('delivery')}>
                Next: Delivery Part →
              </button>
            )}
            {activePart === 'delivery' && (
              <>
                <button
                  type="button"
                  className="btn-outline"
                  disabled={isSubmitting}
                  onClick={() => handleSubmitProduct('draft')}
                >
                  {isSubmitting ? 'Saving...' : 'Save as Draft'}
                </button>
                <button
                  type="button"
                  className="btn-gold"
                  disabled={isSubmitting}
                  onClick={() => handleSubmitProduct('published')}
                >
                  {isSubmitting
                    ? (isEditMode ? 'Updating...' : 'Publishing...')
                    : (isEditMode ? 'Update Product' : 'Publish Product')}
                </button>
              </>
            )}
          </div>
        </div>
      </main>

      <div 
        className={`toast ${toast.type}${toast.show ? ' show' : ''}`}
        role="alert"
        aria-live="assertive"
      >
        {toast.type === 'error' ? (
          <svg className="toast-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
        ) : (
          <svg className="toast-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
        <span className="toast-msg">{toast.msg}</span>
        {toast.type === 'error' && (
          <button 
            type="button" 
            className="toast-close-btn" 
            onClick={closeToast}
            aria-label="Close notification"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}
