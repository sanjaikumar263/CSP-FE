import { useState, useEffect } from 'react';
import AdminSidebar from '../components/AdminSidebar';
import SafeImage from '../components/SafeImage';
import placeholderSvg from '../assets/placeholder.svg';
import { useAuth } from '../context/AuthContext';
import { useDialog } from '../context/DialogContext';
import { API_BASE_URL } from '../config';
import { sendParcelService } from '../services/sendParcelService';
import './AdminOrdersPage.css';
import './AdminOrdersDashboard.css';

/* -------------------------------------------------------------------------
   Inline SVG icon set (lucide-style, no extra dependency)
   ------------------------------------------------------------------------- */
const ICONS = {
  bag: (
    <>
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </>
  ),
  package: (
    <>
      <path d="m7.5 4.27 9 5.15" />
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </>
  ),
  truck: (
    <>
      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
      <path d="M15 18H9" />
      <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
      <circle cx="17" cy="18" r="2" />
      <circle cx="7" cy="18" r="2" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  refresh: (
    <>
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </>
  ),
  copy: (
    <>
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  x: (
    <>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </>
  ),
  external: (
    <>
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </>
  ),
  arrowUpRight: (
    <>
      <path d="M7 7h10v10" />
      <path d="M7 17 17 7" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </>
  ),
  checkCircle: (
    <>
      <path d="M21.801 10A10 10 0 1 1 17 3.335" />
      <path d="m9 11 3 3L22 4" />
    </>
  ),
  shield: (
    <>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  user: (
    <>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>
  ),
  pin: (
    <>
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  phone: (
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  ),
  download: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5" />
      <path d="M12 15V3" />
    </>
  ),
  send: (
    <>
      <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
      <path d="m21.854 2.147-10.94 10.939" />
    </>
  ),
  alert: (
    <>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </>
  ),
  rotate: (
    <>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </>
  ),
  terminal: (
    <>
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" x2="20" y1="19" y2="19" />
    </>
  ),
  filter: <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />,
  calendar: (
    <>
      <path d="M8 2v4" />
      <path d="M16 2v4" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 10h18" />
    </>
  ),
  chevronRight: <path d="m9 18 6-6-6-6" />,
  info: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </>
  ),
  ban: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m4.9 4.9 14.2 14.2" />
    </>
  )
};

function Icon({ name, size = 16, className = '' }) {
  return (
    <svg
      className={`ao-icon ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

/* -------------------------------------------------------------------------
   Helpers
   ------------------------------------------------------------------------- */
const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

const money = (value) => `MYR ${Number(value || 0).toFixed(2)}`;

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' });

const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit' });

const getOrderStatusMeta = (status) => {
  switch (status) {
    case 'Pending':
      return { tone: 'amber', label: 'Pending', dot: true };
    case 'Confirmed':
    case 'Processing':
    case 'Packed':
      return { tone: 'blue', label: status, icon: 'package' };
    case 'Shipped':
      return { tone: 'blue', label: 'In Transit', icon: 'truck' };
    case 'Out for Delivery':
      return { tone: 'blue', label: 'Out for Delivery', icon: 'truck' };
    case 'Delivered':
      return { tone: 'green', label: 'Delivered', icon: 'checkCircle' };
    case 'Cancelled':
      return { tone: 'rose', label: 'Cancelled', icon: 'x' };
    case 'Delivery Failed':
    case 'Returned':
      return { tone: 'rose', label: status, icon: 'alert' };
    default:
      return { tone: 'slate', label: status || 'Unknown' };
  }
};

function OrderStatusBadge({ status }) {
  const meta = getOrderStatusMeta(status);
  return (
    <span className={`ao-badge tone-${meta.tone}`}>
      {meta.dot ? <span className="ao-badge-dot" /> : meta.icon ? <Icon name={meta.icon} size={12} /> : null}
      {meta.label}
    </span>
  );
}

function PaymentBadge({ status, method }) {
  const isOnline = String(method || 'COD').toUpperCase() !== 'COD';
  if (status === 'Paid') {
    return (
      <span className="ao-badge ao-badge-soft tone-green">
        <Icon name="shield" size={14} />
        {isOnline ? 'Paid (iPay88)' : 'COD Collected'}
      </span>
    );
  }
  if (status === 'Failed') {
    return (
      <span className="ao-badge ao-badge-soft tone-rose">
        <Icon name="alert" size={14} />
        {isOnline ? 'iPay88 Failed' : 'Payment Failed'}
      </span>
    );
  }
  if (status === 'Pending') {
    return (
      <span className="ao-badge ao-badge-soft tone-amber">
        <Icon name="clock" size={14} />
        {isOnline ? 'Pending iPay88' : 'Pending COD'}
      </span>
    );
  }
  return <span className="ao-badge ao-badge-soft tone-slate">{status || 'Unknown'}</span>;
}

// Pickup state is read-only data coming from Pos Malaysia / our pickup API
const getPickupState = (order) => {
  const raw = order?.shipment?.pickup?.status;
  if (raw === 'SCHEDULED' || raw === 'RESCHEDULED') return 'SCHEDULED';
  if (raw === 'CANCELLED') return 'CANCELLED';
  return 'NOT_SCHEDULED';
};

const PICKUP_LABELS = {
  NOT_SCHEDULED: { text: 'Not Scheduled', tone: 'amber' },
  SCHEDULED: { text: 'Scheduled', tone: 'blue' },
  CANCELLED: { text: 'Cancelled', tone: 'rose' }
};

const CANCEL_REASON_PRESETS = [
  'Customer requested cancellation due to change of address',
  'Customer unreachable for COD phone verification',
  'Duplicate COD order placed by customer',
  'Out of stock / quality check issue'
];

const KPI_ACTIVE_ALL = { order: 'ALL', payment: 'ALL' };

export default function AdminOrdersPage() {
  const { token } = useAuth();
  const { showConfirm } = useDialog();

  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({
    totalOrders: 0,
    totalRevenue: 0,
    pendingCODAmount: 0,
    pendingCount: 0,
    processingCount: 0,
    shippedCount: 0,
    deliveredCount: 0,
    cancelledCount: 0
  });
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Selection & modal
  const [selectedOrderIds, setSelectedOrderIds] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [syncingOrderId, setSyncingOrderId] = useState(null);
  const [revenuePeriod, setRevenuePeriod] = useState('ALL'); // 'ALL' | 'TODAY' | 'WEEK' | 'MONTH' | 'YEAR' | 'CUSTOM'
  const [modalTab, setModalTab] = useState('details'); // details | dispatch | cancel
  const [cancelReason, setCancelReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Pickup modal (create / cancel only)
  const [pickupModal, setPickupModal] = useState(null);
  const [pickupLoading, setPickupLoading] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [configuredAccountNumber, setConfiguredAccountNumber] = useState('');
  const [dbPickupAddresses, setDbPickupAddresses] = useState([]);

  // Feedback
  const [toast, setToast] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);

  const notify = (title, subtitle = '', isError = false) => {
    setToast({ title, subtitle, isError });
    setTimeout(() => setToast(null), 4200);
  };

  const handleCopy = (text, key, label) => {
    if (navigator.clipboard) navigator.clipboard.writeText(text);
    setCopiedKey(key);
    notify(label, text);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  /* --------------------------------------------------------------- Data */
  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: pagination.page,
        limit: 25,
        search: appliedSearch,
        orderStatus: orderStatusFilter,
        paymentStatus: paymentStatusFilter
      });
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);

      const res = await fetch(`${API_BASE_URL}/admin/orders?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setOrders(data.orders || []);
        if (data.stats) setStats(data.stats);
        if (data.pagination) setPagination(data.pagination);
      } else {
        notify('Failed to retrieve orders', data.message || '', true);
      }
    } catch (err) {
      console.error('Fetch admin orders error:', err);
      notify('Network error', 'Could not retrieve admin orders.', true);
    } finally {
      setLoading(false);
    }
  };

  const refreshSelectedOrder = async (orderId) => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/orders/${orderId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.order) setSelectedOrder(data.order);
    } catch (err) {
      console.warn('Could not refresh order details:', err);
    }
  };

  const handleSyncLiveTracking = async (targetOrder) => {
    if (!targetOrder?._id || !token) return;
    setSyncingOrderId(targetOrder._id);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/courier/orders/${targetOrder._id}/sync-tracking`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify('Tracking Sync Failed', data.message || 'Could not sync tracking from Pos Malaysia.', true);
        return;
      }
      if (data.order) {
        setSelectedOrder((prev) => (prev && prev._id === data.order._id ? data.order : prev));
        setOrders((prev) => prev.map((o) => (o._id === data.order._id ? data.order : o)));
      }
      fetchOrders();
      notify('Pos Malaysia Tracking Synced', data.message || 'Latest tracking events loaded.');
    } catch (err) {
      notify('Tracking Sync Error', err.message || 'Network error syncing tracking.', true);
    } finally {
      setSyncingOrderId(null);
    }
  };

  useEffect(() => {
    fetchOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderStatusFilter, paymentStatusFilter, pagination.page, appliedSearch, dateFrom, dateTo]);

  const fetchDbPickupAddresses = async () => {
    if (!token) return null;
    try {
      const res = await sendParcelService.getPickupAddressesFromDB(token);
      if (res?.success && Array.isArray(res.pickupAddresses) && res.pickupAddresses.length > 0) {
        setDbPickupAddresses(res.pickupAddresses);
        return res.pickupAddresses;
      }
    } catch (err) {
      console.warn('Could not load pickup addresses from DB:', err);
    }
    return null;
  };

  useEffect(() => {
    if (!token) return;
    sendParcelService
      .getCourierStatus(token)
      .then((res) => {
        if (res?.accountNumber) setConfiguredAccountNumber(res.accountNumber);
      })
      .catch(() => { });
    fetchDbPickupAddresses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const goToFirstPage = () => setPagination((p) => ({ ...p, page: 1 }));

  const applyKpiFilter = ({ order, payment }) => {
    setOrderStatusFilter(order);
    setPaymentStatusFilter(payment);
    goToFirstPage();
  };

  const resetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setOrderStatusFilter('ALL');
    setPaymentStatusFilter('ALL');
    setDateFrom('');
    setDateTo('');
    goToFirstPage();
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
    goToFirstPage();
  };

  const hasActiveFilters =
    appliedSearch ||
    orderStatusFilter !== 'ALL' ||
    paymentStatusFilter !== 'ALL' ||
    dateFrom ||
    dateTo;

  const toggleSelectAll = () => {
    if (orders.length > 0 && selectedOrderIds.length === orders.length) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(orders.map((o) => o._id));
    }
  };

  const toggleSelectOrder = (id) => {
    setSelectedOrderIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const openOrderModal = (order, tab = 'details') => {
    setSelectedOrder(order);
    setModalTab(tab);
    setCancelReason('');
  };

  const closeOrderModal = () => setSelectedOrder(null);

  /* ------------------------------------------------------- Cancel Order */
  const handleCancelOrder = async () => {
    if (!selectedOrder) return;
    if (!cancelReason.trim()) {
      notify('Cancellation reason required', 'Please choose or type a reason first.', true);
      return;
    }
    if (
      !(await showConfirm(
        `Cancel order ${selectedOrder.orderNumber}? Stock will be restored in MongoDB.`
      ))
    ) {
      return;
    }
    setActionLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/orders/${selectedOrder._id}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cancelReason.trim() })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify('Order cancelled & stock restored', selectedOrder.orderNumber);
        if (data.order) setSelectedOrder(data.order);
        setCancelReason('');
        fetchOrders();
      } else {
        notify('Failed to cancel order', data.message || '', true);
      }
    } catch (err) {
      notify('Error cancelling order', err.message || '', true);
    } finally {
      setActionLoading(false);
    }
  };

  /* ------------------------------------------------------------- Pickup */
  const getDefaultCourierAccount = () => {
    if (configuredAccountNumber) return configuredAccountNumber;
    const stored = localStorage.getItem('csp_sendparcel_account_number');
    return stored && stored !== '8800000000' ? stored : '';
  };

  const [savingAddressToDb, setSavingAddressToDb] = useState(false);

  const handleSaveModalAddressToDB = async () => {
    if (!pickupModal) return;
    setSavingAddressToDb(true);
    try {
      const targetId = pickupModal.selectedAddressId || 'addr-klang-default';
      const rawPhone = String(pickupModal.phone_number || '').replace(/^\+?60/, '');
      const payload = {
        id: targetId,
        name: pickupModal.name,
        companyName: pickupModal.name,
        code: '+60',
        phone: rawPhone,
        address: pickupModal.address1,
        email: pickupModal.email,
        country: 'Malaysia',
        postcode: pickupModal.postcode,
        state: pickupModal.state,
        city: pickupModal.city,
        isDefault: true
      };
      const res = await sendParcelService.savePickupAddressToDB(payload, targetId, token);
      if (res?.success && Array.isArray(res.pickupAddresses)) {
        setDbPickupAddresses(res.pickupAddresses);
        localStorage.setItem('csp_pickup_addresses', JSON.stringify(res.pickupAddresses));
        notify('Pickup Address Updated in DB', `Saved "${pickupModal.name}" (${pickupModal.city}) as Default in MongoDB.`);
      } else {
        notify('Failed to update address in DB', res?.message || 'Error saving address', true);
      }
    } catch (err) {
      notify('Database Error', err.message || 'Could not update pickup address in MongoDB.', true);
    } finally {
      setSavingAddressToDb(false);
    }
  };

  const applyDbAddressToModal = (addr, baseModal) => {
    if (!addr) return baseModal;
    const cleanName = (addr.name || addr.companyName || '').replace(/^[-,\s]+|[-,\s]+$/g, '').trim() || addr.name;
    const cleanPhone = addr.fullPhone || `${addr.code || '+60'}${addr.phone}`.replace(/[^\d+]/g, '');
    const cleanAddr = (addr.cleanAddress || addr.address || '').replace(/^[-,\s]+|[-,\s]+$/g, '').trim() || addr.address;
    return {
      ...baseModal,
      selectedAddressId: addr.id,
      name: cleanName,
      phone_number: cleanPhone,
      email: addr.email,
      address1: cleanAddr,
      address2: '',
      city: addr.city,
      state: addr.state,
      country: 'MY',
      postcode: addr.postcode
    };
  };

  const openCreatePickup = async (orderList) => {
    const list = orderList.filter((o) => o.shipment?.trackingNumber);
    if (list.length === 0) {
      notify('No consignment found', 'A pickup needs an order with a Pos Malaysia tracking number.', true);
      return;
    }
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const currentDef = dbPickupAddresses.find((a) => a.isDefault) || dbPickupAddresses[0];

    const initialModal = applyDbAddressToModal(currentDef, {
      type: 'create',
      orders: list,
      account_number: getDefaultCourierAccount(),
      consignment_list: list.map((o) => o.shipment.trackingNumber),
      name: 'CHENNAI SILK PALACE SDN. BHD.',
      phone_number: '+60163271822',
      email: 'chennaisilkpalace_sdn_bhd@yahoo.com',
      pickup_date: tomorrow,
      pickup_time: '09:00:00',
      address1: '1, JALAN ISTANA, KAWASAN 1',
      address2: '',
      city: 'KLANG',
      state: 'Selangor',
      country: 'MY',
      postcode: '41000',
      viewMode: 'form'
    });

    setPickupModal(initialModal);

    // Always fetch fresh pickup addresses from MongoDB every time pickup modal opens
    const freshAddresses = await fetchDbPickupAddresses();
    if (Array.isArray(freshAddresses) && freshAddresses.length > 0) {
      const freshDef = freshAddresses.find((a) => a.isDefault) || freshAddresses[0];
      setPickupModal((prev) => (prev && prev.type === 'create' ? applyDbAddressToModal(freshDef, prev) : prev));
    }
  };

  const openCancelPickup = (order) => {
    const tracking = order.shipment?.trackingNumber;
    if (!tracking) return;
    setPickupModal({
      type: 'cancel',
      orders: [order],
      account_number: getDefaultCourierAccount(),
      consignment_list: [tracking],
      reason: 'Cancelled by boutique admin - customer self-drop or alternative',
      viewMode: 'form'
    });
  };

  const getPickupJson = (modal) => {
    if (!modal) return {};
    if (modal.type === 'create') {
      return {
        account_number: modal.account_number || '(uses backend .env account)',
        pickup_detail: {
          name: modal.name,
          phone_number: modal.phone_number,
          email: modal.email,
          pickup_date: `${modal.pickup_date} ${modal.pickup_time || '09:00:00'}`,
          address: {
            address1: modal.address1,
            address2: modal.address2 || '',
            city: modal.city,
            state: modal.state,
            country: modal.country || 'MY',
            postcode: modal.postcode
          }
        },
        consignment_list: modal.consignment_list
      };
    }
    return {
      account_number: modal.account_number || '(uses backend .env account)',
      consignment_list: modal.consignment_list
    };
  };

  const handlePickupSubmit = async (e) => {
    e.preventDefault();
    if (!pickupModal) return;
    setPickupLoading(true);

    try {
      const orderIds = pickupModal.orders.map((o) => o._id);

      if (pickupModal.type === 'create') {
        const fullPickupDate = `${pickupModal.pickup_date} ${pickupModal.pickup_time || '09:00:00'}`;
        const res = await sendParcelService.createPosPickup(
          {
            orderIds,
            account_number: pickupModal.account_number,
            consignment_list: pickupModal.consignment_list,
            pickup_date: fullPickupDate,
            pickup_detail: {
              name: pickupModal.name,
              phone_number: pickupModal.phone_number,
              email: pickupModal.email,
              pickup_date: fullPickupDate,
              address: {
                address1: pickupModal.address1,
                address2: pickupModal.address2 || '',
                city: pickupModal.city,
                state: pickupModal.state,
                country: pickupModal.country || 'MY',
                postcode: pickupModal.postcode
              }
            }
          },
          token
        );
        notify('Pos Laju pickup scheduled', `Ref ${res.code || 'MW0200'} • ${fullPickupDate}`);
        setSelectedOrderIds([]);
      } else {
        const res = await sendParcelService.cancelPosPickup(
          {
            orderIds,
            account_number: pickupModal.account_number,
            consignment_list: pickupModal.consignment_list,
            reason: pickupModal.reason
          },
          token
        );
        notify('Pickup cancelled', `${pickupModal.consignment_list.join(', ')} • ${res.code || 'MW0200'}`);
      }

      const modalOrderIds = orderIds;
      setPickupModal(null);
      await fetchOrders();
      if (selectedOrder && modalOrderIds.includes(selectedOrder._id)) {
        await refreshSelectedOrder(selectedOrder._id);
      }
    } catch (err) {
      console.error('Pickup action error:', err);
      const reasons = err.details?.details?.reason;
      const message = Array.isArray(reasons) && reasons.length ? reasons.join(', ') : err.message;
      notify('Pickup operation failed', message, true);
    } finally {
      setPickupLoading(false);
    }
  };

  const bulkSelectedOrders = orders.filter((o) => selectedOrderIds.includes(o._id));
  const bulkPickupCandidates = bulkSelectedOrders.filter(
    (o) =>
      o.shipment?.trackingNumber &&
      o.orderStatus !== 'Cancelled' &&
      getPickupState(o) !== 'SCHEDULED'
  );

  const handleBulkPickup = () => {
    if (bulkPickupCandidates.length === 0) {
      notify(
        'Nothing to schedule',
        'Selected orders are cancelled, already scheduled, or have no consignment.',
        true
      );
      return;
    }
    openCreatePickup(bulkPickupCandidates);
  };

  /* ------------------------------------------------------------- Render */
  const quickPills = [
    { id: 'ALL', label: 'All Orders', count: stats.totalOrders },
    { id: 'Pending', label: 'Pending Dispatch', count: stats.pendingCount },
    { id: 'Shipped', label: 'In Transit', count: stats.shippedCount },
    { id: 'Delivered', label: 'Delivered', count: stats.deliveredCount },
    { id: 'Cancelled', label: 'Cancelled', count: stats.cancelledCount }
  ];

  const order = selectedOrder;
  const tracking = order?.shipment?.trackingNumber;
  const pickupState = order ? getPickupState(order) : 'NOT_SCHEDULED';
  const pickupMeta = PICKUP_LABELS[pickupState];
  const isOrderCancelled = order?.orderStatus === 'Cancelled';
  const isDelivered = order?.orderStatus === 'Delivered';
  const itemCount = order ? (order.items || []).reduce((sum, i) => sum + (i.quantity || 0), 0) : 0;
  const liveUrl = order?.shipment?.trackingUrl || (tracking ? `/track-order?tracking=${tracking}` : '');

  const displayedRevenue = (() => {
    switch (revenuePeriod) {
      case 'TODAY':
        return stats.todayRevenue ?? 0;
      case 'WEEK':
        return stats.weekRevenue ?? 0;
      case 'MONTH':
        return stats.monthRevenue ?? 0;
      case 'YEAR':
        return stats.yearRevenue ?? 0;
      case 'CUSTOM':
        return stats.filteredRevenue ?? stats.totalRevenue ?? 0;
      default:
        return stats.totalRevenue ?? 0;
    }
  })();

  const displayedRevenueLabel = (() => {
    switch (revenuePeriod) {
      case 'TODAY':
        return 'Collected today';
      case 'WEEK':
        return 'Collected in last 7 days';
      case 'MONTH':
        return 'Collected this month';
      case 'YEAR':
        return 'Collected this year';
      case 'CUSTOM':
        return dateFrom || dateTo ? 'Collected in selected dates' : 'Paid & collected settlement';
      default:
        return 'All-time collected settlement';
    }
  })();

  return (
    <div className="admin-layout">
      <AdminSidebar />

      <main className="admin-main">
        <div className="ao-page">
          {/* ----------------------------------------------------- Header */}
          <header className="ao-header">
            <div>
              <div className="ao-header-eyebrow">
                <span className="ao-eyebrow-text">Order Management &amp; Logistics</span>
                <span className="ao-dot-sep">•</span>
                <span className="ao-live-pill">
                  <i />
                  Pos Malaysia SendParcel PRO Live
                </span>
              </div>
              <h1 className="ao-title">Orders &amp; COD Management</h1>
            </div>

            <button type="button" className="ao-btn ao-btn-white" onClick={fetchOrders} disabled={loading}>
              <Icon name="refresh" size={14} className={loading ? 'ao-spin' : ''} />
              Refresh Orders
            </button>
          </header>

          {/* --------------------------------------------------- KPI cards */}
          <section className="ao-kpis">
            <button
              type="button"
              className={`ao-kpi ${orderStatusFilter === 'ALL' && paymentStatusFilter === 'ALL' ? 'is-active' : ''}`}
              onClick={() => applyKpiFilter(KPI_ACTIVE_ALL)}
            >
              <div className="ao-kpi-top">
                <span className="ao-kpi-label">Total Orders</span>
                <span className="ao-kpi-ico"><Icon name="bag" size={16} /></span>
              </div>
              <p className="ao-kpi-value ao-mono">{stats.totalOrders}</p>
              <p className="ao-kpi-sub">All-time store orders</p>
            </button>

            <div
              role="button"
              tabIndex={0}
              className={`ao-kpi tone-green ${paymentStatusFilter === 'Paid' ? 'is-active' : ''}`}
              onClick={() => applyKpiFilter({ order: 'ALL', payment: 'Paid' })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  applyKpiFilter({ order: 'ALL', payment: 'Paid' });
                }
              }}
              style={{ cursor: 'pointer', textAlign: 'left' }}
            >
              <div className="ao-kpi-top">
                <span className="ao-kpi-label">Collected Revenue</span>
                <select
                  value={revenuePeriod}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    e.stopPropagation();
                    setRevenuePeriod(e.target.value);
                  }}
                  aria-label="Filter collected revenue by period"
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '2px 6px',
                    borderRadius: '6px',
                    border: '1px solid #BBF7D0',
                    background: '#FFFFFF',
                    color: '#166534',
                    cursor: 'pointer'
                  }}
                >
                  <option value="ALL">All Time</option>
                  <option value="TODAY">Today</option>
                  <option value="WEEK">Last 7 Days</option>
                  <option value="MONTH">This Month</option>
                  <option value="YEAR">This Year</option>
                  {(dateFrom || dateTo) && <option value="CUSTOM">Selected Dates</option>}
                </select>
              </div>
              <p className="ao-kpi-value ao-mono">{money(displayedRevenue)}</p>
              <p className="ao-kpi-sub">{displayedRevenueLabel}</p>
            </div>

            <button
              type="button"
              className={`ao-kpi tone-amber ${paymentStatusFilter === 'Pending' ? 'is-active' : ''}`}
              onClick={() => applyKpiFilter({ order: 'ALL', payment: 'Pending' })}
            >
              <div className="ao-kpi-top">
                <span className="ao-kpi-label">Pending COD Collection</span>
                <span className="ao-kpi-ico"><Icon name="clock" size={16} /></span>
              </div>
              <p className="ao-kpi-value ao-mono">{money(stats.pendingCODAmount)}</p>
              <p className="ao-kpi-sub">Cash due on delivery</p>
            </button>

            <button
              type="button"
              className={`ao-kpi tone-blue ${orderStatusFilter === 'Shipped' ? 'is-active' : ''}`}
              onClick={() => applyKpiFilter({ order: 'Shipped', payment: 'ALL' })}
            >
              <div className="ao-kpi-top">
                <span className="ao-kpi-label">In Transit / Shipped</span>
                <span className="ao-kpi-ico"><Icon name="truck" size={16} /></span>
              </div>
              <p className="ao-kpi-value ao-mono">{stats.shippedCount}</p>
              <p className="ao-kpi-sub">With Pos Laju courier</p>
            </button>

            <button
              type="button"
              className={`ao-kpi tone-green ${orderStatusFilter === 'Delivered' ? 'is-active' : ''}`}
              onClick={() => applyKpiFilter({ order: 'Delivered', payment: 'ALL' })}
            >
              <div className="ao-kpi-top">
                <span className="ao-kpi-label">Delivered</span>
                <span className="ao-kpi-ico"><Icon name="checkCircle" size={16} /></span>
              </div>
              <p className="ao-kpi-value ao-mono">{stats.deliveredCount}</p>
              <p className="ao-kpi-sub">Successfully fulfilled</p>
            </button>
          </section>

          {/* ----------------------------------------------------- Filters */}
          <section className="ao-card ao-filters">
            <div className="ao-filters-top">
              <form className="ao-search" onSubmit={handleSearchSubmit}>
                <Icon name="search" size={15} />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search Order #, Customer Name, Mobile (+60), or Pos Laju Connote..."
                />
                <div className="ao-search-actions">
                  {searchInput && (
                    <button
                      type="button"
                      className="ao-search-clear"
                      onClick={() => {
                        setSearchInput('');
                        if (appliedSearch) {
                          setAppliedSearch('');
                          goToFirstPage();
                        }
                      }}
                      aria-label="Clear search"
                    >
                      <Icon name="x" size={14} />
                    </button>
                  )}
                  <button type="submit" className="ao-search-go">Search</button>
                </div>
              </form>

              <div className="ao-pills">
                {quickPills.map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    className={`ao-pill ${orderStatusFilter === pill.id ? 'is-active' : ''}`}
                    onClick={() => {
                      setOrderStatusFilter(pill.id);
                      goToFirstPage();
                    }}
                  >
                    <span>{pill.label}</span>
                    <span className="ao-pill-count ao-mono">{pill.count ?? 0}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="ao-filters-bottom">
              <div className="ao-filter-row">
                <span className="ao-filter-label">
                  <Icon name="filter" size={14} />
                  Filters:
                </span>

                <select
                  className="ao-select"
                  value={orderStatusFilter}
                  onChange={(e) => {
                    setOrderStatusFilter(e.target.value);
                    goToFirstPage();
                  }}
                >
                  <option value="ALL">Order Status: All</option>
                  <option value="Pending">Pending</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Processing">Processing</option>
                  <option value="Packed">Packed</option>
                  <option value="Shipped">Shipped / In Transit</option>
                  <option value="Out for Delivery">Out for Delivery</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Delivery Failed">Delivery Failed</option>
                  <option value="Returned">Returned</option>
                </select>

                <select
                  className="ao-select"
                  value={paymentStatusFilter}
                  onChange={(e) => {
                    setPaymentStatusFilter(e.target.value);
                    goToFirstPage();
                  }}
                >
                  <option value="ALL">Payment: All Types</option>
                  <option value="Pending">Pending COD Collection</option>
                  <option value="Paid">Paid &amp; Verified</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Refunded">Refunded</option>
                </select>

                <div className="ao-daterange">
                  <Icon name="calendar" size={14} />
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      goToFirstPage();
                    }}
                    title="From date"
                  />
                  <span>→</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      goToFirstPage();
                    }}
                    title="To date"
                  />
                </div>

                {hasActiveFilters && (
                  <button type="button" className="ao-reset" onClick={resetFilters}>
                    <Icon name="rotate" size={14} />
                    Reset Filters
                  </button>
                )}
              </div>

              <div className="ao-showing">
                Showing <strong>{orders.length}</strong> of <strong>{pagination.total || orders.length}</strong> orders
              </div>
            </div>
          </section>

          {/* ------------------------------------------------ Bulk toolbar */}
          {selectedOrderIds.length > 0 && (
            <div className="ao-bulk">
              <div className="ao-bulk-left">
                <span className="ao-bulk-count ao-mono">{selectedOrderIds.length}</span>
                orders selected for Pos Malaysia pickup
              </div>
              <div className="ao-bulk-right">
                <button
                  type="button"
                  className="ao-btn ao-btn-green"
                  onClick={handleBulkPickup}
                >
                  <Icon name="truck" size={14} />
                  Book Courier Pickup
                </button>
                <button
                  type="button"
                  className="ao-bulk-clear"
                  onClick={() => setSelectedOrderIds([])}
                  title="Clear selection"
                >
                  <Icon name="x" size={16} />
                </button>
              </div>
            </div>
          )}

          {/* -------------------------------------------------- Orders table */}
          <section className="ao-card ao-table-card">
            {loading ? (
              <div className="ao-loading">
                <Icon name="refresh" size={18} className="ao-spin" />
                Loading orders from database...
              </div>
            ) : orders.length === 0 ? (
              <div className="ao-empty">
                <span className="ao-empty-ico"><Icon name="package" size={20} /></span>
                <h4>No matching orders found</h4>
                <p>Try clearing your search query or switching the status filter.</p>
                <button type="button" className="ao-btn ao-btn-dark" onClick={resetFilters}>
                  Reset all filters
                </button>
              </div>
            ) : (
              <div className="ao-table-scroll">
                <table className="ao-table">
                  <thead>
                    <tr>
                      <th className="ao-th-check">
                        <input
                          type="checkbox"
                          checked={orders.length > 0 && selectedOrderIds.length === orders.length}
                          onChange={toggleSelectAll}
                        />
                      </th>
                      <th>Order Number</th>
                      <th>Date</th>
                      <th>Customer &amp; Region</th>
                      <th>Ordered Items</th>
                      <th className="ao-text-right">Total (COD)</th>
                      <th className="ao-text-center">Payment</th>
                      <th className="ao-text-center">Order Status</th>
                      <th>Pos Laju Tracking</th>
                      <th className="ao-text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => {
                      const trackingNo = o.shipment?.trackingNumber;
                      const first = o.items?.[0];
                      const qty = (o.items || []).reduce((s, i) => s + (i.quantity || 0), 0);
                      const isSelected = selectedOrderIds.includes(o._id);
                      const rowLive = o.shipment?.trackingUrl || `/track-order?tracking=${trackingNo}`;

                      return (
                        <tr
                          key={o._id}
                          className={isSelected ? 'is-selected' : ''}
                          onClick={() => openOrderModal(o, 'details')}
                        >
                          <td className="ao-td-check" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectOrder(o._id)}
                            />
                          </td>

                          <td className="ao-nowrap">
                            <div className="ao-order-no">
                              <strong className="ao-mono">{o.orderNumber}</strong>
                              <button
                                type="button"
                                className="ao-copy-btn"
                                title="Copy order number"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopy(o.orderNumber, `id-${o._id}`, 'Order number copied');
                                }}
                              >
                                <Icon name={copiedKey === `id-${o._id}` ? 'check' : 'copy'} size={12} />
                              </button>
                            </div>
                            <span className="ao-sub-line">
                              {String(o.paymentMethod || 'COD').toUpperCase() === 'COD' ? 'Pos Laju COD' : 'Pos Laju • iPay88'}
                            </span>
                          </td>

                          <td className="ao-nowrap">
                            <strong style={{ fontWeight: 500, color: 'var(--ao-slate-700)' }}>
                              {formatDate(o.createdAt)}
                            </strong>
                            <span className="ao-sub-line">{formatTime(o.createdAt)}</span>
                          </td>

                          <td>
                            <div className="ao-customer">
                              <span className="ao-avatar">{getInitials(o.customerDetails?.name)}</span>
                              <div style={{ minWidth: 0 }}>
                                <p className="ao-customer-name">{o.customerDetails?.name}</p>
                                <div className="ao-customer-meta">
                                  <span className="ao-mono">{o.customerDetails?.phone}</span>
                                  <span className="ao-dot-sep">•</span>
                                  <span className="ao-ellipsis">
                                    {o.shippingAddress?.city}, {o.shippingAddress?.state}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>

                          <td>
                            <div className="ao-items-cell">
                              <SafeImage
                                src={first?.productImage || placeholderSvg}
                                alt={first?.productName || 'Product'}
                                className="ao-thumb"
                              />
                              <div style={{ minWidth: 0 }}>
                                <span className="ao-badge-indigo">
                                  {qty} {qty === 1 ? 'item' : 'items'}
                                </span>
                                {first?.sku && (
                                  <span className="ao-muted ao-mono" style={{ marginLeft: 6 }}>{first.sku}</span>
                                )}
                                <p className="ao-item-name">{first?.productName || 'Silk Product'}</p>
                              </div>
                            </div>
                          </td>

                          <td className="ao-text-right ao-nowrap">
                            <span className="ao-price ao-mono">{money(o.totalAmount)}</span>
                            {Number(o.shippingFee || 0) > 0 ? (
                              <span className="ao-sub-line" style={{ fontSize: 10 }}>
                                Incl. {money(o.shippingFee)} ship
                              </span>
                            ) : (
                              <span className="ao-free-ship">Free Pos Laju Ship</span>
                            )}
                          </td>

                          <td className="ao-text-center ao-nowrap">
                            <PaymentBadge status={o.paymentStatus} method={o.paymentMethod} />
                          </td>

                          <td className="ao-text-center ao-nowrap">
                            <OrderStatusBadge status={o.orderStatus} />
                          </td>

                          <td className="ao-nowrap" onClick={(e) => e.stopPropagation()}>
                            {trackingNo ? (
                              <>
                                <div className="ao-track">
                                  <span className="ao-track-code ao-mono">{trackingNo}</span>
                                  <button
                                    type="button"
                                    className="ao-copy-btn"
                                    title="Copy tracking number"
                                    onClick={() => handleCopy(trackingNo, `trk-${o._id}`, 'Connote copied')}
                                  >
                                    <Icon name={copiedKey === `trk-${o._id}` ? 'check' : 'copy'} size={13} />
                                  </button>
                                </div>
                                <div className="ao-track-row">
                                  <a
                                    href={rowLive}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="ao-live-link"
                                  >
                                    <i />
                                    Live Track
                                    <Icon name="arrowUpRight" size={12} />
                                  </a>
                                  <button
                                    type="button"
                                    className="ao-link-btn"
                                    onClick={() => handleSyncLiveTracking(o)}
                                    disabled={syncingOrderId === o._id || o.orderStatus === 'Cancelled'}
                                    title="Check & sync live status from Pos Malaysia Track & Trace (v4)"
                                    style={{ marginLeft: 8, fontSize: 11.5, fontWeight: 600 }}
                                  >
                                    <Icon name="refresh" size={11} className={syncingOrderId === o._id ? 'ao-spin' : ''} />
                                    {syncingOrderId === o._id ? 'Checking...' : 'Check Status'}
                                  </button>
                                  {o.shipment?.routingCode && (
                                    <span className="ao-muted ao-mono">{o.shipment.routingCode}</span>
                                  )}
                                </div>
                              </>
                            ) : (
                              <span className="ao-no-tracking">No consignment yet</span>
                            )}
                          </td>

                          <td className="ao-text-right ao-nowrap">
                            <button
                              type="button"
                              className="ao-btn ao-btn-dark"
                              onClick={(e) => {
                                e.stopPropagation();
                                openOrderModal(o, 'details');
                              }}
                            >
                              Manage
                              <Icon name="chevronRight" size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {pagination.pages > 1 && (
              <div className="ao-pagination">
                <span>
                  Page {pagination.page} of {pagination.pages}
                </span>
                <div className="ao-pagination-btns">
                  <button
                    type="button"
                    className="ao-btn ao-btn-white"
                    disabled={pagination.page <= 1}
                    onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="ao-btn ao-btn-white"
                    disabled={pagination.page >= pagination.pages}
                    onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* ================================================================
          ORDER MANAGEMENT MODAL  (Details • Pos Malaysia Dispatch • Cancel)
         ================================================================ */}
      {order && (
        <div className="ao-overlay" onClick={closeOrderModal}>
          <div className="ao-page ao-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ao-modal-head">
              <div className="ao-modal-head-top">
                <div>
                  <div className="ao-modal-eyebrow">
                    <strong>Order Management</strong>
                    <span className="ao-dot-sep">•</span>
                    <span>Placed on {new Date(order.createdAt).toLocaleString('en-MY')}</span>
                  </div>
                  <div className="ao-modal-titlerow">
                    <h3 className="ao-modal-title ao-mono">{order.orderNumber}</h3>
                    <button
                      type="button"
                      className="ao-chip-btn"
                      onClick={() => handleCopy(order.orderNumber, 'modal-order-id', 'Order number copied')}
                    >
                      <Icon name={copiedKey === 'modal-order-id' ? 'check' : 'copy'} size={12} />
                      Copy ID
                    </button>
                    <OrderStatusBadge status={order.orderStatus} />
                    <PaymentBadge status={order.paymentStatus} method={order.paymentMethod} />
                  </div>
                </div>
                <button type="button" className="ao-icon-btn" onClick={closeOrderModal} aria-label="Close">
                  <Icon name="x" size={20} />
                </button>
              </div>

              <div className="ao-tabs">
                <button
                  type="button"
                  className={`ao-tab ${modalTab === 'details' ? 'is-active' : ''}`}
                  onClick={() => setModalTab('details')}
                >
                  <Icon name="package" size={15} />
                  Order Details &amp; Items
                </button>
                <button
                  type="button"
                  className={`ao-tab ${modalTab === 'dispatch' ? 'is-active' : ''}`}
                  onClick={() => setModalTab('dispatch')}
                >
                  <Icon name="truck" size={15} />
                  Pos Malaysia Dispatch
                  <span className={`ao-tab-badge tone-${pickupState === 'NOT_SCHEDULED' ? 'amber' : pickupState === 'CANCELLED' ? 'rose' : 'green'}`}>
                    {pickupState === 'NOT_SCHEDULED' ? 'Action' : pickupState === 'CANCELLED' ? 'Cancelled' : 'Booked'}
                  </span>
                </button>
                <button
                  type="button"
                  className={`ao-tab is-danger ${modalTab === 'cancel' ? 'is-active' : ''}`}
                  onClick={() => setModalTab('cancel')}
                >
                  <Icon name="alert" size={15} />
                  Cancel / Restore Stock
                </button>
              </div>
            </div>

            <div className="ao-modal-body">
              {/* ---------------------------------------- TAB: DETAILS */}
              {modalTab === 'details' && (
                <div className="ao-pane">
                  <div className="ao-grid-2">
                    <div className="ao-info-card">
                      <div>
                        <div className="ao-info-head">
                          <span className="ao-info-title">
                            <Icon name="user" size={14} />
                            Customer Information
                          </span>
                          <button
                            type="button"
                            className="ao-link-btn"
                            onClick={() => handleCopy(order.customerDetails?.phone || '', 'cust-phone', 'Customer phone copied')}
                          >
                            <Icon name={copiedKey === 'cust-phone' ? 'check' : 'copy'} size={12} />
                            Copy Phone
                          </button>
                        </div>
                        <div className="ao-kv">
                          <span>Full Name</span>
                          <span>{order.customerDetails?.name}</span>
                        </div>
                        <div className="ao-kv">
                          <span>Mobile (MY)</span>
                          <a href={`tel:${order.customerDetails?.phone}`} className="ao-mono">
                            <Icon name="phone" size={12} />
                            {order.customerDetails?.phone}
                          </a>
                        </div>
                        <div className="ao-kv">
                          <span>Email</span>
                          <span>{order.customerDetails?.email || 'N/A'}</span>
                        </div>
                      </div>

                      {order.userId && (
                        <div className="ao-info-foot">
                          <span>Customer Account ID</span>
                          <button
                            type="button"
                            className="ao-id-pill ao-mono"
                            onClick={() => {
                              const id = typeof order.userId === 'object' ? order.userId._id : order.userId;
                              handleCopy(id, 'cust-acc', 'Account ID copied');
                            }}
                          >
                            {(() => {
                              const id = String(typeof order.userId === 'object' ? order.userId._id : order.userId);
                              return `${id.slice(0, 8)}...${id.slice(-4)}`;
                            })()}
                            <Icon name="copy" size={10} />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="ao-info-card">
                      <div>
                        <div className="ao-info-head">
                          <span className="ao-info-title">
                            <Icon name="pin" size={14} />
                            Delivery Address (Malaysia)
                          </span>
                          <button
                            type="button"
                            className="ao-link-btn"
                            onClick={() =>
                              handleCopy(
                                `${order.customerDetails?.name}, ${order.shippingAddress?.address}, ${order.shippingAddress?.postcode} ${order.shippingAddress?.city}, ${order.shippingAddress?.state}`,
                                'cust-addr',
                                'Delivery address copied'
                              )
                            }
                          >
                            <Icon name={copiedKey === 'cust-addr' ? 'check' : 'copy'} size={12} />
                            Copy Address
                          </button>
                        </div>
                        <div className="ao-address-box">
                          <strong>{order.customerDetails?.name}</strong>
                          <div>{order.shippingAddress?.address}</div>
                          <div>
                            <span className="ao-postcode ao-mono">{order.shippingAddress?.postcode}</span>
                            {order.shippingAddress?.city}, {order.shippingAddress?.state}
                          </div>
                          {order.shippingAddress?.notes && (
                            <div style={{ color: 'var(--ao-slate-500)', marginTop: 4 }}>
                              Notes: {order.shippingAddress.notes}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="ao-info-foot">
                        <span>Country</span>
                        <strong style={{ color: 'var(--ao-slate-700)' }}>
                          {order.shippingAddress?.country || 'Malaysia'}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="ao-items-card">
                    <div className="ao-items-head">
                      <strong>Ordered Items ({itemCount})</strong>
                      <span>All prices in Malaysian Ringgit (MYR)</span>
                    </div>

                    {(order.items || []).map((item, idx) => (
                      <div className="ao-item-row" key={idx}>
                        <div className="ao-item-left">
                          <SafeImage
                            src={item.productImage || placeholderSvg}
                            alt={item.productName}
                            className="ao-item-thumb"
                          />
                          <div style={{ minWidth: 0 }}>
                            <h4>{item.productName}</h4>
                            <div className="ao-tags">
                              {item.selectedColor && <span className="ao-tag">Color: {item.selectedColor}</span>}
                              {item.selectedSize && <span className="ao-tag">Size: {item.selectedSize}</span>}
                              {item.sku && <span className="ao-tag indigo ao-mono">{item.sku}</span>}
                            </div>
                          </div>
                        </div>
                        <div className="ao-item-right">
                          <span className="ao-mono">
                            Qty: {item.quantity} × {money(item.unitPrice)}
                          </span>
                          <strong className="ao-mono">{money(item.subtotal)}</strong>
                        </div>
                      </div>
                    ))}

                    <div className="ao-summary">
                      <div className="ao-summary-row">
                        <span>Items Subtotal</span>
                        <span className="ao-mono">{money(order.subtotal)}</span>
                      </div>
                      <div className="ao-summary-row">
                        <span>Pos Laju Standard Shipping (Malaysia)</span>
                        <span className="ao-mono">
                          {Number(order.shippingFee || 0) === 0 ? 'FREE (MYR 0.00)' : money(order.shippingFee)}
                        </span>
                      </div>
                      <div className="ao-summary-total">
                        <div>
                          <strong>
                            Total Amount ({String(order.paymentMethod || 'COD').toUpperCase() === 'COD' ? 'COD' : 'iPay88'})
                          </strong>
                          <span className="ao-cod-chip">
                            {String(order.paymentMethod || 'COD').toUpperCase() === 'COD'
                              ? 'Collect on Delivery'
                              : order.paymentStatus === 'Paid'
                              ? `Paid Online${order.paymentDetails?.transactionId ? ` • ${order.paymentDetails.transactionId}` : ''}`
                              : `iPay88 (${order.paymentStatus})`}
                          </span>
                        </div>
                        <span className="ao-grand ao-mono">{money(order.totalAmount)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* --------------------------------------- TAB: DISPATCH */}
              {modalTab === 'dispatch' && (
                <div className="ao-pane">
                  {tracking ? (
                    <div className="ao-connote-banner">
                      <div>
                        <span className="ao-eyebrow-sm">Pos Malaysia / SendParcel PRO Consignment</span>
                        <div className="ao-connote-line">
                          <span>Tracking:</span>
                          <span className="ao-connote-code ao-mono">{tracking}</span>
                          {order.shipment?.routingCode && (
                            <span className="ao-routing ao-mono">Routing: {order.shipment.routingCode}</span>
                          )}
                          {liveUrl && (
                            <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="ao-ext-link">
                              Live Tracking
                              <Icon name="external" size={12} />
                            </a>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="ao-btn ao-btn-white ao-btn-lg"
                          onClick={() => handleSyncLiveTracking(order)}
                          disabled={syncingOrderId === order._id || isOrderCancelled}
                          title="Fetch latest delivery status from Pos Malaysia Track & Trace (v4)"
                        >
                          <Icon name="refresh" size={14} className={syncingOrderId === order._id ? 'ao-spin' : ''} />
                          {syncingOrderId === order._id ? 'Checking...' : 'Check Pos Malaysia Status'}
                        </button>

                        {order.shipment?.consignmentPdf && (
                          <a
                            href={order.shipment.consignmentPdf}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ao-btn ao-btn-green ao-btn-lg"
                            style={{ textDecoration: 'none' }}
                          >
                            <Icon name="download" size={15} />
                            Download Shipping Label (PDF)
                          </a>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="ao-no-consignment">
                      <Icon name="info" size={16} />
                      <span>
                        This order has no Pos Malaysia consignment number yet. A courier pickup can only be booked
                        once the consignment exists.
                      </span>
                    </div>
                  )}

                  <div className="ao-lifecycle">
                    <div className="ao-lifecycle-head">
                      <div className="ao-lifecycle-title">
                        <span className="ao-lifecycle-ico"><Icon name="truck" size={20} /></span>
                        <div>
                          <h4>Courier Pickup Lifecycle</h4>
                          <p>Create or cancel the Pos Malaysia van collection for this consignment.</p>
                        </div>
                      </div>
                      <span className={`ao-status-chip tone-${pickupMeta.tone}`}>
                        Pickup Status: {pickupMeta.text}
                      </span>
                    </div>

                    {/* 3-stage stepper (read-only) */}
                    <div className="ao-stepper">
                      <div className={`ao-step ${tracking ? 'is-done' : 'is-waiting'}`}>
                        <span className="ao-step-dot">
                          {tracking ? <Icon name="check" size={15} /> : '1'}
                        </span>
                        <div className="ao-step-text">
                          <p className="ao-step-title">1. Consignment</p>
                          <p className="ao-step-meta ao-mono">{tracking || 'Required'}</p>
                        </div>
                      </div>

                      <div
                        className={`ao-step ${pickupState === 'SCHEDULED'
                          ? 'is-done'
                          : pickupState === 'CANCELLED'
                            ? 'is-cancelled'
                            : tracking
                              ? 'is-active'
                              : 'is-waiting'
                          }`}
                      >
                        <span className="ao-step-dot">
                          {pickupState === 'SCHEDULED' ? (
                            <Icon name="check" size={15} />
                          ) : pickupState === 'CANCELLED' ? (
                            <Icon name="x" size={15} />
                          ) : (
                            '2'
                          )}
                        </span>
                        <div className="ao-step-text">
                          <p className="ao-step-title">2. Courier Pickup</p>
                          <p className="ao-step-meta">
                            {pickupState === 'SCHEDULED'
                              ? order.shipment?.pickup?.pickupCode || 'Scheduled'
                              : pickupState === 'CANCELLED'
                                ? 'Cancelled'
                                : 'Ready to Book Van'}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`ao-step ${isDelivered
                          ? 'is-done'
                          : pickupState === 'SCHEDULED' && ['Shipped', 'Out for Delivery'].includes(order.orderStatus)
                            ? 'is-active'
                            : 'is-waiting'
                          }`}
                      >
                        <span className="ao-step-dot">
                          {isDelivered ? <Icon name="check" size={15} /> : '3'}
                        </span>
                        <div className="ao-step-text">
                          <p className="ao-step-title">3. Handover &amp; Transit</p>
                          <p className="ao-step-meta">
                            {pickupState === 'SCHEDULED' || isDelivered
                              ? getOrderStatusMeta(order.orderStatus).label
                              : 'Awaiting Pos Malaysia scan'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Stage action box */}
                    {isDelivered ? (
                      <div className="ao-stage" style={{ background: '#F0FDF4', borderColor: '#BBF7D0' }}>
                        <div className="ao-stage-text">
                          <div className="ao-stage-title">
                            <span className="ao-stage-dot" style={{ background: '#16A34A' }} />
                            <h5 style={{ color: '#166534' }}>Stage 3: Parcel Delivered &amp; Completed</h5>
                          </div>
                          <p>
                            Consignment <strong className="ao-mono">{tracking}</strong> has been successfully delivered
                            by Pos Malaysia
                            {order.shipment?.deliveredAt ? ` on ${formatDate(order.shipment.deliveredAt)}` : ''}.
                          </p>
                          {order.shipment?.pickup?.pickupCode && (
                            <span className="ao-ref-tag ao-mono">
                              Pickup Ref: {order.shipment.pickup.pickupCode}
                            </span>
                          )}
                        </div>
                        <span className="ao-badge tone-green" style={{ padding: '8px 14px', fontSize: '13px' }}>
                          <Icon name="checkCircle" size={15} />
                          Delivered
                        </span>
                      </div>
                    ) : ['Shipped', 'Out for Delivery'].includes(order.orderStatus) ? (
                      <div className="ao-stage tone-blue">
                        <div className="ao-stage-text">
                          <div className="ao-stage-title">
                            <span className="ao-stage-dot blue" />
                            <h5>Stage 3: Handed Over to Pos Malaysia ({getOrderStatusMeta(order.orderStatus).label})</h5>
                          </div>
                          <p>
                            Consignment <strong className="ao-mono">{tracking}</strong> has already been collected by
                            Pos Malaysia and is currently in transit. Pickup can no longer be cancelled.
                          </p>
                        </div>
                      </div>
                    ) : pickupState === 'NOT_SCHEDULED' ? (
                      <div className="ao-stage">
                        <div className="ao-stage-text">
                          <div className="ao-stage-title">
                            <span className="ao-stage-dot" />
                            <h5>Stage 1: Dispatch Ready — Courier Booking Required</h5>
                          </div>
                          <p>
                            {tracking ? (
                              <>
                                Consignment <strong className="ao-mono">{tracking}</strong> is packed. Request Pos
                                Malaysia van collection from the boutique warehouse.
                              </>
                            ) : (
                              'Waiting for a consignment number before a pickup can be requested.'
                            )}
                          </p>
                          <span className="ao-endpoint">
                            <Icon name="terminal" size={12} />
                            Endpoint: POST /api/pickup/create
                          </span>
                        </div>
                        <button
                          type="button"
                          className="ao-btn ao-btn-indigo ao-btn-lg"
                          onClick={() => openCreatePickup([order])}
                          disabled={!tracking || isOrderCancelled}
                          title={
                            !tracking
                              ? 'A consignment number is required first'
                              : isOrderCancelled
                                ? 'Order is cancelled'
                                : 'Book Pos Malaysia pickup'
                          }
                        >
                          <Icon name="send" size={14} />
                          Schedule Pos Laju Pickup
                        </button>
                      </div>
                    ) : pickupState === 'SCHEDULED' ? (
                      <div className="ao-stage tone-blue">
                        <div className="ao-stage-text">
                          <div className="ao-stage-title">
                            <span className="ao-stage-dot blue" />
                            <h5>Stage 2: Pos Laju Van Scheduled</h5>
                          </div>
                          <p>
                            Collection slot:{' '}
                            <strong>{order.shipment?.pickup?.pickupDate || 'Scheduled'}</strong>. Attach the printed
                            consignment label before the courier arrives.
                          </p>
                          {order.shipment?.pickup?.pickupCode && (
                            <span className="ao-ref-tag ao-mono">
                              Pos Malaysia Ref: {order.shipment.pickup.pickupCode}
                            </span>
                          )}
                          <span className="ao-endpoint" style={{ display: 'flex' }}>
                            <Icon name="terminal" size={12} />
                            Endpoint: POST /api/pickup/cancel
                          </span>
                        </div>
                        <button
                          type="button"
                          className="ao-btn ao-btn-rose-soft ao-btn-lg"
                          onClick={() => openCancelPickup(order)}
                          disabled={isOrderCancelled}
                        >
                          <Icon name="x" size={14} />
                          Cancel Pickup
                        </button>
                      </div>
                    ) : null}

                    {pickupState === 'CANCELLED' && (
                      <div className="ao-stage tone-rose">
                        <div className="ao-stage-text">
                          <div className="ao-stage-title">
                            <span className="ao-stage-dot rose" />
                            <h5>Pickup Cancelled</h5>
                          </div>
                          <p>
                            The pickup request for <strong className="ao-mono">{tracking}</strong> was cancelled.
                            Book a new collection or arrange a customer self-drop at a Pos outlet.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="ao-btn ao-btn-indigo ao-btn-lg"
                          onClick={() => openCreatePickup([order])}
                          disabled={!tracking || isOrderCancelled}
                        >
                          <Icon name="rotate" size={14} />
                          Book New Pickup
                        </button>
                      </div>
                    )}

                    <div className="ao-note">
                      <Icon name="info" size={14} />
                      <span>
                        Once a pickup is created, order and tracking status are updated automatically by Pos Malaysia.
                        Nothing is changed manually from this admin panel after that point.
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* ------------------------------------------ TAB: CANCEL */}
              {modalTab === 'cancel' && (
                <div className="ao-pane">
                  <div className="ao-danger-zone">
                    <div className="ao-danger-head">
                      <span className="ao-danger-ico"><Icon name="alert" size={20} /></span>
                      <div>
                        <h4>Cancel Order &amp; Restore Boutique Inventory</h4>
                        <p>
                          Cancelling this order will mark <strong className="ao-mono">{order.orderNumber}</strong> as{' '}
                          <strong>Cancelled</strong> and automatically <strong>restore product &amp; variant quantities</strong>{' '}
                          in MongoDB back into available stock.
                        </p>
                      </div>
                    </div>

                    {isOrderCancelled ? (
                      <div className="ao-blocked-box">
                        This order is already cancelled. Stock was restored on{' '}
                        {new Date(order.cancellation?.cancelledAt || order.updatedAt).toLocaleDateString('en-MY')}.
                      </div>
                    ) : isDelivered ? (
                      <div className="ao-blocked-box">
                        Delivered orders cannot be cancelled directly. Please process them as a return or exchange.
                      </div>
                    ) : (
                      <>
                        {pickupState === 'SCHEDULED' && (
                          <div className="ao-warning-inline">
                            <Icon name="alert" size={15} />
                            <span>
                              A Pos Malaysia pickup is still booked for this consignment. Cancel the pickup from the
                              Dispatch tab first so the courier van is not sent for a cancelled order.
                            </span>
                          </div>
                        )}

                        {order.items?.[0] && (
                          <div className="ao-restore-box">
                            <div className="ao-restore-left">
                              <SafeImage
                                src={order.items[0].productImage || placeholderSvg}
                                alt=""
                                className="ao-thumb"
                              />
                              <div>
                                <p>{order.items[0].productName}</p>
                                <span className="ao-mono">
                                  {order.items[0].sku || 'No SKU'}
                                  {order.items[0].selectedColor ? ` • Variant: ${order.items[0].selectedColor}` : ''}
                                </span>
                              </div>
                            </div>
                            <span className="ao-restore-chip ao-mono">+{itemCount} Stock Restored</span>
                          </div>
                        )}

                        <div>
                          <label className="ao-field-label">
                            Cancellation Reason <em>*</em>
                          </label>
                          <div className="ao-reason-chips">
                            {CANCEL_REASON_PRESETS.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                className="ao-reason-chip"
                                onClick={() => setCancelReason(preset)}
                              >
                                + {preset}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            className="ao-input"
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="e.g. Customer requested cancellation due to change of address."
                          />
                        </div>

                        <div className="ao-danger-foot">
                          <span>This action is logged in the order audit trail.</span>
                          <button
                            type="button"
                            className="ao-btn ao-btn-rose ao-btn-lg"
                            onClick={handleCancelOrder}
                            disabled={actionLoading}
                          >
                            <Icon name="rotate" size={14} />
                            {actionLoading ? 'Cancelling & Restoring Stock...' : 'Confirm Order Cancellation & Restore Stock'}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="ao-modal-foot">
              <div className="ao-foot-info">
                {tracking && (
                  <>
                    <span>Connote:</span>
                    <strong className="ao-mono">{tracking}</strong>
                    <span className="ao-dot-sep">•</span>
                  </>
                )}
                <strong className="ao-mono">{money(order.totalAmount)}</strong>
              </div>
              <div className="ao-foot-actions">
                {modalTab !== 'dispatch' && (
                  <button type="button" className="ao-btn ao-btn-indigo-soft" onClick={() => setModalTab('dispatch')}>
                    <Icon name="truck" size={14} />
                    Pos Malaysia Dispatch
                  </button>
                )}
                <button type="button" className="ao-btn ao-btn-white" onClick={closeOrderModal}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================
          PICKUP MODAL  (Create Pickup • Cancel Pickup)
         ================================================================ */}
      {pickupModal && (
        <div
          className="ao-overlay is-top"
          onClick={() => !pickupLoading && setPickupModal(null)}
        >
          <div className="ao-page ao-modal ao-pickup-modal" onClick={(e) => e.stopPropagation()}>
            <div className={`ao-pickup-head ${pickupModal.type === 'cancel' ? 'is-cancel' : ''}`}>
              <div>
                <span className="ao-api-badge ao-mono">
                  {pickupModal.type === 'create' ? 'POST /api/pickup/create' : 'POST /api/pickup/cancel'}
                </span>
                <h3>
                  {pickupModal.type === 'create'
                    ? pickupModal.orders.length > 1
                      ? `Create Pos Malaysia Pickup (${pickupModal.orders.length} orders)`
                      : 'Create Pos Malaysia Courier Pickup'
                    : 'Cancel Pos Malaysia Courier Pickup'}
                </h3>
              </div>
              <button
                type="button"
                className="ao-icon-btn"
                onClick={() => setPickupModal(null)}
                disabled={pickupLoading}
                aria-label="Close"
              >
                <Icon name="x" size={18} />
              </button>
            </div>

            <div className="ao-mode-tabs">
              <button
                type="button"
                className={`ao-mode-tab ${pickupModal.viewMode === 'form' ? 'is-active' : ''}`}
                onClick={() => setPickupModal({ ...pickupModal, viewMode: 'form' })}
              >
                Interactive Form
              </button>
              <button
                type="button"
                className={`ao-mode-tab ${pickupModal.viewMode === 'json' ? 'is-active' : ''}`}
                onClick={() => setPickupModal({ ...pickupModal, viewMode: 'json' })}
              >
                Request Body JSON
              </button>
            </div>

            <form className="ao-pickup-form" onSubmit={handlePickupSubmit}>
              <div className="ao-pickup-body">
                {pickupModal.viewMode === 'form' ? (
                  <>
                    <div className="ao-field">
                      <label>Pos Malaysia Contract Account Number</label>
                      <input
                        type="text"
                        className="ao-input"
                        value={pickupModal.account_number || ''}
                        onChange={(e) => setPickupModal({ ...pickupModal, account_number: e.target.value })}
                        placeholder={configuredAccountNumber || 'Uses the backend .env account if left blank'}
                      />
                      <small>Leave blank to use the account configured on the server.</small>
                    </div>

                    <div className="ao-field">
                      <label>Consignment Tracking Numbers</label>
                      <div className="ao-consignment-chips">
                        {pickupModal.consignment_list.map((tn) => (
                          <span key={tn} className="ao-consignment-chip ao-mono">{tn}</span>
                        ))}
                      </div>
                    </div>

                    {pickupModal.type === 'create' && (
                      <div className="ao-fieldset">
                        <h4 className="ao-fieldset-title">Pickup Details &amp; Sender Location</h4>
                        {/* Quick Pickup Address Preset Switcher (Loaded from MongoDB) */}
                        <div style={{ marginBottom: '14px', background: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                            <label style={{ fontSize: '11px', fontWeight: '700', color: '#475569', margin: 0 }}>
                              Select Pick Up Address (Synced from MongoDB):
                            </label>
                            <button
                              type="button"
                              onClick={handleSaveModalAddressToDB}
                              disabled={savingAddressToDb}
                              style={{
                                fontSize: '11px',
                                fontWeight: '700',
                                padding: '4px 10px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                border: '1px solid #16a34a',
                                background: '#f0fdf4',
                                color: '#15803d'
                              }}
                            >
                              {savingAddressToDb ? 'Saving to DB...' : '💾 Update / Save Current Form Address to DB'}
                            </button>
                          </div>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            {(dbPickupAddresses.length > 0 ? dbPickupAddresses : [
                              {
                                id: 'addr-klang-default',
                                name: 'CHENNAI SILK PALACE SDN. BHD.',
                                fullPhone: '+60163271822',
                                email: 'chennaisilkpalace_sdn_bhd@yahoo.com',
                                cleanAddress: '1, JALAN ISTANA, KAWASAN 1',
                                city: 'KLANG',
                                state: 'Selangor',
                                postcode: '41000',
                                isDefault: true
                              }
                            ]).map((addr) => {
                              const isSelected = pickupModal.selectedAddressId === addr.id || pickupModal.city === addr.city;
                              return (
                                <button
                                  key={addr.id}
                                  type="button"
                                  style={{
                                    fontSize: '11px',
                                    fontWeight: '700',
                                    padding: '5px 10px',
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    border: isSelected ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                                    background: isSelected ? '#e0f2fe' : '#ffffff',
                                    color: isSelected ? '#0369a1' : '#334155'
                                  }}
                                  onClick={() => setPickupModal(applyDbAddressToModal(addr, pickupModal))}
                                >
                                  {addr.isDefault ? '⭐ ' : ''}{addr.city} ({addr.postcode})
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="ao-field-grid-2">
                          <div className="ao-field">
                            <label>Sender / Contact Name *</label>
                            <input
                              type="text"
                              className="ao-input"
                              value={pickupModal.name}
                              onChange={(e) => setPickupModal({ ...pickupModal, name: e.target.value })}
                              required
                            />
                          </div>
                          <div className="ao-field">
                            <label>Phone Number (+60) *</label>
                            <input
                              type="text"
                              className="ao-input"
                              value={pickupModal.phone_number}
                              onChange={(e) => setPickupModal({ ...pickupModal, phone_number: e.target.value })}
                              required
                            />
                          </div>
                        </div>

                        <div className="ao-field-grid-2">
                          <div className="ao-field">
                            <label>Email Address *</label>
                            <input
                              type="email"
                              className="ao-input"
                              value={pickupModal.email}
                              onChange={(e) => setPickupModal({ ...pickupModal, email: e.target.value })}
                              required
                            />
                          </div>
                          <div className="ao-field">
                            <label>Collection Date &amp; Time *</label>
                            <div className="ao-datetime">
                              <input
                                type="date"
                                className="ao-input"
                                value={pickupModal.pickup_date}
                                min={new Date().toISOString().split('T')[0]}
                                onChange={(e) => setPickupModal({ ...pickupModal, pickup_date: e.target.value })}
                                required
                              />
                              <input
                                type="time"
                                step="1"
                                className="ao-input"
                                value={pickupModal.pickup_time}
                                onChange={(e) => setPickupModal({ ...pickupModal, pickup_time: e.target.value })}
                                required
                              />
                            </div>
                          </div>
                        </div>

                        <div className="ao-field">
                          <label>Address Line 1 *</label>
                          <input
                            type="text"
                            className="ao-input"
                            value={pickupModal.address1}
                            onChange={(e) => setPickupModal({ ...pickupModal, address1: e.target.value })}
                            required
                          />
                        </div>

                        <div className="ao-field">
                          <label>Address Line 2</label>
                          <input
                            type="text"
                            className="ao-input"
                            value={pickupModal.address2}
                            onChange={(e) => setPickupModal({ ...pickupModal, address2: e.target.value })}
                            placeholder="Optional suite or warehouse bay"
                          />
                        </div>

                        <div className="ao-field-grid-3">
                          <div className="ao-field">
                            <label>City *</label>
                            <input
                              type="text"
                              className="ao-input"
                              value={pickupModal.city}
                              onChange={(e) => setPickupModal({ ...pickupModal, city: e.target.value })}
                              required
                            />
                          </div>
                          <div className="ao-field">
                            <label>State *</label>
                            <input
                              type="text"
                              className="ao-input"
                              value={pickupModal.state}
                              onChange={(e) => setPickupModal({ ...pickupModal, state: e.target.value })}
                              required
                            />
                          </div>
                          <div className="ao-field">
                            <label>Postcode *</label>
                            <input
                              type="text"
                              className="ao-input"
                              maxLength={5}
                              value={pickupModal.postcode}
                              onChange={(e) => setPickupModal({ ...pickupModal, postcode: e.target.value })}
                              required
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {pickupModal.type === 'cancel' && (
                      <div className="ao-field">
                        <label>Reason for Cancellation</label>
                        <input
                          type="text"
                          className="ao-input"
                          value={pickupModal.reason || ''}
                          onChange={(e) => setPickupModal({ ...pickupModal, reason: e.target.value })}
                          placeholder="Cancelled by admin - customer drop-off"
                        />
                        <small>Cancels the scheduled van pickup with Pos Malaysia.</small>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="ao-json-box">
                    <div className="ao-json-head">
                      <span>
                        Request body for{' '}
                        <code>{pickupModal.type === 'create' ? '/api/pickup/create' : '/api/pickup/cancel'}</code>
                      </span>
                      <button
                        type="button"
                        className="ao-json-copy"
                        onClick={() => {
                          navigator.clipboard.writeText(JSON.stringify(getPickupJson(pickupModal), null, 2));
                          setCopiedJson(true);
                          setTimeout(() => setCopiedJson(false), 1800);
                        }}
                      >
                        {copiedJson ? 'Copied' : 'Copy JSON'}
                      </button>
                    </div>
                    <pre>{JSON.stringify(getPickupJson(pickupModal), null, 2)}</pre>
                  </div>
                )}
              </div>

              <div className="ao-pickup-foot">
                <button
                  type="button"
                  className="ao-btn ao-btn-white"
                  onClick={() => setPickupModal(null)}
                  disabled={pickupLoading}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className={`ao-btn ao-btn-lg ${pickupModal.type === 'create' ? 'ao-btn-indigo' : 'ao-btn-rose'}`}
                  disabled={pickupLoading}
                >
                  <Icon name={pickupModal.type === 'create' ? 'send' : 'x'} size={14} />
                  {pickupLoading
                    ? 'Transmitting to Pos Malaysia...'
                    : pickupModal.type === 'create'
                      ? 'Schedule Pickup'
                      : 'Cancel Pickup'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------ Toast */}
      {toast && (
        <div className={`ao-page ao-toast ${toast.isError ? 'is-error' : ''}`}>
          <span className="ao-toast-icon">
            <Icon name={toast.isError ? 'alert' : 'check'} size={14} />
          </span>
          <div className="ao-toast-body">
            <p className="ao-toast-title">{toast.title}</p>
            {toast.subtitle && <p className="ao-toast-sub ao-mono">{toast.subtitle}</p>}
          </div>
          <button type="button" className="ao-toast-close" onClick={() => setToast(null)}>
            <Icon name="x" size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
