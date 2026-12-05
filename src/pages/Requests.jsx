import { useEffect, useState } from 'react';
import { GROUPS, AREA_LIST, phoneOk, normalizePhone, waLink, timeAgo } from '../constants';
import { createRequest, listOpenRequests, fulfillRequest } from '../services';

const empty = { patientName: '', bloodGroup: '', hospital: '', area: '', units: 1, contactPhone: '', urgency: 'urgent' };

export default function Requests({ onFind }) {
  const [f, setF] = useState(empty);
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const load = () => listOpenRequests().then(setList).catch(() => { setList([]); setMsg('Requests load nahi hui. Internet check karein.'); });
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    const contactPhone = normalizePhone(f.contactPhone);
    if (!phoneOk(contactPhone)) return setMsg('Phone number sahi nahi. Misal: 03001234567');
    try {
      await createRequest({ ...f, contactPhone, hospital: f.hospital.trim(), units: Math.min(10, Math.max(1, Number(f.units) || 1)) });
      setF(empty); setMsg('Request post ho gayi.'); load();
    } catch { setMsg('Post nahi hui. Dobara try karein.'); }
  }

  const shareText = (r) =>
    `URGENT: ${r.bloodGroup} blood chahiye (${r.units} unit), ${r.hospital}, ${r.area}. Rabta: ${r.contactPhone}. Please forward karein.`;

  return (
    <>
      <form className="panel" onSubmit={submit}>
        <h2>Blood request post karein</h2>
        <input aria-label="Patient" placeholder="Patient ka naam (optional)" maxLength={60} value={f.patientName} onChange={set('patientName')} />
        <select aria-label="Blood group" required value={f.bloodGroup} onChange={set('bloodGroup')}>
          <option value="">Blood group</option>
          {GROUPS.map((g) => <option key={g}>{g}</option>)}
        </select>
        <input aria-label="Hospital" required minLength={2} maxLength={80} placeholder="Hospital" value={f.hospital} onChange={set('hospital')} />
        <select aria-label="Area" required value={f.area} onChange={set('area')}>
          <option value="">Area</option>
          {AREA_LIST.map((a) => <option key={a}>{a}</option>)}
        </select>
        <label className="muted">Kitne units chahiye?</label>
        <input type="number" min="1" max="10" value={f.units} onChange={set('units')} />
        <input aria-label="Rabta number" required placeholder="Rabta number (03XXXXXXXXX)" inputMode="numeric" value={f.contactPhone} onChange={set('contactPhone')} />
        <select aria-label="Urgency" value={f.urgency} onChange={set('urgency')}>
          <option value="critical">Critical (abhi)</option>
          <option value="urgent">Urgent (aaj)</option>
          <option value="planned">Planned</option>
        </select>
        <button className="big">Post karein</button>
        {msg && <p className="note">{msg}</p>}
      </form>

      <h2 className="sec">Open requests</h2>
      {list === null && <p className="muted">Load ho rahi hain...</p>}
      {list && list.length === 0 && <p className="empty">Abhi koi open request nahi.</p>}
      {list && list.map((r) => (
        <div className="card" key={r.id}>
          <div className="row">
            <span className="group">{r.bloodGroup}</span>
            <div>
              <strong>{r.hospital}</strong>
              <div className="muted">{r.area} · {r.units} unit(s) · {timeAgo(r.ms)}</div>
            </div>
            <span className={`badge ${r.urgency}`}>{r.urgency}</span>
          </div>
          <div className="actions">
            <button className="btn" onClick={() => onFind({ group: r.bloodGroup, area: r.area, hospital: r.hospital })}>Donor dhoondein</button>
            <a className="btn wa" target="_blank" rel="noreferrer"
               href={`https://wa.me/?text=${encodeURIComponent(shareText(r))}`}>Share</a>
          </div>
          <div className="actions">
            <a className="btn ghost" href={`tel:${r.contactPhone}`}>Call family</a>
            <a className="btn ghost" target="_blank" rel="noreferrer" href={waLink(r.contactPhone)}>WhatsApp family</a>
            <button className="btn ghost" onClick={() => fulfillRequest(r.id).then(load)}>Poori ho gayi</button>
          </div>
        </div>
      ))}
    </>
  );
}
