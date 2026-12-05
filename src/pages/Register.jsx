import { useState } from 'react';
import { GROUPS, AREA_LIST, phoneOk, normalizePhone } from '../constants';
import { registerDonor, setAvailability } from '../services';

export default function Register() {
  const [f, setF] = useState({ name: '', phone: '', bloodGroup: '', area: '', lastDonated: '', consent: false });
  const [msg, setMsg] = useState('');
  const [tp, setTp] = useState('');
  const [tmsg, setTmsg] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault();
    const phone = normalizePhone(f.phone);
    if (f.name.trim().length < 2) return setMsg('Naam kam az kam 2 harf ka ho.');
    if (!phoneOk(phone)) return setMsg('Phone number sahi nahi. Misal: 03001234567');
    try {
      const { consent, ...data } = f;
      await registerDonor({ ...data, phone, name: f.name.trim(), lastDonated: f.lastDonated || null });
      setMsg('Shukriya! Aap donor list mein shamil ho gaye.');
      setF({ name: '', phone: '', bloodGroup: '', area: '', lastDonated: '', consent: false });
    } catch (er) { setMsg(er.message); }
  }

  async function toggle(on) {
    const p = normalizePhone(tp);
    if (!phoneOk(p)) return setTmsg('Phone number sahi nahi. Misal: 03001234567');
    try { await setAvailability(p, on); setTmsg(on ? 'Ab aap available hain.' : 'Ab aap unavailable hain.'); }
    catch (er) { setTmsg(er.message); }
  }

  return (
    <>
      <form className="panel" onSubmit={submit}>
        <h2>Donor register karein</h2>
        <input aria-label="Naam" required maxLength={60} placeholder="Naam" value={f.name} onChange={set('name')} />
        <input aria-label="Phone" required placeholder="Phone (03XXXXXXXXX)" inputMode="numeric" value={f.phone} onChange={set('phone')} />
        <select required value={f.bloodGroup} onChange={set('bloodGroup')}>
          <option value="">Blood group</option>
          {GROUPS.map((g) => <option key={g}>{g}</option>)}
        </select>
        <select required value={f.area} onChange={set('area')}>
          <option value="">Aapka area</option>
          {AREA_LIST.map((a) => <option key={a}>{a}</option>)}
        </select>
        <label className="muted">Aakhri baar blood kab diya? (agar diya ho)</label>
        <input type="date" max={new Date().toISOString().slice(0, 10)} value={f.lastDonated} onChange={set('lastDonated')} />
        <label className="check">
          <input type="checkbox" required checked={f.consent} onChange={set('consent')} />
          Main manzoor karta/karti hoon ke emergency mein mera number zaroorat mand families ko dikhaya jaye.
        </label>
        <button className="big">Register karein</button>
        {msg && <p className="note">{msg}</p>}
      </form>

      <div className="panel">
        <h2>Availability badlein</h2>
        <input aria-label="Registered phone" placeholder="Registered phone" inputMode="numeric" value={tp} onChange={(e) => setTp(e.target.value)} />
        <div className="actions">
          <button className="btn" onClick={() => toggle(true)}>Available</button>
          <button className="btn ghost" onClick={() => toggle(false)}>Unavailable</button>
        </div>
        {tmsg && <p className="note">{tmsg}</p>}
      </div>
    </>
  );
}
