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
