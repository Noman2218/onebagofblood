// Data layer: saari Firestore calls sirf is file mein. UI ko Firebase ka pata nahi.
import {
  collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc,
  query, where, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { rankDonors } from './matching';

export async function registerDonor(d) {
  const ref = doc(db, 'donors', d.phone); // phone = doc id, is liye duplicate nahi banta
  if ((await getDoc(ref)).exists()) throw new Error('Ye number pehle se registered hai');
  await setDoc(ref, { ...d, available: true, createdAt: serverTimestamp() });
}

export async function setAvailability(phone, available) {
  const ref = doc(db, 'donors', phone);
  if (!(await getDoc(ref)).exists()) throw new Error('Is number se koi donor nahi mila');
  await updateDoc(ref, { available });
}

export async function searchDonors(group, area) {
  const snap = await getDocs(query(collection(db, 'donors'), where('available', '==', true)));
  return rankDonors(snap.docs.map((s) => s.data()), group, area);
}

export async function createRequest(r) {
  await addDoc(collection(db, 'requests'), { ...r, status: 'open', createdAt: serverTimestamp() });
}

export async function listOpenRequests() {
  const snap = await getDocs(query(collection(db, 'requests'), where('status', '==', 'open')));
  const order = { critical: 0, urgent: 1, planned: 2 };
  const DAY2 = 48 * 3600 * 1000; // 48 ghante se purani requests hide
  return snap.docs
    .map((s) => {
      const d = s.data();
      return { id: s.id, ...d, ms: d.createdAt?.toMillis?.() ?? Date.now() };
    })
    .filter((r) => Date.now() - r.ms < DAY2)
    .sort((a, b) => order[a.urgency] - order[b.urgency] || b.ms - a.ms);
}

export async function fulfillRequest(id) {
  await updateDoc(doc(db, 'requests', id), { status: 'fulfilled' });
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
