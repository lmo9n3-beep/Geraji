export const CATEGORIES = [
  { key: 'cars', label: 'catCars', icon: 'Car', to: '/browse' },
  { key: 'mechanics', label: 'mechanicsDir', icon: 'Wrench', to: '/directory/mechanics' },
  { key: 'garages', label: 'garagesDir', icon: 'Building2', to: '/directory/garages' },
  { key: 'services', label: 'specializedDir', icon: 'Sparkles', to: '/directory/specialized' },
  { key: 'trucks', label: 'catTrucks', icon: 'Truck', active: false },
  { key: 'moto', label: 'catMoto', icon: 'Bike', active: false },
  { key: 'parts', label: 'catParts', icon: 'Cog', to: '/parts' },
  { key: 'rental', label: 'catRental', icon: 'KeyRound', active: false },
];

export const FUELS = [
  { value: 'petrol', label: 'fuel_petrol' },
  { value: 'diesel', label: 'fuel_diesel' },
  { value: 'hybrid', label: 'fuel_hybrid' },
  { value: 'electric', label: 'fuel_electric' },
  { value: 'lpg', label: 'fuel_lpg' },
];

export const TRANSMISSIONS = [
  { value: 'manual', label: 'trans_manual' },
  { value: 'auto', label: 'trans_auto' },
];

export const CONDITIONS = [
  { value: 'new', label: 'cond_new' },
  { value: 'used', label: 'cond_used' },
];

export const DRIVETRAINS = [
  { value: '2', label: 'drive_2' },
  { value: '4', label: 'drive_4' },
];

export const SELLER_TYPES = [
  { value: 'personal', label: 'seller_personal' },
  { value: 'dealer', label: 'seller_dealer' },
];

// ── providers ────────────────────────────────────────────────
// group = which directory the profile appears in
export const PROVIDER_TYPES = [
  { value: 'mechanic', label: 'pt_mechanic', group: 'mechanics' },
  { value: 'electrician', label: 'pt_electrician', group: 'mechanics' },
  { value: 'garage', label: 'pt_garage', group: 'garages' },
  { value: 'parts', label: 'pt_parts', group: 'specialized' },
  { value: 'towing', label: 'pt_towing', group: 'specialized' },
  { value: 'company', label: 'pt_company', group: 'specialized' },
  { value: 'dealership', label: 'pt_dealership', group: 'dealerships' },
  { value: 'other', label: 'pt_other', group: 'specialized' },
];

export const DIRECTORY_GROUPS = [
  { key: 'mechanics', label: 'mechanicsDir', icon: 'Wrench' },
  { key: 'garages', label: 'garagesDir', icon: 'Building2' },
  { key: 'specialized', label: 'specializedDir', icon: 'Sparkles' },
  { key: 'dealerships', label: 'dealershipsDir', icon: 'Store' },
];

export const groupOfType = (type) => {
  const row = PROVIDER_TYPES.find((p) => p.value === type);
  return row ? row.group : 'specialized';
};

export const typeLabel = (type) => {
  const row = PROVIDER_TYPES.find((p) => p.value === type);
  return row ? row.label : 'pt_other';
};

export const WILAYAS = [
  'nouakchott_ouest',
  'nouakchott_nord',
  'nouakchott_sud',
  'trarza',
  'brakna',
  'gorgol',
  'guidimakha',
  'assaba',
  'hodh_gharbi',
  'hodh_chargui',
  'tagant',
  'adrar',
  'inchiri',
  'nouadhibou',
  'tiris',
];

export const wilayaLabel = (key) => `w_${key}`;

export const BUSINESS_STATUS = {
  pending: 'pendingReview',
  active: 'profileActive',
  suspended: 'profileSuspended',
};

export const VERIFICATION_KINDS = [
  { key: 'phone', label: 'vPhone', desc: 'vPhoneDesc' },
  { key: 'identity', label: 'vIdentity', desc: 'vIdentityDesc' },
  { key: 'business', label: 'vBusiness', desc: 'vBusinessDesc' },
  { key: 'approved', label: 'vApproved', desc: 'vApprovedDesc' },
];

export const VERIF_STATUS = {
  pending: 'verifPendingRow',
  approved: 'verifApprovedRow',
  rejected: 'verifRejectedRow',
};

// ── staff ────────────────────────────────────────────────────
export const STAFF_PERMS = [
  { key: 'stats', label: 'permStats' },
  { key: 'listings', label: 'permListings' },
  { key: 'providers', label: 'permProviders' },
  { key: 'catalog', label: 'permCatalog' },
  { key: 'categories', label: 'permCategories' },
  { key: 'requests', label: 'permRequests' },
];

export const STAFF_ROLES = [
  {
    key: 'moderator',
    label: 'role_moderator',
    perms: ['stats', 'listings', 'providers', 'requests'],
  },
  {
    key: 'support',
    label: 'role_support',
    perms: ['stats', 'providers', 'catalog', 'requests'],
  },
  { key: 'finance', label: 'role_finance', perms: ['stats'] },
  {
    key: 'verifier',
    label: 'role_verifier',
    perms: ['stats', 'providers', 'categories'],
  },
];

export const STAFF_GROUP = 'key:staff';
export const VERIF_GROUP = 'key:verification';

// ── spare parts ──────────────────────────────────────────────
export const PART_CATEGORIES = [
  { value: 'engine', label: 'pc_engine' },
  { value: 'transmission', label: 'pc_transmission' },
  { value: 'electrical', label: 'pc_electrical' },
  { value: 'body', label: 'pc_body' },
  { value: 'suspension', label: 'pc_suspension' },
  { value: 'brakes', label: 'pc_brakes' },
  { value: 'tires', label: 'pc_tires' },
  { value: 'batteries', label: 'pc_batteries' },
  { value: 'filters', label: 'pc_filters' },
  { value: 'fluids', label: 'pc_fluids' },
  { value: 'ac', label: 'pc_ac' },
  { value: 'accessories', label: 'pc_accessories' },
  { value: 'other', label: 'pc_other' },
];

export const ENGINE_TYPES = [
  { value: 'petrol', label: 'fuel_petrol' },
  { value: 'diesel', label: 'fuel_diesel' },
  { value: 'hybrid', label: 'fuel_hybrid' },
  { value: 'electric', label: 'fuel_electric' },
];

// ── requests ─────────────────────────────────────────────────
export const REQUEST_TYPES = [
  { value: 'part', label: 'req_part', icon: 'Cog' },
  { value: 'repair', label: 'req_repair', icon: 'Wrench' },
  { value: 'booking', label: 'req_booking', icon: 'CalendarClock' },
  { value: 'roadside', label: 'req_roadside', icon: 'Siren' },
  { value: 'inspection', label: 'req_inspection', icon: 'ClipboardCheck' },
  { value: 'inquiry', label: 'req_inquiry', icon: 'Car' },
];

export const ROADSIDE_PROBLEMS = [
  { value: 'towing', label: 'rs_towing' },
  { value: 'repair', label: 'rs_repair' },
  { value: 'battery', label: 'rs_battery' },
  { value: 'tire', label: 'rs_tire' },
  { value: 'fuel', label: 'rs_fuel' },
  { value: 'recovery', label: 'rs_recovery' },
];

export const REQUEST_STATUSES = [
  'new',
  'waiting',
  'accepted',
  'on_way',
  'arrived',
  'in_progress',
  'completed',
  'cancelled',
  'declined',
];

export const REQ_STATUS_LABEL = {
  new: 'reqStNew',
  waiting: 'reqStWaiting',
  accepted: 'reqStAccepted',
  on_way: 'reqStOnWay',
  arrived: 'reqStArrived',
  in_progress: 'reqStInProgress',
  completed: 'reqStCompleted',
  cancelled: 'reqStCancelled',
  declined: 'reqStDeclined',
};

export const REQ_TONE = {
  new: 'amber',
  waiting: 'amber',
  accepted: 'primary',
  on_way: 'primary',
  arrived: 'primary',
  in_progress: 'primary',
  completed: 'green',
  cancelled: 'neutral',
  declined: 'red',
};

export const SERVICE_MODES = [
  { value: 'garage', label: 'modeGarage' },
  { value: 'home', label: 'modeHome' },
  { value: 'breakdown', label: 'modeBreakdown' },
];

export const QUOTE_DAYS = 3;

export const OPTION_LABELS = [
  ...FUELS,
  ...TRANSMISSIONS,
  ...CONDITIONS,
  ...DRIVETRAINS,
  ...SELLER_TYPES,
].reduce((acc, o) => {
  acc[o.value] = o.label;
  return acc;
}, {});

export const STATUS_LABELS = {
  active: 'statusActive',
  paused: 'statusPaused',
  sold: 'statusSold',
  hidden: 'statusHidden',
  pending: 'statusPending',
};

export const LISTING_DAYS = 30;
export const EXPIRY_WARN_DAYS = 7;

export function expiryDate(from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + LISTING_DAYS);
  return d.toISOString();
}

export function daysLeft(expiresAt) {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - Date.now();
  return Math.ceil(ms / 86400000);
}

// straight-line distance in km between two coordinates
export function distanceKm(a, b) {
  if (!a || !b) return null;
  const lat1 = Number(a.lat);
  const lng1 = Number(a.lng);
  const lat2 = Number(b.lat);
  const lng2 = Number(b.lng);
  if ([lat1, lng1, lat2, lng2].some((v) => !isFinite(v))) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(s)));
}
