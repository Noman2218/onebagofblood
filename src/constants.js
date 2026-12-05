export const AREAS = {
  'Gulshan-e-Iqbal': 'Central', 'Gulberg': 'Central', 'North Nazimabad': 'Central',
  'Nazimabad': 'Central', 'Liaquatabad': 'Central', 'FB Area': 'Central',
  'Gulistan-e-Jauhar': 'East', 'Malir': 'East', 'Korangi': 'East',
  'Landhi': 'East', 'Shah Faisal': 'East',
  'Saddar': 'South', 'Clifton': 'South', 'DHA': 'South', 'Lyari': 'South',
  'Orangi Town': 'West', 'SITE': 'West', 'Baldia': 'West',
  'Surjani': 'North', 'Scheme 33': 'North',
};
export const AREA_LIST = Object.keys(AREAS);
export const GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const phoneOk = (p) => /^03\d{9}$/.test(p);
export const waLink = (phone, text = '') => {
  const p = normalizePhone(String(phone ?? ''));
  return `https://wa.me/92${p.slice(1)}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
};

// +92 300 1234567, 0300-1234567, 923001234567 -> 03001234567
export function normalizePhone(raw = '') {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('92') && d.length === 12) d = '0' + d.slice(2);
  else if (d.startsWith('3') && d.length === 10) d = '0' + d;
  return d;
}

export function timeAgo(ms) {
  const m = Math.floor((Date.now() - ms) / 60000);
  if (m < 1) return 'abhi abhi';
  if (m < 60) return `${m} min pehle`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} ghante pehle` : `${Math.floor(h / 24)} din pehle`;
}

export const KARACHI_BLOOD_BANKS = [
  { name: 'Aga Khan University Hospital Blood Bank', area: 'Stadium Road', phone: '021-34864071', hours: '24/7', lat: 24.8920, lng: 67.0747 },
  { name: 'Indus Hospital Blood Center', area: 'Korangi', phone: '021-35112709', hours: '24/7', lat: 24.8169, lng: 67.1116 },
  { name: 'JPMC (Jinnah Hospital) Blood Bank', area: 'Saddar', phone: '021-99201300', hours: '24/7', lat: 24.8522, lng: 67.0439 },
  { name: 'Hussaini Blood Bank', area: 'Numaish / Saddar', phone: '021-32238405', hours: '24/7', lat: 24.8719, lng: 67.0338 },
  { name: 'Fatimid Foundation Blood Bank', area: 'Garden East', phone: '021-32225284', hours: '24/7', lat: 24.8774, lng: 67.0315 },
  { name: 'Saylani Blood Bank', area: 'Bahadurabad', phone: '021-111729526', hours: '24/7', lat: 24.8825, lng: 67.0688 },
  { name: 'Liaquat National Hospital Blood Bank', area: 'Stadium Road', phone: '021-34412576', hours: '24/7', lat: 24.8891, lng: 67.0677 },
  { name: 'Ziauddin Hospital Blood Bank', area: 'North Nazimabad', phone: '021-36648237', hours: '24/7', lat: 24.9389, lng: 67.0345 },
];

export function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function mapsRouteUrl(bank, userLoc) {
  const dest = `${bank.lat},${bank.lng}`;
  return userLoc
    ? `https://www.google.com/maps/dir/?api=1&origin=${userLoc.lat},${userLoc.lng}&destination=${dest}&travelmode=driving`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(bank.name + ' Karachi')}`;
}
