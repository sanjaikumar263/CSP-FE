import { useState, useEffect } from 'react';
import AdminSidebar from '../components/AdminSidebar';
import SafeImage from '../components/SafeImage';
import placeholderSvg from '../assets/placeholder.svg';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config';
import { sendParcelService } from '../services/sendParcelService';
import './AdminOrdersPage.css';

export default function AdminOrdersPage() {
  const { token, user } = useAuth();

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
  const [searchQuery, setSearchQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });

  // Notifications
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Selected Order for Manage Modal
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalTab, setModalTab] = useState('details'); // 'details' | 'shipment' | 'status' | 'cancel'

  // Shipment Form inside Modal
  const [shipmentForm, setShipmentForm] = useState({
    trackingNumber: '',
    serviceName: 'Pos Laju Domestic Standard',
    serviceCode: 'POS_LAJU_DOM',
    note: ''
  });

  // Status Change inside Modal
  const [newStatus, setNewStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');

  // Cancellation Reason inside Modal
  const [cancelReason, setCancelReason] = useState('');

  // Action Loading states
  const [actionLoading, setActionLoading] = useState(false);
  const [selectedOrderIds, setSelectedOrderIds] = useState([]);
  const [bulkLoading, setBulkLoading] = useState(false);

  useEffect(() => {
    fetchOrders();
  }, [orderStatusFilter, paymentStatusFilter, pagination.page]);

  const showNotification = (msg, isError = false) => {
    if (isError) {
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(''), 4000);
    } else {
      setFeedbackMsg(msg);
      setTimeout(() => setFeedbackMsg(''), 4000);
    }
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: pagination.page,
        limit: 25,
        search: searchQuery,
        orderStatus: orderStatusFilter,
        paymentStatus: paymentStatusFilter
      });
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);

      const res = await fetch(`${API_BASE_URL}/admin/orders?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setOrders(data.orders || []);
        if (data.stats) setStats(data.stats);
        if (data.pagination) setPagination(data.pagination);
      } else {
        showNotification(data.message || 'Failed to retrieve orders.', true);
      }
    } catch (err) {
      console.error('Fetch admin orders error:', err);
      showNotification('Network error while retrieving admin orders.', true);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPagination(p => ({ ...p, page: 1 }));
    fetchOrders();
  };

  const openOrderModal = (order, initialTab = 'details') => {
    setSelectedOrder(order);
    setModalTab(initialTab);
    setNewStatus(order.orderStatus);
    setStatusNote('');
    setCancelReason('');
    setShipmentForm({
      trackingNumber: order.shipment?.trackingNumber || `ER${Math.floor(100000000 + Math.random() * 900000000)}MY`,
      serviceName: order.shipment?.serviceName || 'Pos Laju Domestic Standard',
      serviceCode: order.shipment?.serviceCode || 'POS_LAJU_DOM',
      note: ''
    });
  };

  // Update Status
  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setActionLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/admin/orders/${selectedOrder._id}/status`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status: newStatus,
          note: statusNote
        })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        showNotification(`Order status updated to '${newStatus}'.`);
        setSelectedOrder(data.order);
        fetchOrders();
      } else {
        showNotification(data.message || 'Failed to update order status.', true);
      }
    } catch (err) {
      showNotification('Error updating status.', true);
    } finally {
      setActionLoading(false);
    }
  };


  // Pickup Action Modals (Role of Admin: Create, Re-schedule, Cancel)
  const [pickupActionModal, setPickupActionModal] = useState(null);
  const [pickupActionLoading, setPickupActionLoading] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  // Helper to construct exact JSON payload matching Pos Malaysia API specifications
  const getModalJsonPayload = (modal) => {
    if (!modal) return {};
    if (modal.type === 'create') {
      return {
        account_number: modal.account_number || '{{accountNumber}}',
        pickup_detail: {
          name: modal.name || 'Sender Name',
          phone_number: modal.phone_number || '+60312345678',
          email: modal.email || 'sender@email.com',
          pickup_date: `${modal.pickup_date || '2026-04-25'} ${modal.pickup_time || '09:00:00'}`,
          address: {
            address1: modal.address1 || '10 Jalan Sultan Hishamuddin',
            address2: modal.address2 || '',
            city: modal.city || 'Kuala Lumpur',
            state: modal.state || 'WP Kuala Lumpur',
            country: modal.country || 'MY',
            postcode: modal.postcode || '50050'
          }
        },
        consignment_list: modal.consignment_list || []
      };
    }
    if (modal.type === 'reschedule') {
      return {
        account_number: modal.account_number || '{{accountNumber}}',
        consignment_list: modal.consignment_list || [],
        pickup_date: modal.pickup_date || '2026-04-26'
      };
    }
    if (modal.type === 'cancel') {
      return {
        account_number: modal.account_number || '{{accountNumber}}',
        consignment_list: modal.consignment_list || []
      };
    }
    return {};
  };

  // 1. Create Pickup for Single Order (POST /api/pickup/create)
  const handleOrderCreatePickup = (order) => {
    const trackingNo = order.shipment?.trackingNumber;
    if (!trackingNo) {
      showNotification('Please generate a consignment tracking number before scheduling courier pickup.', true);
      return;
    }

    const defaultDate = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const defaultAccount = localStorage.getItem('csp_sendparcel_account_number') || '8800000000';

    setPickupActionModal({
      type: 'create',
      order,
      account_number: defaultAccount,
      name: 'Chennai Silk Palace (Dispatch)',
      phone_number: '+60333727272',
      email: 'orders@chennaisilkpalace.com',
      pickup_date: defaultDate,
      pickup_time: '09:00:00',
      address1: '10 Jalan Sultan Hishamuddin',
      address2: '',
      city: 'Kuala Lumpur',
      state: 'WP Kuala Lumpur',
      country: 'MY',
      postcode: '50050',
      consignment_list: [trackingNo],
      viewMode: 'form'
    });
  };

  // 2. Re-schedule Pickup for Single Order (POST /api/pickup/re-schedule)
  const handleOrderReschedulePickup = (order) => {
    const trackingNo = order.shipment?.trackingNumber;
    if (!trackingNo) {
      showNotification('Tracking number required to re-schedule pickup.', true);
      return;
    }

    const defaultDate = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const defaultAccount = localStorage.getItem('csp_sendparcel_account_number') || '8800000000';

    setPickupActionModal({
      type: 'reschedule',
      order,
      account_number: defaultAccount,
      consignment_list: [trackingNo],
      pickup_date: defaultDate,
      currentPickupDate: order.shipment?.pickup?.pickupDate || 'Not set',
      viewMode: 'form'
    });
  };

  // 3. Cancel Pickup for Single Order (POST /api/pickup/cancel)
  const handleOrderCancelPickup = (order) => {
    const trackingNo = order.shipment?.trackingNumber;
    if (!trackingNo) return;

    const defaultAccount = localStorage.getItem('csp_sendparcel_account_number') || '8800000000';

    setPickupActionModal({
      type: 'cancel',
      order,
      account_number: defaultAccount,
      consignment_list: [trackingNo],
      reason: 'Cancelled by boutique admin - customer self-drop or alternative',
      viewMode: 'form'
    });
  };

  // Submit Pickup Modal Action to Pos Malaysia API via Backend
  const handlePickupActionSubmit = async (e) => {
    e.preventDefault();
    if (!pickupActionModal) return;

    setPickupActionLoading(true);
    try {
      if (pickupActionModal.type === 'create') {
        const fullPickupDate = `${pickupActionModal.pickup_date} ${pickupActionModal.pickup_time || '09:00:00'}`;
        const createPayload = {
          orderIds: [pickupActionModal.order._id],
          account_number: pickupActionModal.account_number,
          consignment_list: pickupActionModal.consignment_list,
          pickup_date: fullPickupDate,
          pickup_detail: {
            name: pickupActionModal.name,
            phone_number: pickupActionModal.phone_number,
            email: pickupActionModal.email,
            pickup_date: fullPickupDate,
            address: {
              address1: pickupActionModal.address1,
              address2: pickupActionModal.address2 || '',
              city: pickupActionModal.city,
              state: pickupActionModal.state,
              country: pickupActionModal.country || 'MY',
              postcode: pickupActionModal.postcode
            }
          }
        };

        const res = await sendParcelService.createPosPickup(createPayload, token);
        showNotification(`✨ Pos Malaysia Pickup Created! Ref: ${res.pickupRef || res.code || 'MW0200'}`);
      } else if (pickupActionModal.type === 'reschedule') {
        const reschedulePayload = {
          orderIds: [pickupActionModal.order._id],
          account_number: pickupActionModal.account_number,
          consignment_list: pickupActionModal.consignment_list,
          pickup_date: pickupActionModal.pickup_date
        };

        const res = await sendParcelService.reschedulePosPickup(reschedulePayload, token);
        showNotification(`📅 Pos Malaysia Pickup Re-scheduled to ${pickupActionModal.pickup_date}! Code: ${res.code || 'MW0200'}`);
      } else if (pickupActionModal.type === 'cancel') {
        const cancelPayload = {
          orderIds: [pickupActionModal.order._id],
          account_number: pickupActionModal.account_number,
          consignment_list: pickupActionModal.consignment_list,
          reason: pickupActionModal.reason
        };

        const res = await sendParcelService.cancelPosPickup(cancelPayload, token);
        showNotification(`✕ Pos Malaysia Pickup Cancelled for ${pickupActionModal.consignment_list.join(', ')}! Code: ${res.code || 'MW0200'}`);
      }

      await fetchOrders();
      if (selectedOrder && selectedOrder._id === pickupActionModal.order._id) {
        const updatedRes = await fetch(`${API_BASE_URL}/admin/orders/${selectedOrder._id}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const updatedData = await updatedRes.json();
        if (updatedData.order) setSelectedOrder(updatedData.order);
      }
      setPickupActionModal(null);
    } catch (err) {
      console.error('Pickup Action Error:', err);
      const details = err.details || {};
      const reasons = Array.isArray(details.reason) ? details.reason.join(', ') : err.message;
      showNotification(`Pickup Operation Failed: ${reasons}`, true);
    } finally {
      setPickupActionLoading(false);
    }
  };

  // Update Shipment & Tracking
  
  // 1-Click Automated Pos Malaysia v2.1 Consignment Creation
  const handleCreatePosMalaysiaShipment = async () => {
    if (!selectedOrder) return;
    setActionLoading(true);
    try {
      const res = await sendParcelService.createPosShipment(
        selectedOrder._id,
        {
          service_level: shipmentForm.serviceName,
          autoUpdateStatusToShipped: true
        },
        token
      );

      showNotification(`Pos Malaysia consignment created! Tracking: ${res.trackingNumber}`);
      await fetchOrders();
      setSelectedOrder(prev => ({
        ...prev,
        orderStatus: 'Shipped',
        shipment: {
          ...prev.shipment,
          trackingNumber: res.trackingNumber,
          trackingUrl: res.trackingUrl,
          consignmentPdf: res.consignmentPdf,
          routingCode: res.routingCode
        }
      }));
    } catch (err) {
      showNotification(err.message || 'Failed to create Pos Malaysia shipment', true);
    } finally {
      setActionLoading(false);
    }
  };

  // Bulk Ship Selected Orders with Pos Malaysia v2.1
  const handleBulkShipPosMalaysia = async () => {
    if (selectedOrderIds.length === 0) return;
    if (!window.confirm(`Create Pos Malaysia consignments for ${selectedOrderIds.length} selected orders?`)) return;

    setBulkLoading(true);
    try {
      const res = await sendParcelService.createBulkPosShipments(selectedOrderIds, {}, token);
      showNotification(`Bulk Consignments complete: ${res.successCount} of ${res.totalOrders} orders shipped!`);
      setSelectedOrderIds([]);
      await fetchOrders();
    } catch (err) {
      showNotification(err.message || 'Failed to process bulk shipments', true);
    } finally {
      setBulkLoading(false);
    }
  };

  const handleUpdateShipment = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;
    if (!shipmentForm.trackingNumber.trim()) {
      showNotification('Please enter a valid tracking number.', true);
      return;
    }
    setActionLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/admin/orders/${selectedOrder._id}/shipment`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          trackingNumber: shipmentForm.trackingNumber.trim(),
          serviceName: shipmentForm.serviceName,
          serviceCode: shipmentForm.serviceCode,
          note: shipmentForm.note || `Dispatched via ${shipmentForm.serviceName}`,
          autoUpdateStatusToShipped: true
        })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        showNotification(`Shipment assigned: ${shipmentForm.trackingNumber}`);
        setSelectedOrder(data.order);
        fetchOrders();
      } else {
        showNotification(data.message || 'Failed to update shipment.', true);
      }
    } catch (err) {
      showNotification('Error updating shipment details.', true);
    } finally {
      setActionLoading(false);
    }
  };

  // Mark COD Payment as Collected (Paid)
  const handleMarkPaymentPaid = async () => {
    if (!selectedOrder) return;
    if (!window.confirm(`Confirm collection of MYR ${Number(selectedOrder.totalAmount).toFixed(2)} in Cash on Delivery for Order ${selectedOrder.orderNumber}?`)) {
      return;
    }
    setActionLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/admin/orders/${selectedOrder._id}/payment-status`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          paymentStatus: 'Paid',
          collectedBy: user?.name || 'Admin',
          notes: 'COD payment collected upon parcel handover'
        })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        showNotification('Payment marked as Paid (Collected).');
        setSelectedOrder(data.order);
        fetchOrders();
      } else {
        showNotification(data.message || 'Failed to update payment status.', true);
      }
    } catch (err) {
      showNotification('Error updating payment status.', true);
    } finally {
      setActionLoading(false);
    }
  };

  // Cancel Order & Restore Inventory
  const handleCancelOrder = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;
    if (!window.confirm(`Are you sure you want to cancel order ${selectedOrder.orderNumber}? This will safely restore stock in MongoDB.`)) {
      return;
    }
    setActionLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/admin/orders/${selectedOrder._id}/cancel`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          reason: cancelReason || 'Order cancelled by administrator'
        })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        showNotification('Order cancelled and inventory successfully restored.');
        setSelectedOrder(data.order);
        fetchOrders();
      } else {
        showNotification(data.message || 'Failed to cancel order.', true);
      }
    } catch (err) {
      showNotification('Error cancelling order.', true);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="admin-layout">
      <AdminSidebar />

      <main className="admin-main">
        {/* Top Header */}
        <header className="admin-header">
          <div>
            <div className="admin-page-eyebrow">ORDER MANAGEMENT &amp; LOGISTICS</div>
            <h1 className="admin-page-title">Orders &amp; COD Management</h1>
          </div>

          <div className="header-quick-actions">
            <button
              type="button"
              className="refresh-btn"
              onClick={fetchOrders}
              disabled={loading}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M23 4v6h-6"></path>
                <path d="M1 20v-6h6"></path>
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
              </svg>
              Refresh Orders
            </button>
          </div>
        </header>

        {/* Notifications */}
        {feedbackMsg && (
          <div className="admin-feedback-toast success">
            <span>✓ {feedbackMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="admin-feedback-toast error">
            <span>⚠️ {errorMsg}</span>
          </div>
        )}

        {/* Metric Cards Row */}
        <div className="order-metrics-grid">
          <div className="metric-card">
            <span className="metric-lbl">TOTAL ORDERS</span>
            <strong className="metric-val">{stats.totalOrders}</strong>
            <span className="metric-sub">All-time store orders</span>
          </div>

          <div className="metric-card">
            <span className="metric-lbl">COLLECTED REVENUE</span>
            <strong className="metric-val text-emerald">MYR {Number(stats.totalRevenue || 0).toFixed(2)}</strong>
            <span className="metric-sub">Paid &amp; verified</span>
          </div>

          <div className="metric-card">
            <span className="metric-lbl">PENDING COD COLLECTION</span>
            <strong className="metric-val text-amber">MYR {Number(stats.pendingCODAmount || 0).toFixed(2)}</strong>
            <span className="metric-sub">Cash due on delivery</span>
          </div>

          <div className="metric-card">
            <span className="metric-lbl">IN TRANSIT / SHIPPED</span>
            <strong className="metric-val text-blue">{stats.shippedCount}</strong>
            <span className="metric-sub">With Pos Laju courier</span>
          </div>

          <div className="metric-card">
            <span className="metric-lbl">DELIVERED</span>
            <strong className="metric-val text-emerald">{stats.deliveredCount}</strong>
            <span className="metric-sub">Successfully fulfilled</span>
          </div>
        </div>

        {/* Filters and Search Bar */}
        <div className="admin-filters-card">
          <form onSubmit={handleSearchSubmit} className="search-filter-form">
            <div className="search-input-box">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input
                type="text"
                placeholder="Search Order #, Customer Name, Mobile (+60), or Tracking..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="submit" className="search-action-btn">Search</button>
            </div>

            <div className="filter-selects-row">
              <div className="filter-group">
                <label>Order Status</label>
                <select
                  value={orderStatusFilter}
                  onChange={(e) => { setOrderStatusFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
                >
                  <option value="ALL">All Order Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Processing">Processing</option>
                  <option value="Packed">Packed</option>
                  <option value="Shipped">Shipped</option>
                  <option value="Out for Delivery">Out for Delivery</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Delivery Failed">Delivery Failed</option>
                  <option value="Returned">Returned</option>
                </select>
              </div>

              <div className="filter-group">
                <label>Payment Status</label>
                <select
                  value={paymentStatusFilter}
                  onChange={(e) => { setPaymentStatusFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
                >
                  <option value="ALL">All Payments</option>
                  <option value="Pending">Pending (Pay on Delivery)</option>
                  <option value="Paid">Paid (Collected)</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Refunded">Refunded</option>
                </select>
              </div>

              <div className="filter-group">
                <label>From Date</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </div>

              <div className="filter-group">
                <label>To Date</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </div>

              <button
                type="button"
                className="reset-filters-btn"
                onClick={() => {
                  setSearchQuery('');
                  setOrderStatusFilter('ALL');
                  setPaymentStatusFilter('ALL');
                  setDateFrom('');
                  setDateTo('');
                  setPagination(p => ({ ...p, page: 1 }));
                }}
              >
                Reset
              </button>
            </div>
          </form>
        </div>

        {/* Orders Table */}
        {selectedOrderIds.length > 0 && (
          <div className="bulk-pos-toolbar" style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: '#0A305D',
            color: '#fff',
            padding: '12px 20px',
            borderRadius: '8px',
            marginBottom: '16px',
            boxShadow: '0 4px 12px rgba(10,48,93,0.15)'
          }}>
            <span style={{ fontSize: '14px' }}>
              Selected: <strong>{selectedOrderIds.length}</strong> orders for bulk shipment
            </span>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setSelectedOrderIds([])}
                style={{
                  padding: '8px 14px',
                  backgroundColor: 'transparent',
                  color: '#cbd5e1',
                  border: '1px solid #475569',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '13px'
                }}
              >
                Clear
              </button>
              <button
                type="button"
                onClick={handleBulkShipPosMalaysia}
                disabled={bulkLoading}
                style={{
                  padding: '8px 18px',
                  backgroundColor: '#f59e0b',
                  color: '#0f172a',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  fontSize: '13px'
                }}
              >
                {bulkLoading ? 'Processing with Pos Malaysia...' : '📦 Bulk Ship Selected with Pos Malaysia (v2.1)'}
              </button>
            </div>
          </div>
        )}
        <div className="admin-orders-table-card">
          {loading ? (
            <div className="table-loading-box">
              <div className="order-spinner"></div>
              <span>Loading orders from database...</span>
            </div>
          ) : orders.length > 0 ? (
            <div className="table-responsive">
              <table className="admin-orders-table">
                <thead>
                  <tr>
                    <th style={{ width: "36px", textAlign: "center" }}><input type="checkbox" checked={orders.length > 0 && selectedOrderIds.length === orders.length} onChange={(e) => { if (e.target.checked) setSelectedOrderIds(orders.map(o => o._id)); else setSelectedOrderIds([]); }} /></th>
                    <th>Order Number</th>
                    <th>Date</th>
                    <th>Customer</th>
                    <th>Items</th>
                    <th>Total (COD)</th>
                    <th>Payment</th>
                    <th>Order Status</th>
                    <th>Pos Laju Tracking</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map(order => {
                    const trackingNo = order.shipment?.trackingNumber;
                    const grandTotal = Number(order.totalAmount || 0).toFixed(2);
                    const orderDate = new Date(order.createdAt).toLocaleDateString('en-MY', {
                      day: '2-digit', month: 'short', year: 'numeric'
                    });

                    return (
                      <tr key={order._id}>
                        <td style={{ textAlign: "center" }}><input type="checkbox" checked={selectedOrderIds.includes(order._id)} onChange={(e) => { if (e.target.checked) setSelectedOrderIds(prev => [...prev, order._id]); else setSelectedOrderIds(prev => prev.filter(id => id !== order._id)); }} /></td>
                        <td>
                          <button
                            type="button"
                            className="order-link-btn"
                            onClick={() => openOrderModal(order, 'details')}
                          >
                            <strong>{order.orderNumber}</strong>
                          </button>
                        </td>
                        <td>
                          <span className="order-date-txt">{orderDate}</span>
                        </td>
                        <td>
                          <div className="cust-cell">
                            <strong>{order.customerDetails?.name}</strong>
                            <span className="cust-phone">{order.customerDetails?.phone}</span>
                            <span className="cust-city">{order.shippingAddress?.city}, {order.shippingAddress?.state}</span>
                          </div>
                        </td>
                        <td>
                          <div className="items-summary-cell">
                            <span className="items-count-badge">{(order.items || []).reduce((s, i) => s + i.quantity, 0)} items</span>
                            <span className="first-item-name">{order.items?.[0]?.productName || 'Silk Product'}</span>
                          </div>
                        </td>
                        <td>
                          <strong className="order-price-txt">MYR {grandTotal}</strong>
                        </td>
                        <td>
                          <span className={`admin-pay-pill ${order.paymentStatus.toLowerCase()}`}>
                            {order.paymentStatus === 'Paid' ? '✓ Paid' : '⏳ Pending COD'}
                          </span>
                        </td>
                        <td>
                          <span className={`admin-status-pill ${String(order.orderStatus).toLowerCase().replace(/\s+/g, '-')}`}>
                            {order.orderStatus}
                          </span>
                        </td>
                        <td>
                          {trackingNo ? (
                            <div className="tracking-cell">
                              <span className="tracking-code-txt">{trackingNo}</span>
                              <a
                                href={`/track-order?tracking=${trackingNo}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="track-ext-link"
                              >
                                Live ↗
                              </a>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="assign-tracking-btn"
                              onClick={() => openOrderModal(order, 'shipment')}
                            >
                              + Assign Tracking
                            </button>
                          )}
                        </td>
                        <td className="text-right">
                          <div className="table-actions-row">
                            <button
                              type="button"
                              className="manage-btn"
                              onClick={() => openOrderModal(order, 'details')}
                            >
                              Manage
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="no-orders-box">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5">
                <rect x="2" y="3" width="20" height="14" rx="2"></rect>
                <line x1="8" y1="21" x2="16" y2="21"></line>
                <line x1="12" y1="17" x2="12" y2="21"></line>
              </svg>
              <h3>No orders found</h3>
              <p>No orders matched the current search filter criteria.</p>
            </div>
          )}

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="table-pagination-bar">
              <span>Showing {orders.length} of {pagination.total} orders</span>
              <div className="pagination-btns">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
                >
                  Previous
                </button>
                <span className="page-indicator">Page {pagination.page} of {pagination.pages}</span>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.pages}
                  onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ADMIN ORDER MANAGEMENT MODAL */}
      {selectedOrder && (
        <div className="admin-modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="admin-modal-box" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="admin-modal-header">
              <div className="header-order-meta">
                <span className="modal-tag">ORDER MANAGEMENT</span>
                <h2>{selectedOrder.orderNumber}</h2>
                <span className="order-created-date">
                  Placed on {new Date(selectedOrder.createdAt).toLocaleString('en-MY')}
                </span>
              </div>

              <div className="header-right-tools">
                <span className={`admin-status-pill ${String(selectedOrder.orderStatus).toLowerCase().replace(/\s+/g, '-')}`}>
                  {selectedOrder.orderStatus}
                </span>
                <button
                  type="button"
                  className="modal-x-btn"
                  onClick={() => setSelectedOrder(null)}
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Navigation Tabs */}
            <div className="modal-tabs-bar">
              <button
                type="button"
                className={`tab-btn ${modalTab === 'details' ? 'active' : ''}`}
                onClick={() => setModalTab('details')}
              >
                📋 Order Details &amp; Items
              </button>
              <button
                type="button"
                className={`tab-btn ${modalTab === 'shipment' ? 'active' : ''}`}
                onClick={() => setModalTab('shipment')}
              >
                🚚 Pos Malaysia Dispatch
              </button>
              <button
                type="button"
                className={`tab-btn ${modalTab === 'status' ? 'active' : ''}`}
                onClick={() => setModalTab('status')}
              >
                ⚙️ Status &amp; Payment
              </button>
              <button
                type="button"
                className={`tab-btn ${modalTab === 'cancel' ? 'active' : ''}`}
                onClick={() => setModalTab('cancel')}
              >
                ⚠️ Cancel / Restore Stock
              </button>
            </div>

            {/* Modal Body */}
            <div className="admin-modal-body">
              {/* TAB 1: ORDER DETAILS */}
              {modalTab === 'details' && (
                <div className="modal-tab-pane">
                  {/* Customer & Address Grid */}
                  <div className="admin-info-grid">
                    <div className="admin-info-card">
                      <h3>Customer Information</h3>
                      <p><strong>Name:</strong> {selectedOrder.customerDetails?.name}</p>
                      <p><strong>Phone:</strong> {selectedOrder.customerDetails?.phone}</p>
                      <p><strong>Email:</strong> {selectedOrder.customerDetails?.email || 'N/A'}</p>
                      {selectedOrder.userId && (
                        <p><strong>Account ID:</strong> {typeof selectedOrder.userId === 'object' ? selectedOrder.userId._id : selectedOrder.userId}</p>
                      )}
                    </div>

                    <div className="admin-info-card">
                      <h3>Delivery Address (Malaysia)</h3>
                      <p>{selectedOrder.shippingAddress?.address}</p>
                      <p>
                        {selectedOrder.shippingAddress?.postcode} {selectedOrder.shippingAddress?.city},{' '}
                        {selectedOrder.shippingAddress?.state}
                      </p>
                      <p><strong>Country:</strong> {selectedOrder.shippingAddress?.country || 'Malaysia'}</p>
                      {selectedOrder.shippingAddress?.notes && (
                        <p className="admin-notes-tag">Notes: {selectedOrder.shippingAddress.notes}</p>
                      )}
                    </div>
                  </div>

                  {/* Items List */}
                  <div className="admin-modal-items-card">
                    <h3>Ordered Items ({(selectedOrder.items || []).length})</h3>
                    <div className="admin-items-table-list">
                      {(selectedOrder.items || []).map((item, idx) => (
                        <div key={idx} className="admin-item-row">
                          <SafeImage
                            src={item.productImage || placeholderSvg}
                            alt={item.productName}
                            className="admin-item-thumb"
                          />
                          <div className="admin-item-meta">
                            <strong>{item.productName}</strong>
                            <span className="admin-item-sub">
                              {item.selectedSize && `Size: ${item.selectedSize}`}
                              {item.selectedColor && ` • Color: ${item.selectedColor}`}
                              {item.sku && ` • SKU: ${item.sku}`}
                            </span>
                          </div>
                          <div className="admin-item-qty">
                            Qty: {item.quantity} × MYR {Number(item.unitPrice || 0).toFixed(2)}
                          </div>
                          <div className="admin-item-subtotal">
                            MYR {Number(item.subtotal || 0).toFixed(2)}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Cost Breakdown */}
                    <div className="admin-totals-breakdown">
                      <div className="calc-row">
                        <span>Items Subtotal:</span>
                        <span>MYR {Number(selectedOrder.subtotal || 0).toFixed(2)}</span>
                      </div>
                      <div className="calc-row">
                        <span>Pos Laju Shipping:</span>
                        <span>{Number(selectedOrder.shippingFee || 0) === 0 ? 'FREE' : `MYR ${Number(selectedOrder.shippingFee).toFixed(2)}`}</span>
                      </div>
                      <div className="calc-row grand-total-line">
                        <strong>Total Amount (COD):</strong>
                        <strong>MYR {Number(selectedOrder.totalAmount || 0).toFixed(2)}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: SHIPMENT & POS MALAYSIA DISPATCH */}
              {modalTab === 'shipment' && (
                <div className="modal-tab-pane">
                  <div className="shipment-manage-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                      <h3 style={{ margin: 0 }}>Pos Malaysia / SendParcel PRO Consignment</h3>
                      {selectedOrder.shipment?.consignmentPdf && (
                        <a
                          href={selectedOrder.shipment.consignmentPdf}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            padding: '8px 16px',
                            backgroundColor: '#16a34a',
                            color: '#fff',
                            borderRadius: '6px',
                            textDecoration: 'none',
                            fontWeight: 'bold',
                            fontSize: '13px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px'
                          }}
                        >
                          📄 Download Shipping Label (PDF)
                        </a>
                      )}
                    </div>

                    {/* Automated Pos Malaysia v2.1 Dispatch Box */}
                    <div className="pos-auto-dispatch-box" style={{
                      backgroundColor: '#eff6ff',
                      border: '1px solid #bfdbfe',
                      borderRadius: '8px',
                      padding: '16px',
                      marginBottom: '20px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <strong style={{ color: '#1e40af', fontSize: '15px' }}>⚡ Automated Pos Malaysia v2.1 Dispatch</strong>
                          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#3b82f6' }}>
                            Automatically register this order with Pos Malaysia, generate the tracking number, routing code, and consignment label.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleCreatePosMalaysiaShipment}
                          disabled={actionLoading}
                          style={{
                            padding: '10px 20px',
                            backgroundColor: '#0A305D',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            fontSize: '13px',
                            boxShadow: '0 2px 6px rgba(10,48,93,0.2)'
                          }}
                        >
                          {actionLoading ? 'Connecting to Pos Malaysia...' : '🚀 Generate Consignment (API v2.1)'}
                        </button>
                      </div>

                      {selectedOrder.shipment?.trackingNumber && (
                        <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px dashed #bfdbfe', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <span style={{ fontSize: '13px', color: '#1e3a8a' }}>
                            Active Tracking: <strong>{selectedOrder.shipment.trackingNumber}</strong>
                          </span>
                          {selectedOrder.shipment?.routingCode && (
                            <span style={{ fontSize: '12px', backgroundColor: '#dbeafe', color: '#1e40af', padding: '2px 8px', borderRadius: '4px' }}>
                              Routing: {selectedOrder.shipment.routingCode}
                            </span>
                          )}
                          {selectedOrder.shipment?.trackingUrl && (
                            <a
                              href={selectedOrder.shipment.trackingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ fontSize: '13px', color: '#2563eb', textDecoration: 'underline' }}
                            >
                              Open Pos Laju Tracking ↗
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                    
                    {/* Role of Admin: Pos Malaysia Courier Pickup Lifecycle Workflow */}
                    {(() => {
                      const pickupStatus = selectedOrder.shipment?.pickup?.status || 'NOT SCHEDULED';
                      const trackingNumber = selectedOrder.shipment?.trackingNumber;
                      const isScheduledOrRescheduled = ['SCHEDULED', 'RESCHEDULED'].includes(pickupStatus);
                      const isCancelled = pickupStatus === 'CANCELLED';

                      return (
                        <div className="courier-pickup-role-card">
                          <div className="pickup-role-card-header">
                            <div className="pickup-role-title-box">
                              <span className="pickup-role-icon">🚚</span>
                              <div>
                                <h4 className="pickup-role-title">Role of Admin: Courier Pickup Lifecycle</h4>
                                <p className="pickup-role-subtitle">
                                  State-driven workflow for Pos Malaysia courier collection, re-scheduling, and cancellation.
                                </p>
                              </div>
                            </div>
                            <span className={`pickup-status-pill-badge status-${pickupStatus.toLowerCase().replace(/\s+/g, '-')}`}>
                              Pickup Status: {pickupStatus}
                            </span>
                          </div>

                          {/* 3-Step Workflow Tracker */}
                          <div className="pickup-workflow-stepper">
                            <div className={`stepper-step ${trackingNumber ? 'step-done' : 'step-waiting'}`}>
                              <div className="stepper-circle">{trackingNumber ? '✓' : '1'}</div>
                              <div className="stepper-text">
                                <span className="stepper-title">Consignment</span>
                                <span className="stepper-meta">{trackingNumber || 'Required'}</span>
                              </div>
                            </div>

                            <div className={`stepper-connector ${trackingNumber ? 'connector-active' : ''}`} />

                            <div className={`stepper-step ${isScheduledOrRescheduled ? 'step-done' : trackingNumber && !isCancelled ? 'step-active' : isCancelled ? 'step-cancelled' : 'step-waiting'}`}>
                              <div className="stepper-circle">{isScheduledOrRescheduled ? '✓' : isCancelled ? '✕' : '2'}</div>
                              <div className="stepper-text">
                                <span className="stepper-title">Courier Pickup</span>
                                <span className="stepper-meta">{isScheduledOrRescheduled ? 'Scheduled' : isCancelled ? 'Cancelled' : 'Ready to Book'}</span>
                              </div>
                            </div>

                            <div className={`stepper-connector ${isScheduledOrRescheduled ? 'connector-active' : ''}`} />

                            <div className={`stepper-step ${['Delivered', 'Shipped'].includes(selectedOrder.orderStatus) && isScheduledOrRescheduled ? 'step-active' : 'step-waiting'}`}>
                              <div className="stepper-circle">3</div>
                              <div className="stepper-text">
                                <span className="stepper-title">Handover &amp; Transit</span>
                                <span className="stepper-meta">{selectedOrder.orderStatus || 'Pending'}</span>
                              </div>
                            </div>
                          </div>

                          {/* Dynamic Stage Actions */}
                          {!isScheduledOrRescheduled && !isCancelled && (
                            <div className="pickup-stage-banner stage-pending-booking">
                              <div className="stage-banner-content">
                                <div className="stage-banner-icon">📦</div>
                                <div>
                                  <strong>Stage 1: Dispatch Ready — Booking Required</strong>
                                  <p>
                                    Consignment <code>{trackingNumber || 'None'}</code> is ready. Trigger <code>POST /api/pickup/create</code> to request courier van collection from the boutique warehouse.
                                  </p>
                                </div>
                              </div>

                              <div className="stage-banner-actions">
                                <button
                                  type="button"
                                  className="btn-pickup-action btn-pickup-create"
                                  onClick={() => handleOrderCreatePickup(selectedOrder)}
                                  disabled={!trackingNumber}
                                  title={!trackingNumber ? 'Generate consignment tracking number first' : 'Book Pos Malaysia pickup'}
                                >
                                  📦 Create Pickup (POST /api/pickup/create)
                                </button>
                                <span className="stage-action-note">
                                  🔒 Re-schedule &amp; Cancel APIs become available once pickup is booked with Pos Malaysia.
                                </span>
                              </div>
                            </div>
                          )}

                          {isScheduledOrRescheduled && (
                            <div className="pickup-stage-banner stage-scheduled-active">
                              <div className="stage-banner-content">
                                <div className="stage-banner-icon">📅</div>
                                <div>
                                  <strong>Stage 2: Courier Collection Booked &amp; Confirmed</strong>
                                  <p>
                                    Pos Malaysia is scheduled to collect consignment <code>{trackingNumber}</code> on <strong>{selectedOrder.shipment?.pickup?.pickupDate || 'Scheduled Date'}</strong>.
                                  </p>
                                  {selectedOrder.shipment?.pickup?.pickupCode && (
                                    <span className="pickup-ref-code-tag">Pos Malaysia Ref: {selectedOrder.shipment.pickup.pickupCode}</span>
                                  )}
                                </div>
                              </div>

                              <div className="stage-banner-actions">
                                <button
                                  type="button"
                                  className="btn-pickup-action btn-pickup-reschedule"
                                  onClick={() => handleOrderReschedulePickup(selectedOrder)}
                                >
                                  📅 Re-schedule Pickup (POST /api/pickup/re-schedule)
                                </button>
                                <button
                                  type="button"
                                  className="btn-pickup-action btn-pickup-cancel"
                                  onClick={() => handleOrderCancelPickup(selectedOrder)}
                                >
                                  ✕ Cancel Pickup (POST /api/pickup/cancel)
                                </button>
                              </div>
                            </div>
                          )}

                          {isCancelled && (
                            <div className="pickup-stage-banner stage-cancelled-alert">
                              <div className="stage-banner-content">
                                <div className="stage-banner-icon">⚠️</div>
                                <div>
                                  <strong>Stage 3: Courier Pickup Cancelled</strong>
                                  <p>
                                    The pickup request for consignment <code>{trackingNumber}</code> was cancelled. Re-book collection or process customer self-drop.
                                  </p>
                                </div>
                              </div>

                              <div className="stage-banner-actions">
                                <button
                                  type="button"
                                  className="btn-pickup-action btn-pickup-create"
                                  onClick={() => handleOrderCreatePickup(selectedOrder)}
                                >
                                  🔄 Book New Pickup (POST /api/pickup/create)
                                </button>
                                <button
                                  type="button"
                                  className="btn-pickup-action btn-pickup-reschedule"
                                  onClick={() => handleOrderReschedulePickup(selectedOrder)}
                                >
                                  📅 Re-schedule Pickup (POST /api/pickup/re-schedule)
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <p className="section-tip">
                      Assign a Pos Laju consignment tracking number to this order. Updating shipment automatically sets status to Shipped and generates an initial dispatch event.
                    </p>

                    <form onSubmit={handleUpdateShipment} className="shipment-dispatch-form">
                      <div className="form-group">
                        <label>Pos Laju Tracking / Consignment Number *</label>
                        <div className="input-with-gen-row">
                          <input
                            type="text"
                            placeholder="e.g. ER954641838MY"
                            value={shipmentForm.trackingNumber}
                            onChange={(e) => setShipmentForm({ ...shipmentForm, trackingNumber: e.target.value })}
                            required
                          />
                          <button
                            type="button"
                            className="gen-code-btn"
                            onClick={() => setShipmentForm({
                              ...shipmentForm,
                              trackingNumber: `ER${Math.floor(100000000 + Math.random() * 900000000)}MY`
                            })}
                          >
                            Generate Consignment #
                          </button>
                        </div>
                      </div>

                      <div className="form-grid-2col">
                        <div className="form-group">
                          <label>Shipping Provider</label>
                          <input type="text" value="Pos Malaysia" disabled />
                        </div>

                        <div className="form-group">
                          <label>Service Type</label>
                          <select
                            value={shipmentForm.serviceCode}
                            onChange={(e) => setShipmentForm({
                              ...shipmentForm,
                              serviceCode: e.target.value,
                              serviceName: e.target.value === 'POS_LAJU_NEXTDAY' ? 'Pos Laju Priority Next-Day Express' : 'Pos Laju Domestic Standard'
                            })}
                          >
                            <option value="POS_LAJU_DOM">Pos Laju Domestic Standard</option>
                            <option value="POS_LAJU_NEXTDAY">Pos Laju Priority Next-Day Express</option>
                          </select>
                        </div>
                      </div>

                      <div className="form-group">
                        <label>Dispatch Note / Hub Description</label>
                        <input
                          type="text"
                          placeholder="e.g. Package dispatched from Klang Central Warehouse."
                          value={shipmentForm.note}
                          onChange={(e) => setShipmentForm({ ...shipmentForm, note: e.target.value })}
                        />
                      </div>

                      <button
                        type="submit"
                        className="save-dispatch-btn"
                        disabled={actionLoading}
                      >
                        {actionLoading ? 'Updating Shipment...' : 'Save Shipment & Update to Shipped'}
                      </button>
                    </form>

                    {/* Tracking Events Log */}
                    <div className="tracking-events-admin-section">
                      <h4>Recorded Tracking Scan Events ({selectedOrder.shipment?.events?.length || 0})</h4>
                      <div className="admin-events-timeline">
                        {(selectedOrder.shipment?.events || []).map((evt, idx) => (
                          <div key={idx} className="admin-evt-row">
                            <span className="evt-timestamp">
                              {new Date(evt.timestamp).toLocaleString('en-MY')}
                            </span>
                            <div className="evt-info">
                              <strong>{evt.status}</strong>
                              <p>{evt.description} ({evt.location || 'Hub'})</p>
                              <span className="evt-source">Source: {evt.source}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: STATUS & PAYMENT */}
              {modalTab === 'status' && (
                <div className="modal-tab-pane">
                  {/* Payment Collection Action */}
                  <div className="payment-collection-card">
                    <h3>Cash on Delivery Payment Status</h3>
                    <div className="pay-status-row">
                      <div>
                        <span>Current Payment Status:</span>
                        <strong className={`status-val ${selectedOrder.paymentStatus.toLowerCase()}`}>
                          {selectedOrder.paymentStatus === 'Paid' ? '✓ Paid / Collected' : '⏳ Pending (Pay on Delivery)'}
                        </strong>
                        <p className="pay-amount-sub">
                          Total Amount: <strong>MYR {Number(selectedOrder.totalAmount).toFixed(2)}</strong>
                        </p>
                      </div>

                      {selectedOrder.paymentStatus !== 'Paid' ? (
                        <button
                          type="button"
                          className="mark-paid-btn"
                          onClick={handleMarkPaymentPaid}
                          disabled={actionLoading}
                        >
                          Mark COD Payment as Collected (Paid)
                        </button>
                      ) : (
                        <span className="paid-confirmed-badge">
                          ✓ Payment Collected on {selectedOrder.paymentDetails?.paidAt ? new Date(selectedOrder.paymentDetails.paidAt).toLocaleDateString('en-MY') : 'Handover'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Order Status Transition Form */}
                  <div className="status-update-card">
                    <h3>Update Order Status</h3>
                    <form onSubmit={handleUpdateStatus} className="status-change-form">
                      <div className="form-group">
                        <label>New Order Status</label>
                        <select
                          value={newStatus}
                          onChange={(e) => setNewStatus(e.target.value)}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Confirmed">Confirmed</option>
                          <option value="Processing">Processing</option>
                          <option value="Packed">Packed</option>
                          <option value="Shipped">Shipped</option>
                          <option value="Out for Delivery">Out for Delivery</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                          <option value="Delivery Failed">Delivery Failed</option>
                          <option value="Returned">Returned</option>
                        </select>
                      </div>

                      <div className="form-group">
                        <label>Status Transition Note (Internal &amp; Audit Log)</label>
                        <input
                          type="text"
                          placeholder="e.g. Verified payment handover with Pos Laju dispatch rider."
                          value={statusNote}
                          onChange={(e) => setStatusNote(e.target.value)}
                        />
                      </div>

                      <button
                        type="submit"
                        className="save-status-btn"
                        disabled={actionLoading}
                      >
                        {actionLoading ? 'Updating Status...' : 'Apply Status Change'}
                      </button>
                    </form>

                    {/* Status History */}
                    <div className="status-history-section">
                      <h4>Status Audit Trail</h4>
                      <div className="audit-list">
                        {(selectedOrder.statusHistory || []).map((sh, idx) => (
                          <div key={idx} className="audit-row">
                            <span className="audit-date">
                              {new Date(sh.changedAt).toLocaleString('en-MY')}
                            </span>
                            <div className="audit-info">
                              <strong>{sh.status}</strong>
                              <p>{sh.note || 'Status updated'} (by {sh.changedBy})</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: CANCEL & RESTORE STOCK */}
              {modalTab === 'cancel' && (
                <div className="modal-tab-pane">
                  <div className="cancel-danger-card">
                    <h3>Cancel Order &amp; Restore Inventory</h3>
                    <p className="danger-desc">
                      Cancelling an order will mark the order as <strong>Cancelled</strong> and automatically <strong>restore product &amp; variant quantities</strong> in MongoDB back into available stock.
                    </p>

                    {selectedOrder.orderStatus === 'Cancelled' ? (
                      <div className="already-cancelled-box">
                        <span>⚠️ This order is already cancelled. Stock was restored on {new Date(selectedOrder.cancellation?.cancelledAt || selectedOrder.updatedAt).toLocaleDateString('en-MY')}.</span>
                      </div>
                    ) : selectedOrder.orderStatus === 'Delivered' ? (
                      <div className="cannot-cancel-box">
                        <span>🚫 Delivered orders cannot be cancelled directly. Please process as Return or Exchange.</span>
                      </div>
                    ) : (
                      <form onSubmit={handleCancelOrder} className="cancel-form">
                        <div className="form-group">
                          <label>Cancellation Reason *</label>
                          <input
                            type="text"
                            placeholder="e.g. Customer requested cancellation due to change of address."
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            required
                          />
                        </div>

                        <button
                          type="submit"
                          className="confirm-cancel-btn"
                          disabled={actionLoading}
                        >
                          {actionLoading ? 'Cancelling & Restoring Stock...' : 'Confirm Order Cancellation & Restore Stock'}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="admin-modal-footer">
              <button
                type="button"
                className="modal-footer-close-btn"
                onClick={() => setSelectedOrder(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Role of Admin: Pos Malaysia Pickup Action Modal (Create, Re-schedule, Cancel) */}
      {pickupActionModal && (
        <div className="pickup-action-modal-overlay" onClick={() => !pickupActionLoading && setPickupActionModal(null)}>
          <div className="pickup-action-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="pickup-modal-top-bar">
              <div>
                <span className="pickup-modal-api-badge">
                  {pickupActionModal.type === 'create' && 'POST /api/pickup/create'}
                  {pickupActionModal.type === 'reschedule' && 'POST /api/pickup/re-schedule'}
                  {pickupActionModal.type === 'cancel' && 'POST /api/pickup/cancel'}
                </span>
                <h3 className="pickup-modal-heading">
                  {pickupActionModal.type === 'create' && 'Create Pos Malaysia Courier Pickup'}
                  {pickupActionModal.type === 'reschedule' && 'Re-schedule Pos Malaysia Pickup Date'}
                  {pickupActionModal.type === 'cancel' && 'Cancel Pos Malaysia Courier Pickup'}
                </h3>
              </div>
              <button
                type="button"
                className="pickup-modal-close-btn"
                onClick={() => setPickupActionModal(null)}
                disabled={pickupActionLoading}
              >
                ✕
              </button>
            </div>

            {/* View Mode Toggle: Interactive Form vs Live Request Body JSON */}
            <div className="pickup-modal-mode-tabs">
              <button
                type="button"
                className={`mode-tab-btn ${pickupActionModal.viewMode === 'form' ? 'active' : ''}`}
                onClick={() => setPickupActionModal({ ...pickupActionModal, viewMode: 'form' })}
              >
                📝 Interactive Form
              </button>
              <button
                type="button"
                className={`mode-tab-btn ${pickupActionModal.viewMode === 'json' ? 'active' : ''}`}
                onClick={() => setPickupActionModal({ ...pickupActionModal, viewMode: 'json' })}
              >
                ⚡ Live Request Body JSON
              </button>
            </div>

            <form onSubmit={handlePickupActionSubmit} className="pickup-action-form">
              <div className="pickup-modal-scroll-body">
                {pickupActionModal.viewMode === 'form' ? (
                  <div className="pickup-form-fields">
                    {/* Common Account & Consignment fields */}
                    <div className="pickup-form-group">
                      <label>Pos Malaysia Contract Account Number (account_number) *</label>
                      <input
                        type="text"
                        value={pickupActionModal.account_number || ''}
                        onChange={(e) => setPickupActionModal({ ...pickupActionModal, account_number: e.target.value })}
                        placeholder="e.g. 8800000000"
                        required
                      />
                    </div>

                    <div className="pickup-form-group">
                      <label>Consignment Tracking Numbers (consignment_list) *</label>
                      <input
                        type="text"
                        value={(pickupActionModal.consignment_list || []).join(', ')}
                        onChange={(e) => {
                          const list = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
                          setPickupActionModal({ ...pickupActionModal, consignment_list: list });
                        }}
                        placeholder="e.g. ERD178409189MY, ERD178409190MY"
                        required
                      />
                      <span className="field-hint">Comma-separated tracking numbers (1 to 200 consignments)</span>
                    </div>

                    {/* CREATE PICKUP SPECIFIC FIELDS */}
                    {pickupActionModal.type === 'create' && (
                      <div className="pickup-detail-fieldset">
                        <h4 className="fieldset-title">Pickup Details &amp; Sender Location (pickup_detail)</h4>

                        <div className="pickup-grid-2col">
                          <div className="pickup-form-group">
                            <label>Sender / Contact Name *</label>
                            <input
                              type="text"
                              value={pickupActionModal.name || ''}
                              onChange={(e) => setPickupActionModal({ ...pickupActionModal, name: e.target.value })}
                              placeholder="Sender Name"
                              required
                            />
                          </div>

                          <div className="pickup-form-group">
                            <label>Phone Number (+60 format) *</label>
                            <input
                              type="text"
                              value={pickupActionModal.phone_number || ''}
                              onChange={(e) => setPickupActionModal({ ...pickupActionModal, phone_number: e.target.value })}
                              placeholder="+60312345678"
                              required
                            />
                          </div>
                        </div>

                        <div className="pickup-grid-2col">
                          <div className="pickup-form-group">
                            <label>Email Address *</label>
                            <input
                              type="email"
                              value={pickupActionModal.email || ''}
                              onChange={(e) => setPickupActionModal({ ...pickupActionModal, email: e.target.value })}
                              placeholder="sender@email.com"
                              required
                            />
                          </div>

                          <div className="pickup-form-group">
                            <label>Collection Date &amp; Time (YYYY-MM-DD HH:mm:ss) *</label>
                            <div className="pickup-datetime-row">
                              <input
                                type="date"
                                value={pickupActionModal.pickup_date || ''}
                                onChange={(e) => setPickupActionModal({ ...pickupActionModal, pickup_date: e.target.value })}
                                required
                              />
                              <input
                                type="time"
                                step="1"
                                value={pickupActionModal.pickup_time || '09:00:00'}
                                onChange={(e) => setPickupActionModal({ ...pickupActionModal, pickup_time: e.target.value })}
                                required
                              />
                            </div>
                          </div>
                        </div>

                        <div className="pickup-form-group">
                          <label>Address Line 1 (address.address1) *</label>
                          <input
                            type="text"
                            value={pickupActionModal.address1 || ''}
                            onChange={(e) => setPickupActionModal({ ...pickupActionModal, address1: e.target.value })}
                            placeholder="10 Jalan Sultan Hishamuddin"
                            required
                          />
                        </div>

                        <div className="pickup-form-group">
                          <label>Address Line 2 (address.address2)</label>
                          <input
                            type="text"
                            value={pickupActionModal.address2 || ''}
                            onChange={(e) => setPickupActionModal({ ...pickupActionModal, address2: e.target.value })}
                            placeholder="Optional suite or warehouse bay"
                          />
                        </div>

                        <div className="pickup-grid-3col">
                          <div className="pickup-form-group">
                            <label>City *</label>
                            <input
                              type="text"
                              value={pickupActionModal.city || ''}
                              onChange={(e) => setPickupActionModal({ ...pickupActionModal, city: e.target.value })}
                              placeholder="Kuala Lumpur"
                              required
                            />
                          </div>

                          <div className="pickup-form-group">
                            <label>State *</label>
                            <input
                              type="text"
                              value={pickupActionModal.state || ''}
                              onChange={(e) => setPickupActionModal({ ...pickupActionModal, state: e.target.value })}
                              placeholder="WP Kuala Lumpur"
                              required
                            />
                          </div>

                          <div className="pickup-form-group">
                            <label>Postcode *</label>
                            <input
                              type="text"
                              maxLength="5"
                              value={pickupActionModal.postcode || ''}
                              onChange={(e) => setPickupActionModal({ ...pickupActionModal, postcode: e.target.value })}
                              placeholder="50050"
                              required
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* RE-SCHEDULE SPECIFIC FIELDS */}
                    {pickupActionModal.type === 'reschedule' && (
                      <div className="pickup-detail-fieldset">
                        <div className="pickup-form-group">
                          <label>New Pickup Date (pickup_date: format YYYY-MM-DD, must be in future) *</label>
                          <input
                            type="date"
                            value={pickupActionModal.pickup_date || ''}
                            onChange={(e) => setPickupActionModal({ ...pickupActionModal, pickup_date: e.target.value })}
                            min={new Date().toISOString().split('T')[0]}
                            required
                          />
                          <span className="field-hint">Per Pos Malaysia specification: date only (YYYY-MM-DD)</span>
                        </div>
                      </div>
                    )}

                    {/* CANCEL SPECIFIC FIELDS */}
                    {pickupActionModal.type === 'cancel' && (
                      <div className="pickup-detail-fieldset">
                        <div className="pickup-form-group">
                          <label>Reason for Cancellation</label>
                          <input
                            type="text"
                            value={pickupActionModal.reason || ''}
                            onChange={(e) => setPickupActionModal({ ...pickupActionModal, reason: e.target.value })}
                            placeholder="Cancelled by admin - customer drop-off or rescheduled"
                          />
                          <span className="field-hint">Note: Cancels scheduled van pickup with Pos Malaysia</span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pickup-json-preview-container">
                    <div className="json-preview-header">
                      <span>Exact Request Body for <code>{pickupActionModal.type === 'create' ? '/api/pickup/create' : pickupActionModal.type === 'reschedule' ? 'api/pickup/re-schedule' : '/api/pickup/cancel'}</code></span>
                      <button
                        type="button"
                        className="copy-json-btn"
                        onClick={() => {
                          navigator.clipboard.writeText(JSON.stringify(getModalJsonPayload(pickupActionModal), null, 2));
                          setCopiedJson(true);
                          setTimeout(() => setCopiedJson(false), 2000);
                        }}
                      >
                        {copiedJson ? '✓ Copied' : '📋 Copy JSON'}
                      </button>
                    </div>
                    <pre className="pickup-json-code-block">
                      {JSON.stringify(getModalJsonPayload(pickupActionModal), null, 2)}
                    </pre>
                  </div>
                )}
              </div>

              <div className="pickup-modal-footer">
                <button
                  type="button"
                  className="pickup-cancel-btn"
                  onClick={() => setPickupActionModal(null)}
                  disabled={pickupActionLoading}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className={`pickup-submit-btn ${pickupActionModal.type}`}
                  disabled={pickupActionLoading}
                >
                  {pickupActionLoading ? 'Transmitting to Pos Malaysia...' : (
                    pickupActionModal.type === 'create' ? '🚀 Dispatch POST /api/pickup/create' :
                    pickupActionModal.type === 'reschedule' ? '📅 Dispatch POST /api/pickup/re-schedule' :
                    '✕ Dispatch POST /api/pickup/cancel'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
