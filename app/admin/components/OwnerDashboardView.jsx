'use client';

import { useMemo, useState } from 'react';
import Icon from '@/components/icons';
import { formatDisplayDate, formatUSD } from '@/lib/format';
import {
  FunnelBarChart,
  HealthGaugesCard,
  MonthlyDeparturesChart,
  NationalityDonutChart,
  TopToursChart,
  VolumeLineChart,
} from './PortalCharts';
import styles from '../Admin.module.css';

function formatHours(hrs) {
  if (hrs === null || hrs === undefined || !Number.isFinite(hrs)) return '—';
  if (hrs < 1) return `${Math.max(1, Math.round(hrs * 60))}m`;
  return `${hrs.toFixed(1)}h`;
}

export default function OwnerDashboardView({
  analyticsData,
  inquiries = [],
  staffDirectory = [],
  inventory = null,
  rangeDays,
  onRangeChange,
  siteConfig,
  dbEngine,
  onForwardBooking,
  onSelectBooking,
  onNavigate,
  onRefresh,
  loading,
}) {
  const [selectedAssigneeByRef, setSelectedAssigneeByRef] = useState({});
  const [forwardingRef, setForwardingRef] = useState('');

  const pendingAdminQueue = useMemo(
    () =>
      (inquiries || [])
        .filter((i) => i.triage?.stage !== 'forwarded' && i.status !== 'archived')
        .sort((a, b) => String(b.receivedAt || '').localeCompare(String(a.receivedAt || ''))),
    [inquiries]
  );

  const reservationStaff = useMemo(
    () => (staffDirectory || []).filter((s) => s.role === 'reservation' || s.role === 'manager'),
    [staffDirectory]
  );

  const handleQuickForward = async (ref) => {
    if (!onForwardBooking) return;
    setForwardingRef(ref);
    try {
      const assignedUserId = selectedAssigneeByRef[ref] || '';
      await onForwardBooking(ref, { assignedUserId });
    } finally {
      setForwardingRef('');
    }
  };
  const analytics = analyticsData?.analytics || null;
  const team = analyticsData?.teamPerformance || { unassignedCount: 0, members: [] };
  const finance = analyticsData?.financeSummary || {
    confirmedValueUsd: 0,
    totalDepositsUsd: 0,
    totalBalanceDueUsd: 0,
    intlSdfPayableUsd: 0,
    indianSdfPayableNu: 0,
    visaPayableUsd: 0,
  };

  if (!analytics) {
    return (
      <div className={styles.viewStack}>
        <div className={styles.panelCard}>
          <div className={styles.emptyState}>Loading executive analytics…</div>
        </div>
      </div>
    );
  }

  const { kpis } = analytics;
  const deltaSign = kpis.periodDeltaPct > 0 ? '+' : '';
  const slaHours = siteConfig?.slaHours || 24;

  return (
    <div className={styles.viewStack}>
      <div className={styles.viewHead}>
        <div>
          <span className={styles.eyebrow}>ADMIN TRIAGE, INVENTORY &amp; GOVERNANCE</span>
          <h1 className={styles.pageTitle}>Admin &amp; Executive Dashboard</h1>
        </div>
        <div className={styles.topActions}>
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

      <section className={styles.rateStrip} aria-label="Active statutory configuration and storage">
        <div className={styles.rateStripItem}>
          <span className={styles.rateStripLabel}>Database</span>
          <span
            className={`${styles.enginePill} ${
              dbEngine === 'postgres' ? styles.enginePillPg : styles.enginePillLocal
            }`}
          >
            {dbEngine === 'postgres' ? '● PostgreSQL Connected' : '○ Local .data/ Fallback'}
          </span>
        </div>
        <div className={styles.rateStripItem}>
          <span className={styles.rateStripLabel}>Intl. SDF</span>
          <strong>US${siteConfig?.fees?.sdf?.internationalUsdPerNight ?? 100}/night</strong>
        </div>
        <div className={styles.rateStripItem}>
          <span className={styles.rateStripLabel}>India SDF</span>
          <strong>Nu. {(siteConfig?.fees?.sdf?.indianNuPerNight ?? 1200).toLocaleString('en-US')}/night</strong>
        </div>
        <div className={styles.rateStripItem}>
          <span className={styles.rateStripLabel}>Visa &amp; GST</span>
          <strong>
            US${siteConfig?.fees?.visaUsd ?? 40} · {siteConfig?.fees?.gstPct ?? 5}% GST
          </strong>
        </div>
        <div className={styles.rateStripItem}>
          <span className={styles.rateStripLabel}>DoT Licence</span>
          <strong>{siteConfig?.licence?.number || '—'}</strong>
        </div>
      </section>

      <section className={styles.kpiGridFive} aria-label="Executive Key Performance Indicators">
        <div className={styles.kpiCard}>
          <div className={styles.kpiTopRow}>
            <span className={styles.kpiLabel}>Total Requests</span>
            <span
              className={`${styles.deltaPill} ${
                kpis.periodDeltaPct >= 0 ? styles.deltaUp : styles.deltaDown
              }`}
            >
              {deltaSign}
              {kpis.periodDeltaPct}% ({rangeDays}d)
            </span>
          </div>
          <span className={styles.kpiVal}>{kpis.total}</span>
          <span className={styles.kpiSub}>
            {kpis.bookingsCount} bookings · {kpis.inquiriesCount} inquiries
          </span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Confirmed Revenue</span>
          <span className={`${styles.kpiVal} ${styles.kpiValAccent}`}>
            {formatUSD(finance.confirmedValueUsd)}
          </span>
          <span className={styles.kpiSub}>
            Deposits {formatUSD(finance.totalDepositsUsd)} · Due {formatUSD(finance.totalBalanceDueUsd)}
          </span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Conversion Rate</span>
          <span className={styles.kpiVal}>{kpis.conversionRate}%</span>
          <span className={styles.kpiSub}>{kpis.confirmedCount} confirmed departures</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Active Pipeline &amp; SDF</span>
          <span className={styles.kpiVal}>{formatUSD(kpis.pipelineUsd)}</span>
          <span className={styles.kpiSub}>
            Intl SDF {formatUSD(finance.intlSdfPayableUsd)}
            {finance.indianSdfPayableNu > 0
              ? ` · Nu. ${finance.indianSdfPayableNu.toLocaleString('en-US')}`
              : ''}
          </span>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTopRow}>
            <span className={styles.kpiLabel}>Median First Reply</span>
            <span
              className={`${styles.deltaPill} ${
                kpis.slaOverdueCount > 0 ? styles.deltaCrit : styles.deltaUp
              }`}
            >
              {analytics.health.slaCompliancePct}% SLA
            </span>
          </div>
          <span className={styles.kpiVal}>{formatHours(kpis.medianResponseHours)}</span>
          <span className={styles.kpiSub}>
            Target: under {slaHours}h · {kpis.awaitingReply} awaiting reply
          </span>
        </div>
      </section>

      <section className={styles.panelCard} aria-label="Incoming Client Bookings Awaiting Admin Review">
        <div className={styles.panelHead}>
          <div>
            <h2 className={styles.panelTitle}>
              Incoming Client Bookings — Admin Review Queue ({pendingAdminQueue.length})
            </h2>
            <p className={styles.panelSub}>
              New website bookings arrive here first. Inspect guest details, then assign a Reservations officer or forward to the Reservations queue.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className={`btn btn-outline ${styles.miniActionBtn}`}
          >
            Open Full Workspace →
          </button>
        </div>

        <div className={styles.triageFlowBanner} aria-label="Booking Triage Workflow">
          <div className={`${styles.triageFlowStep} ${styles.triageFlowStepActive}`}>
            <span className={styles.triageFlowNum}>1</span>
            <div className={styles.triageFlowCopy}>
              <strong>Client Submits Request</strong>
              <span>Arrives in Admin Triage ({pendingAdminQueue.length} waiting)</span>
            </div>
          </div>
          <span className={styles.triageFlowArrow} aria-hidden="true">→</span>
          <div className={styles.triageFlowStep}>
            <span className={styles.triageFlowNum}>2</span>
            <div className={styles.triageFlowCopy}>
              <strong>Admin Reviews &amp; Routes</strong>
              <span>Attach hotels/guide &amp; assign or forward</span>
            </div>
          </div>
          <span className={styles.triageFlowArrow} aria-hidden="true">→</span>
          <div className={styles.triageFlowStep}>
            <span className={styles.triageFlowNum}>3</span>
            <div className={styles.triageFlowCopy}>
              <strong>Reservations Executes</strong>
              <span>Books hotels, permits, SDF &amp; confirms</span>
            </div>
          </div>
        </div>

        {pendingAdminQueue.length === 0 ? (
          <div className={styles.cleanState}>
            <Icon name="shieldCheck" size={18} />
            <span>
              All incoming client bookings have been reviewed and forwarded to Reservations.
            </span>
          </div>
        ) : (
          <div className={styles.queueList}>
            {pendingAdminQueue.slice(0, 8).map((item) => {
              const chosenAssignee = selectedAssigneeByRef[item.reference] || '';
              return (
                <div key={item.reference} className={styles.queueRowCard}>
                  <div className={styles.queueRowInfo}>
                    <div className={styles.badges}>
                      <span className={styles.refCode}>{item.reference}</span>
                      <span className={`${styles.badge} ${styles.badgeBooking}`}>{item.type}</span>
                      <span className={`${styles.badge} ${styles.badgePendingAdmin}`}>
                        Pending Admin Review
                      </span>
                      {item.type === 'booking' && Number.isFinite(item.estimatedAdultTotalUSD) ? (
                        <span className={styles.rowPrice}>{formatUSD(item.estimatedAdultTotalUSD)}</span>
                      ) : null}
                    </div>
                    <strong className={styles.queueGuestName}>
                      {item.fullName} — {item.type === 'booking' ? item.tourTitle : 'General Travel Inquiry'}
                    </strong>
                    <span className={styles.cellSub}>
                      {item.startDate ? `Arrival ${formatDisplayDate(item.startDate)}` : item.dates || 'Flexible dates'}
                      {item.nationality ? ` · ${item.nationality}` : ''}
                      {item.email ? ` · ${item.email}` : ''}
                    </span>
                    {Array.isArray(item.preferredHotels) && item.preferredHotels.length > 0 ? (
                      <span className={styles.cellSub}>
                        Guest Preferred Stays:{' '}
                        <strong>
                          {item.preferredHotels.map((h) => `${h.name} (${h.dzongkhag})`).join(', ')}
                        </strong>
                      </span>
                    ) : null}
                  </div>
                  <div className={styles.queueRowActions}>
                    <select
                      aria-label={`Select Reservations staff for ${item.reference}`}
                      value={chosenAssignee}
                      onChange={(e) =>
                        setSelectedAssigneeByRef((prev) => ({
                          ...prev,
                          [item.reference]: e.target.value,
                        }))
                      }
                      className={`rtb-select ${styles.inlineAssignSelect}`}
                    >
                      <option value="">Forward to Shared Queue</option>
                      {reservationStaff.map((s) => (
                        <option key={s.id} value={s.id}>
                          Assign: {s.name} ({s.roleLabel})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={forwardingRef === item.reference}
                      onClick={() => handleQuickForward(item.reference)}
                      className={`btn btn-primary ${styles.miniActionBtn}`}
                    >
                      {forwardingRef === item.reference
                        ? 'Forwarding…'
                        : chosenAssignee
                          ? 'Assign & Forward →'
                          : 'Forward to Queue →'}
                    </button>
                    {onSelectBooking ? (
                      <button
                        type="button"
                        onClick={() => onSelectBooking(item.reference)}
                        className={`btn btn-outline ${styles.miniActionBtn}`}
                      >
                        Inspect &amp; Hotels
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className={styles.chartsGrid} aria-label="Executive Analytics Charts">
        <VolumeLineChart
          series={analytics.volumeSeries}
          rangeDays={rangeDays}
          onRangeChange={onRangeChange}
        />
        <FunnelBarChart stages={analytics.funnelStages} />
        <MonthlyDeparturesChart months={analytics.monthlyDepartures} />
        <TopToursChart tours={analytics.topTours} />
        <NationalityDonutChart mix={analytics.nationalityMix} />
        <HealthGaugesCard health={analytics.health} />
      </section>

      <section className={styles.actionWidgetsGrid} aria-label="Team Performance and Governance">
        <div className={styles.panelCard}>
          <div className={styles.panelHead}>
            <div>
              <h2 className={styles.panelTitle}>Team Performance</h2>
              <p className={styles.panelSub}>
                Aggregated workload &amp; conversion across Reservations and Desk Management (no individual guest inbox)
              </p>
            </div>
            <span className={styles.countChip}>
              {team.unassignedCount} unassigned
            </span>
          </div>

          {team.members.length === 0 ? (
            <div className={styles.cleanState}>
              <Icon name="users" size={18} />
              <span>
                No Reservations or Desk Manager accounts yet. Add staff under Users &amp; Roles to track individual workload.
              </span>
            </div>
          ) : (
            <div className={styles.tableScroll}>
              <table className={styles.compactTable}>
                <thead>
                  <tr>
                    <th>Staff Member</th>
                    <th>Role</th>
                    <th>Active</th>
                    <th>Quoted</th>
                    <th>Confirmed</th>
                    <th>Avg Reply</th>
                    <th>Visa Ready</th>
                  </tr>
                </thead>
                <tbody>
                  {team.members.map((m) => (
                    <tr key={m.id}>
                      <td className={styles.cellPrimary}>{m.name}</td>
                      <td>{m.roleLabel}</td>
                      <td>{m.assigned}</td>
                      <td>{m.quoted}</td>
                      <td>
                        <span className={`${styles.badge} ${styles.badgeStatusConfirmed}`}>
                          {m.confirmed}
                        </span>
                      </td>
                      <td>{formatHours(m.avgResponseHours)}</td>
                      <td>{m.avgChecklistPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className={styles.panelCard}>
          <div className={styles.panelHead}>
            <div>
              <h2 className={styles.panelTitle}>Partner Inventory &amp; Governance</h2>
              <p className={styles.panelSub}>
                Manage Bhutan partner hotels, valleys &amp; route permits, licensed guides, statutory rates, and staff roles.
              </p>
            </div>
          </div>

          <div className={styles.govActionList}>
            <button
              type="button"
              onClick={() => onNavigate('hotels')}
              className={styles.govActionCard}
            >
              <Icon name="bed" size={18} />
              <div>
                <strong>
                  Partner Hotels &amp; Stays ({inventory?.hotels?.length ?? 0})
                </strong>
                <span>Add DoT-certified 3★–5★ hotels, heritage lodges, contracted USD/Nu. rates, meal plans &amp; contacts.</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('locations')}
              className={styles.govActionCard}
            >
              <Icon name="pin" size={18} />
              <div>
                <strong>
                  Bhutan Locations &amp; Permit Zones ({inventory?.locations?.length ?? 0})
                </strong>
                <span>Configure dzongkhags, valley altitudes, restricted-area route permits, and seasonal highlights.</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('guides')}
              className={styles.govActionCard}
            >
              <Icon name="compass" size={18} />
              <div>
                <strong>
                  Licensed Bhutanese Tour Guides ({inventory?.guides?.length ?? 0})
                </strong>
                <span>Manage DoT guide licence numbers, cultural/trekking/birding specialties, languages &amp; daily fees.</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className={styles.govActionCard}
            >
              <Icon name="settings" size={18} />
              <div>
                <strong>Bhutan Statutory Rates &amp; Agency Settings</strong>
                <span>Edit SDF (USD / Nu.), child discounts, visa fee, GST, DoT licence, WhatsApp &amp; office hours live.</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('users')}
              className={styles.govActionCard}
            >
              <Icon name="users" size={18} />
              <div>
                <strong>Staff Directory, Roles &amp; Sessions</strong>
                <span>Create Reservations, Desk Manager, and Finance accounts or revoke active sessions.</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className={styles.govActionCard}
            >
              <Icon name="clipboardList" size={18} />
              <div>
                <strong>Immutable Staff Audit Log</strong>
                <span>Review rate edits, deposit verifications, manager confirmation overrides, and role changes.</span>
              </div>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
