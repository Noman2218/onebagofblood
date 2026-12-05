import { useState } from 'react';
import Find from './pages/Find.jsx';
import Register from './pages/Register.jsx';
import Requests from './pages/Requests.jsx';
import { seedDemo } from './services';

export default function App() {
  const [tab, setTab] = useState('find');
  const [prefill, setPrefill] = useState(null);
  const [seedMsg, setSeedMsg] = useState('');
  const showSeed = new URLSearchParams(location.search).has('seed');

  const findFor = (p) => { setPrefill({ ...p, k: Date.now() }); setTab('find'); };
  const TABS = [['find', 'Find donor'], ['requests', 'Requests'], ['register', 'Become a donor']];

  return (
    <div className="app">
      <header>
        <h1>One Bag of Blood</h1>
        <p>Karachi mein sahi donor, sahi waqt par.</p>
      </header>
      <nav>
        {TABS.map(([id, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      <main>
        {tab === 'find' && <Find key={prefill?.k || 0} prefill={prefill} />}
        {tab === 'requests' && <Requests onFind={findFor} />}
        {tab === 'register' && <Register />}
      </main>
      <footer>
        <p className="muted">Donor ka number sirf emergency ke liye dikhaya jata hai. Availability OFF karne par aap list se hat jate hain.</p>
        {showSeed && (
          <button className="btn ghost" onClick={async () => { setSeedMsg('Ho raha hai...'); await seedDemo(); setSeedMsg('Demo data add ho gaya.'); }}>
            Demo data daalein
          </button>
        )}
        {seedMsg && <p className="note">{seedMsg}</p>}
      </footer>
    </div>
  );
}
