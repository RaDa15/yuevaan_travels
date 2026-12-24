'use client';

import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/icons';
import { formatCsvCell } from '@/lib/admin-analytics';
import { formatUSD } from '@/lib/format';
import {
  BHUTAN_DZONGKHAGS,
  BHUTAN_REGIONS,
  GUIDE_AVAILABILITY,
  GUIDE_SPECIALTIES,
  HOTEL_CATEGORIES,
  MEAL_PLANS,
} from '@/lib/inventory-schema';
import styles from '../Admin.module.css';

const EMPTY_HOTEL = {
  name: '',
  locationId: '',
  dzongkhag: 'Paro',
  address: '',
  category: '4_star',
  totalRooms: '24',
  roomTypes: 'Deluxe Room, Valley Suite',
  mealPlan: 'AP',
  contractedRateUsd: '180',
  rackRateNu: '14000',
  contactPerson: '',
  phone: '',
  email: '',
  dotCertified: true,
  notes: '',
  active: true,
};

const EMPTY_LOCATION = {
  name: '',
  dzongkhag: 'Paro',
  region: 'Western Bhutan',
  altitudeM: '2200',
  permitRequired: false,
  nearestAccess: '',
  bestSeason: 'Mar–May & Sep–Nov',
  highlights: '',
  active: true,
};

const EMPTY_GUIDE = {
  name: '',
  dotLicenceNumber: '',
  specialty: 'Cultural & Heritage',
  languages: 'English, Dzongkha',
  baseLocation: 'Thimphu / Paro',
  phone: '',
  email: '',
  experienceYears: '5',
  dailyRateUsd: '45',
  availabilityStatus: 'available',
  notes: '',
  active: true,
};

function categoryLabel(val) {
  return HOTEL_CATEGORIES.find((c) => c.value === val)?.label || val;
}

function availabilityBadge(status) {
  if (status === 'available') return styles.badgeStatusConfirmed;
  if (status === 'on_tour') return styles.badgePendingAdmin;
  return styles.badgeStatusArchived;
}

function availabilityLabel(status) {
  return GUIDE_AVAILABILITY.find((a) => a.value === status)?.label || status;
}

function getInitials(name) {
  return String(name || 'GD')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function buildWhatsAppHref(phone, label) {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (digits.length < 7) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(`Kuzuzangpo la ${label || ''}, reaching out from Yuevaan Bhutan Travels Reservations Desk.`)}`;
}

export default function PartnerInventoryView({
  mode = 'hotels',
  inventory,
  canManage = false,
  onSwitchTab,
  onSaveItem,
  onDeleteItem,
  onRefresh,
  loading = false,
}) {
  const locations = useMemo(() => inventory?.locations || [], [inventory]);
  const hotels = useMemo(() => inventory?.hotels || [], [inventory]);
  const guides = useMemo(() => inventory?.guides || [], [inventory]);

  const [layoutMode, setLayoutMode] = useState('cards'); // 'cards' | 'table'
  const [searchQuery, setSearchQuery] = useState('');
  const [subFilter, setSubFilter] = useState('all');
  const [secondaryFilter, setSecondaryFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [quickUpdatingId, setQuickUpdatingId] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [hotelForm, setHotelForm] = useState(EMPTY_HOTEL);
  const [locationForm, setLocationForm] = useState(EMPTY_LOCATION);
  const [guideForm, setGuideForm] = useState(EMPTY_GUIDE);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setShowForm(false);
        setConfirmDelete(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const openCreateForm = () => {
    setEditingId(null);
    if (mode === 'hotels') {
      const firstLoc = locations[0];
      setHotelForm({
        ...EMPTY_HOTEL,
        locationId: firstLoc?.id || '',
        dzongkhag: firstLoc?.dzongkhag || 'Paro',
      });
    } else if (mode === 'locations') {
      setLocationForm(EMPTY_LOCATION);
    } else {
      setGuideForm(EMPTY_GUIDE);
    }
    setShowForm(true);
  };

  const openEditForm = (item) => {
    setEditingId(item.id);
    if (mode === 'hotels') {
      setHotelForm({
        name: item.name || '',
        locationId: item.locationId || '',
        dzongkhag: item.dzongkhag || 'Paro',
        address: item.address || '',
        category: item.category || '3_star',
        totalRooms: String(item.totalRooms ?? 15),
        roomTypes: item.roomTypes || '',
        mealPlan: item.mealPlan || 'AP',
        contractedRateUsd: String(item.contractedRateUsd ?? 0),
        rackRateNu: String(item.rackRateNu ?? 0),
        contactPerson: item.contactPerson || '',
        phone: item.phone || '',
        email: item.email || '',
        dotCertified: Boolean(item.dotCertified),
        notes: item.notes || '',
        active: item.active !== false,
      });
    } else if (mode === 'locations') {
      setLocationForm({
        name: item.name || '',
        dzongkhag: item.dzongkhag || 'Paro',
        region: item.region || 'Western Bhutan',
        altitudeM: String(item.altitudeM ?? 2200),
        permitRequired: Boolean(item.permitRequired),
        nearestAccess: item.nearestAccess || '',
        bestSeason: item.bestSeason || '',
        highlights: item.highlights || '',
        active: item.active !== false,
      });
    } else {
      setGuideForm({
        name: item.name || '',
        dotLicenceNumber: item.dotLicenceNumber || '',
        specialty: item.specialty || 'Cultural & Heritage',
        languages: item.languages || 'English, Dzongkha',
        baseLocation: item.baseLocation || '',
        phone: item.phone || '',
        email: item.email || '',
        experienceYears: String(item.experienceYears ?? 5),
        dailyRateUsd: String(item.dailyRateUsd ?? 45),
        availabilityStatus: item.availabilityStatus || 'available',
        notes: item.notes || '',
        active: item.active !== false,
      });
    }
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSaving(true);
    try {
      let payload;
      if (mode === 'hotels') {
        payload = {
          ...hotelForm,
          totalRooms: Number(hotelForm.totalRooms),
          contractedRateUsd: Number(hotelForm.contractedRateUsd),
          rackRateNu: Number(hotelForm.rackRateNu || 0),
        };
      } else if (mode === 'locations') {
        payload = {
          ...locationForm,
          altitudeM: Number(locationForm.altitudeM),
        };
      } else {
        payload = {
          ...guideForm,
          experienceYears: Number(guideForm.experienceYears),
          dailyRateUsd: Number(guideForm.dailyRateUsd),
        };
      }
      const ok = await onSaveItem(mode, payload, editingId);
      if (ok) {
        setShowForm(false);
        setEditingId(null);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPatch = async (kind, item, patch) => {
    if (!canManage) return;
    setQuickUpdatingId(item.id);
    try {
      await onSaveItem(kind, { ...item, ...patch }, item.id);
    } finally {
      setQuickUpdatingId('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete || !canManage) return;
    setDeleting(true);
    try {
      const ok = await onDeleteItem(confirmDelete.kind, confirmDelete.id);
      if (ok) setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const hotelDzongkhags = useMemo(
    () => Array.from(new Set(hotels.map((h) => h.dzongkhag).filter(Boolean))).sort(),
    [hotels]
  );

  const filteredHotels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return hotels.filter((h) => {
      if (subFilter !== 'all' && h.category !== subFilter) return false;
      if (secondaryFilter !== 'all' && h.dzongkhag !== secondaryFilter) return false;
      if (!q) return true;
      return [h.name, h.dzongkhag, h.address, h.roomTypes, h.contactPerson, h.email, h.notes]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [hotels, searchQuery, secondaryFilter, subFilter]);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return locations.filter((l) => {
      if (subFilter !== 'all' && l.region !== subFilter) return false;
      if (secondaryFilter === 'permit' && !l.permitRequired) return false;
      if (secondaryFilter === 'standard' && l.permitRequired) return false;
      if (!q) return true;
      return [l.name, l.dzongkhag, l.region, l.highlights, l.nearestAccess]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [locations, searchQuery, secondaryFilter, subFilter]);

  const filteredGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return guides.filter((g) => {
      if (subFilter !== 'all' && g.availabilityStatus !== subFilter) return false;
      if (secondaryFilter !== 'all' && g.specialty !== secondaryFilter) return false;
      if (!q) return true;
      return [g.name, g.dotLicenceNumber, g.specialty, g.languages, g.baseLocation, g.notes]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [guides, searchQuery, secondaryFilter, subFilter]);

  const handleExportDirectoryCsv = () => {
    let headers = [];
    let rows = [];
    if (mode === 'hotels') {
      headers = [
        'Hotel Name',
        'Dzongkhag',
        'Tier',
        'Total Rooms',
        'Room Types',
        'Meal Plan',
        'Contracted USD/Night',
        'Regional Nu./Night',
        'DoT Certified',
        'Contact Person',
        'Phone',
        'Email',
        'Status',
      ];
      rows = filteredHotels.map((h) => [
        h.name,
        h.dzongkhag,
        categoryLabel(h.category),
        h.totalRooms,
        h.roomTypes,
        h.mealPlan,
        h.contractedRateUsd,
        h.rackRateNu || '',
        h.dotCertified ? 'Yes' : 'No',
        h.contactPerson || '',
        h.phone || '',
        h.email || '',
        h.active !== false ? 'Active' : 'Paused',
      ]);
    } else if (mode === 'locations') {
      headers = [
        'Valley / Location',
        'Dzongkhag',
        'Region',
        'Altitude (m)',
        'Route Permit Required',
        'Best Season',
        'Nearest Access',
        'Highlights',
      ];
      rows = filteredLocations.map((l) => [
        l.name,
        l.dzongkhag,
        l.region,
        l.altitudeM,
        l.permitRequired ? 'Yes' : 'No',
        l.bestSeason || '',
        l.nearestAccess || '',
        l.highlights || '',
      ]);
    } else {
      headers = [
        'Guide Name',
        'DoT Licence #',
        'Specialty',
        'Languages',
        'Base Valley',
        'Experience (Yrs)',
        'Daily Rate USD',
        'Availability',
        'Phone',
        'Email',
      ];
      rows = filteredGuides.map((g) => [
        g.name,
        g.dotLicenceNumber,
        g.specialty,
        g.languages,
        g.baseLocation || '',
        g.experienceYears,
        g.dailyRateUsd,
        availabilityLabel(g.availabilityStatus),
        g.phone || '',
        g.email || '',
      ]);
    }
    const csv = [headers, ...rows]
      .map((row) => row.map((c) => formatCsvCell(c)).join(','))
      .join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `yuevaan-${mode}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const activeHotelsCount = hotels.filter((h) => h.active !== false).length;
  const avgHotelUsd =
    activeHotelsCount > 0
      ? Math.round(
          hotels.filter((h) => h.active !== false).reduce((s, h) => s + Number(h.contractedRateUsd || 0), 0) /
            activeHotelsCount
        )
      : 0;
  const permitZonesCount = locations.filter((l) => l.permitRequired && l.active !== false).length;
  const availableGuidesCount = guides.filter(
    (g) => g.active !== false && g.availabilityStatus === 'available'
  ).length;

  const jumpToValleyHotels = (dzongkhag) => {
    setShowForm(false);
    setSubFilter('all');
    setSecondaryFilter(dzongkhag || 'all');
    setSearchQuery('');
    onSwitchTab('hotels');
  };

  const titleByMode = {
    hotels: 'Partner Hotels & Heritage Stays',
    locations: 'Bhutan Locations & Permit Zones',
    guides: 'Licensed Bhutanese Tour Guides',
  };

  const addButtonLabel = {
    hotels: 'Add Partner Hotel',
    locations: 'Add Bhutan Location',
    guides: 'Add Licensed Guide',
  };

  return (
    <div className={styles.viewStack}>
      <div className={styles.viewHead}>
        <div>
          <span className={styles.eyebrow}>
            {canManage ? 'ADMIN SUPPLIER & OPERATIONS DIRECTORY' : 'APPROVED PARTNER REFERENCE DIRECTORY'}
          </span>
          <h1 className={styles.pageTitle}>{titleByMode[mode] || 'Partner Inventory'}</h1>
        </div>
        <div className={styles.topActions}>
          <div className={styles.viewToggle} role="tablist" aria-label="Inventory directory sections">
            {[
              { id: 'hotels', label: `Hotels (${hotels.length})`, icon: 'bed' },
              { id: 'locations', label: `Locations (${locations.length})`, icon: 'pin' },
              { id: 'guides', label: `Guides (${guides.length})`, icon: 'compass' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                onClick={() => {
                  setShowForm(false);
                  setSubFilter('all');
                  setSecondaryFilter('all');
                  setSearchQuery('');
                  onSwitchTab(tab.id);
                }}
                className={`${styles.viewToggleBtn}${mode === tab.id ? ` ${styles.viewToggleBtnActive}` : ''}`}
              >
                <Icon name={tab.icon} size={15} />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <div className={styles.viewToggle} role="tablist" aria-label="Directory display layout">
            <button
              type="button"
              role="tab"
              aria-selected={layoutMode === 'cards'}
              onClick={() => setLayoutMode('cards')}
              className={`${styles.viewToggleBtn}${layoutMode === 'cards' ? ` ${styles.viewToggleBtnActive}` : ''}`}
            >
              <Icon name="grid" size={15} />
              <span>Cards</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={layoutMode === 'table'}
              onClick={() => setLayoutMode('table')}
              className={`${styles.viewToggleBtn}${layoutMode === 'table' ? ` ${styles.viewToggleBtnActive}` : ''}`}
            >
              <Icon name="table" size={15} />
              <span>Table</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportDirectoryCsv}
            className={`btn btn-outline ${styles.actionBtn}`}
          >
            <Icon name="download" size={15} />
            <span>Export CSV</span>
          </button>

          {canManage ? (
            <button
              type="button"
              onClick={openCreateForm}
              className={`btn btn-primary ${styles.actionBtn}`}
            >
              <Icon name="plus" size={15} />
              <span>{addButtonLabel[mode]}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className={`btn btn-outline ${styles.actionBtn}`}
          >
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      <section className={styles.kpiGridFour} aria-label="Inventory Summary Metrics">
        <div className={styles.kpiCard}>
          <div className={styles.kpiTopRow}>
            <span className={styles.kpiLabel}>Active Partner Hotels</span>
            <span className={`${styles.deltaPill} ${styles.deltaUp}`}>
              {hotels.filter((h) => h.dotCertified).length} DoT Certified
            </span>
          </div>
          <span className={styles.kpiVal}>{activeHotelsCount}</span>
          <span className={styles.kpiSub}>
            Avg contracted rate: {avgHotelUsd > 0 ? `${formatUSD(avgHotelUsd)}/night` : '—'}
          </span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Covered Dzongkhags</span>
          <span className={styles.kpiVal}>{hotelDzongkhags.length}</span>
          <span className={styles.kpiSub}>3★ Standard to 5★ Luxury &amp; Boutique</span>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTopRow}>
            <span className={styles.kpiLabel}>Mapped Valleys &amp; Zones</span>
            <span className={`${styles.deltaPill} ${styles.deltaWarn}`}>
              {permitZonesCount} Permit Req.
            </span>
          </div>
          <span className={styles.kpiVal}>{locations.filter((l) => l.active !== false).length}</span>
          <span className={styles.kpiSub}>Western, Central, Eastern &amp; Southern Bhutan</span>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTopRow}>
            <span className={styles.kpiLabel}>Available Licensed Guides</span>
            <span className={`${styles.deltaPill} ${styles.deltaUp}`}>Ready to Assign</span>
          </div>
          <span className={`${styles.kpiVal} ${styles.kpiValAccent}`}>{availableGuidesCount}</span>
          <span className={styles.kpiSub}>{guides.length} total DoT-licensed guides on roster</span>
        </div>
      </section>

      <div className={styles.filterBar}>
        {mode === 'hotels' ? (
          <div className={styles.filterGroup} role="group" aria-label="Filter hotels by tier">
            {[{ value: 'all', label: 'All Tiers' }, ...HOTEL_CATEGORIES].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSubFilter(opt.value)}
                className={`${styles.pillBtn}${subFilter === opt.value ? ` ${styles.pillBtnActive}` : ''}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        ) : null}

        {mode === 'locations' ? (
          <div className={styles.filterGroup} role="group" aria-label="Filter locations by region">
            {['all', ...BHUTAN_REGIONS].map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => setSubFilter(reg)}
                className={`${styles.pillBtn}${subFilter === reg ? ` ${styles.pillBtnActive}` : ''}`}
              >
                {reg === 'all' ? 'All Regions' : reg}
              </button>
            ))}
          </div>
        ) : null}

        {mode === 'guides' ? (
          <div className={styles.filterGroup} role="group" aria-label="Filter guides by availability">
            {[{ value: 'all', label: 'All Guides' }, ...GUIDE_AVAILABILITY].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSubFilter(opt.value)}
                className={`${styles.pillBtn}${subFilter === opt.value ? ` ${styles.pillBtnActive}` : ''}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        ) : null}

        <div className={styles.filterRight}>
          {mode === 'hotels' ? (
            <select
              aria-label="Filter hotels by Dzongkhag"
              value={secondaryFilter}
              onChange={(e) => setSecondaryFilter(e.target.value)}
              className={`rtb-select ${styles.sortSelect}`}
            >
              <option value="all">All Valleys / Dzongkhags</option>
              {BHUTAN_DZONGKHAGS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          ) : null}

          {mode === 'locations' ? (
            <select
              aria-label="Filter locations by route permit requirement"
              value={secondaryFilter}
              onChange={(e) => setSecondaryFilter(e.target.value)}
              className={`rtb-select ${styles.sortSelect}`}
            >
              <option value="all">All Permit Zones</option>
              <option value="permit">Route Permit Required</option>
              <option value="standard">Standard Entry (Paro/Thimphu)</option>
            </select>
          ) : null}

          {mode === 'guides' ? (
            <select
              aria-label="Filter guides by specialty"
              value={secondaryFilter}
              onChange={(e) => setSecondaryFilter(e.target.value)}
              className={`rtb-select ${styles.sortSelect}`}
            >
              <option value="all">All Specialties</option>
              {GUIDE_SPECIALTIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          ) : null}

          <input
            type="search"
            aria-label={`Search ${mode}`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              mode === 'hotels'
                ? 'Search hotel, valley, contact…'
                : mode === 'locations'
                  ? 'Search valley, dzongkhag, highlights…'
                  : 'Search guide, DoT licence, language…'
            }
            className={`rtb-input ${styles.searchInput}`}
          />
        </div>
      </div>

      {/* CARDS VIEW */}
      {layoutMode === 'cards' && mode === 'hotels' ? (
        filteredHotels.length === 0 ? (
          <div className={styles.panelCard}>
            <div className={styles.emptyState}>
              No partner hotels match your current search or valley filter.
            </div>
          </div>
        ) : (
          <div className={styles.directoryGrid}>
            {filteredHotels.map((h) => {
              const waHref = buildWhatsAppHref(h.phone, h.contactPerson || h.name);
              const isPaused = h.active === false;
              return (
                <div
                  key={h.id}
                  className={`${styles.directoryCard}${isPaused ? ` ${styles.directoryCardInactive}` : ''}`}
                >
                  <div className={styles.directoryCardTop}>
                    <div className={styles.directoryCardBadges}>
                      <div className={styles.tagListInline}>
                        <span className={`${styles.badge} ${styles.badgeBooking}`}>
                          {categoryLabel(h.category)}
                        </span>
                        {h.dotCertified ? (
                          <span className={`${styles.badge} ${styles.badgeForwarded}`}>
                            DoT Certified ✓
                          </span>
                        ) : null}
                      </div>
                      <span
                        className={`${styles.badge} ${
                          !isPaused ? styles.badgeStatusConfirmed : styles.badgeStatusArchived
                        }`}
                      >
                        {!isPaused ? 'Active' : 'Paused'}
                      </span>
                    </div>

                    <h2 className={styles.directoryCardTitle}>{h.name}</h2>

                    <div className={styles.directoryLocLine}>
                      <Icon name="pin" size={14} />
                      <span>
                        {h.dzongkhag}
                        {h.address ? ` · ${h.address}` : ''}
                      </span>
                    </div>

                    <div className={styles.tariffHighlightBox}>
                      <div className={styles.tariffPrimary}>
                        <span className={styles.tariffUsd}>
                          {formatUSD(h.contractedRateUsd)}
                          <small className={styles.tariffSub}> / night</small>
                        </span>
                        {h.rackRateNu > 0 ? (
                          <span className={styles.tariffSub}>
                            Regional: Nu. {Number(h.rackRateNu).toLocaleString('en-US')}/nt
                          </span>
                        ) : null}
                      </div>
                      <div className={styles.tagListInline}>
                        <span className={`${styles.badge} ${styles.badgeStatusQuoted}`}>
                          {h.mealPlan} Plan
                        </span>
                        <span className={styles.countChip}>{h.totalRooms} rms</span>
                      </div>
                    </div>

                    <div className={styles.directoryMetaList}>
                      <div className={styles.directoryMetaRow}>
                        <Icon name="bed" size={14} />
                        <span>{h.roomTypes || 'Standard & Deluxe Rooms'}</span>
                      </div>
                      <div className={styles.directoryMetaRow}>
                        <Icon name="users" size={14} />
                        <span>
                          {h.contactPerson || 'Reservations Desk'}
                          {h.phone ? ` · ${h.phone}` : ''}
                        </span>
                      </div>
                    </div>

                    {h.notes ? <p className={styles.directoryNotes}>{h.notes}</p> : null}
                  </div>

                  <div className={styles.directoryCardFoot}>
                    <div className={styles.contactQuickLinks}>
                      {waHref ? (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.contactChipLink}
                        >
                          <Icon name="whatsapp" size={13} />
                          <span>WhatsApp</span>
                        </a>
                      ) : null}
                      {h.email ? (
                        <a href={`mailto:${h.email}`} className={styles.contactChipLink}>
                          <Icon name="mail" size={13} />
                          <span>Email</span>
                        </a>
                      ) : null}
                    </div>

                    {canManage ? (
                      <div className={styles.rowActionsInline}>
                        <button
                          type="button"
                          disabled={quickUpdatingId === h.id}
                          onClick={() => handleQuickPatch('hotels', h, { active: isPaused })}
                          className={`btn btn-outline ${styles.miniActionBtn}`}
                        >
                          {isPaused ? 'Activate' : 'Pause'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(h)}
                          className={`btn btn-outline ${styles.miniActionBtn}`}
                        >
                          <Icon name="edit" size={13} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ kind: 'hotels', id: h.id, name: h.name })}
                          className={styles.dangerGhostBtn}
                          title={`Remove ${h.name}`}
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : null}

      {layoutMode === 'cards' && mode === 'locations' ? (
        filteredLocations.length === 0 ? (
          <div className={styles.panelCard}>
            <div className={styles.emptyState}>No Bhutan locations match your current filter.</div>
          </div>
        ) : (
          <div className={styles.directoryGrid}>
            {filteredLocations.map((loc) => {
              const linkedCount = hotels.filter(
                (h) => h.locationId === loc.id || h.dzongkhag === loc.dzongkhag
              ).length;
              const highAlt = Number(loc.altitudeM || 0) >= 3000;
              return (
                <div key={loc.id} className={styles.directoryCard}>
                  <div className={styles.directoryCardTop}>
                    <div className={styles.directoryCardBadges}>
                      <span className={`${styles.badge} ${styles.badgeBooking}`}>{loc.region}</span>
                      <span
                        className={`${styles.badge} ${
                          loc.permitRequired ? styles.badgePendingAdmin : styles.badgeStatusConfirmed
                        }`}
                      >
                        {loc.permitRequired ? 'Route Permit Required' : 'Standard Entry'}
                      </span>
                    </div>

                    <h2 className={styles.directoryCardTitle}>{loc.name}</h2>

                    <div className={styles.directoryLocLine}>
                      <Icon name="pin" size={14} />
                      <span>{loc.dzongkhag} Dzongkhag</span>
                    </div>

                    <div className={styles.tariffHighlightBox}>
                      <div className={styles.tariffPrimary}>
                        <span className={styles.tariffUsd}>
                          {Number(loc.altitudeM || 0).toLocaleString('en-US')} m
                        </span>
                        <span className={styles.tariffSub}>
                          {highAlt ? 'High altitude — acclimatize first' : 'Comfortable valley elevation'}
                        </span>
                      </div>
                      <span className={styles.countChip}>{loc.bestSeason || 'Year-round'}</span>
                    </div>

                    <div className={styles.directoryMetaList}>
                      {loc.nearestAccess ? (
                        <div className={styles.directoryMetaRow}>
                          <Icon name="car" size={14} />
                          <span>{loc.nearestAccess}</span>
                        </div>
                      ) : null}
                      {loc.highlights ? (
                        <div className={styles.directoryMetaRow}>
                          <Icon name="landmark" size={14} />
                          <span>{loc.highlights}</span>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className={styles.directoryCardFoot}>
                    <button
                      type="button"
                      onClick={() => jumpToValleyHotels(loc.dzongkhag)}
                      className={styles.contactChipLink}
                    >
                      <Icon name="bed" size={13} />
                      <span>{linkedCount} Partner Hotel(s) →</span>
                    </button>

                    {canManage ? (
                      <div className={styles.rowActionsInline}>
                        <button
                          type="button"
                          onClick={() => openEditForm(loc)}
                          className={`btn btn-outline ${styles.miniActionBtn}`}
                        >
                          <Icon name="edit" size={13} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({ kind: 'locations', id: loc.id, name: loc.name })
                          }
                          className={styles.dangerGhostBtn}
                          title={`Remove ${loc.name}`}
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : null}

      {layoutMode === 'cards' && mode === 'guides' ? (
        filteredGuides.length === 0 ? (
          <div className={styles.panelCard}>
            <div className={styles.emptyState}>No licensed tour guides match your current filter.</div>
          </div>
        ) : (
          <div className={styles.directoryGrid}>
            {filteredGuides.map((g) => {
              const waHref = buildWhatsAppHref(g.phone, g.name);
              const langs = String(g.languages || '')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
              return (
                <div
                  key={g.id}
                  className={`${styles.directoryCard}${g.active === false ? ` ${styles.directoryCardInactive}` : ''}`}
                >
                  <div className={styles.directoryCardTop}>
                    <div className={styles.directoryCardBadges}>
                      <span className={styles.refCode}>{g.dotLicenceNumber}</span>
                      <span className={`${styles.badge} ${availabilityBadge(g.availabilityStatus)}`}>
                        {availabilityLabel(g.availabilityStatus)}
                      </span>
                    </div>

                    <div className={styles.guideHeaderRow}>
                      <span className={styles.guideAvatar}>{getInitials(g.name)}</span>
                      <div>
                        <h2 className={styles.directoryCardTitle}>{g.name}</h2>
                        <div className={styles.directoryLocLine}>
                          <Icon name="award" size={14} />
                          <span>{g.specialty}</span>
                        </div>
                      </div>
                    </div>

                    <div className={styles.tariffHighlightBox}>
                      <div className={styles.tariffPrimary}>
                        <span className={styles.tariffUsd}>
                          {formatUSD(g.dailyRateUsd)}
                          <small className={styles.tariffSub}> / day</small>
                        </span>
                        <span className={styles.tariffSub}>
                          {g.experienceYears} yrs experience · {g.baseLocation || 'Thimphu'}
                        </span>
                      </div>
                      {canManage ? (
                        <div className={styles.availSegment} role="group" aria-label={`Set availability for ${g.name}`}>
                          {[
                            { v: 'available', l: 'Avail' },
                            { v: 'on_tour', l: 'Tour' },
                            { v: 'leave', l: 'Leave' },
                          ].map((st) => (
                            <button
                              key={st.v}
                              type="button"
                              disabled={quickUpdatingId === g.id}
                              onClick={() =>
                                handleQuickPatch('guides', g, { availabilityStatus: st.v })
                              }
                              className={`${styles.availBtn}${g.availabilityStatus === st.v ? ` ${styles.availBtnActive}` : ''}`}
                            >
                              {st.l}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className={styles.tagListInline}>
                      {langs.map((lng) => (
                        <span key={lng} className={styles.langChip}>
                          {lng}
                        </span>
                      ))}
                    </div>

                    {g.notes ? <p className={styles.directoryNotes}>{g.notes}</p> : null}
                  </div>

                  <div className={styles.directoryCardFoot}>
                    <div className={styles.contactQuickLinks}>
                      {waHref ? (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.contactChipLink}
                        >
                          <Icon name="whatsapp" size={13} />
                          <span>{g.phone}</span>
                        </a>
                      ) : g.phone ? (
                        <span className={styles.cellSub}>{g.phone}</span>
                      ) : null}
                      {g.email ? (
                        <a href={`mailto:${g.email}`} className={styles.contactChipLink}>
                          <Icon name="mail" size={13} />
                          <span>Email</span>
                        </a>
                      ) : null}
                    </div>

                    {canManage ? (
                      <div className={styles.rowActionsInline}>
                        <button
                          type="button"
                          onClick={() => openEditForm(g)}
                          className={`btn btn-outline ${styles.miniActionBtn}`}
                        >
                          <Icon name="edit" size={13} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({ kind: 'guides', id: g.id, name: g.name })
                          }
                          className={styles.dangerGhostBtn}
                          title={`Remove ${g.name}`}
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : null}

      {/* COMPACT TABLE VIEW */}
      {layoutMode === 'table' ? (
        <section className={styles.panelCard}>
          {mode === 'hotels' ? (
            filteredHotels.length === 0 ? (
              <div className={styles.emptyState}>No partner hotels match your current filter.</div>
            ) : (
              <div className={styles.tableScroll}>
                <table className={styles.dataTable}>
                  <thead>
                    <tr>
                      <th>Hotel / Property</th>
                      <th>Dzongkhag</th>
                      <th>Tier &amp; Rooms</th>
                      <th>Meal Plan</th>
                      <th>Contracted Rate</th>
                      <th>Reservations Contact</th>
                      <th>Status</th>
                      {canManage ? <th>Actions</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredHotels.map((h) => (
                      <tr key={h.id}>
                        <td>
                          <div className={styles.cellPrimary}>{h.name}</div>
                          <div className={styles.cellSub}>{h.address || h.roomTypes}</div>
                        </td>
                        <td>
                          <strong>{h.dzongkhag}</strong>
                        </td>
                        <td>
                          <div className={styles.cellPrimary}>{categoryLabel(h.category)}</div>
                          <div className={styles.cellSub}>
                            {h.totalRooms} rooms · {h.roomTypes}
                          </div>
                        </td>
                        <td>
                          <span className={`${styles.badge} ${styles.badgeBooking}`}>{h.mealPlan}</span>
                        </td>
                        <td>
                          <div className={styles.cellPrimary}>{formatUSD(h.contractedRateUsd)}/night</div>
                          {h.rackRateNu > 0 ? (
                            <div className={styles.cellSub}>
                              Nu. {Number(h.rackRateNu).toLocaleString('en-US')}
                            </div>
                          ) : null}
                        </td>
                        <td>
                          <div className={styles.cellPrimary}>{h.contactPerson || 'Reservations Desk'}</div>
                          <div className={styles.cellSub}>
                            {[h.phone, h.email].filter(Boolean).join(' · ') || '—'}
                          </div>
                        </td>
                        <td>
                          <div className={styles.tagListInline}>
                            <span
                              className={`${styles.badge} ${
                                h.active !== false ? styles.badgeStatusConfirmed : styles.badgeStatusArchived
                              }`}
                            >
                              {h.active !== false ? 'Active' : 'Paused'}
                            </span>
                            {h.dotCertified ? (
                              <span className={`${styles.badge} ${styles.badgeForwarded}`}>DoT ✓</span>
                            ) : null}
                          </div>
                        </td>
                        {canManage ? (
                          <td>
                            <div className={styles.rowActionsInline}>
                              <button
                                type="button"
                                onClick={() => openEditForm(h)}
                                className={`btn btn-outline ${styles.miniActionBtn}`}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDelete({ kind: 'hotels', id: h.id, name: h.name })
                                }
                                className={styles.dangerGhostBtn}
                                title={`Remove ${h.name}`}
                              >
                                <Icon name="trash" size={14} />
                              </button>
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : null}

          {mode === 'locations' ? (
            filteredLocations.length === 0 ? (
              <div className={styles.emptyState}>No Bhutan locations match your current filter.</div>
            ) : (
              <div className={styles.tableScroll}>
                <table className={styles.dataTable}>
                  <thead>
                    <tr>
                      <th>Valley / Location</th>
                      <th>Dzongkhag &amp; Region</th>
                      <th>Altitude</th>
                      <th>Permit Rule</th>
                      <th>Access &amp; Season</th>
                      <th>Linked Hotels</th>
                      {canManage ? <th>Actions</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLocations.map((loc) => {
                      const count = hotels.filter(
                        (h) => h.locationId === loc.id || h.dzongkhag === loc.dzongkhag
                      ).length;
                      return (
                        <tr key={loc.id}>
                          <td>
                            <div className={styles.cellPrimary}>{loc.name}</div>
                            <div className={styles.cellSub}>{loc.highlights || '—'}</div>
                          </td>
                          <td>
                            <div className={styles.cellPrimary}>{loc.dzongkhag}</div>
                            <div className={styles.cellSub}>{loc.region}</div>
                          </td>
                          <td>
                            <strong>{Number(loc.altitudeM || 0).toLocaleString('en-US')} m</strong>
                          </td>
                          <td>
                            <span
                              className={`${styles.badge} ${
                                loc.permitRequired ? styles.badgePendingAdmin : styles.badgeStatusConfirmed
                              }`}
                            >
                              {loc.permitRequired ? 'Route Permit Req.' : 'Standard Entry'}
                            </span>
                          </td>
                          <td>
                            <div className={styles.cellPrimary}>{loc.bestSeason || 'Year-round'}</div>
                            <div className={styles.cellSub}>{loc.nearestAccess || '—'}</div>
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => jumpToValleyHotels(loc.dzongkhag)}
                              className={styles.tableLinkBtn}
                            >
                              {count} hotel(s) →
                            </button>
                          </td>
                          {canManage ? (
                            <td>
                              <div className={styles.rowActionsInline}>
                                <button
                                  type="button"
                                  onClick={() => openEditForm(loc)}
                                  className={`btn btn-outline ${styles.miniActionBtn}`}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDelete({ kind: 'locations', id: loc.id, name: loc.name })
                                  }
                                  className={styles.dangerGhostBtn}
                                  title={`Remove ${loc.name}`}
                                >
                                  <Icon name="trash" size={14} />
                                </button>
                              </div>
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : null}

          {mode === 'guides' ? (
            filteredGuides.length === 0 ? (
              <div className={styles.emptyState}>No licensed tour guides match your current filter.</div>
            ) : (
              <div className={styles.tableScroll}>
                <table className={styles.dataTable}>
                  <thead>
                    <tr>
                      <th>Guide &amp; DoT Licence</th>
                      <th>Specialty &amp; Languages</th>
                      <th>Base &amp; Experience</th>
                      <th>Daily Rate</th>
                      <th>Contact</th>
                      <th>Availability</th>
                      {canManage ? <th>Actions</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGuides.map((g) => (
                      <tr key={g.id}>
                        <td>
                          <div className={styles.cellPrimary}>{g.name}</div>
                          <div className={styles.cellSub}>
                            <span className={styles.refCode}>{g.dotLicenceNumber}</span>
                          </div>
                        </td>
                        <td>
                          <div className={styles.cellPrimary}>{g.specialty}</div>
                          <div className={styles.cellSub}>{g.languages}</div>
                        </td>
                        <td>
                          <div className={styles.cellPrimary}>{g.baseLocation || 'Thimphu'}</div>
                          <div className={styles.cellSub}>{g.experienceYears} yrs guiding</div>
                        </td>
                        <td>
                          <strong>{formatUSD(g.dailyRateUsd)}/day</strong>
                        </td>
                        <td>
                          <div className={styles.cellPrimary}>{g.phone || '—'}</div>
                          {g.email ? <div className={styles.cellSub}>{g.email}</div> : null}
                        </td>
                        <td>
                          <span className={`${styles.badge} ${availabilityBadge(g.availabilityStatus)}`}>
                            {availabilityLabel(g.availabilityStatus)}
                          </span>
                        </td>
                        {canManage ? (
                          <td>
                            <div className={styles.rowActionsInline}>
                              <button
                                type="button"
                                onClick={() => openEditForm(g)}
                                className={`btn btn-outline ${styles.miniActionBtn}`}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDelete({ kind: 'guides', id: g.id, name: g.name })
                                }
                                className={styles.dangerGhostBtn}
                                title={`Remove ${g.name}`}
                              >
                                <Icon name="trash" size={14} />
                              </button>
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : null}
        </section>
      ) : null}

      {/* CLEAN MODAL DIALOG FOR ADD / EDIT */}
      {showForm && canManage ? (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="invModalTitle"
          onClick={() => setShowForm(false)}
        >
          <div className={styles.inventoryModalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.panelHead}>
              <div>
                <span className={styles.eyebrow}>
                  {editingId ? 'UPDATE DIRECTORY RECORD' : 'NEW PARTNER RECORD'}
                </span>
                <h2 id="invModalTitle" className={styles.panelTitle}>
                  {editingId ? `Edit ${titleByMode[mode]}` : addButtonLabel[mode]}
                </h2>
                <p className={styles.panelSub}>
                  {mode === 'hotels'
                    ? 'Configure contracted USD/Nu. room tariffs, meal plans, DoT certification, and direct reservations contacts.'
                    : mode === 'locations'
                      ? 'Configure Bhutan valleys, dzongkhags, acclimatization altitudes, and restricted route-permit rules.'
                      : 'Register DoT-licensed Bhutanese guides with spoken languages, specialties, daily allowance, and availability.'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                }}
                className={styles.iconBtn}
              >
                <Icon name="x" size={16} />
              </button>
            </div>

            {mode === 'hotels' ? (
              <form onSubmit={handleSubmit} className={styles.ratesForm}>
                <div className={styles.formGroupDivider}>
                  <p className={styles.formSectionEyebrow}>1. Property Identity &amp; Valley</p>
                  <div className={styles.inventoryFormGrid}>
                    <div>
                      <label htmlFor="htlName" className="rtb-field-label">
                        Hotel / Lodge Name *
                      </label>
                      <input
                        id="htlName"
                        type="text"
                        required
                        minLength={2}
                        value={hotelForm.name}
                        onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value })}
                        placeholder="e.g. Zhiwa Ling Heritage"
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="htlLocSelect" className="rtb-field-label">
                        Linked Bhutan Valley
                      </label>
                      <select
                        id="htlLocSelect"
                        value={hotelForm.locationId}
                        onChange={(e) => {
                          const loc = locations.find((l) => l.id === e.target.value);
                          setHotelForm({
                            ...hotelForm,
                            locationId: e.target.value,
                            dzongkhag: loc ? loc.dzongkhag : hotelForm.dzongkhag,
                          });
                        }}
                        className="rtb-select"
                      >
                        <option value="">Custom / Select valley…</option>
                        {locations.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name} ({l.dzongkhag})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="htlDzongkhag" className="rtb-field-label">
                        Dzongkhag (District) *
                      </label>
                      <select
                        id="htlDzongkhag"
                        value={hotelForm.dzongkhag}
                        onChange={(e) => setHotelForm({ ...hotelForm, dzongkhag: e.target.value })}
                        className="rtb-select"
                      >
                        {BHUTAN_DZONGKHAGS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className={styles.inventorySpanFull}>
                      <label htmlFor="htlAddress" className="rtb-field-label">
                        Valley Address / Landmark
                      </label>
                      <input
                        id="htlAddress"
                        type="text"
                        value={hotelForm.address}
                        onChange={(e) => setHotelForm({ ...hotelForm, address: e.target.value })}
                        placeholder="e.g. Wolakha Pine Ridge overlooking Punakha Dzong"
                        className="rtb-input"
                      />
                    </div>
                  </div>
                </div>

                <div className={styles.formGroupDivider}>
                  <p className={styles.formSectionEyebrow}>
                    2. Tier, Rooms, Meal Plan &amp; Contracted Tariffs
                  </p>
                  <div className={styles.inventoryFormGrid}>
                    <div>
                      <label htmlFor="htlCategory" className="rtb-field-label">
                        Accommodation Tier *
                      </label>
                      <select
                        id="htlCategory"
                        value={hotelForm.category}
                        onChange={(e) => setHotelForm({ ...hotelForm, category: e.target.value })}
                        className="rtb-select"
                      >
                        {HOTEL_CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="htlMealPlan" className="rtb-field-label">
                        Default Meal Plan *
                      </label>
                      <select
                        id="htlMealPlan"
                        value={hotelForm.mealPlan}
                        onChange={(e) => setHotelForm({ ...hotelForm, mealPlan: e.target.value })}
                        className="rtb-select"
                      >
                        {MEAL_PLANS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="htlRooms" className="rtb-field-label">
                        Total Rooms *
                      </label>
                      <input
                        id="htlRooms"
                        type="number"
                        min="1"
                        max="1000"
                        required
                        value={hotelForm.totalRooms}
                        onChange={(e) => setHotelForm({ ...hotelForm, totalRooms: e.target.value })}
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="htlRateUsd" className="rtb-field-label">
                        Contracted Rate (USD / night) *
                      </label>
                      <input
                        id="htlRateUsd"
                        type="number"
                        min="0"
                        max="25000"
                        required
                        value={hotelForm.contractedRateUsd}
                        onChange={(e) =>
                          setHotelForm({ ...hotelForm, contractedRateUsd: e.target.value })
                        }
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="htlRateNu" className="rtb-field-label">
                        Regional Rate (Nu. / night)
                      </label>
                      <input
                        id="htlRateNu"
                        type="number"
                        min="0"
                        max="2500000"
                        value={hotelForm.rackRateNu}
                        onChange={(e) => setHotelForm({ ...hotelForm, rackRateNu: e.target.value })}
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="htlRoomTypes" className="rtb-field-label">
                        Room Categories
                      </label>
                      <input
                        id="htlRoomTypes"
                        type="text"
                        value={hotelForm.roomTypes}
                        onChange={(e) => setHotelForm({ ...hotelForm, roomTypes: e.target.value })}
                        placeholder="Deluxe Valley View, Suite"
                        className="rtb-input"
                      />
                    </div>
                  </div>
                </div>

                <div className={styles.formGroupDivider}>
                  <p className={styles.formSectionEyebrow}>
                    3. Reservations Contact &amp; Seasonal Policy
                  </p>
                  <div className={styles.inventoryFormGrid}>
                    <div>
                      <label htmlFor="htlContact" className="rtb-field-label">
                        Reservations Contact Person
                      </label>
                      <input
                        id="htlContact"
                        type="text"
                        value={hotelForm.contactPerson}
                        onChange={(e) =>
                          setHotelForm({ ...hotelForm, contactPerson: e.target.value })
                        }
                        placeholder="e.g. Kinley Pem"
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="htlPhone" className="rtb-field-label">
                        Phone / WhatsApp
                      </label>
                      <input
                        id="htlPhone"
                        type="text"
                        value={hotelForm.phone}
                        onChange={(e) => setHotelForm({ ...hotelForm, phone: e.target.value })}
                        placeholder="+975 8 271 277"
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="htlEmail" className="rtb-field-label">
                        Reservations Email
                      </label>
                      <input
                        id="htlEmail"
                        type="email"
                        value={hotelForm.email}
                        onChange={(e) => setHotelForm({ ...hotelForm, email: e.target.value })}
                        placeholder="reservations@hotel.bt"
                        className="rtb-input"
                      />
                    </div>

                    <div className={styles.inventorySpanFull}>
                      <label htmlFor="htlNotes" className="rtb-field-label">
                        Amenities, Menchu Hot-Stone Bath &amp; Peak Tshechu Policy Notes
                      </label>
                      <textarea
                        id="htlNotes"
                        rows={2}
                        value={hotelForm.notes}
                        onChange={(e) => setHotelForm({ ...hotelForm, notes: e.target.value })}
                        placeholder="Key amenities, heating, dietary strengths, peak festival supplement rules…"
                        className="rtb-textarea"
                      />
                    </div>
                  </div>

                  <div className={styles.inventoryChecksRow}>
                    <label htmlFor="htlDotCert" className={styles.checklistItem}>
                      <input
                        id="htlDotCert"
                        type="checkbox"
                        checked={hotelForm.dotCertified}
                        onChange={(e) =>
                          setHotelForm({ ...hotelForm, dotCertified: e.target.checked })
                        }
                      />
                      <span>DoT / TCB Certified Tourist Accommodation</span>
                    </label>
                    <label htmlFor="htlActive" className={styles.checklistItem}>
                      <input
                        id="htlActive"
                        type="checkbox"
                        checked={hotelForm.active}
                        onChange={(e) => setHotelForm({ ...hotelForm, active: e.target.checked })}
                      />
                      <span>Active for Client Bookings</span>
                    </label>
                  </div>
                </div>

                <div className={styles.inventoryActionsRow}>
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className={`btn btn-outline ${styles.actionBtn}`}
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className={`btn btn-primary ${styles.actionBtn}`}>
                    {saving ? 'Saving…' : editingId ? 'Save Hotel Updates' : 'Add Partner Hotel'}
                  </button>
                </div>
              </form>
            ) : null}

            {mode === 'locations' ? (
              <form onSubmit={handleSubmit} className={styles.ratesForm}>
                <div className={styles.formGroupDivider}>
                  <p className={styles.formSectionEyebrow}>1. Valley Geography &amp; Elevation</p>
                  <div className={styles.inventoryFormGrid}>
                    <div>
                      <label htmlFor="locName" className="rtb-field-label">
                        Location / Valley Name *
                      </label>
                      <input
                        id="locName"
                        type="text"
                        required
                        minLength={2}
                        value={locationForm.name}
                        onChange={(e) => setLocationForm({ ...locationForm, name: e.target.value })}
                        placeholder="e.g. Haa Valley"
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="locDzongkhag" className="rtb-field-label">
                        Dzongkhag (District) *
                      </label>
                      <select
                        id="locDzongkhag"
                        value={locationForm.dzongkhag}
                        onChange={(e) =>
                          setLocationForm({ ...locationForm, dzongkhag: e.target.value })
                        }
                        className="rtb-select"
                      >
                        {BHUTAN_DZONGKHAGS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="locRegion" className="rtb-field-label">
                        Bhutan Region *
                      </label>
                      <select
                        id="locRegion"
                        value={locationForm.region}
                        onChange={(e) =>
                          setLocationForm({ ...locationForm, region: e.target.value })
                        }
                        className="rtb-select"
                      >
                        {BHUTAN_REGIONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="locAlt" className="rtb-field-label">
                        Valley Altitude (meters) *
                      </label>
                      <input
                        id="locAlt"
                        type="number"
                        min="50"
                        max="7600"
                        required
                        value={locationForm.altitudeM}
                        onChange={(e) =>
                          setLocationForm({ ...locationForm, altitudeM: e.target.value })
                        }
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="locSeason" className="rtb-field-label">
                        Best Travel Season
                      </label>
                      <input
                        id="locSeason"
                        type="text"
                        value={locationForm.bestSeason}
                        onChange={(e) =>
                          setLocationForm({ ...locationForm, bestSeason: e.target.value })
                        }
                        placeholder="Mar–May & Sep–Nov"
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="locAccess" className="rtb-field-label">
                        Airport / Road Transfer Time
                      </label>
                      <input
                        id="locAccess"
                        type="text"
                        value={locationForm.nearestAccess}
                        onChange={(e) =>
                          setLocationForm({ ...locationForm, nearestAccess: e.target.value })
                        }
                        placeholder="e.g. 2.5h drive from Paro via Chele La (3,988m)"
                        className="rtb-input"
                      />
                    </div>

                    <div className={styles.inventorySpanFull}>
                      <label htmlFor="locHighlights" className="rtb-field-label">
                        Key Dzongs, Monasteries &amp; Experience Highlights
                      </label>
                      <textarea
                        id="locHighlights"
                        rows={2}
                        value={locationForm.highlights}
                        onChange={(e) =>
                          setLocationForm({ ...locationForm, highlights: e.target.value })
                        }
                        placeholder="Lhakhang Karpo, Lhakhang Nagpo, Haa Summer Festival, alpine homestays…"
                        className="rtb-textarea"
                      />
                    </div>
                  </div>

                  <div className={styles.inventoryChecksRow}>
                    <label htmlFor="locPermit" className={styles.checklistItem}>
                      <input
                        id="locPermit"
                        type="checkbox"
                        checked={locationForm.permitRequired}
                        onChange={(e) =>
                          setLocationForm({ ...locationForm, permitRequired: e.target.checked })
                        }
                      />
                      <span>Requires Restricted-Area / Route Permit beyond Paro &amp; Thimphu</span>
                    </label>
                    <label htmlFor="locActive" className={styles.checklistItem}>
                      <input
                        id="locActive"
                        type="checkbox"
                        checked={locationForm.active}
                        onChange={(e) =>
                          setLocationForm({ ...locationForm, active: e.target.checked })
                        }
                      />
                      <span>Active Destination</span>
                    </label>
                  </div>
                </div>

                <div className={styles.inventoryActionsRow}>
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className={`btn btn-outline ${styles.actionBtn}`}
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className={`btn btn-primary ${styles.actionBtn}`}>
                    {saving ? 'Saving…' : editingId ? 'Save Location Updates' : 'Add Bhutan Location'}
                  </button>
                </div>
              </form>
            ) : null}

            {mode === 'guides' ? (
              <form onSubmit={handleSubmit} className={styles.ratesForm}>
                <div className={styles.formGroupDivider}>
                  <p className={styles.formSectionEyebrow}>1. Guide Credentials &amp; Languages</p>
                  <div className={styles.inventoryFormGrid}>
                    <div>
                      <label htmlFor="gdeName" className="rtb-field-label">
                        Guide Full Name *
                      </label>
                      <input
                        id="gdeName"
                        type="text"
                        required
                        minLength={2}
                        value={guideForm.name}
                        onChange={(e) => setGuideForm({ ...guideForm, name: e.target.value })}
                        placeholder="e.g. Sangay Dorji"
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="gdeLic" className="rtb-field-label">
                        DoT Guide Licence Number *
                      </label>
                      <input
                        id="gdeLic"
                        type="text"
                        required
                        minLength={3}
                        value={guideForm.dotLicenceNumber}
                        onChange={(e) =>
                          setGuideForm({ ...guideForm, dotLicenceNumber: e.target.value })
                        }
                        placeholder="e.g. DoT-G-2021-0614"
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="gdeSpec" className="rtb-field-label">
                        Primary Specialty *
                      </label>
                      <select
                        id="gdeSpec"
                        value={guideForm.specialty}
                        onChange={(e) => setGuideForm({ ...guideForm, specialty: e.target.value })}
                        className="rtb-select"
                      >
                        {GUIDE_SPECIALTIES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="gdeLang" className="rtb-field-label">
                        Spoken Languages (comma-separated) *
                      </label>
                      <input
                        id="gdeLang"
                        type="text"
                        required
                        value={guideForm.languages}
                        onChange={(e) => setGuideForm({ ...guideForm, languages: e.target.value })}
                        placeholder="English, Dzongkha, French"
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="gdeBase" className="rtb-field-label">
                        Base Valley
                      </label>
                      <input
                        id="gdeBase"
                        type="text"
                        value={guideForm.baseLocation}
                        onChange={(e) =>
                          setGuideForm({ ...guideForm, baseLocation: e.target.value })
                        }
                        placeholder="Thimphu / Paro"
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="gdeAvail" className="rtb-field-label">
                        Current Availability *
                      </label>
                      <select
                        id="gdeAvail"
                        value={guideForm.availabilityStatus}
                        onChange={(e) =>
                          setGuideForm({ ...guideForm, availabilityStatus: e.target.value })
                        }
                        className="rtb-select"
                      >
                        {GUIDE_AVAILABILITY.map((a) => (
                          <option key={a.value} value={a.value}>
                            {a.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className={styles.formGroupDivider}>
                  <p className={styles.formSectionEyebrow}>2. Experience, Daily Fee &amp; Contact</p>
                  <div className={styles.inventoryFormGrid}>
                    <div>
                      <label htmlFor="gdeExp" className="rtb-field-label">
                        Guiding Experience (Years)
                      </label>
                      <input
                        id="gdeExp"
                        type="number"
                        min="0"
                        max="60"
                        value={guideForm.experienceYears}
                        onChange={(e) =>
                          setGuideForm({ ...guideForm, experienceYears: e.target.value })
                        }
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="gdeRate" className="rtb-field-label">
                        Daily Guide Fee (USD / day)
                      </label>
                      <input
                        id="gdeRate"
                        type="number"
                        min="0"
                        max="2000"
                        value={guideForm.dailyRateUsd}
                        onChange={(e) =>
                          setGuideForm({ ...guideForm, dailyRateUsd: e.target.value })
                        }
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="gdePhone" className="rtb-field-label">
                        Phone / WhatsApp
                      </label>
                      <input
                        id="gdePhone"
                        type="text"
                        value={guideForm.phone}
                        onChange={(e) => setGuideForm({ ...guideForm, phone: e.target.value })}
                        placeholder="+975 17 612 340"
                        className="rtb-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="gdeEmail" className="rtb-field-label">
                        Email (optional)
                      </label>
                      <input
                        id="gdeEmail"
                        type="email"
                        value={guideForm.email}
                        onChange={(e) => setGuideForm({ ...guideForm, email: e.target.value })}
                        placeholder="guide@yuevaantravels.bt"
                        className="rtb-input"
                      />
                    </div>

                    <div className={styles.inventorySpanTwo}>
                      <label htmlFor="gdeNotes" className="rtb-field-label">
                        Certifications &amp; Route Notes
                      </label>
                      <input
                        id="gdeNotes"
                        type="text"
                        value={guideForm.notes}
                        onChange={(e) => setGuideForm({ ...guideForm, notes: e.target.value })}
                        placeholder="Wilderness First Aid, high-altitude treks, VIP family feedback…"
                        className="rtb-input"
                      />
                    </div>
                  </div>

                  <div className={styles.inventoryChecksRow}>
                    <label htmlFor="gdeActive" className={styles.checklistItem}>
                      <input
                        id="gdeActive"
                        type="checkbox"
                        checked={guideForm.active}
                        onChange={(e) => setGuideForm({ ...guideForm, active: e.target.checked })}
                      />
                      <span>Active on Agency Roster</span>
                    </label>
                  </div>
                </div>

                <div className={styles.inventoryActionsRow}>
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className={`btn btn-outline ${styles.actionBtn}`}
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className={`btn btn-primary ${styles.actionBtn}`}>
                    {saving ? 'Saving…' : editingId ? 'Save Guide Updates' : 'Add Licensed Guide'}
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}

      {confirmDelete ? (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-labelledby="invDeleteTitle">
          <div className={styles.modalCard}>
            <h2 id="invDeleteTitle" className={styles.modalTitle}>
              Remove &ldquo;{confirmDelete.name}&rdquo;?
            </h2>
            <p className={styles.modalText}>
              This removes the entry from your active {confirmDelete.kind} directory and records the deletion in the Staff Audit Log.
            </p>
            <div className={styles.modalActions}>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className={`btn btn-outline ${styles.actionBtn}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className={styles.dangerSolidBtn}
              >
                {deleting ? 'Removing…' : 'Remove Record'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
