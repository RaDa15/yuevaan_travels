'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Breadcrumb from '@/components/layout/Breadcrumb';
import Icon from '@/components/icons';
import Stepper from './Stepper';
import FormConfirmation from './FormConfirmation';
import { addNightsUTC, formatDisplayDate, getBookingDateBounds } from '@/lib/format';
import { submitEnquiry } from '@/lib/api';
import { validateCustomTourInput } from '@/lib/validation';
import {
  BHUTAN_DZONGKHAGS,
  getDefaultGuides,
  getDefaultHotels,
  getDefaultLocations,
  GUIDE_SPECIALTIES,
  HOTEL_CATEGORIES,
  MEAL_PLANS,
  sanitizePublicGuide,
  sanitizePublicHotel,
  sanitizePublicLocation,
} from '@/lib/inventory-schema';
import { getPhoneCodeForNationality, site } from '@/data/site';
import styles from './CustomTour.module.css';

const SEED_LOCATIONS = getDefaultLocations().filter((l) => l.active !== false).map(sanitizePublicLocation);
const SEED_HOTELS = getDefaultHotels().filter((h) => h.active !== false).map(sanitizePublicHotel);
const SEED_GUIDES = getDefaultGuides().filter((g) => g.active !== false).map(sanitizePublicGuide);

function makeStopId() {
  return `stop_${Math.random().toString(36).slice(2, 9)}`;
}

function getTierLabel(val) {
  return HOTEL_CATEGORIES.find((c) => c.value === val)?.label || val;
}

function getMealShort(val) {
  if (val === 'AP') return 'Full Board (B/L/D)';
  if (val === 'MAP') return 'Half Board (B/D)';
  if (val === 'CP') return 'Bed & Breakfast';
  return MEAL_PLANS.find((m) => m.value === val)?.label || val;
}

export default function CustomTourBuilder() {
  const [locations, setLocations] = useState(SEED_LOCATIONS);
  const [hotels, setHotels] = useState(SEED_HOTELS);
  const [guides, setGuides] = useState(SEED_GUIDES);

  const [dateBounds] = useState(() => getBookingDateBounds());
  const [startDate, setStartDate] = useState(() => getBookingDateBounds().defaultStart);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [youngChildren, setYoungChildren] = useState(0);

  const [stops, setStops] = useState(() => {
    const paro = SEED_LOCATIONS.find((l) => l.dzongkhag === 'Paro');
    const thimphu = SEED_LOCATIONS.find((l) => l.dzongkhag === 'Thimphu');
    return [
      {
        uid: 'init_paro',
        locationId: paro?.id || 'loc_paro',
        name: paro?.name || 'Paro Valley',
        dzongkhag: paro?.dzongkhag || 'Paro',
        nights: 2,
        hotelIds: [],
      },
      {
        uid: 'init_thimphu',
        locationId: thimphu?.id || 'loc_thimphu',
        name: thimphu?.name || 'Thimphu Capital Valley',
        dzongkhag: thimphu?.dzongkhag || 'Thimphu',
        nights: 1,
        hotelIds: [],
      },
    ];
  });

  const [otherDzongkhag, setOtherDzongkhag] = useState('');
  const [guideStyle, setGuideStyle] = useState('');
  const [preferredGuideId, setPreferredGuideId] = useState('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [nationality, setNationality] = useState('');
  const [phoneCode, setPhoneCode] = useState('+975');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [website, setWebsite] = useState('');

  const [errors, setErrors] = useState({});
  const [submitState, setSubmitState] = useState('editing');
  const [reference, setReference] = useState('');
  const formRef = useRef(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/public/custom-tour-options');
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data?.ok) return;
        if (Array.isArray(data.locations) && data.locations.length > 0) setLocations(data.locations);
        if (Array.isArray(data.hotels) && data.hotels.length > 0) setHotels(data.hotels);
        if (Array.isArray(data.guides) && data.guides.length > 0) setGuides(data.guides);
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, []);

  const findLocationInfo = (stop) =>
    locations.find((l) => l.id === stop.locationId) ||
    locations.find((l) => l.dzongkhag === stop.dzongkhag) ||
    null;

  const addStopFromLocation = (loc) => {
    setStops((prev) => [
      ...prev,
      {
        uid: makeStopId(),
        locationId: loc.id,
        name: loc.name,
        dzongkhag: loc.dzongkhag,
        nights: 1,
        hotelIds: [],
      },
    ]);
    setErrors((prev) => ({ ...prev, stops: undefined }));
  };

  const addStopByDzongkhag = (dz) => {
    if (!dz) return;
    const match = locations.find((l) => l.dzongkhag === dz);
    if (match) {
      addStopFromLocation(match);
    } else {
      setStops((prev) => [
        ...prev,
        {
          uid: makeStopId(),
          locationId: '',
          name: `${dz} Valley`,
          dzongkhag: dz,
          nights: 1,
          hotelIds: [],
        },
      ]);
      setErrors((prev) => ({ ...prev, stops: undefined }));
    }
    setOtherDzongkhag('');
  };

  const updateStopNights = (uid, delta) => {
    setStops((prev) =>
      prev.map((s) =>
        s.uid === uid
          ? { ...s, nights: Math.max(1, Math.min(14, s.nights + delta)) }
          : s
      )
    );
  };

  const moveStop = (idx, dir) => {
    setStops((prev) => {
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const removeStop = (uid) => {
    setStops((prev) => prev.filter((s) => s.uid !== uid));
  };

  const toggleStopHotel = (uid, hotelId) => {
    setStops((prev) =>
      prev.map((s) => {
        if (s.uid !== uid) return s;
        const exists = s.hotelIds.includes(hotelId);
        return {
          ...s,
          hotelIds: exists ? s.hotelIds.filter((id) => id !== hotelId) : [...s.hotelIds, hotelId],
        };
      })
    );
  };

  const handleNationalityChange = (nextNat) => {
    setNationality(nextNat);
    setErrors((prev) => ({ ...prev, nationality: undefined }));
    const autoCode = getPhoneCodeForNationality(nextNat);
    if (autoCode) setPhoneCode(autoCode);
  };

  // Compute day-by-day schedule purely from startDate and stop nights
  const scheduledStops = stops.reduce((acc, s) => {
    const prev = acc.length > 0 ? acc[acc.length - 1] : null;
    const checkIn = prev ? prev.checkOut : startDate;
    const checkOut = addNightsUTC(checkIn, s.nights);
    const startDay = prev ? prev.endDay : 1;
    const endDay = startDay + s.nights;
    const locInfo = findLocationInfo(s);
    const hotelsInStop = hotels.filter((h) => h.dzongkhag === s.dzongkhag);
    const chosenHotelObjs = hotelsInStop.filter((h) => s.hotelIds.includes(h.id));
    acc.push({
      ...s,
      checkIn,
      checkOut,
      startDay,
      endDay,
      locInfo,
      hotelsInStop,
      chosenHotelObjs,
    });
    return acc;
  }, []);

  const totalNights = stops.reduce((sum, s) => sum + s.nights, 0);
  const totalDays = totalNights + 1;
  const endDate = totalNights > 0 ? addNightsUTC(startDate, totalNights) : startDate;

  const selectedGuide = guides.find((g) => g.id === preferredGuideId) || null;
  const filteredGuides = guideStyle
    ? guides.filter((g) => g.specialty === guideStyle)
    : guides;

  const partyParts = [`${adults} adult${adults > 1 ? 's' : ''}`];
  if (children > 0) partyParts.push(`${children} child${children > 1 ? 'ren' : ''}`);
  if (youngChildren > 0) partyParts.push(`${youngChildren} young child${youngChildren > 1 ? 'ren' : ''}`);

  const buildPayload = () => ({
    type: 'custom_tour',
    startDate,
    stops: stops.map((s) => ({
      locationId: s.locationId,
      name: s.name,
      dzongkhag: s.dzongkhag,
      nights: s.nights,
      hotelIds: s.hotelIds,
    })),
    adults,
    children,
    youngChildren,
    fullName,
    email,
    dob,
    nationality,
    phoneCode,
    phoneNumber,
    preferredGuideId,
    guideStyle,
    notes,
    agreeTerms,
    website,
    source: '/custom-tour',
  });

  const focusField = (fieldName) => {
    requestAnimationFrame(() => {
      const target = formRef.current?.querySelector(`[name="${fieldName}"]`);
      target?.focus();
    });
  };

  const performSubmit = async () => {
    setSubmitState('submitting');
    try {
      const result = await submitEnquiry(buildPayload());
      setReference(result.reference);
      setSubmitState('sent');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err.field && err.status === 400) {
        setErrors({ [err.field]: err.message });
        setSubmitState('editing');
        focusField(err.field);
      } else {
        setSubmitState('notSent');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const check = validateCustomTourInput(buildPayload());
    if (!check.valid) {
      setErrors(check.errors);
      if (check.firstField) focusField(check.firstField);
      return;
    }
    setErrors({});
    await performSubmit();
  };

  const handleReset = () => {
    setReference('');
    setErrors({});
    setSubmitState('editing');
  };

  const routeSummary = scheduledStops.map((s) => `${s.dzongkhag} (${s.nights}N)`).join(' → ');
  const summaryLines = [
    reference ? `Custom Tour Reference: ${reference}` : null,
    `Custom Route: ${routeSummary}`,
    `Duration: ${totalDays} days / ${totalNights} nights`,
    `Dates: ${formatDisplayDate(startDate)} – ${formatDisplayDate(endDate)}`,
    `Party: ${partyParts.join(', ')}`,
    selectedGuide ? `Preferred Guide: ${selectedGuide.name} (${selectedGuide.specialty})` : null,
    guideStyle ? `Guide Style: ${guideStyle}` : null,
    `Lead Traveller: ${fullName}`,
    `Nationality: ${nationality}`,
    `Phone / WhatsApp: ${phoneCode} ${phoneNumber}`,
    `Email: ${email}`,
    notes ? `Notes: ${notes}` : null,
    'Pricing: To be quoted personally by Yuevaan Bhutan Travels team.',
  ].filter(Boolean).join('\n');

  const mailSubject = encodeURIComponent(`Custom Tour Request${reference ? ` [${reference}]` : ''}`);
  const mailBody = encodeURIComponent(summaryLines);
  const mailtoHref = `mailto:${site.contact.email}?subject=${mailSubject}&body=${mailBody}`;
  const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(site.contact.email)}&su=${mailSubject}&body=${mailBody}`;
  const whatsappHref = `https://wa.me/${site.contact.whatsappNumber}?text=${encodeURIComponent(
    `Hi Yuevaan Bhutan Travels, I submitted a custom tour request:\n\n${summaryLines}`
  )}`;

  return (
    <>
      <Breadcrumb
        items={[
          { label: 'Home', href: '/' },
          { label: 'Plan a Custom Tour' },
        ]}
      />

      <main id="main-content" className="rtb-page">
        <div className="container">
          <div className="rtb-header">
            <h1 className="rtb-title">Plan a Custom Bhutan Tour</h1>
            <p className="rtb-subtitle">
              Build your own day-by-day journey — choose as many valleys, nights, preferred hotels, and guide styles as you like. Our CEO and Thimphu team will personally prepare your quote within 24 hours.
            </p>
          </div>

          {submitState === 'sent' || submitState === 'notSent' ? (
            <FormConfirmation
              mode={submitState}
              type="booking"
              reference={reference}
              summaryText={`Thank you, ${fullName.trim()}. Your bespoke ${totalDays}-day route (${routeSummary}) is logged under reference ${reference}.`}
              detailText={`Our CEO and Thimphu trip designers will review your preferred locations, hotels, and guide request, then email a personalized quote to ${email.trim()} within 24 hours.`}
              mailtoHref={mailtoHref}
              gmailHref={gmailHref}
              whatsappHref={whatsappHref}
              onReset={handleReset}
              onRetry={performSubmit}
            />
          ) : (
            <div className={styles.wrap}>
              <form
                ref={formRef}
                id="customTourForm"
                action="/api/inquiries"
                method="post"
                onSubmit={handleSubmit}
                className={styles.leftCol}
                noValidate
              >
                <input type="hidden" name="type" value="custom_tour" />
                <input type="hidden" name="source" value="/custom-tour" />

                <div className="sr-only-trap" aria-hidden="true">
                  <label htmlFor="ctWebsite">Website</label>
                  <input
                    id="ctWebsite"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>

                {/* Step 1: Travel Dates & Party */}
                <section className={styles.sectionCard} aria-labelledby="ct-step-1">
                  <div className={styles.stepHead}>
                    <span className={styles.stepBadge} aria-hidden="true">1</span>
                    <div>
                      <h2 id="ct-step-1" className={styles.stepTitle}>When are you arriving &amp; who&apos;s travelling?</h2>
                      <p className={styles.stepSub}>
                        Your stop check-in and check-out dates update automatically as you customise your route below.
                      </p>
                    </div>
                  </div>

                  <div className={styles.row2}>
                    <div>
                      <label htmlFor="ctStartDate" className="rtb-field-label">Preferred arrival date in Bhutan *</label>
                      <input
                        id="ctStartDate"
                        name="startDate"
                        type="date"
                        min={dateBounds.minStart}
                        max={dateBounds.maxStart}
                        value={startDate}
                        onChange={(e) => {
                          setStartDate(e.target.value);
                          setErrors((prev) => ({ ...prev, startDate: undefined }));
                        }}
                        aria-describedby={errors.startDate ? 'err-ct-startDate' : undefined}
                        className={`rtb-input${errors.startDate ? ' is-error' : ''}`}
                      />
                      {errors.startDate ? (
                        <span id="err-ct-startDate" className="field-error-text">{errors.startDate}</span>
                      ) : null}
                    </div>
                    <div>
                      <span className="rtb-field-label">Estimated trip window</span>
                      <div className="rtb-input">
                        {formatDisplayDate(startDate)} – {formatDisplayDate(endDate)} · {totalDays} days / {totalNights} {totalNights === 1 ? 'night' : 'nights'}
                      </div>
                    </div>
                  </div>

                  <div className={styles.travelersGrid}>
                    <Stepper
                      label="Adults"
                      note={`Age ${site.fees.sdf.adultAgeMin}+`}
                      value={adults}
                      min={1}
                      max={20}
                      onChange={setAdults}
                    />
                    <Stepper
                      label="Children"
                      note={`Ages ${site.fees.sdf.childAgeMin}–${site.fees.sdf.childAgeMax}`}
                      value={children}
                      min={0}
                      max={12}
                      onChange={setChildren}
                    />
                    <Stepper
                      label="Young children"
                      note={`Under ${site.fees.sdf.childAgeMin}`}
                      value={youngChildren}
                      min={0}
                      max={12}
                      onChange={setYoungChildren}
                    />
                  </div>
                </section>

                {/* Step 2: Unlimited Locations, Nights & Hotels */}
                <section className={styles.sectionCard} aria-labelledby="ct-step-2">
                  <div className={styles.stepHead}>
                    <span className={styles.stepBadge} aria-hidden="true">2</span>
                    <div>
                      <h2 id="ct-step-2" className={styles.stepTitle}>Choose your Bhutan locations, nights &amp; hotels</h2>
                      <p className={styles.stepSub}>
                        Add as many valleys as you want. Each location automatically fetches altitude, highlights, permit requirements, and partner hotels in that Dzongkhag.
                      </p>
                    </div>
                  </div>

                  <span className={styles.pickerLabel}>Quick add a featured Bhutan valley</span>
                  <div className={styles.locationChips}>
                    {locations.map((loc) => (
                      <button
                        key={loc.id}
                        type="button"
                        className={styles.locationChipBtn}
                        onClick={() => addStopFromLocation(loc)}
                      >
                        <Icon name="plus" size={14} />
                        <span>{loc.name}</span>
                      </button>
                    ))}
                  </div>

                  <div className={styles.otherLocRow}>
                    <select
                      aria-label="Choose any of Bhutan's 20 Dzongkhags"
                      value={otherDzongkhag}
                      onChange={(e) => setOtherDzongkhag(e.target.value)}
                      className={`rtb-select ${styles.otherLocSelect}`}
                    >
                      <option value="">Add any of Bhutan&apos;s 20 Dzongkhags…</option>
                      {BHUTAN_DZONGKHAGS.map((dz) => (
                        <option key={dz} value={dz}>{dz} Dzongkhag</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!otherDzongkhag}
                      onClick={() => addStopByDzongkhag(otherDzongkhag)}
                      className={styles.addStopBtn}
                    >
                      <Icon name="plus" size={14} />
                      <span>Add to route</span>
                    </button>
                  </div>

                  {errors.stops ? (
                    <span className="field-error-text">{errors.stops}</span>
                  ) : null}

                  <div className={styles.stopsList}>
                    {scheduledStops.length === 0 ? (
                      <div className={styles.emptyStops}>
                        Your itinerary is empty. Click a valley above to start building your custom Bhutan journey.
                      </div>
                    ) : (
                      scheduledStops.map((stop, idx) => (
                        <div key={stop.uid} className={styles.stopCard}>
                          <div className={styles.stopTopRow}>
                            <div className={styles.stopTitleGroup}>
                              <span className={styles.stopNum}>{idx + 1}</span>
                              <div>
                                <h3 className={styles.stopName}>{stop.name}</h3>
                                <div className={styles.stopMetaLine}>
                                  <span>{stop.dzongkhag} Dzongkhag</span>
                                  <span>·</span>
                                  <span>
                                    Day {stop.startDay}{stop.nights > 1 ? `–${stop.endDay}` : `–${stop.endDay}`} ({formatDisplayDate(stop.checkIn)} → {formatDisplayDate(stop.checkOut)})
                                  </span>
                                  {stop.locInfo?.permitRequired ? (
                                    <span className={styles.permitBadge}>Route permit required</span>
                                  ) : null}
                                </div>
                              </div>
                            </div>

                            <div className={styles.stopActions}>
                              <div className={styles.nightsRow} aria-label={`Nights in ${stop.name}`}>
                                <button
                                  type="button"
                                  className={styles.nightsBtn}
                                  disabled={stop.nights <= 1}
                                  aria-label={`Decrease nights in ${stop.name}`}
                                  onClick={() => updateStopNights(stop.uid, -1)}
                                >
                                  −
                                </button>
                                <span className={styles.nightsVal}>
                                  {stop.nights} {stop.nights === 1 ? 'night' : 'nights'}
                                </span>
                                <button
                                  type="button"
                                  className={styles.nightsBtn}
                                  disabled={stop.nights >= 14}
                                  aria-label={`Increase nights in ${stop.name}`}
                                  onClick={() => updateStopNights(stop.uid, 1)}
                                >
                                  +
                                </button>
                              </div>

                              <button
                                type="button"
                                className={styles.iconActionBtn}
                                disabled={idx === 0}
                                aria-label={`Move ${stop.name} earlier`}
                                onClick={() => moveStop(idx, -1)}
                                title="Move up"
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                className={styles.iconActionBtn}
                                disabled={idx === scheduledStops.length - 1}
                                aria-label={`Move ${stop.name} later`}
                                onClick={() => moveStop(idx, 1)}
                                title="Move down"
                              >
                                ↓
                              </button>
                              <button
                                type="button"
                                className={`${styles.iconActionBtn} ${styles.removeActionBtn}`}
                                aria-label={`Remove ${stop.name}`}
                                onClick={() => removeStop(stop.uid)}
                                title="Remove stop"
                              >
                                ×
                              </button>
                            </div>
                          </div>

                          {stop.locInfo ? (
                            <div className={styles.locInfoBox}>
                              <div>
                                <span className={styles.locInfoLabel}>Region</span>
                                <span>{stop.locInfo.region}</span>
                              </div>
                              <div>
                                <span className={styles.locInfoLabel}>Altitude</span>
                                <span>{stop.locInfo.altitudeM.toLocaleString()} m</span>
                              </div>
                              {stop.locInfo.bestSeason ? (
                                <div>
                                  <span className={styles.locInfoLabel}>Best Season</span>
                                  <span>{stop.locInfo.bestSeason}</span>
                                </div>
                              ) : null}
                              {stop.locInfo.nearestAccess ? (
                                <div className={styles.locInfoWide}>
                                  <span className={styles.locInfoLabel}>Access</span>
                                  <span>{stop.locInfo.nearestAccess}</span>
                                </div>
                              ) : null}
                              {stop.locInfo.highlights ? (
                                <div className={styles.locInfoWide}>
                                  <span className={styles.locInfoLabel}>Key Highlights</span>
                                  <span>{stop.locInfo.highlights}</span>
                                </div>
                              ) : null}
                            </div>
                          ) : null}

                          <div className={styles.stopHotelsWrap}>
                            <span className={styles.stopHotelsHeading}>
                              Preferred hotels in {stop.dzongkhag} Dzongkhag (optional)
                            </span>
                            {stop.hotelsInStop.length === 0 ? (
                              <div className={styles.noHotelsNote}>
                                Our Thimphu team will curate vetted DoT-approved hotels in {stop.dzongkhag} for your quote. Mention any preferred category or property name in your notes below.
                              </div>
                            ) : (
                              <div className={styles.hotelGrid}>
                                {stop.hotelsInStop.map((h) => {
                                  const selected = stop.hotelIds.includes(h.id);
                                  const inputId = `ct-hotel-${stop.uid}-${h.id}`;
                                  return (
                                    <label
                                      key={h.id}
                                      htmlFor={inputId}
                                      className={`${styles.hotelOption}${selected ? ` ${styles.hotelOptionSelected}` : ''}`}
                                    >
                                      <input
                                        id={inputId}
                                        type="checkbox"
                                        checked={selected}
                                        onChange={() => toggleStopHotel(stop.uid, h.id)}
                                        className={styles.hotelCheck}
                                      />
                                      <div className={styles.hotelMeta}>
                                        <span className={styles.hotelName}>{h.name}</span>
                                        <span className={styles.hotelSub}>
                                          {h.roomTypes || 'Deluxe Rooms & Suites'}
                                        </span>
                                        <div className={styles.hotelTags}>
                                          <span className={styles.tagPill}>{getTierLabel(h.category)}</span>
                                          <span className={styles.tagPill}>{getMealShort(h.mealPlan)}</span>
                                          {h.dotCertified ? (
                                            <span className={`${styles.tagPill} ${styles.tagDot}`}>DoT Certified</span>
                                          ) : null}
                                        </div>
                                      </div>
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* Step 3: Licensed Tour Guide Preference */}
                <section className={styles.sectionCard} aria-labelledby="ct-step-3">
                  <div className={styles.stepHead}>
                    <span className={styles.stepBadge} aria-hidden="true">3</span>
                    <div>
                      <h2 id="ct-step-3" className={styles.stepTitle}>Preferred tour guide &amp; specialty (optional)</h2>
                      <p className={styles.stepSub}>
                        Request a guiding style or a specific DoT-licensed guide. Final assignment is confirmed by our Thimphu desk based on your exact dates.
                      </p>
                    </div>
                  </div>

                  <div className={styles.guideStyleRow} role="group" aria-label="Filter guides by specialty">
                    <button
                      type="button"
                      className={`${styles.styleChip}${guideStyle === '' ? ` ${styles.styleChipActive}` : ''}`}
                      onClick={() => setGuideStyle('')}
                    >
                      All Specialties
                    </button>
                    {GUIDE_SPECIALTIES.map((spec) => (
                      <button
                        key={spec}
                        type="button"
                        className={`${styles.styleChip}${guideStyle === spec ? ` ${styles.styleChipActive}` : ''}`}
                        onClick={() => setGuideStyle(spec)}
                      >
                        {spec}
                      </button>
                    ))}
                  </div>

                  <div className={styles.guideGrid}>
                    {filteredGuides.map((g) => {
                      const active = preferredGuideId === g.id;
                      const free = g.availabilityStatus === 'available';
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setPreferredGuideId((prev) => (prev === g.id ? '' : g.id))}
                          aria-pressed={active}
                          className={`${styles.guideCard}${active ? ` ${styles.guideCardSelected}` : ''}`}
                        >
                          <div className={styles.guideTop}>
                            <span className={styles.guideName}>{g.name}</span>
                            <span className={`${styles.availPill} ${free ? styles.availFree : styles.availBusy}`}>
                              {free ? 'Available' : 'Request'}
                            </span>
                          </div>
                          <span className={styles.guideDetail}>
                            <strong>{g.specialty}</strong> · {g.experienceYears} yrs experience
                          </span>
                          <span className={styles.guideDetail}>Languages: {g.languages}</span>
                          {g.notes ? <span className={styles.guideDetail}>{g.notes}</span> : null}
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Step 4: Lead Traveller Details */}
                <section className={styles.sectionCard} aria-labelledby="ct-step-4">
                  <div className={styles.stepHead}>
                    <span className={styles.stepBadge} aria-hidden="true">4</span>
                    <div>
                      <h2 id="ct-step-4" className={styles.stepTitle}>Your contact details</h2>
                      <p className={styles.stepSub}>
                        Use the lead traveller&apos;s name as shown on their passport. Our team will send your tailored proposal here.
                      </p>
                    </div>
                  </div>

                  <div className={styles.formStack}>
                    <div className={styles.row2}>
                      <div>
                        <label htmlFor="ctFullName" className="rtb-field-label">Full name *</label>
                        <input
                          id="ctFullName"
                          name="fullName"
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => {
                            setFullName(e.target.value);
                            setErrors((prev) => ({ ...prev, fullName: undefined }));
                          }}
                          className={`rtb-input${errors.fullName ? ' is-error' : ''}`}
                          placeholder="e.g. Eleanor Vance"
                        />
                        {errors.fullName ? <span className="field-error-text">{errors.fullName}</span> : null}
                      </div>

                      <div>
                        <label htmlFor="ctEmail" className="rtb-field-label">Email *</label>
                        <input
                          id="ctEmail"
                          name="email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            setErrors((prev) => ({ ...prev, email: undefined }));
                          }}
                          className={`rtb-input${errors.email ? ' is-error' : ''}`}
                          placeholder="e.g. eleanor@example.com"
                        />
                        {errors.email ? <span className="field-error-text">{errors.email}</span> : null}
                      </div>
                    </div>

                    <div className={styles.row2}>
                      <div>
                        <label htmlFor="ctDob" className="rtb-field-label">Date of birth *</label>
                        <input
                          id="ctDob"
                          name="dob"
                          type="date"
                          required
                          value={dob}
                          onChange={(e) => {
                            setDob(e.target.value);
                            setErrors((prev) => ({ ...prev, dob: undefined }));
                          }}
                          className={`rtb-input${errors.dob ? ' is-error' : ''}`}
                        />
                        {errors.dob ? <span className="field-error-text">{errors.dob}</span> : null}
                      </div>

                      <div>
                        <label htmlFor="ctNationality" className="rtb-field-label">Nationality *</label>
                        <select
                          id="ctNationality"
                          name="nationality"
                          required
                          value={nationality}
                          onChange={(e) => handleNationalityChange(e.target.value)}
                          className={`rtb-select${errors.nationality ? ' is-error' : ''}`}
                        >
                          <option value="">Choose a nationality</option>
                          {site.travellerOptions.nationalities.map((nat) => (
                            <option key={nat} value={nat}>{nat}</option>
                          ))}
                        </select>
                        {errors.nationality ? <span className="field-error-text">{errors.nationality}</span> : null}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="ctPhoneNumber" className="rtb-field-label">Mobile or WhatsApp number *</label>
                      <div className="rtb-phone-row">
                        <select
                          id="ctPhoneCode"
                          name="phoneCode"
                          aria-label="Country dialing code"
                          value={phoneCode}
                          onChange={(e) => setPhoneCode(e.target.value)}
                          className="rtb-select"
                        >
                          {site.travellerOptions.phoneCodeOptions.map((opt) => (
                            <option key={opt.code} value={opt.code}>{opt.label}</option>
                          ))}
                        </select>
                        <input
                          id="ctPhoneNumber"
                          name="phoneNumber"
                          type="tel"
                          required
                          value={phoneNumber}
                          onChange={(e) => {
                            setPhoneNumber(e.target.value);
                            setErrors((prev) => ({ ...prev, phoneNumber: undefined }));
                          }}
                          className={`rtb-input${errors.phoneNumber ? ' is-error' : ''}`}
                          placeholder="Phone or WhatsApp number"
                        />
                      </div>
                      {errors.phoneNumber ? <span className="field-error-text">{errors.phoneNumber}</span> : null}
                    </div>

                    <div>
                      <label htmlFor="ctNotes" className="rtb-field-label">
                        Interests, pace, celebrations or special requests (optional)
                      </label>
                      <textarea
                        id="ctNotes"
                        name="notes"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="rtb-textarea"
                        placeholder="Dietary requirements, flight arrival details, hot-stone bath, festival dates, mobility needs, or favourite hotels not listed above"
                      />
                    </div>

                    <div className={styles.termsBox}>
                      <label className="rtb-terms-row">
                        <input
                          name="agreeTerms"
                          type="checkbox"
                          checked={agreeTerms}
                          onChange={(e) => {
                            setAgreeTerms(e.target.checked);
                            setErrors((prev) => ({ ...prev, agreeTerms: undefined }));
                          }}
                        />
                        <span>
                          I agree to the <Link href="/legal#terms">Terms &amp; Conditions</Link> and <Link href="/legal#booking-policy">Booking Policy</Link>. No payment is due today.
                        </span>
                      </label>
                      {errors.agreeTerms ? <span className="field-error-text">{errors.agreeTerms}</span> : null}
                    </div>

                    <button
                      type="submit"
                      disabled={submitState === 'submitting'}
                      className="rtb-submit-btn"
                    >
                      {submitState === 'submitting' ? 'Sending your custom itinerary…' : 'Request Custom Quote →'}
                    </button>
                  </div>
                </section>
              </form>

              {/* Right Sticky Summary — Intentionally NO Price Displayed */}
              <aside className={styles.aside} aria-label="Custom itinerary summary">
                <div className={styles.summaryCard}>
                  <h2 className={styles.summaryTitle}>Your Custom Itinerary</h2>
                  <p className={styles.summaryDates}>
                    {formatDisplayDate(startDate)} – {formatDisplayDate(endDate)} · {totalDays} days / {totalNights} {totalNights === 1 ? 'night' : 'nights'}
                  </p>

                  {scheduledStops.length > 0 ? (
                    <ul className={styles.summaryRouteList}>
                      {scheduledStops.map((s, idx) => (
                        <li key={s.uid} className={styles.summaryRouteItem}>
                          <div>
                            <strong>{idx + 1}. {s.dzongkhag}</strong>
                            {s.chosenHotelObjs.length > 0 ? (
                              <span className={styles.summaryRouteSub}>
                                {s.chosenHotelObjs.map((h) => h.name).join(', ')}
                              </span>
                            ) : (
                              <span className={styles.summaryRouteSub}>Hotel curated by team</span>
                            )}
                          </div>
                          <span>{s.nights}N</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className={styles.summaryRow}>
                    <span>Travellers</span>
                    <strong>{partyParts.join(', ')}</strong>
                  </div>
                  <div className={styles.summaryRow}>
                    <span>Guide preference</span>
                    <strong>{selectedGuide ? selectedGuide.name : guideStyle || 'Best available'}</strong>
                  </div>

                  <div className={styles.quoteNoticeBox}>
                    <span className={styles.quoteNoticeTitle}>Custom quote by our team</span>
                    <p className={styles.quoteNoticeDesc}>
                      Pricing is intentionally not auto-estimated for bespoke routes. Our CEO and Thimphu desk calculate live hotel rates, flights, permits, and SDF and reply within 24 hours.
                    </p>
                  </div>
                </div>
              </aside>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
