// Data layer: saari Realtime Database calls sirf is file mein. UI ko Firebase ka pata nahi.
import {
  ref, get, set, push, update, serverTimestamp,
} from 'firebase/database';
import { db } from './firebase';
import { normalizePhone } from './constants';
import { rankDonors } from './matching';

export async function registerDonor(d) {
  const donorRef = ref(db, `donors/${d.phone}`); // phone = key, is liye duplicate nahi banta
  if ((await get(donorRef)).exists()) throw new Error('Ye number pehle se registered hai');
  await set(donorRef, { ...d, available: d.available ?? true, createdAt: serverTimestamp() });
}

export async function getDonorByPhone(phone) {
  const snap = await get(ref(db, `donors/${phone}`));
  if (!snap.exists()) throw new Error('Is number se koi donor nahi mila');
  return snap.val();
}

export async function setAvailability(phone, available) {
  const p = normalizePhone(String(phone ?? ''));
  const donorRef = ref(db, `donors/${p}`);
  if (!(await get(donorRef)).exists()) throw new Error('Is number se koi donor nahi mila');
  await update(donorRef, { available });
}

export async function searchDonors(group, area) {
  const snap = await get(ref(db, 'donors'));
  const list = snap.exists()
    ? Object.values(snap.val()).filter((d) => d && d.available === true)
    : [];
  if (!group || group === 'All') return list;
  return rankDonors(list, group, area);
}

export async function createRequest(r) {
  await set(push(ref(db, 'requests')), { ...r, status: 'open', createdAt: serverTimestamp() });
}

export async function listOpenRequests() {
  const snap = await get(ref(db, 'requests'));
  if (!snap.exists()) return [];
  const order = { critical: 0, urgent: 1, planned: 2 };
  const DAY2 = 48 * 3600 * 1000; // 48 ghante se purani requests hide
  return Object.entries(snap.val())
    .map(([id, d]) => ({
      id,
      ...d,
      ms: typeof d.createdAt === 'number' ? d.createdAt : Date.now(),
    }))
    .filter((r) => r.status === 'open' && Date.now() - r.ms < DAY2)
    .sort((a, b) => order[a.urgency] - order[b.urgency] || b.ms - a.ms);
}

export async function fulfillRequest(id) {
  await update(ref(db, `requests/${id}`), { status: 'fulfilled' });
}

// Demo data: URL ke aakhir mein ?seed=1 lagao, button dikhega
export async function seedDemo() {
  const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const donors = [
    ['Ahmed Raza', 'O-', 'Gulshan-e-Iqbal', null], ['Sana Malik', 'O+', 'Gulshan-e-Iqbal', daysAgo(200)],
    ['Bilal Khan', 'A+', 'North Nazimabad', null], ['Hira Fatima', 'B+', 'Clifton', daysAgo(120)],
    ['Usman Ali', 'AB+', 'DHA', null], ['Zainab Noor', 'A-', 'Saddar', null],
    ['Faisal Shaikh', 'O+', 'Malir', daysAgo(400)], ['Ayesha Siddiqui', 'B-', 'Gulistan-e-Jauhar', null],
    ['Hamza Qureshi', 'A+', 'Gulshan-e-Iqbal', daysAgo(30)], // 90 din ke andar: search mein nahi aana chahiye
    ['Maryam Baig', 'O-', 'Korangi', null], ['Danish Memon', 'B+', 'Orangi Town', null],
    ['Rabia Anwar', 'AB-', 'Gulberg', null],
  ];
  for (let i = 0; i < donors.length; i++) {
    const [name, bloodGroup, area, lastDonated] = donors[i];
    try { await registerDonor({ name, phone: `0300000${String(1000 + i)}`, bloodGroup, area, lastDonated }); } catch {}
  }
  await createRequest({ patientName: 'Demo patient', bloodGroup: 'O+', hospital: 'Jinnah Hospital', area: 'Saddar', units: 2, contactPhone: '03000009999', urgency: 'critical' });
  await createRequest({ patientName: '', bloodGroup: 'A+', hospital: 'Aga Khan Hospital', area: 'Gulberg', units: 1, contactPhone: '03000009998', urgency: 'urgent' });
}
