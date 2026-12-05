import { useEffect, useState } from 'react';
import { GROUPS, AREA_LIST } from '../constants';
import { searchDonors } from '../services';
import DonorCard from '../components/DonorCard.jsx';

export default function Find({ prefill }) {
  const [group, setGroup] = useState(prefill?.group || '');
  const [area, setArea] = useState(prefill?.area || '');
  const [hospital, setHospital] = useState(prefill?.hospital || '');
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [searched, setSearched] = useState({ group: '', area: '' });

  async function run(g, a) {
    setErr(''); setBusy(true);
    try { setList(await searchDonors(g, a)); setSearched({ group: g, area: a }); }
    catch { setErr('Search fail hui. Internet aur Firebase config check karein.'); }
    setBusy(false);
  }

  useEffect(() => { if (prefill?.group && prefill?.area) run(prefill.group, prefill.area); }, []);

  const shareText = `URGENT: ${searched.group} blood chahiye${hospital ? `, ${hospital}` : ''}, ${searched.area}. Agar aap donor hain ya kisi ko jantay hain to rabta karein. Please forward karein.`;
  const exact = list ? list.filter((d) => d.exact).length : 0;

  return (
    <>
      <form className="panel" onSubmit={(e) => { e.preventDefault(); run(group, area); }}>
        <h2>Kis group ka blood chahiye?</h2>
        <select aria-label="Blood group" required value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="">Blood group</option>
          {GROUPS.map((g) => <option key={g}>{g}</option>)}
        </select>
        <select aria-label="Area" required value={area} onChange={(e) => setArea(e.target.value)}>
          <option value="">Hospital ka area</option>
          {AREA_LIST.map((a) => <option key={a}>{a}</option>)}
        </select>
        <input aria-label="Hospital" placeholder="Hospital ka naam (optional)" value={hospital} onChange={(e) => setHospital(e.target.value)} />
        <button className="big" disabled={busy}>{busy ? 'Dhoond rahe hain...' : 'Donor dhoondein'}</button>
      </form>

      {err && <p className="error">{err}</p>}
      {list && list.length > 0 && (
        <p className="muted">{list.length} donor mile ({exact} exact {searched.group}). Sab se qareeb wale upar hain.</p>
      )}
      {list && list.length === 0 && (
        <p className="empty">Abhi is area mein koi available donor nahi mila. Neeche se WhatsApp groups mein message share karein.</p>
      )}
      {list && list.map((d) => <DonorCard key={d.phone} d={d} need={searched} />)}

      {list && (
        <a className="btn wa wide" target="_blank" rel="noreferrer"
           href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}>
          WhatsApp groups mein share karein
        </a>
      )}
    </>
  );
}
