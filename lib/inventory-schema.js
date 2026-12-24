import crypto from 'crypto';

export const HOTEL_CATEGORIES = [
  { value: '3_star', label: '3★ DoT Standard' },
  { value: '4_star', label: '4★ Deluxe' },
  { value: '5_star', label: '5★ Luxury Resort' },
  { value: 'boutique', label: 'Boutique Heritage Lodge' },
  { value: 'farmhouse', label: 'Authentic Farmhouse Homestay' },
  { value: 'camp', label: 'Deluxe Trekking / Eco Camp' },
];

export const MEAL_PLANS = [
  { value: 'AP', label: 'AP — Full Board (B/L/D)' },
  { value: 'MAP', label: 'MAP — Half Board (B/D)' },
  { value: 'CP', label: 'CP — Bed & Breakfast' },
  { value: 'EP', label: 'EP — Room Only' },
];

export const BHUTAN_REGIONS = [
  'Western Bhutan',
  'Central Bhutan',
  'Eastern Bhutan',
  'Southern Bhutan',
];

export const BHUTAN_DZONGKHAGS = [
  'Paro',
  'Thimphu',
  'Punakha',
  'Wangdue Phodrang',
  'Haa',
  'Gasa',
  'Chukha',
  'Samtse',
  'Bumthang',
  'Trongsa',
  'Zhemgang',
  'Sarpang',
  'Tsirang',
  'Dagana',
  'Mongar',
  'Lhuntse',
  'Trashigang',
  'Trashiyangtse',
  'Pemagatshel',
  'Samdrup Jongkhar',
];

export const GUIDE_SPECIALTIES = [
  'Cultural & Heritage',
  'High-Altitude Trekking',
  'Birding & Wildlife',
  'Festival & Photography',
  'Senior All-Round',
];

export const GUIDE_AVAILABILITY = [
  { value: 'available', label: 'Available' },
  { value: 'on_tour', label: 'Currently On Tour' },
  { value: 'leave', label: 'On Leave' },
];

export const DEFAULT_TRIAGE = {
  stage: 'pending_admin', // 'pending_admin' | 'forwarded'
  forwardedAt: '',
  forwardedBy: '',
  adminNotes: '',
  selectedHotelIds: [],
  selectedGuideId: '',
};

export function normalizeTriage(raw, fallbackMeta = null) {
  const hasLegacyProgress = Boolean(
    fallbackMeta &&
      (fallbackMeta.assignedUserId ||
        (fallbackMeta.status && fallbackMeta.status !== 'new'))
  );
  const out = {
    ...DEFAULT_TRIAGE,
    stage: hasLegacyProgress ? 'forwarded' : 'pending_admin',
  };
  if (raw && typeof raw === 'object') {
    if (raw.stage === 'pending_admin' || raw.stage === 'forwarded') {
      out.stage = raw.stage;
    }
    out.forwardedAt = String(raw.forwardedAt || '').slice(0, 40);
    out.forwardedBy = String(raw.forwardedBy || '').slice(0, 120);
    out.adminNotes = String(raw.adminNotes || '').slice(0, 2000);
    if (Array.isArray(raw.selectedHotelIds)) {
      out.selectedHotelIds = raw.selectedHotelIds
        .map((id) => String(id || '').trim().slice(0, 64))
        .filter(Boolean)
        .slice(0, 20);
    }
    out.selectedGuideId = String(raw.selectedGuideId || '').trim().slice(0, 64);
  }
  return out;
}

export function getDefaultLocations() {
  const now = '2026-01-01T00:00:00.000Z';
  return [
    {
      id: 'loc_paro',
      name: 'Paro Valley',
      dzongkhag: 'Paro',
      region: 'Western Bhutan',
      altitudeM: 2200,
      permitRequired: false,
      nearestAccess: 'Paro International Airport (PBH) · 15 min drive',
      bestSeason: 'Mar–May & Sep–Nov',
      highlights: "Taktsang (Tiger's Nest), Rinpung Dzong, Kyichu Lhakhang, Chele La Pass",
      active: true,
      updatedAt: now,
    },
    {
      id: 'loc_thimphu',
      name: 'Thimphu Capital Valley',
      dzongkhag: 'Thimphu',
      region: 'Western Bhutan',
      altitudeM: 2334,
      permitRequired: false,
      nearestAccess: '1 hr 15 min scenic highway drive from Paro Airport',
      bestSeason: 'Year-round (Tshechu in Sep/Oct)',
      highlights: 'Buddha Dordenma, Tashichho Dzong, Folk Heritage Museum, Dochula Pass',
      active: true,
      updatedAt: now,
    },
    {
      id: 'loc_punakha',
      name: 'Punakha & Mo Chhu Valley',
      dzongkhag: 'Punakha',
      region: 'Western Bhutan',
      altitudeM: 1242,
      permitRequired: true,
      nearestAccess: '2 hr 30 min drive from Thimphu via Dochula Pass (3,100m)',
      bestSeason: 'Oct–May (warm winter valley)',
      highlights: 'Punakha Dzong, Chimi Lhakhang, Khamsum Yulley Namgyal Chorten, Pho Chhu Rafting',
      active: true,
      updatedAt: now,
    },
    {
      id: 'loc_phobjikha',
      name: 'Phobjikha & Gangtey Valley',
      dzongkhag: 'Wangdue Phodrang',
      region: 'Central Bhutan',
      altitudeM: 2900,
      permitRequired: true,
      nearestAccess: '2 hr 30 min drive east of Punakha via Lawa La Pass',
      bestSeason: 'Oct–Apr (Black-Necked Crane winter roosting)',
      highlights: 'Gangtey Goenpa, Gangtey Nature Trail, Black-Necked Crane Information Centre',
      active: true,
      updatedAt: now,
    },
    {
      id: 'loc_bumthang',
      name: 'Bumthang (Jakar & Chokhor)',
      dzongkhag: 'Bumthang',
      region: 'Central Bhutan',
      altitudeM: 2580,
      permitRequired: true,
      nearestAccess: 'Domestic flight PBH–BUT (35 min) or scenic overland via Trongsa',
      bestSeason: 'Mar–May & Sep–Nov',
      highlights: 'Jambay Lhakhang, Kurjey Lhakhang, Tamzhing Goemba, Mebar Tsho (Burning Lake)',
      active: true,
      updatedAt: now,
    },
    {
      id: 'loc_merak_trashigang',
      name: 'Trashigang & Merak Highlands',
      dzongkhag: 'Trashigang',
      region: 'Eastern Bhutan',
      altitudeM: 3500,
      permitRequired: true,
      nearestAccess: 'Yonphula Domestic Airport (1 hr 15 min) + highland road to Merak',
      bestSeason: 'Mar–May & Oct–Nov',
      highlights: 'Trashigang Dzong, Brokpa Yak Nomad Culture, Chorten Kora excursion',
      active: true,
      updatedAt: now,
    },
  ];
}

export function getDefaultHotels() {
  const now = '2026-01-01T00:00:00.000Z';
  return [
    {
      id: 'htl_zhiwaling',
      name: 'Zhiwa Ling Heritage',
      locationId: 'loc_paro',
      dzongkhag: 'Paro',
      address: 'Satsam Chorten, Upper Paro Valley',
      category: '5_star',
      totalRooms: 45,
      roomTypes: 'Junior Suite, One-Bedroom Royal Suite',
      mealPlan: 'MAP',
      contractedRateUsd: 420,
      rackRateNu: 34000,
      contactPerson: 'Kinley Pem (Reservations)',
      phone: '+975 8 271 277',
      email: 'reservations@zhiwaling.bt',
      dotCertified: true,
      notes: 'Hand-carved Bhutanese timber temple on-site, menchu hot-stone bathhouse & floor heating.',
      active: true,
      updatedAt: now,
    },
    {
      id: 'htl_tashi_namgay_paro',
      name: 'Tashi Namgay Resort',
      locationId: 'loc_paro',
      dzongkhag: 'Paro',
      address: 'Paro Chhu Riverside, opposite Paro Valley Airport',
      category: '4_star',
      totalRooms: 39,
      roomTypes: 'Deluxe Riverside Cottage, Executive Suite',
      mealPlan: 'AP',
      contractedRateUsd: 155,
      rackRateNu: 11800,
      contactPerson: 'Sonam Choden',
      phone: '+975 8 272 315',
      email: 'reservations@tashinamgayresort.bt',
      dotCertified: true,
      notes: 'Peaceful riverside gardens along Paro Chhu, traditional archery lawn & menchu stone bath.',
      active: true,
      updatedAt: now,
    },
    {
      id: 'htl_druk_thimphu',
      name: 'Hotel Druk Thimphu',
      locationId: 'loc_thimphu',
      dzongkhag: 'Thimphu',
      address: 'Clock Tower Square, Norzin Lam, Thimphu',
      category: '4_star',
      totalRooms: 49,
      roomTypes: 'Deluxe Room, Premier Clocktower Suite',
      mealPlan: 'AP',
      contractedRateUsd: 165,
      rackRateNu: 12500,
      contactPerson: 'Ugyen Tshering',
      phone: '+975 2 322 966',
      email: 'stay@hoteldruk.bt',
      dotCertified: true,
      notes: 'Central Thimphu walking access, wellness spa, reliable group & FIT allocation.',
      active: true,
      updatedAt: now,
    },
    {
      id: 'htl_dhimsa_punakha',
      name: 'Dhensa Boutique Resort',
      locationId: 'loc_punakha',
      dzongkhag: 'Punakha',
      address: 'Wolakha Pine Ridge overlooking Punakha Valley',
      category: 'boutique',
      totalRooms: 24,
      roomTypes: 'Valley Suite with Private Balcony',
      mealPlan: 'AP',
      contractedRateUsd: 295,
      rackRateNu: 23500,
      contactPerson: 'Dechen Zangmo',
      phone: '+975 2 584 434',
      email: 'reservations@dhensa.bt',
      dotCertified: true,
      notes: 'Private river-view balconies, outdoor firepit & pine-forest yoga pavilion.',
      active: true,
      updatedAt: now,
    },
    {
      id: 'htl_dewachen_gangtey',
      name: 'Dewachen Hotel & Spa',
      locationId: 'loc_phobjikha',
      dzongkhag: 'Wangdue Phodrang',
      address: 'Phobjikha Glacial Valley Edge',
      category: '3_star',
      totalRooms: 16,
      roomTypes: 'Pinewood Bukhari Stove Deluxe',
      mealPlan: 'AP',
      contractedRateUsd: 115,
      rackRateNu: 8500,
      contactPerson: 'Namgay Dorji',
      phone: '+975 17 118 234',
      email: 'bookings@dewachenhotel.bt',
      dotCertified: true,
      notes: 'Traditional wood-burning bukhari stoves in rooms; overlooks Black-Necked Crane meadows.',
      active: true,
      updatedAt: now,
    },
    {
      id: 'htl_jakar_village',
      name: 'Jakar Village Lodge',
      locationId: 'loc_bumthang',
      dzongkhag: 'Bumthang',
      address: 'Chokhor Valley overlooking Jakar Dzong, Bumthang',
      category: '3_star',
      totalRooms: 18,
      roomTypes: 'Heritage Cottage Room',
      mealPlan: 'AP',
      contractedRateUsd: 105,
      rackRateNu: 7800,
      contactPerson: 'Chimi Wangmo',
      phone: '+975 3 631 247',
      email: 'info@jakarvillagelodge.bt',
      dotCertified: true,
      notes: 'Warm Bumthang hospitality, buckwheat specialties & panoramic view of Jakar Dzong.',
      active: true,
      updatedAt: now,
    },
  ];
}

export function getDefaultGuides() {
  const now = '2026-01-01T00:00:00.000Z';
  return [
    {
      id: 'gde_sangay',
      name: 'Sangay Dorji',
      dotLicenceNumber: 'DoT-G-2016-0412',
      specialty: 'Cultural & Heritage',
      languages: 'English, Dzongkha, Hindi',
      baseLocation: 'Thimphu / Paro',
      phone: '+975 17 612 340',
      email: 'sangay.guide@yuevaantravels.bt',
      experienceYears: 10,
      dailyRateUsd: 45,
      availabilityStatus: 'available',
      notes: 'Senior monastic history & Tshechu mask-dance specialist; VIP private families.',
      active: true,
      updatedAt: now,
    },
    {
      id: 'gde_pema_trek',
      name: 'Pema Wangchuk',
      dotLicenceNumber: 'DoT-T-2018-0198',
      specialty: 'High-Altitude Trekking',
      languages: 'English, Dzongkha, Nepali',
      baseLocation: 'Paro',
      phone: '+975 17 745 890',
      email: 'pema.trek@yuevaantravels.bt',
      experienceYears: 8,
      dailyRateUsd: 55,
      availabilityStatus: 'available',
      notes: 'Wilderness First Responder certified; leads Druk Path, Jomolhari, Dagala & Owl Treks.',
      active: true,
      updatedAt: now,
    },
    {
      id: 'gde_tshering_bird',
      name: 'Tshering Lhamo',
      dotLicenceNumber: 'DoT-N-2019-0305',
      specialty: 'Birding & Wildlife',
      languages: 'English, Dzongkha',
      baseLocation: 'Punakha / Zhemgang',
      phone: '+975 77 334 512',
      email: 'tshering.wildlife@yuevaantravels.bt',
      experienceYears: 7,
      dailyRateUsd: 55,
      availabilityStatus: 'available',
      notes: 'Expert in White-bellied Heron, Rufous-necked Hornbill, Lingmethang & Royal Manas corridors.',
      active: true,
      updatedAt: now,
    },
    {
      id: 'gde_karma_photo',
      name: 'Karma Tenzin',
      dotLicenceNumber: 'DoT-G-2020-0551',
      specialty: 'Festival & Photography',
      languages: 'English, German, Dzongkha',
      baseLocation: 'Bumthang / Thimphu',
      phone: '+975 17 892 104',
      email: 'karma.photo@yuevaantravels.bt',
      experienceYears: 6,
      dailyRateUsd: 50,
      availabilityStatus: 'on_tour',
      notes: 'Golden-hour monastic courtyard & Brokpa highland portrait specialist.',
      active: true,
      updatedAt: now,
    },
  ];
}

const VALID_HOTEL_CATS = new Set(HOTEL_CATEGORIES.map((c) => c.value));
const VALID_MEAL_PLANS = new Set(MEAL_PLANS.map((m) => m.value));
const VALID_AVAILABILITY = new Set(GUIDE_AVAILABILITY.map((a) => a.value));

export function validateLocationInput(input, existing = null) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Location payload must be an object.'), { statusCode: 400 });
  }
  const name = String(input.name ?? existing?.name ?? '').trim().slice(0, 120);
  if (name.length < 2) {
    throw Object.assign(new Error('Location name must be at least 2 characters.'), { statusCode: 400 });
  }
  const dzongkhag = String(input.dzongkhag ?? existing?.dzongkhag ?? 'Thimphu').trim().slice(0, 60);
  if (dzongkhag.length < 2) {
    throw Object.assign(new Error('Dzongkhag (district) is required.'), { statusCode: 400 });
  }
  const regionRaw = String(input.region ?? existing?.region ?? 'Western Bhutan').trim();
  const region = BHUTAN_REGIONS.includes(regionRaw) ? regionRaw : 'Western Bhutan';

  const altNum = Number(input.altitudeM ?? existing?.altitudeM ?? 2200);
  if (!Number.isFinite(altNum) || altNum < 50 || altNum > 7600) {
    throw Object.assign(new Error('Altitude (meters) must be between 50 and 7,600 m.'), { statusCode: 400 });
  }

  const permitRequired =
    input.permitRequired !== undefined ? Boolean(input.permitRequired) : Boolean(existing?.permitRequired);
  const nearestAccess = String(input.nearestAccess ?? existing?.nearestAccess ?? '').trim().slice(0, 240);
  const bestSeason = String(input.bestSeason ?? existing?.bestSeason ?? '').trim().slice(0, 120);
  const highlights = String(input.highlights ?? existing?.highlights ?? '').trim().slice(0, 500);
  const active = input.active !== undefined ? Boolean(input.active) : existing ? existing.active !== false : true;

  return {
    id: existing?.id || `loc_${crypto.randomBytes(5).toString('hex')}`,
    name,
    dzongkhag,
    region,
    altitudeM: Math.round(altNum),
    permitRequired,
    nearestAccess,
    bestSeason,
    highlights,
    active,
    updatedAt: new Date().toISOString(),
  };
}

export function validateHotelInput(input, existing = null) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Hotel payload must be an object.'), { statusCode: 400 });
  }
  const name = String(input.name ?? existing?.name ?? '').trim().slice(0, 140);
  if (name.length < 2) {
    throw Object.assign(new Error('Hotel name must be at least 2 characters.'), { statusCode: 400 });
  }
  const dzongkhag = String(input.dzongkhag ?? existing?.dzongkhag ?? 'Thimphu').trim().slice(0, 60);
  if (dzongkhag.length < 2) {
    throw Object.assign(new Error('Hotel dzongkhag / location is required.'), { statusCode: 400 });
  }
  const locationId = String(input.locationId ?? existing?.locationId ?? '').trim().slice(0, 64);
  const address = String(input.address ?? existing?.address ?? '').trim().slice(0, 240);

  const catRaw = String(input.category ?? existing?.category ?? '3_star').trim();
  const category = VALID_HOTEL_CATS.has(catRaw) ? catRaw : '3_star';

  const roomsNum = Number(input.totalRooms ?? existing?.totalRooms ?? 10);
  if (!Number.isFinite(roomsNum) || roomsNum < 1 || roomsNum > 1000) {
    throw Object.assign(new Error('Total rooms must be between 1 and 1,000.'), { statusCode: 400 });
  }
  const roomTypes = String(input.roomTypes ?? existing?.roomTypes ?? 'Deluxe Double / Twin').trim().slice(0, 200);

  const mealRaw = String(input.mealPlan ?? existing?.mealPlan ?? 'AP').trim().toUpperCase();
  const mealPlan = VALID_MEAL_PLANS.has(mealRaw) ? mealRaw : 'AP';

  const rateUsd = Number(input.contractedRateUsd ?? existing?.contractedRateUsd ?? 0);
  if (!Number.isFinite(rateUsd) || rateUsd < 0 || rateUsd > 25000) {
    throw Object.assign(new Error('Contracted nightly USD rate must be between 0 and 25,000.'), { statusCode: 400 });
  }

  const rateNu = Number(input.rackRateNu ?? existing?.rackRateNu ?? 0);
  if (!Number.isFinite(rateNu) || rateNu < 0 || rateNu > 2500000) {
    throw Object.assign(new Error('Regional Nu. rate must be a valid non-negative amount.'), { statusCode: 400 });
  }

  const contactPerson = String(input.contactPerson ?? existing?.contactPerson ?? '').trim().slice(0, 120);
  const phone = String(input.phone ?? existing?.phone ?? '').trim().slice(0, 60);
  const email = String(input.email ?? existing?.email ?? '').trim().slice(0, 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw Object.assign(new Error('Please provide a valid hotel reservations email address.'), { statusCode: 400 });
  }

  const dotCertified =
    input.dotCertified !== undefined ? Boolean(input.dotCertified) : existing ? Boolean(existing.dotCertified) : true;
  const notes = String(input.notes ?? existing?.notes ?? '').trim().slice(0, 600);
  const active = input.active !== undefined ? Boolean(input.active) : existing ? existing.active !== false : true;

  return {
    id: existing?.id || `htl_${crypto.randomBytes(5).toString('hex')}`,
    name,
    locationId,
    dzongkhag,
    address,
    category,
    totalRooms: Math.round(roomsNum),
    roomTypes,
    mealPlan,
    contractedRateUsd: Math.round(rateUsd),
    rackRateNu: Math.round(rateNu),
    contactPerson,
    phone,
    email,
    dotCertified,
    notes,
    active,
    updatedAt: new Date().toISOString(),
  };
}

export function sanitizePublicHotel(h) {
  return {
    id: h.id,
    name: h.name,
    locationId: h.locationId || '',
    dzongkhag: h.dzongkhag,
    address: h.address || '',
    category: h.category || '3_star',
    roomTypes: h.roomTypes || '',
    mealPlan: h.mealPlan || 'AP',
    dotCertified: Boolean(h.dotCertified),
    notes: h.notes || '',
  };
}

const DZONGKHAG_KEYWORDS = [
  ['Paro', ['paro', 'taktsang', "tiger's nest", 'tigers nest', 'chele la', 'jomolhari', 'bumdrak', 'kila']],
  ['Thimphu', ['thimphu', 'dochula', 'dagala', 'tashichho', 'lungchutse', 'buddha dordenma']],
  ['Punakha', ['punakha', 'mo chhu', 'pho chhu', 'chimi lhakhang']],
  ['Wangdue Phodrang', ['phobjikha', 'gangtey', 'wangdue', 'black-necked crane', 'crane']],
  ['Haa', ['haa valley', 'haa']],
  ['Gasa', ['gasa', 'laya']],
  ['Trongsa', ['trongsa', 'pele la']],
  ['Bumthang', ['bumthang', 'jakar', 'ura', 'kurjey', 'jambay', 'mebar', 'owl trek', 'chokhor', 'choekhor']],
  ['Zhemgang', ['zhemgang', 'manas', 'panbang']],
  ['Sarpang', ['sarpang', 'gelephu']],
  ['Mongar', ['mongar', 'lingmethang']],
  ['Lhuntse', ['lhuntse', 'khoma']],
  ['Trashigang', ['trashigang', 'merak', 'sakteng', 'gomkora', 'gom kora', 'brokpa']],
  ['Trashiyangtse', ['trashiyangtse', 'bumdeling', 'chorten kora']],
  ['Samdrup Jongkhar', ['samdrup jongkhar']],
];

export function sanitizePublicLocation(l) {
  if (!l || typeof l !== 'object') return null;
  return {
    id: l.id,
    name: l.name,
    dzongkhag: l.dzongkhag,
    region: l.region || 'Western Bhutan',
    altitudeM: Number.isFinite(Number(l.altitudeM)) ? Number(l.altitudeM) : 2200,
    permitRequired: Boolean(l.permitRequired),
    nearestAccess: l.nearestAccess || '',
    bestSeason: l.bestSeason || '',
    highlights: l.highlights || '',
  };
}

export function sanitizePublicGuide(g) {
  if (!g || typeof g !== 'object') return null;
  return {
    id: g.id,
    name: g.name,
    specialty: g.specialty || 'Cultural & Heritage',
    languages: g.languages || 'English, Dzongkha',
    baseLocation: g.baseLocation || 'Thimphu',
    experienceYears: Number.isFinite(Number(g.experienceYears)) ? Number(g.experienceYears) : 1,
    availabilityStatus: g.availabilityStatus || 'available',
    notes: g.notes || '',
  };
}

export function inferTourDzongkhags(tour) {
  if (!tour || tour.slug === 'custom') {
    return ['Paro', 'Thimphu', 'Punakha', 'Wangdue Phodrang', 'Bumthang'];
  }
  const blob = [
    tour.title,
    tour.summary,
    ...(Array.isArray(tour.places) ? tour.places : []),
    ...(Array.isArray(tour.itinerary) ? tour.itinerary.map((d) => d.title) : []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const matched = [];
  for (const [dzongkhag, keywords] of DZONGKHAG_KEYWORDS) {
    if (keywords.some((kw) => blob.includes(kw))) {
      matched.push(dzongkhag);
    }
  }
  if (!matched.includes('Paro')) {
    matched.unshift('Paro');
  }
  return matched;
}

export function validateGuideInput(input, existing = null) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Guide payload must be an object.'), { statusCode: 400 });
  }
  const name = String(input.name ?? existing?.name ?? '').trim().slice(0, 120);
  if (name.length < 2) {
    throw Object.assign(new Error('Guide full name must be at least 2 characters.'), { statusCode: 400 });
  }
  const dotLicenceNumber = String(input.dotLicenceNumber ?? existing?.dotLicenceNumber ?? '').trim().slice(0, 60);
  if (dotLicenceNumber.length < 3) {
    throw Object.assign(new Error('DoT Guide Licence number is required.'), { statusCode: 400 });
  }
  const specRaw = String(input.specialty ?? existing?.specialty ?? 'Cultural & Heritage').trim();
  const specialty = specRaw.slice(0, 80) || 'Cultural & Heritage';
  const languages = String(input.languages ?? existing?.languages ?? 'English, Dzongkha').trim().slice(0, 160);
  const baseLocation = String(input.baseLocation ?? existing?.baseLocation ?? 'Thimphu').trim().slice(0, 100);
  const phone = String(input.phone ?? existing?.phone ?? '').trim().slice(0, 60);
  const email = String(input.email ?? existing?.email ?? '').trim().slice(0, 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw Object.assign(new Error('Please provide a valid guide email address.'), { statusCode: 400 });
  }

  const expYears = Number(input.experienceYears ?? existing?.experienceYears ?? 1);
  if (!Number.isFinite(expYears) || expYears < 0 || expYears > 60) {
    throw Object.assign(new Error('Experience years must be between 0 and 60.'), { statusCode: 400 });
  }

  const dailyUsd = Number(input.dailyRateUsd ?? existing?.dailyRateUsd ?? 45);
  if (!Number.isFinite(dailyUsd) || dailyUsd < 0 || dailyUsd > 2000) {
    throw Object.assign(new Error('Daily guide fee (USD) must be between 0 and 2,000.'), { statusCode: 400 });
  }

  const availRaw = String(input.availabilityStatus ?? existing?.availabilityStatus ?? 'available').trim();
  const availabilityStatus = VALID_AVAILABILITY.has(availRaw) ? availRaw : 'available';
  const notes = String(input.notes ?? existing?.notes ?? '').trim().slice(0, 600);
  const active = input.active !== undefined ? Boolean(input.active) : existing ? existing.active !== false : true;

  return {
    id: existing?.id || `gde_${crypto.randomBytes(5).toString('hex')}`,
    name,
    dotLicenceNumber,
    specialty,
    languages,
    baseLocation,
    phone,
    email,
    experienceYears: Math.round(expYears),
    dailyRateUsd: Math.round(dailyUsd),
    availabilityStatus,
    notes,
    active,
    updatedAt: new Date().toISOString(),
  };
}
