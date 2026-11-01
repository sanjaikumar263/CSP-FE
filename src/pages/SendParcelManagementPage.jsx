import { useState, useEffect } from 'react';
import AdminSidebar from '../components/AdminSidebar';
import { sendParcelService, MALAYSIA_STATES, resolveMalaysiaPostcode } from '../services/sendParcelService';
import AirwayBillModal from '../components/AirwayBillModal';
import TrackingDetailsModal from '../components/TrackingDetailsModal';
import './SendParcelManagementPage.css';

export default function SendParcelManagementPage() {
  const [activeTab, setActiveTab] = useState('shipments'); // 'shipments' | 'create' | 'pickup' | 'calculator' | 'settings'
  const [shipments, setShipments] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedShipmentForAwb, setSelectedShipmentForAwb] = useState(null);
  const [selectedShipmentForTrack, setSelectedShipmentForTrack] = useState(null);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Configuration State
  const [config, setConfig] = useState(sendParcelService.getConfig());
  const [testingApi, setTestingApi] = useState(false);
  const [apiTestResult, setApiTestResult] = useState(null);

  // New Shipment Form State
  const [newShipment, setNewShipment] = useState({
    orderReference: '',
    senderLocation: 'klang', // 'klang' | 'ipoh' | 'penang'
    receiver: {
      name: '',
      phone: '',
      email: '',
      address: '',
      postcode: '',
      city: '',
      state: 'Selangor'
    },
    parcel: {
      itemDescription: 'Pure Silk Saree & Traditional Attire',
      weightKg: 0.95,
      lengthCm: 32,
      widthCm: 24,
      heightCm: 6,
      itemValue: 250.00
    },
    serviceCode: 'POS_LAJU_DOM'
  });
  const [receiverPostcodeMeta, setReceiverPostcodeMeta] = useState(null);
  const [calculatedQuote, setCalculatedQuote] = useState(null);
  const [calculatingQuote, setCalculatingQuote] = useState(false);

  // Pickup Scheduling Form State
  const [selectedShipmentIdsForPickup, setSelectedShipmentIdsForPickup] = useState([]);
  const [manualTrackingInput, setManualTrackingInput] = useState('');
  const [previewPickupModal, setPreviewPickupModal] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [bookingPickupLoading, setBookingPickupLoading] = useState(false);
  const [pickupApiResponse, setPickupApiResponse] = useState(null);
  const [confirmedPickups, setConfirmedPickups] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('csp_sendparcel_pickups') || '[]');
    } catch {
      return [];
    }
  });

  // Re-schedule & Cancel Pickup Modals State (Role of Admin)
  const [rescheduleModal, setRescheduleModal] = useState(null);
  const [cancelPickupModal, setCancelPickupModal] = useState(null);
  const [reschedulingLoading, setReschedulingLoading] = useState(false);
  const [cancellingLoading, setCancellingLoading] = useState(false);

  const [pickupForm, setPickupForm] = useState({
    pickupDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    pickupTime: '10:00:00',
    pickupTimeSlot: '10:00 AM - 01:00 PM',
    vehicleType: 'VAN',
    contactName: 'Radhika Menon',
    phone: '+60333727272',
    email: 'orders@chennaisilkpalace.com',
    address1: 'No. 1, Jalan Istana',
    address2: 'Klang Central Warehouse Bay 3',
    city: 'Klang',
    state: 'Selangor',
    postcode: '41000',
    country: 'MY',
    specialNotes: 'Please ring bell at warehouse loading bay.'
  });

  // Standalone Rate Calculator State
  const [calcOriginPostcode, setCalcOriginPostcode] = useState('41000');
  const [calcDestPostcode, setCalcDestPostcode] = useState('50000');
  const [calcWeightKg, setCalcWeightKg] = useState('1.0');
  const [calcItemValue, setCalcItemValue] = useState('120');
  const [calcResults, setCalcResults] = useState(null);
  const [calcLoading, setCalcLoading] = useState(false);
  const [calcError, setCalcError] = useState('');

  // Load Shipments and Config on mount
  useEffect(() => {
    loadShipments();
    setConfig(sendParcelService.getConfig());
  }, []);

  const loadShipments = () => {
    const list = sendParcelService.getShipments();
    setShipments(list);
  };

  const showNotification = (msg, isError = false) => {
    if (isError) {
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(''), 4000);
    } else {
      setFeedbackMsg(msg);
      setTimeout(() => setFeedbackMsg(''), 4000);
    }
  };

  // Filtered shipments
  const filteredShipments = shipments.filter(item => {
    const matchesSearch =
      !searchQuery ||
      item.trackingNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.orderReference.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.receiver.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.receiver.postcode.includes(searchQuery);

    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Calculate statistics
  const stats = {
    total: shipments.length,
    pendingPickup: shipments.filter(s => ['LABEL_GENERATED', 'PICKUP_REQUESTED'].includes(s.status)).length,
    inTransit: shipments.filter(s => ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(s.status)).length,
    delivered: shipments.filter(s => s.status === 'DELIVERED').length,
    totalPostage: shipments.reduce((sum, s) => sum + (s.service?.rate || 8.5), 0)
  };

  // Handle Postcode typing in new shipment
  const handleReceiverPostcodeChange = (postcode) => {
    setNewShipment(prev => ({
      ...prev,
      receiver: { ...prev.receiver, postcode }
    }));

    if (postcode.length >= 4) {
      const resolved = resolveMalaysiaPostcode(postcode);
      if (resolved) {
        setReceiverPostcodeMeta(resolved);
        setNewShipment(prev => ({
          ...prev,
          receiver: {
            ...prev.receiver,
            state: resolved.state,
            city: prev.receiver.city || (resolved.stateCode === 'KUL' ? 'Kuala Lumpur' : resolved.state)
          }
        }));
        triggerAutoQuote(postcode, newShipment.parcel.weightKg);
      }
    } else {
      setReceiverPostcodeMeta(null);
      setCalculatedQuote(null);
    }
  };

  const triggerAutoQuote = async (destPostcode, weight) => {
    try {
      setCalculatingQuote(true);
      const quote = await sendParcelService.calculateRates({
        senderPostcode: config.senderPostcode,
        receiverPostcode: destPostcode,
        weightKg: weight,
        itemValue: newShipment.parcel.itemValue
      });
      setCalculatedQuote(quote);
    } catch (err) {
      console.warn('Auto-quote calculation:', err);
    } finally {
      setCalculatingQuote(false);
    }
  };

  // Create Shipment Submit
  const handleCreateShipmentSubmit = async (e) => {
    e.preventDefault();
    try {
      if (!newShipment.receiver.name || !newShipment.receiver.address || !newShipment.receiver.postcode) {
        showNotification('Please fill in recipient name, address, and Malaysian postcode.', true);
        return;
      }

      // Determine sender branch details
      let senderData = {
        name: config.senderName,
        phone: config.senderPhone,
        address: config.senderAddress,
        city: config.senderCity,
        postcode: config.senderPostcode,
        state: config.senderState
      };

      if (newShipment.senderLocation === 'ipoh') {
        senderData = {
          name: 'Chennai Silk Palace (Ipoh Showroom)',
          phone: '+60 5 255 7272',
          address: 'No. 1, Jalan Sultan Iskandar',
          city: 'Ipoh',
          postcode: '30000',
          state: 'Perak'
        };
      } else if (newShipment.senderLocation === 'penang') {
        senderData = {
          name: 'Chennai Silk Palace (Penang Showroom)',
          phone: '+60 4 250 2727',
          address: 'No. 28, Lebuh Penang',
          city: 'Georgetown',
          postcode: '10200',
          state: 'Pulau Pinang'
        };
      }

      const selectedService = calculatedQuote?.services?.find(s => s.code === newShipment.serviceCode) || {
        name: 'Pos Laju Domestic Express',
        code: 'POS_LAJU_DOM',
        estimatedDays: receiverPostcodeMeta?.isEastMalaysia ? '3-4 Days' : '1-2 Days',
        rate: receiverPostcodeMeta?.isEastMalaysia ? 17.50 : 8.50,
        currency: 'MYR'
      };

      const created = await sendParcelService.createShipment({
        orderReference: newShipment.orderReference,
        sender: senderData,
        receiver: newShipment.receiver,
        parcel: newShipment.parcel,
        service: selectedService
      });

      loadShipments();
      showNotification(`Consignment created! Tracking Number: ${created.trackingNumber}`);
      setSelectedShipmentForAwb(created);
      setActiveTab('shipments');

      // Reset form
      setNewShipment({
        orderReference: '',
        senderLocation: 'klang',
        receiver: { name: '', phone: '', email: '', address: '', postcode: '', city: '', state: 'Selangor' },
        parcel: { itemDescription: 'Pure Silk Saree & Traditional Attire', weightKg: 0.95, lengthCm: 32, widthCm: 24, heightCm: 6, itemValue: 250.00 },
        serviceCode: 'POS_LAJU_DOM'
      });
      setReceiverPostcodeMeta(null);
      setCalculatedQuote(null);
    } catch (err) {
      showNotification(err.message || 'Failed to create shipment', true);
    }
  };

  // Preview Pos Malaysia Pickup Payload
  const handlePreviewPickupPayload = async () => {
    // Gather all tracking numbers
    const manualList = manualTrackingInput
      .split(/[\n,]+/)
      .map(s => s.trim())
      .filter(Boolean);

    const fromSelected = shipments
      .filter(s => selectedShipmentIdsForPickup.includes(s.id))
      .map(s => s.trackingNumber);

    const allTracking = Array.from(new Set([...fromSelected, ...manualList]));

    if (allTracking.length === 0) {
      showNotification('Please select at least 1 consignment or enter tracking numbers to preview payload.', true);
      return;
    }

    setPreviewLoading(true);
    try {
      const token = localStorage.getItem('token') || '';
      const result = await sendParcelService.previewPickupPayload({
        consignment_list: allTracking,
        pickup_date: pickupForm.pickupDate,
        pickup_time: pickupForm.pickupTime || '10:00:00',
        account_number: config.merchantId || undefined,
        pickup_detail: {
          name: pickupForm.contactName,
          phone_number: pickupForm.phone,
          email: pickupForm.email,
          pickup_date: pickupForm.pickupDate,
          address: {
            address1: pickupForm.address1,
            address2: pickupForm.address2,
            city: pickupForm.city,
            state: pickupForm.state,
            postcode: pickupForm.postcode,
            country: 'MY'
          }
        }
      }, token);

      if (result.success) {
        setPreviewPickupModal(result.payload);
      } else {
        showNotification(result.message || 'Failed to generate payload preview', true);
      }
    } catch (err) {
      showNotification(err.message || 'Error generating pickup payload preview', true);
    } finally {
      setPreviewLoading(false);
    }
  };

  // Handle Pickup Request Submit to Pos Malaysia API
  const handleSchedulePickupSubmit = async (e) => {
    e.preventDefault();

    const manualList = manualTrackingInput
      .split(/[\n,]+/)
      .map(s => s.trim())
      .filter(Boolean);

    const fromSelected = shipments
      .filter(s => selectedShipmentIdsForPickup.includes(s.id))
      .map(s => s.trackingNumber);

    const allTracking = Array.from(new Set([...fromSelected, ...manualList]));

    if (allTracking.length === 0) {
      showNotification('Please select at least one consignment or enter tracking numbers to schedule Pos Laju pickup.', true);
      return;
    }

    setBookingPickupLoading(true);
    setPickupApiResponse(null);

    try {
      const pickupResult = await sendParcelService.schedulePickup({
        shipmentIds: selectedShipmentIdsForPickup,
        trackingNumbers: allTracking,
        pickupDate: pickupForm.pickupDate,
        pickupTime: pickupForm.pickupTime || '10:00:00',
        pickupTimeSlot: pickupForm.pickupTimeSlot,
        vehicleType: pickupForm.vehicleType,
        specialNotes: pickupForm.specialNotes,
        contactName: pickupForm.contactName,
        phone: pickupForm.phone,
        email: pickupForm.email,
        address: {
          address1: pickupForm.address1,
          address2: pickupForm.address2,
          city: pickupForm.city,
          state: pickupForm.state,
          postcode: pickupForm.postcode,
          country: 'MY'
        }
      });

      loadShipments();
      setSelectedShipmentIdsForPickup([]);
      setManualTrackingInput('');
      setPickupApiResponse({
        success: true,
        code: pickupResult.code || 'MW0200',
        message: pickupResult.message || 'Request completed',
        ref: pickupResult.pickupRef,
        consignmentsCount: allTracking.length
      });

      // Reload confirmed pickups
      try {
        setConfirmedPickups(JSON.parse(localStorage.getItem('csp_sendparcel_pickups') || '[]'));
      } catch {}

      showNotification(`✨ Pos Malaysia Courier Pickup Booked! Code: ${pickupResult.code || 'MW0200'} (${allTracking.length} consignments)`);
    } catch (err) {
      console.error('Pickup Booking Error:', err);
      const details = err.details || {};
      const reasons = Array.isArray(details.reason) ? details.reason : [err.message];
      setPickupApiResponse({
        success: false,
        code: details.code || 'MW0400',
        message: details.message || err.message || 'Failed to create pickup request',
        reasons
      });
      showNotification(err.message || 'Failed to book Pos Malaysia pickup. See error details below.', true);
    } finally {
      setBookingPickupLoading(false);
    }
  };


  // Open Re-schedule Pickup Modal
  const handleOpenReschedule = (pickup) => {
    // Set default new date to tomorrow or current pickupDate + 1
    const baseDate = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    setRescheduleModal({
      pickupRef: pickup.pickupRef,
      trackingNumbers: Array.isArray(pickup.trackingNumbers) && pickup.trackingNumbers.length > 0 ? pickup.trackingNumbers : [pickup.trackingNumber].filter(Boolean),
      currentPickupDate: pickup.pickupDate,
      newDate: baseDate
    });
  };

  // Submit Re-schedule to Pos Malaysia API (POST /api/pickup/re-schedule)
  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!rescheduleModal || !rescheduleModal.newDate) {
      showNotification('Please select a valid future date for re-scheduling.', true);
      return;
    }

    setReschedulingLoading(true);
    try {
      const res = await sendParcelService.reschedulePickup({
        pickupRef: rescheduleModal.pickupRef,
        newDate: rescheduleModal.newDate,
        trackingNumbers: rescheduleModal.trackingNumbers
      });

      // Reload confirmed pickups
      try {
        setConfirmedPickups(JSON.parse(localStorage.getItem('csp_sendparcel_pickups') || '[]'));
      } catch {}

      showNotification(`✨ Pickup ${rescheduleModal.pickupRef} re-scheduled to ${rescheduleModal.newDate} successfully! Code: ${res.liveResult?.code || 'MW0200'}`);
      setRescheduleModal(null);
    } catch (err) {
      console.error('Re-schedule Pickup Error:', err);
      const details = err.details || {};
      const reasons = Array.isArray(details.reason) ? details.reason.join(', ') : err.message;
      showNotification(`Failed to re-schedule pickup: ${reasons}`, true);
    } finally {
      setReschedulingLoading(false);
    }
  };

  // Open Cancel Pickup Modal
  const handleOpenCancelPickup = (pickup) => {
    setCancelPickupModal({
      pickupRef: pickup.pickupRef,
      trackingNumbers: Array.isArray(pickup.trackingNumbers) && pickup.trackingNumbers.length > 0 ? pickup.trackingNumbers : [pickup.trackingNumber].filter(Boolean),
      reason: 'Logistics rescheduled - Customer self-drop or alternative courier'
    });
  };

  // Submit Cancel Pickup to Pos Malaysia API (POST /api/pickup/cancel)
  const handleCancelPickupSubmit = async (e) => {
    e.preventDefault();
    if (!cancelPickupModal) return;

    setCancellingLoading(true);
    try {
      const res = await sendParcelService.cancelPickup({
        pickupRef: cancelPickupModal.pickupRef,
        trackingNumbers: cancelPickupModal.trackingNumbers,
        reason: cancelPickupModal.reason
      });

      // Reload confirmed pickups
      try {
        setConfirmedPickups(JSON.parse(localStorage.getItem('csp_sendparcel_pickups') || '[]'));
      } catch {}

      showNotification(`Pickup ${cancelPickupModal.pickupRef} cancelled successfully. Notice: Parcels must be re-scheduled or dropped off at Pos outlet.`);
      setCancelPickupModal(null);
    } catch (err) {
      console.error('Cancel Pickup Error:', err);
      const details = err.details || {};
      const reasons = Array.isArray(details.reason) ? details.reason.join(', ') : err.message;
      showNotification(`Failed to cancel pickup: ${reasons}`, true);
    } finally {
      setCancellingLoading(false);
    }
  };

  // Run Standalone Rate Calculator
  const handleRunRateCalculator = async (e) => {
    e.preventDefault();
    setCalcError('');
    setCalcResults(null);
    setCalcLoading(true);

    try {
      const quote = await sendParcelService.calculateRates({
        senderPostcode: calcOriginPostcode,
        receiverPostcode: calcDestPostcode,
        weightKg: Number(calcWeightKg) || 1.0,
        itemValue: Number(calcItemValue) || 100
      });
      setCalcResults(quote);
    } catch (err) {
      setCalcError(err.message || 'Error calculating rate');
    } finally {
      setCalcLoading(false);
    }
  };

  // Test SendParcel API Connection
  const handleTestApiConnection = async () => {
    setTestingApi(true);
    setApiTestResult(null);

    try {
      const token = localStorage.getItem('token') || '';
      const result = await sendParcelService.testBackendAuth(token);
      setApiTestResult({
        success: result.success,
        message: result.message || `Successfully authenticated with Pos Malaysia ${result.environment?.toUpperCase()} Gateway.`
      });
    } catch (err) {
      setApiTestResult({
        success: false,
        message: err.message || 'Failed to authenticate with Pos Malaysia. Please verify credentials in backend .env.'
      });
    } finally {
      setTestingApi(false);
    }
  };

  // Save Config Settings
  const handleSaveConfig = (e) => {
    e.preventDefault();
    const updated = sendParcelService.saveConfig(config);
    setConfig(updated);
    showNotification('SendParcel PRO configuration saved successfully!');
  };

  // Quick Status Update
  const handleStatusChange = (trackingNumber, newStatus) => {
    const updated = sendParcelService.updateShipmentStatus(trackingNumber, newStatus);
    loadShipments();
    showNotification(`Status updated to ${newStatus} for ${trackingNumber}`);
  };

  return (
    <div className="admin-page-container">
      <AdminSidebar />
      <main className="admin-main-content">
        {/* Top Header */}
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <div className="breadcrumb-nav">
              <span className="crumb-root">Admin</span>
              <span className="crumb-sep">/</span>
              <span className="crumb-current">SendParcel PRO Logistics (Malaysia)</span>
            </div>
            <h1 className="admin-page-title">Pos Malaysia &amp; SendParcel PRO</h1>
          </div>
          <div className="admin-topbar-right">
            <div className="api-status-chip">
              <span className="status-indicator-dot online"></span>
              <span className="api-mode-label">
                {config.isLive ? 'SendParcel PRO • LIVE' : 'SendParcel PRO • SANDBOX'}
              </span>
            </div>
            <button className="primary-action-btn" onClick={() => setActiveTab('create')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              New Shipment &amp; AWB
            </button>
          </div>
        </header>

        {/* Feedback Alerts */}
        {feedbackMsg && <div className="admin-alert success-alert">{feedbackMsg}</div>}
        {errorMsg && <div className="admin-alert error-alert">{errorMsg}</div>}

        {/* KPI Stat Cards */}
        <section className="sendparcel-stats-grid">
          <div className="sp-stat-card">
            <div className="stat-icon-wrapper total">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                <line x1="12" y1="22.08" x2="12" y2="12"></line>
              </svg>
            </div>
            <div className="stat-info">
              <span className="stat-label">Total Consignments</span>
              <span className="stat-value">{stats.total}</span>
            </div>
          </div>

          <div className="sp-stat-card">
            <div className="stat-icon-wrapper pickup">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="1" y="3" width="15" height="13"></rect>
                <polygon points="16 8 20 8 23 11 23 16 16 16 8"></polygon>
                <circle cx="5.5" cy="18.5" r="2.5"></circle>
                <circle cx="18.5" cy="18.5" r="2.5"></circle>
              </svg>
            </div>
            <div className="stat-info">
              <span className="stat-label">Ready / Pickup Booked</span>
              <span className="stat-value text-amber">{stats.pendingPickup}</span>
            </div>
          </div>

          <div className="sp-stat-card">
            <div className="stat-icon-wrapper transit">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="1" y1="12" x2="19" y2="12"></line>
                <polyline points="12 5 19 12 12 19"></polyline>
              </svg>
            </div>
            <div className="stat-info">
              <span className="stat-label">In Transit / Hub</span>
              <span className="stat-value text-blue">{stats.inTransit}</span>
            </div>
          </div>

          <div className="sp-stat-card">
            <div className="stat-icon-wrapper delivered">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                <polyline points="22 4 12 14.01 9 11.01"></polyline>
              </svg>
            </div>
            <div className="stat-info">
              <span className="stat-label">Delivered Parcels</span>
              <span className="stat-value text-emerald">{stats.delivered}</span>
            </div>
          </div>

          <div className="sp-stat-card">
            <div className="stat-icon-wrapper postage">
              <span className="myr-symbol">RM</span>
            </div>
            <div className="stat-info">
              <span className="stat-label">Total Postage (MYR)</span>
              <span className="stat-value">MYR {stats.totalPostage.toFixed(2)}</span>
            </div>
          </div>
        </section>

        {/* Tab Navigation */}
        <div className="sendparcel-tab-bar">
          <button
            className={`tab-item ${activeTab === 'shipments' ? 'active' : ''}`}
            onClick={() => setActiveTab('shipments')}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
            </svg>
            Shipments &amp; AWBs ({shipments.length})
          </button>

          <button
            className={`tab-item ${activeTab === 'create' ? 'active' : ''}`}
            onClick={() => setActiveTab('create')}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Create New Shipment
          </button>

          <button
            className={`tab-item ${activeTab === 'pickup' ? 'active' : ''}`}
            onClick={() => setActiveTab('pickup')}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="1" y="3" width="15" height="13"></rect>
              <polygon points="16 8 20 8 23 11 23 16 16 16 8"></polygon>
              <circle cx="5.5" cy="18.5" r="2.5"></circle>
              <circle cx="18.5" cy="18.5" r="2.5"></circle>
            </svg>
            Schedule Pos Laju Pickup
          </button>

          <button
            className={`tab-item ${activeTab === 'calculator' ? 'active' : ''}`}
            onClick={() => setActiveTab('calculator')}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="4" y="2" width="16" height="20" rx="2"></rect>
              <line x1="8" y1="6" x2="16" y2="6"></line>
              <line x1="16" y1="14" x2="16" y2="18"></line>
              <path d="M16 10h.01"></path>
              <path d="M12 10h.01"></path>
              <path d="M8 10h.01"></path>
              <path d="M12 14h.01"></path>
              <path d="M8 14h.01"></path>
              <path d="M12 18h.01"></path>
              <path d="M8 18h.01"></path>
            </svg>
            Rate Calculator (Malaysia)
          </button>

          <button
            className={`tab-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>
            </svg>
            SendParcel API Settings
          </button>
        </div>

        {/* TAB 1: SHIPMENTS & AWBS LIST */}
        {activeTab === 'shipments' && (
          <div className="tab-pane">
            <div className="table-controls-bar">
              <div className="search-box-input">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input
                  type="text"
                  placeholder="Search Tracking No (ER...MY), Customer, Order Ref, Postcode..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && <button className="clear-btn" onClick={() => setSearchQuery('')}>✕</button>}
              </div>

              <div className="filter-group">
                <label>Status:</label>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="ALL">All Statuses ({shipments.length})</option>
                  <option value="LABEL_GENERATED">AWB Generated</option>
                  <option value="PICKUP_REQUESTED">Pickup Requested</option>
                  <option value="IN_TRANSIT">In Transit / Hub</option>
                  <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                  <option value="DELIVERED">Delivered</option>
                </select>
              </div>
            </div>

            <div className="shipments-table-wrapper">
              <table className="shipments-data-table">
                <thead>
                  <tr>
                    <th>Tracking / AWB No</th>
                    <th>Order Ref</th>
                    <th>Recipient &amp; Destination</th>
                    <th>Weight</th>
                    <th>Service</th>
                    <th>Postage</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredShipments.length > 0 ? (
                    filteredShipments.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <div className="tracking-cell">
                            <span className="tracking-code">{s.trackingNumber}</span>
                            <span className="date-sub">
                              {new Date(s.createdAt).toLocaleDateString('en-MY')}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className="order-ref-badge">{s.orderReference}</span>
                        </td>
                        <td>
                          <div className="recipient-cell">
                            <strong>{s.receiver.name}</strong>
                            <span>{s.receiver.city}, {s.receiver.state} ({s.receiver.postcode})</span>
                          </div>
                        </td>
                        <td>
                          <span className="weight-badge">{Number(s.parcel?.weightKg || 1).toFixed(2)} kg</span>
                        </td>
                        <td>
                          <span className="service-name-tag">{s.service?.name || 'Pos Laju Express'}</span>
                        </td>
                        <td>
                          <strong>MYR {(s.service?.rate || 8.5).toFixed(2)}</strong>
                        </td>
                        <td>
                          <select
                            className={`status-select-inline ${s.status.toLowerCase()}`}
                            value={s.status}
                            onChange={(e) => handleStatusChange(s.trackingNumber, e.target.value)}
                          >
                            <option value="LABEL_GENERATED">AWB Generated</option>
                            <option value="PICKUP_REQUESTED">Pickup Requested</option>
                            <option value="PICKED_UP">Picked Up</option>
                            <option value="IN_TRANSIT">In Transit</option>
                            <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                            <option value="DELIVERED">Delivered</option>
                            <option value="CANCELLED">Cancelled</option>
                          </select>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div className="action-buttons-cell">
                            <button
                              className="action-icon-btn awb-btn"
                              onClick={() => setSelectedShipmentForAwb(s)}
                              title="Print / View Airway Bill (AWB)"
                            >
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="6 9 6 2 18 2 18 9"></polyline>
                                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                                <rect x="6" y="14" width="12" height="8"></rect>
                              </svg>
                              AWB
                            </button>

                            <button
                              className="action-icon-btn track-btn"
                              onClick={() => setSelectedShipmentForTrack(s)}
                              title="Live Milestone Tracking"
                            >
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10"></circle>
                                <polyline points="12 6 12 12 16 14"></polyline>
                              </svg>
                              Track
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="8" className="empty-table-row">
                        <div className="empty-state-box">
                          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5">
                            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                          </svg>
                          <p>No shipments matching your filter.</p>
                          <button className="primary-action-btn" onClick={() => setActiveTab('create')}>
                            Create First Shipment
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: CREATE NEW SHIPMENT */}
        {activeTab === 'create' && (
          <div className="tab-pane">
            <form onSubmit={handleCreateShipmentSubmit} className="sendparcel-form-card">
              <div className="form-card-header">
                <h2>Generate New Pos Laju Consignment (AWB)</h2>
                <p>Register a parcel with SendParcel PRO, calculate live domestic tariff, and generate an official printable Airway Bill.</p>
              </div>

              <div className="form-sections-grid">
                {/* Section 1: Sender & Order Metadata */}
                <div className="form-col-box">
                  <h3 className="section-subtitle">1. Sender &amp; Order Reference</h3>

                  <div className="form-field-item">
                    <label>Order Reference / Invoice #</label>
                    <input
                      type="text"
                      placeholder="e.g. ORD-98205"
                      value={newShipment.orderReference}
                      onChange={(e) => setNewShipment({ ...newShipment, orderReference: e.target.value })}
                    />
                  </div>

                  <div className="form-field-item">
                    <label>Dispatching Warehouse / Showroom</label>
                    <select
                      value={newShipment.senderLocation}
                      onChange={(e) => setNewShipment({ ...newShipment, senderLocation: e.target.value })}
                    >
                      <option value="klang">Klang Flagship Showroom (41000 Selangor)</option>
                      <option value="ipoh">Ipoh Showroom (30000 Perak)</option>
                      <option value="penang">Penang Showroom (10200 Pulau Pinang)</option>
                    </select>
                  </div>

                  <h3 className="section-subtitle" style={{ marginTop: '24px' }}>2. Parcel Details</h3>

                  <div className="form-field-item">
                    <label>Item Description</label>
                    <input
                      type="text"
                      placeholder="e.g. Pure Silk Saree / Designer Kurta"
                      value={newShipment.parcel.itemDescription}
                      onChange={(e) => setNewShipment({
                        ...newShipment,
                        parcel: { ...newShipment.parcel, itemDescription: e.target.value }
                      })}
                      required
                    />
                  </div>

                  <div className="form-row-2col">
                    <div className="form-field-item">
                      <label>Actual Weight (KG)</label>
                      <input
                        type="number"
                        step="0.05"
                        min="0.1"
                        value={newShipment.parcel.weightKg}
                        onChange={(e) => {
                          const w = parseFloat(e.target.value) || 0.1;
                          setNewShipment({
                            ...newShipment,
                            parcel: { ...newShipment.parcel, weightKg: w }
                          });
                          if (newShipment.receiver.postcode) {
                            triggerAutoQuote(newShipment.receiver.postcode, w);
                          }
                        }}
                        required
                      />
                    </div>
                    <div className="form-field-item">
                      <label>Declared Value (MYR)</label>
                      <input
                        type="number"
                        step="1"
                        value={newShipment.parcel.itemValue}
                        onChange={(e) => setNewShipment({
                          ...newShipment,
                          parcel: { ...newShipment.parcel, itemValue: parseFloat(e.target.value) || 0 }
                        })}
                      />
                    </div>
                  </div>

                  <div className="form-row-3col">
                    <div className="form-field-item">
                      <label>Length (cm)</label>
                      <input
                        type="number"
                        value={newShipment.parcel.lengthCm}
                        onChange={(e) => setNewShipment({
                          ...newShipment,
                          parcel: { ...newShipment.parcel, lengthCm: parseInt(e.target.value) || 20 }
                        })}
                      />
                    </div>
                    <div className="form-field-item">
                      <label>Width (cm)</label>
                      <input
                        type="number"
                        value={newShipment.parcel.widthCm}
                        onChange={(e) => setNewShipment({
                          ...newShipment,
                          parcel: { ...newShipment.parcel, widthCm: parseInt(e.target.value) || 20 }
                        })}
                      />
                    </div>
                    <div className="form-field-item">
                      <label>Height (cm)</label>
                      <input
                        type="number"
                        value={newShipment.parcel.heightCm}
                        onChange={(e) => setNewShipment({
                          ...newShipment,
                          parcel: { ...newShipment.parcel, heightCm: parseInt(e.target.value) || 5 }
                        })}
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: Recipient Details */}
                <div className="form-col-box">
                  <h3 className="section-subtitle">3. Malaysian Recipient Information</h3>

                  <div className="form-field-item">
                    <label>Recipient Full Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Noraini Binti Ahmad"
                      value={newShipment.receiver.name}
                      onChange={(e) => setNewShipment({
                        ...newShipment,
                        receiver: { ...newShipment.receiver, name: e.target.value }
                      })}
                      required
                    />
                  </div>

                  <div className="form-row-2col">
                    <div className="form-field-item">
                      <label>Contact Phone *</label>
                      <input
                        type="tel"
                        placeholder="e.g. +60 12 345 6789"
                        value={newShipment.receiver.phone}
                        onChange={(e) => setNewShipment({
                          ...newShipment,
                          receiver: { ...newShipment.receiver, phone: e.target.value }
                        })}
                        required
                      />
                    </div>
                    <div className="form-field-item">
                      <label>Email Address</label>
                      <input
                        type="email"
                        placeholder="customer@example.com"
                        value={newShipment.receiver.email}
                        onChange={(e) => setNewShipment({
                          ...newShipment,
                          receiver: { ...newShipment.receiver, email: e.target.value }
                        })}
                      />
                    </div>
                  </div>

                  <div className="form-field-item">
                    <label>Street Address *</label>
                    <textarea
                      rows="2"
                      placeholder="Unit / House No, Street name, Building"
                      value={newShipment.receiver.address}
                      onChange={(e) => setNewShipment({
                        ...newShipment,
                        receiver: { ...newShipment.receiver, address: e.target.value }
                      })}
                      required
                    />
                  </div>

                  <div className="form-row-3col">
                    <div className="form-field-item">
                      <label>Postcode *</label>
                      <input
                        type="text"
                        maxLength="5"
                        placeholder="e.g. 50000"
                        value={newShipment.receiver.postcode}
                        onChange={(e) => handleReceiverPostcodeChange(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-field-item">
                      <label>City</label>
                      <input
                        type="text"
                        placeholder="e.g. Kuala Lumpur"
                        value={newShipment.receiver.city}
                        onChange={(e) => setNewShipment({
                          ...newShipment,
                          receiver: { ...newShipment.receiver, city: e.target.value }
                        })}
                      />
                    </div>
                    <div className="form-field-item">
                      <label>State</label>
                      <select
                        value={newShipment.receiver.state}
                        onChange={(e) => setNewShipment({
                          ...newShipment,
                          receiver: { ...newShipment.receiver, state: e.target.value }
                        })}
                      >
                        {MALAYSIA_STATES.map(st => (
                          <option key={st.code} value={st.name}>{st.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {receiverPostcodeMeta && (
                    <div className="postcode-resolved-banner">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>
                        Verified Destination: <strong>{receiverPostcodeMeta.state}</strong> ({receiverPostcodeMeta.region})
                      </span>
                    </div>
                  )}

                  {/* Live Rate Selection */}
                  {calculatedQuote && (
                    <div className="live-rate-selector-box">
                      <label className="rate-selector-label">Select Pos Laju Service:</label>
                      <div className="services-options-list">
                        {calculatedQuote.services.map((srv) => (
                          <label
                            key={srv.code}
                            className={`service-option-card ${newShipment.serviceCode === srv.code ? 'selected' : ''}`}
                          >
                            <input
                              type="radio"
                              name="serviceCode"
                              value={srv.code}
                              checked={newShipment.serviceCode === srv.code}
                              onChange={() => setNewShipment({ ...newShipment, serviceCode: srv.code })}
                            />
                            <div className="srv-info">
                              <span className="srv-name">{srv.name}</span>
                              <span className="srv-time">⏱ {srv.transitTime}</span>
                            </div>
                            <div className="srv-rate">
                              MYR {srv.rate.toFixed(2)}
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="form-actions-footer">
                <button type="button" className="btn-secondary" onClick={() => setActiveTab('shipments')}>
                  Cancel
                </button>
                <button type="submit" className="primary-action-btn submit-btn">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                  Generate AWB &amp; Register Consignment
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 3: SCHEDULE POS LAJU PICKUP (POST /api/pickup/create) */}
        {activeTab === 'pickup' && (
          <div className="tab-pane">
            {/* Pos Malaysia Endpoint Banner */}
            <div className="pickup-api-banner">
              <div className="pickup-api-badge">
                <span className="dot pulse"></span>
                <strong>API: POST /api/pickup/create</strong>
              </div>
              <div className="pickup-api-info">
                <span>Books a courier pickup directly with Pos Malaysia / SendParcel PRO. Minimum 1, Maximum 200 consignments per request.</span>
                <span className="pickup-api-url">
                  Endpoint: <code>{config.isLive ? 'https://posapi.pos.com.my/api/pickup/create' : 'https://api-dev.pos.com.my/api/pickup/create'}</code>
                </span>
              </div>
            </div>

            {/* API Response Alert Banner */}
            {pickupApiResponse && (
              <div className={`pickup-response-alert ${pickupApiResponse.success ? 'success' : 'error'}`}>
                <div className="response-header">
                  <strong>
                    {pickupApiResponse.success ? '✅ Pos Malaysia Pickup Confirmed' : '❌ Pos Malaysia Pickup Failed'}
                  </strong>
                  <span className="response-code-pill">Code: {pickupApiResponse.code}</span>
                </div>
                <p className="response-msg">{pickupApiResponse.message}</p>
                {pickupApiResponse.success ? (
                  <div className="response-meta-chips">
                    <span>Reference: <strong>{pickupApiResponse.ref}</strong></span>
                    <span>Consignments Booked: <strong>{pickupApiResponse.consignmentsCount}</strong></span>
                  </div>
                ) : (
                  Array.isArray(pickupApiResponse.reasons) && pickupApiResponse.reasons.length > 0 && (
                    <ul className="response-reasons-list">
                      {pickupApiResponse.reasons.map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                  )
                )}
              </div>
            )}

            <form onSubmit={handleSchedulePickupSubmit} className="sendparcel-form-card">
              <div className="form-card-header">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <h2>Book Pos Laju Courier Pickup</h2>
                    <p>On-demand collection from warehouse/showroom with automated consignment manifest validation.</p>
                  </div>
                  <button
                    type="button"
                    className="preview-payload-btn"
                    onClick={handlePreviewPickupPayload}
                    disabled={previewLoading}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                      <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                    {previewLoading ? 'Building Preview...' : 'Preview Pos Malaysia JSON'}
                  </button>
                </div>
              </div>

              <div className="pickup-layout-grid">
                {/* Column 1: Consignments Selection */}
                <div className="pickup-select-col">
                  <div className="col-subheading">
                    <h3>1. Consignment List (min 1, max 200)</h3>
                    <span className="consignments-count-badge">
                      Selected: {Array.from(new Set([
                        ...shipments.filter(s => selectedShipmentIdsForPickup.includes(s.id)).map(s => s.trackingNumber),
                        ...manualTrackingInput.split(/[\n,]+/).map(s => s.trim()).filter(Boolean)
                      ])).length} / 200
                    </span>
                  </div>

                  <p className="pickup-subtip">Select ready shipments or paste consignment tracking numbers below:</p>

                  <div className="pickup-shipments-checklist">
                    {shipments.filter(s => s.trackingNumber).length > 0 ? (
                      shipments
                        .filter(s => s.trackingNumber)
                        .map(s => (
                          <label key={s.id} className="pickup-check-item">
                            <input
                              type="checkbox"
                              checked={selectedShipmentIdsForPickup.includes(s.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedShipmentIdsForPickup([...selectedShipmentIdsForPickup, s.id]);
                                } else {
                                  setSelectedShipmentIdsForPickup(selectedShipmentIdsForPickup.filter(id => id !== s.id));
                                }
                              }}
                            />
                            <div className="check-item-info">
                              <span className="chk-tracking">{s.trackingNumber}</span>
                              <span className="chk-to">To: {s.receiver?.name || 'Customer'} ({s.receiver?.city || 'City'}, {s.receiver?.postcode || 'Postcode'})</span>
                              <span className="chk-meta">{Number(s.parcel?.weightKg || 1).toFixed(2)} kg • Order: {s.orderReference}</span>
                            </div>
                          </label>
                        ))
                    ) : (
                      <div className="no-pickups-available">
                        No shipments found with tracking numbers. Use the manual box below to enter consignment numbers.
                      </div>
                    )}
                  </div>

                  {/* Manual Tracking Number Input */}
                  <div className="manual-tracking-entry" style={{ marginTop: '16px' }}>
                    <label style={{ fontSize: '12px', fontWeight: '700', color: '#0a305d', display: 'block', marginBottom: '6px' }}>
                      + Or Paste Tracking Numbers (separated by commas or newlines):
                    </label>
                    <textarea
                      rows="3"
                      placeholder="e.g. ER948210482MY, ER948210483MY"
                      value={manualTrackingInput}
                      onChange={(e) => setManualTrackingInput(e.target.value)}
                      style={{ width: '100%', fontSize: '13px', fontFamily: 'monospace', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                    />
                  </div>
                </div>

                {/* Column 2: On-site Pickup Details */}
                <div className="pickup-details-col">
                  <div className="col-subheading">
                    <h3>2. On-Site Contact &amp; Pickup Logistics</h3>
                    <span className="required-tag">* Required by Pos Malaysia</span>
                  </div>

                  <div className="form-row-2col">
                    <div className="form-field-item">
                      <label>Contract Account Number *</label>
                      <input
                        type="text"
                        value={config.merchantId || '8800000000'}
                        disabled
                        title="Contract account configured in backend"
                      />
                    </div>

                    <div className="form-field-item">
                      <label>On-Site Contact Name *</label>
                      <input
                        type="text"
                        value={pickupForm.contactName}
                        onChange={(e) => setPickupForm({ ...pickupForm, contactName: e.target.value })}
                        required
                        placeholder="e.g. Radhika Menon"
                      />
                    </div>
                  </div>

                  <div className="form-row-2col">
                    <div className="form-field-item">
                      <label>Phone Number (with Country Code) *</label>
                      <input
                        type="text"
                        value={pickupForm.phone}
                        onChange={(e) => setPickupForm({ ...pickupForm, phone: e.target.value })}
                        required
                        placeholder="e.g. +60333727272"
                      />
                    </div>

                    <div className="form-field-item">
                      <label>Contact Email Address *</label>
                      <input
                        type="email"
                        value={pickupForm.email}
                        onChange={(e) => setPickupForm({ ...pickupForm, email: e.target.value })}
                        required
                        placeholder="e.g. orders@chennaisilkpalace.com"
                      />
                    </div>
                  </div>

                  <div className="form-row-2col">
                    <div className="form-field-item">
                      <label>Pickup Date (Must be in future) *</label>
                      <input
                        type="date"
                        min={new Date(Date.now() + 86400000).toISOString().split('T')[0]}
                        value={pickupForm.pickupDate}
                        onChange={(e) => setPickupForm({ ...pickupForm, pickupDate: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-field-item">
                      <label>Pickup Time (HH:mm:ss) *</label>
                      <select
                        value={pickupForm.pickupTime}
                        onChange={(e) => {
                          const time = e.target.value;
                          const slot = time < '12:00:00' ? '09:00 AM - 01:00 PM' : '02:00 PM - 06:00 PM';
                          setPickupForm({ ...pickupForm, pickupTime: time, pickupTimeSlot: slot });
                        }}
                      >
                        <option value="09:30:00">09:30 AM (Morning Collection)</option>
                        <option value="11:00:00">11:00 AM (Late Morning)</option>
                        <option value="14:00:00">02:00 PM (Afternoon Collection)</option>
                        <option value="16:00:00">04:00 PM (Late Afternoon)</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-field-item">
                    <label>Pickup Address Line 1 *</label>
                    <input
                      type="text"
                      value={pickupForm.address1}
                      onChange={(e) => setPickupForm({ ...pickupForm, address1: e.target.value })}
                      required
                      placeholder="e.g. No. 1, Jalan Istana"
                    />
                  </div>

                  <div className="form-row-3col">
                    <div className="form-field-item">
                      <label>City *</label>
                      <input
                        type="text"
                        value={pickupForm.city}
                        onChange={(e) => setPickupForm({ ...pickupForm, city: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-field-item">
                      <label>State *</label>
                      <input
                        type="text"
                        value={pickupForm.state}
                        onChange={(e) => setPickupForm({ ...pickupForm, state: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-field-item">
                      <label>Postcode *</label>
                      <input
                        type="text"
                        maxLength="5"
                        value={pickupForm.postcode}
                        onChange={(e) => setPickupForm({ ...pickupForm, postcode: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-field-item">
                    <label>Vehicle Type Required</label>
                    <select
                      value={pickupForm.vehicleType}
                      onChange={(e) => setPickupForm({ ...pickupForm, vehicleType: e.target.value })}
                    >
                      <option value="VAN">Pos Laju Delivery Van (Standard)</option>
                      <option value="MOTORCYCLE">Motorcycle Dispatch (Up to 3 small parcels)</option>
                      <option value="LORRY_1TON">1-Ton Lorry (Bulk boxes)</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="primary-action-btn submit-btn"
                    disabled={bookingPickupLoading}
                    style={{ width: '100%', marginTop: '14px', height: '46px', fontSize: '14px', justifyContent: 'center' }}
                  >
                    {bookingPickupLoading ? (
                      <span>Connecting to Pos Malaysia Gateway...</span>
                    ) : (
                      <>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                          <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                        <span>Book Courier Pickup (POST /api/pickup/create)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>

            {/* Confirmed Pickups History */}
            {confirmedPickups.length > 0 && (
              <div className="confirmed-pickups-card" style={{ marginTop: '28px' }}>
                <div className="card-header-row">
                  <h3>Confirmed Pos Laju Pickups ({confirmedPickups.length})</h3>
                  <span className="notice-chip">⚠️ Prefer re-schedule over cancel per Pos Malaysia policy</span>
                </div>
                <div className="pickups-table-wrapper">
                  <table className="pickups-table">
                    <thead>
                      <tr>
                        <th>Pickup Ref</th>
                        <th>API Code</th>
                        <th>Scheduled Date &amp; Time</th>
                        <th>Consignments</th>
                        <th>Pickup Address</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'center' }}>Admin Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {confirmedPickups.map((p, idx) => (
                        <tr key={idx}>
                          <td>
                            <strong>{p.pickupRef}</strong>
                          </td>
                          <td>
                            <span className="api-code-tag">{p.apiCode || 'MW0200'}</span>
                          </td>
                          <td>
                            <span>{p.pickupDate}</span>
                            <span className="time-sub">{p.pickupTimeSlot}</span>
                          </td>
                          <td>
                            <span className="badge-count">{p.shipmentCount} tracking numbers</span>
                            {Array.isArray(p.trackingNumbers) && p.trackingNumbers.length > 0 && (
                              <div className="tracking-sub-list">
                                {p.trackingNumbers.slice(0, 3).join(', ')}
                                {p.trackingNumbers.length > 3 ? ` + ${p.trackingNumbers.length - 3} more` : ''}
                              </div>
                            )}
                          </td>
                          <td>
                            <span style={{ fontSize: '12px', color: '#475569' }}>{p.senderAddress}</span>
                          </td>
                          <td>
                            <span className={`pickup-status-pill ${p.status ? p.status.toLowerCase() : 'confirmed'}`}>
                              {p.status || 'CONFIRMED'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <div className="pickup-table-actions">
                              {p.status !== 'CANCELLED' ? (
                                <>
                                  <button
                                    type="button"
                                    className="pickup-action-btn reschedule-btn"
                                    onClick={() => handleOpenReschedule(p)}
                                    title="Re-schedule to a new date (POST /api/pickup/re-schedule)"
                                  >
                                    📅 Re-schedule
                                  </button>
                                  <button
                                    type="button"
                                    className="pickup-action-btn cancel-btn"
                                    onClick={() => handleOpenCancelPickup(p)}
                                    title="Cancel courier pickup (POST /api/pickup/cancel)"
                                  >
                                    ✕ Cancel
                                  </button>
                                </>
                              ) : (
                                <span className="pickup-cancelled-tag">Cancelled</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Modal: Preview Pos Malaysia JSON Payload */}
            {previewPickupModal && (
              <div className="modal-overlay" onClick={() => setPreviewPickupModal(null)}>
                <div className="payload-modal-card" onClick={(e) => e.stopPropagation()}>
                  <div className="modal-top">
                    <div>
                      <h3>Pos Malaysia Pickup Request Payload (JSON)</h3>
                      <p>POST https://api-dev.pos.com.my/api/pickup/create</p>
                    </div>
                    <button className="close-x-btn" onClick={() => setPreviewPickupModal(null)}>✕</button>
                  </div>
                  <div className="modal-json-body">
                    <pre>{JSON.stringify(previewPickupModal, null, 2)}</pre>
                  </div>
                  <div className="modal-bottom">
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => {
                        navigator.clipboard.writeText(JSON.stringify(previewPickupModal, null, 2));
                        showNotification('JSON payload copied to clipboard!');
                      }}
                    >
                      Copy JSON
                    </button>
                    <button
                      type="button"
                      className="primary-action-btn"
                      onClick={() => setPreviewPickupModal(null)}
                    >
                      Close Preview
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        
            {/* Modal: Re-schedule Pos Malaysia Pickup (POST /api/pickup/re-schedule) */}
            {rescheduleModal && (
              <div className="modal-overlay" onClick={() => !reschedulingLoading && setRescheduleModal(null)}>
                <div className="payload-modal-card pickup-action-modal-card" onClick={(e) => e.stopPropagation()}>
                  <div className="modal-top">
                    <div>
                      <div className="pickup-modal-badge reschedule-badge">POST /api/pickup/re-schedule</div>
                      <h3 style={{ marginTop: '8px' }}>Re-schedule Pos Laju Courier Pickup</h3>
                      <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
                        Pickup Ref: <strong>{rescheduleModal.pickupRef}</strong> • Consignments: <strong>{rescheduleModal.trackingNumbers.length}</strong>
                      </p>
                    </div>
                    <button className="close-x-btn" disabled={reschedulingLoading} onClick={() => setRescheduleModal(null)}>✕</button>
                  </div>

                  <form onSubmit={handleRescheduleSubmit}>
                    <div className="modal-inner-form" style={{ padding: '20px' }}>
                      <div className="reschedule-info-banner">
                        <span className="info-icon">ℹ️</span>
                        <div>
                          <strong>Pos Malaysia API Specification:</strong>
                          <p style={{ margin: '4px 0 0 0', fontSize: '12.5px', color: '#334155' }}>
                            Re-schedules one or more pickups to a new date. Only permitted while pickup has been created but no courier has been assigned.
                          </p>
                          <span className="api-url-sub">
                            URL: <code>{config.isLive ? 'https://posapi.pos.com.my/api/pickup/re-schedule' : 'https://api-dev.pos.com.my/api/pickup/re-schedule'}</code>
                          </span>
                        </div>
                      </div>

                      <div className="form-group-block" style={{ marginTop: '16px' }}>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#0f172a', marginBottom: '6px' }}>
                          Contract Account Number
                        </label>
                        <input
                          type="text"
                          value={config.merchantId || '8800000000'}
                          disabled
                          style={{ width: '100%', padding: '8px 12px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px' }}
                        />
                      </div>

                      <div className="form-group-block" style={{ marginTop: '14px' }}>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#0f172a', marginBottom: '6px' }}>
                          Current Scheduled Date
                        </label>
                        <div style={{ padding: '8px 12px', background: '#f1f5f9', borderRadius: '8px', fontSize: '13px', fontWeight: '600', color: '#475569' }}>
                          {rescheduleModal.currentPickupDate || 'Not recorded'}
                        </div>
                      </div>

                      <div className="form-group-block" style={{ marginTop: '14px' }}>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#0a305d', marginBottom: '6px' }}>
                          New Pickup Date (YYYY-MM-DD; must be in the future) *
                        </label>
                        <input
                          type="date"
                          min={new Date(Date.now() + 86400000).toISOString().split('T')[0]}
                          value={rescheduleModal.newDate}
                          onChange={(e) => setRescheduleModal({ ...rescheduleModal, newDate: e.target.value })}
                          required
                          style={{ width: '100%', padding: '10px 12px', border: '1.5px solid #0284c7', borderRadius: '8px', fontSize: '14px', fontWeight: '600' }}
                        />
                        <span style={{ display: 'block', fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                          * Note: Per Pos Malaysia API, Re-schedule accepts pickup_date as date-only (YYYY-MM-DD).
                        </span>
                      </div>

                      <div className="consignments-chips-preview" style={{ marginTop: '14px' }}>
                        <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '6px' }}>
                          Consignments to Re-schedule ({rescheduleModal.trackingNumbers.length}):
                        </label>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', maxHeight: '90px', overflowY: 'auto' }}>
                          {rescheduleModal.trackingNumbers.map((tn, i) => (
                            <span key={i} style={{ background: '#e0f2fe', color: '#0369a1', fontSize: '11.5px', fontWeight: '700', padding: '3px 8px', borderRadius: '4px' }}>
                              {tn}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="modal-bottom" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '16px 20px', borderTop: '1px solid #e2e8f0' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={reschedulingLoading}
                        onClick={() => setRescheduleModal(null)}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="primary-action-btn"
                        disabled={reschedulingLoading}
                        style={{ minWidth: '180px', justifyContent: 'center' }}
                      >
                        {reschedulingLoading ? 'Connecting to Pos Gateway...' : 'Confirm Re-schedule →'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Modal: Cancel Pos Malaysia Pickup (POST /api/pickup/cancel) */}
            {cancelPickupModal && (
              <div className="modal-overlay" onClick={() => !cancellingLoading && setCancelPickupModal(null)}>
                <div className="payload-modal-card pickup-action-modal-card" onClick={(e) => e.stopPropagation()}>
                  <div className="modal-top">
                    <div>
                      <div className="pickup-modal-badge cancel-badge">POST /api/pickup/cancel</div>
                      <h3 style={{ marginTop: '8px', color: '#b91c1c' }}>Cancel Pos Laju Courier Pickup</h3>
                      <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
                        Pickup Ref: <strong>{cancelPickupModal.pickupRef}</strong> • Consignments: <strong>{cancelPickupModal.trackingNumbers.length}</strong>
                      </p>
                    </div>
                    <button className="close-x-btn" disabled={cancellingLoading} onClick={() => setCancelPickupModal(null)}>✕</button>
                  </div>

                  <form onSubmit={handleCancelPickupSubmit}>
                    <div className="modal-inner-form" style={{ padding: '20px' }}>
                      <div className="cancel-warning-banner" style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '12px 16px', display: 'flex', gap: '10px' }}>
                        <span style={{ fontSize: '20px' }}>⚠️</span>
                        <div>
                          <strong style={{ color: '#b91c1c', fontSize: '13px' }}>Pos Malaysia Official Recommendation:</strong>
                          <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#7f1d1d', lineHeight: '1.4' }}>
                            Use <strong>Re-schedule</strong> rather than Cancel + Create whenever the pickup date or window changes. Cancellation forces parcels to be self-dropped at a Pos outlet or agent.
                          </p>
                        </div>
                      </div>

                      <div className="form-group-block" style={{ marginTop: '16px' }}>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#0f172a', marginBottom: '6px' }}>
                          Reason for Cancellation *
                        </label>
                        <textarea
                          rows="3"
                          value={cancelPickupModal.reason}
                          onChange={(e) => setCancelPickupModal({ ...cancelPickupModal, reason: e.target.value })}
                          required
                          placeholder="e.g. Changed dispatch schedule / merchant self-drop"
                          style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                        />
                      </div>

                      <div className="consignments-chips-preview" style={{ marginTop: '14px' }}>
                        <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '6px' }}>
                          Affected Consignments ({cancelPickupModal.trackingNumbers.length}):
                        </label>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', maxHeight: '80px', overflowY: 'auto' }}>
                          {cancelPickupModal.trackingNumbers.map((tn, i) => (
                            <span key={i} style={{ background: '#fee2e2', color: '#991b1b', fontSize: '11.5px', fontWeight: '700', padding: '3px 8px', borderRadius: '4px' }}>
                              {tn}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="modal-bottom" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '16px 20px', borderTop: '1px solid #e2e8f0' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={cancellingLoading}
                        onClick={() => setCancelPickupModal(null)}
                      >
                        Keep Scheduled
                      </button>
                      <button
                        type="submit"
                        className="danger-btn"
                        disabled={cancellingLoading}
                        style={{
                          backgroundColor: '#dc2626',
                          color: '#fff',
                          border: 'none',
                          padding: '10px 20px',
                          borderRadius: '6px',
                          fontWeight: '700',
                          cursor: 'pointer'
                        }}
                      >
                        {cancellingLoading ? 'Cancelling on Pos Gateway...' : 'Confirm Cancellation'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

        {/* TAB 4: MALAYSIA RATE CALCULATOR */}
        {activeTab === 'calculator' && (
          <div className="tab-pane">
            <div className="sendparcel-form-card">
              <div className="form-card-header">
                <h2>Live Pos Laju Shipping Rate Calculator (Malaysia)</h2>
                <p>Calculate real-time shipping costs for any origin and destination postal codes across Peninsular and East Malaysia.</p>
              </div>

              <form onSubmit={handleRunRateCalculator} className="calc-inputs-row">
                <div className="form-field-item">
                  <label>Origin Postcode (From)</label>
                  <input
                    type="text"
                    maxLength="5"
                    value={calcOriginPostcode}
                    onChange={(e) => setCalcOriginPostcode(e.target.value)}
                    placeholder="e.g. 41000 (Klang)"
                    required
                  />
                </div>

                <div className="form-field-item">
                  <label>Destination Postcode (To)</label>
                  <input
                    type="text"
                    maxLength="5"
                    value={calcDestPostcode}
                    onChange={(e) => setCalcDestPostcode(e.target.value)}
                    placeholder="e.g. 93350 (Kuching)"
                    required
                  />
                </div>

                <div className="form-field-item">
                  <label>Parcel Weight (KG)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={calcWeightKg}
                    onChange={(e) => setCalcWeightKg(e.target.value)}
                    required
                  />
                </div>

                <div className="form-field-item">
                  <label>Order Value (MYR)</label>
                  <input
                    type="number"
                    value={calcItemValue}
                    onChange={(e) => setCalcItemValue(e.target.value)}
                  />
                </div>

                <div className="form-field-item btn-align">
                  <button type="submit" className="primary-action-btn" disabled={calcLoading}>
                    {calcLoading ? 'Calculating...' : 'Get Rates'}
                  </button>
                </div>
              </form>

              {calcError && <div className="admin-alert error-alert">{calcError}</div>}

              {calcResults && (
                <div className="calc-results-showcase">
                  <div className="route-info-bar">
                    <span>
                      From: <strong>{calcResults.origin.postcode}</strong> ({calcResults.origin.state})
                    </span>
                    <span className="route-arrow">➔</span>
                    <span>
                      To: <strong>{calcResults.destination.postcode}</strong> ({calcResults.destination.state}, {calcResults.destination.region})
                    </span>
                    <span className="meta-pill">Weight: {calcResults.weightKg} kg</span>
                    {calcResults.isFreeShippingEligible && (
                      <span className="free-shipping-tag">✓ FREE SHIPPING QUALIFIED (&gt; MYR {calcResults.freeShippingThreshold})</span>
                    )}
                  </div>

                  <div className="rates-cards-grid">
                    {calcResults.services.map((srv) => (
                      <div key={srv.code} className="rate-service-card">
                        {srv.badge && <span className="srv-badge">{srv.badge}</span>}
                        <h4 className="srv-card-title">{srv.name}</h4>
                        <p className="srv-card-type">{srv.serviceType}</p>
                        <div className="srv-card-price">
                          <span className="currency">MYR</span>
                          <span className="amount">{srv.rate.toFixed(2)}</span>
                        </div>
                        <div className="srv-card-features">
                          <div>⏱ <strong>Transit:</strong> {srv.transitTime}</div>
                          <div>🛡 <strong>Insurance:</strong> {srv.includesInsurance ? 'Included' : 'Optional'}</div>
                          <div>📦 <strong>Doorstep Pickup:</strong> {srv.pickupAvailable ? 'Supported' : 'Drop-off Only'}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: SENDPARCEL PRO API SETTINGS */}
        {activeTab === 'settings' && (
          <div className="tab-pane">
            <form onSubmit={handleSaveConfig} className="sendparcel-form-card">
              <div className="form-card-header">
                <h2>SendParcel PRO API Credentials &amp; Warehouse Settings</h2>
                <p>Configure your Pos Malaysia SendParcel Open API credentials, merchant account, and default logistics origin.</p>
              </div>

              {apiTestResult && (
                <div className={`admin-alert ${apiTestResult.success ? 'success-alert' : 'error-alert'}`}>
                  {apiTestResult.message}
                </div>
              )}

              <div className="form-sections-grid">
                {/* API Credentials */}
                <div className="form-col-box">
                  <h3 className="section-subtitle">SendParcel PRO API Keys</h3>

                  <div className="form-field-item">
                    <label>Environment Gateway</label>
                    <select
                      value={config.environment}
                      onChange={(e) => setConfig({ ...config, environment: e.target.value })}
                    >
                      <option value="sandbox">Sandbox / Testing Gateway (sendparcel-api-test.pos.com.my)</option>
                      <option value="production">Production / Live Gateway (sendparcel-api.pos.com.my)</option>
                    </select>
                  </div>

                  <div className="form-field-item">
                    <label>SendParcel API Key / Secret Token</label>
                    <input
                      type="password"
                      placeholder="pos_live_sec_xxxxxxxxxxxxxxxx"
                      value={config.apiKey}
                      onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
                    />
                  </div>

                  <div className="form-row-2col">
                    <div className="form-field-item">
                      <label>Client ID</label>
                      <input
                        type="text"
                        placeholder="e.g. csp_client_9812"
                        value={config.clientId}
                        onChange={(e) => setConfig({ ...config, clientId: e.target.value })}
                      />
                    </div>
                    <div className="form-field-item">
                      <label>Merchant ID</label>
                      <input
                        type="text"
                        placeholder="e.g. POS-MY-89201"
                        value={config.merchantId}
                        onChange={(e) => setConfig({ ...config, merchantId: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-field-item" style={{ marginTop: '14px' }}>
                    <button
                      type="button"
                      className="test-api-btn"
                      onClick={handleTestApiConnection}
                      disabled={testingApi}
                    >
                      {testingApi ? 'Connecting to Pos Malaysia...' : 'Test SendParcel API Connection'}
                    </button>
                  </div>
                </div>

                {/* Default Sender Address */}
                <div className="form-col-box">
                  <h3 className="section-subtitle">Default Sender / Warehouse Address</h3>

                  <div className="form-field-item">
                    <label>Sender Warehouse Name</label>
                    <input
                      type="text"
                      value={config.senderName}
                      onChange={(e) => setConfig({ ...config, senderName: e.target.value })}
                    />
                  </div>

                  <div className="form-row-2col">
                    <div className="form-field-item">
                      <label>Contact Phone</label>
                      <input
                        type="text"
                        value={config.senderPhone}
                        onChange={(e) => setConfig({ ...config, senderPhone: e.target.value })}
                      />
                    </div>
                    <div className="form-field-item">
                      <label>Contact Email</label>
                      <input
                        type="email"
                        value={config.senderEmail}
                        onChange={(e) => setConfig({ ...config, senderEmail: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-field-item">
                    <label>Street Address</label>
                    <input
                      type="text"
                      value={config.senderAddress}
                      onChange={(e) => setConfig({ ...config, senderAddress: e.target.value })}
                    />
                  </div>

                  <div className="form-row-3col">
                    <div className="form-field-item">
                      <label>Postcode</label>
                      <input
                        type="text"
                        value={config.senderPostcode}
                        onChange={(e) => setConfig({ ...config, senderPostcode: e.target.value })}
                      />
                    </div>
                    <div className="form-field-item">
                      <label>City</label>
                      <input
                        type="text"
                        value={config.senderCity}
                        onChange={(e) => setConfig({ ...config, senderCity: e.target.value })}
                      />
                    </div>
                    <div className="form-field-item">
                      <label>State</label>
                      <input
                        type="text"
                        value={config.senderState}
                        onChange={(e) => setConfig({ ...config, senderState: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-field-item">
                    <label>Free Shipping Threshold (MYR)</label>
                    <input
                      type="number"
                      value={config.freeShippingThreshold}
                      onChange={(e) => setConfig({ ...config, freeShippingThreshold: parseFloat(e.target.value) || 150 })}
                    />
                  </div>
                </div>
              </div>

              <div className="form-actions-footer">
                <button type="submit" className="primary-action-btn submit-btn">
                  Save SendParcel PRO Settings
                </button>
              </div>
            </form>
          </div>
        )}
      </main>

      {/* Modals */}
      {selectedShipmentForAwb && (
        <AirwayBillModal
          shipment={selectedShipmentForAwb}
          onClose={() => setSelectedShipmentForAwb(null)}
        />
      )}

      {selectedShipmentForTrack && (
        <TrackingDetailsModal
          shipment={selectedShipmentForTrack}
          onClose={() => setSelectedShipmentForTrack(null)}
        />
      )}

      {/* Role of Admin: Re-schedule Pickup Modal (POST /api/pickup/re-schedule) */}
      {rescheduleModal && (
        <div className="pickup-action-modal-overlay" onClick={() => !reschedulingLoading && setRescheduleModal(null)}>
          <div className="pickup-action-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="pickup-modal-top-bar">
              <div>
                <span className="pickup-modal-api-badge">POST /api/pickup/re-schedule</span>
                <h3 className="pickup-modal-heading">Re-schedule Pos Malaysia Pickup</h3>
              </div>
              <button
                type="button"
                className="pickup-modal-close-btn"
                onClick={() => setRescheduleModal(null)}
                disabled={reschedulingLoading}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRescheduleSubmit} className="pickup-action-form">
              <div className="pickup-modal-scroll-body">
                <div className="pickup-form-fields">
                  <div className="pickup-form-group">
                    <label>Account Number (account_number) *</label>
                    <input
                      type="text"
                      value={config.merchantId || '8800000000'}
                      disabled
                      style={{ backgroundColor: '#f1f5f9' }}
                    />
                  </div>

                  <div className="pickup-form-group">
                    <label>Pickup Reference &amp; Consignments (consignment_list) *</label>
                    <input
                      type="text"
                      value={(rescheduleModal.trackingNumbers || []).join(', ')}
                      disabled
                      style={{ backgroundColor: '#f1f5f9' }}
                    />
                    <span className="field-hint">Reference: {rescheduleModal.pickupRef}</span>
                  </div>

                  <div className="pickup-form-group">
                    <label>New Pickup Date (pickup_date: format YYYY-MM-DD, must be in future) *</label>
                    <input
                      type="date"
                      value={rescheduleModal.newDate || ''}
                      onChange={(e) => setRescheduleModal({ ...rescheduleModal, newDate: e.target.value })}
                      min={new Date().toISOString().split('T')[0]}
                      required
                    />
                    <span className="field-hint">Note: Re-schedule accepts date only (YYYY-MM-DD) per Pos Malaysia API</span>
                  </div>

                  <div className="pickup-json-preview-container" style={{ marginTop: '12px' }}>
                    <div className="json-preview-header">
                      <span>Exact Request Body for <code>api/pickup/re-schedule</code></span>
                    </div>
                    <pre className="pickup-json-code-block">
                      {JSON.stringify({
                        account_number: config.merchantId || '8800000000',
                        consignment_list: rescheduleModal.trackingNumbers || [],
                        pickup_date: rescheduleModal.newDate || '2026-04-26'
                      }, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>

              <div className="pickup-modal-footer">
                <button
                  type="button"
                  className="pickup-cancel-btn"
                  onClick={() => setRescheduleModal(null)}
                  disabled={reschedulingLoading}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="pickup-submit-btn reschedule"
                  disabled={reschedulingLoading}
                >
                  {reschedulingLoading ? 'Re-scheduling with Pos Malaysia...' : '📅 Dispatch POST /api/pickup/re-schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Role of Admin: Cancel Pickup Modal (POST /api/pickup/cancel) */}
      {cancelPickupModal && (
        <div className="pickup-action-modal-overlay" onClick={() => !cancellingLoading && setCancelPickupModal(null)}>
          <div className="pickup-action-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="pickup-modal-top-bar" style={{ backgroundColor: '#991b1b' }}>
              <div>
                <span className="pickup-modal-api-badge">POST /api/pickup/cancel</span>
                <h3 className="pickup-modal-heading">Cancel Pos Malaysia Courier Pickup</h3>
              </div>
              <button
                type="button"
                className="pickup-modal-close-btn"
                onClick={() => setCancelPickupModal(null)}
                disabled={cancellingLoading}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCancelPickupSubmit} className="pickup-action-form">
              <div className="pickup-modal-scroll-body">
                <div className="pickup-form-fields">
                  <div className="pickup-form-group">
                    <label>Account Number (account_number) *</label>
                    <input
                      type="text"
                      value={config.merchantId || '8800000000'}
                      disabled
                      style={{ backgroundColor: '#f1f5f9' }}
                    />
                  </div>

                  <div className="pickup-form-group">
                    <label>Consignment List (consignment_list) *</label>
                    <input
                      type="text"
                      value={(cancelPickupModal.trackingNumbers || []).join(', ')}
                      disabled
                      style={{ backgroundColor: '#f1f5f9' }}
                    />
                    <span className="field-hint">Reference: {cancelPickupModal.pickupRef}</span>
                  </div>

                  <div className="pickup-form-group">
                    <label>Cancellation Reason</label>
                    <input
                      type="text"
                      value={cancelPickupModal.reason || ''}
                      onChange={(e) => setCancelPickupModal({ ...cancelPickupModal, reason: e.target.value })}
                      placeholder="e.g. Cancelled by boutique admin - customer self-drop"
                    />
                  </div>

                  <div className="pickup-json-preview-container" style={{ marginTop: '12px' }}>
                    <div className="json-preview-header">
                      <span>Exact Request Body for <code>/api/pickup/cancel</code></span>
                    </div>
                    <pre className="pickup-json-code-block">
                      {JSON.stringify({
                        account_number: config.merchantId || '8800000000',
                        consignment_list: cancelPickupModal.trackingNumbers || []
                      }, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>

              <div className="pickup-modal-footer">
                <button
                  type="button"
                  className="pickup-cancel-btn"
                  onClick={() => setCancelPickupModal(null)}
                  disabled={cancellingLoading}
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="pickup-submit-btn cancel"
                  disabled={cancellingLoading}
                >
                  {cancellingLoading ? 'Cancelling with Pos Malaysia...' : '✕ Dispatch POST /api/pickup/cancel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
