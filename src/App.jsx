import { useEffect, useState } from 'react';
import {
  AREA_LIST, GROUPS, KARACHI_BLOOD_BANKS, distanceKm, mapsRouteUrl, normalizePhone, phoneOk, timeAgo, waLink,
} from './constants';
import {
  createRequest, fulfillRequest, getDonorByPhone, listOpenRequests, registerDonor, searchDonors, seedDemo, setAvailability,
} from './services';

const BLOOD_PILLS = ['All', ...GROUPS];

export default function App() {
  const [activeView, setActiveView] = useState('home');
  const [selectedGlobalArea, setSelectedGlobalArea] = useState('ALL');
  const [selectedBloodFilter, setSelectedBloodFilter] = useState('All');
  const [showAllOnHome, setShowAllOnHome] = useState(false);

  // Live Firebase data
  const [requests, setRequests] = useState([]);
  const [donors, setDonors] = useState([]);
  const [loadingReq, setLoadingReq] = useState(true);
  const [loadingDonors, setLoadingDonors] = useState(true);

  // Modals & Toast
  const [helpReq, setHelpReq] = useState(null);
  const [showPostModal, setShowPostModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Become a donor form state
  const [regBlood, setRegBlood] = useState('B+');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regArea, setRegArea] = useState(AREA_LIST[0]);
  const [regAvail, setRegAvail] = useState(true);
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [registeredCard, setRegisteredCard] = useState(() => {
    try {
      const saved = localStorage.getItem('obob_donor_profile');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Post request form state
  const [newHospital, setNewHospital] = useState('');
  const [newBlood, setNewBlood] = useState('B+');
  const [newBags, setNewBags] = useState('1');
  const [newArea, setNewArea] = useState(AREA_LIST[0]);
  const [newPhone, setNewPhone] = useState('');
  const [newPatient, setNewPatient] = useState('');
  const [newUrgency, setNewUrgency] = useState('critical');
  const [postSubmitting, setPostSubmitting] = useState(false);

  // Seed state (?seed=1)
  const [seedMsg, setSeedMsg] = useState('');
  const showSeed = new URLSearchParams(location.search).has('seed');

  // Live GPS location for Blood Banks route
  const [userLoc, setUserLoc] = useState(null);
  const [locLoading, setLocLoading] = useState(false);

  const detectLocation = () => {
    if (!navigator.geolocation) {
      showToast('Aap ke browser mein GPS location supported nahi hai.');
      return;
    }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocLoading(false);
        showToast('Aap ki live location detect ho gayi!');
      },
      () => {
        setLocLoading(false);
        showToast('Location permission allow karein taake qareebi Blood Bank aur route dikh sake.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3400);
  };

  const loadData = async () => {
    setLoadingReq(true);
    setLoadingDonors(true);
    try {
      const [reqs, dnrs] = await Promise.all([
        listOpenRequests(),
        searchDonors(selectedBloodFilter, selectedGlobalArea === 'ALL' ? '' : selectedGlobalArea),
      ]);
      setRequests(reqs);
      setDonors(dnrs);
    } catch (e) {
      console.error(e);
      showToast('Data load karne mein masla hua. Internet/Firebase check karein.');
    } finally {
      setLoadingReq(false);
      setLoadingDonors(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedBloodFilter, selectedGlobalArea]);

  useEffect(() => {
    if (!registeredCard?.phone) return;
    getDonorByPhone(normalizePhone(String(registeredCard.phone)))
      .then((fresh) => {
        setRegisteredCard(fresh);
        localStorage.setItem('obob_donor_profile', JSON.stringify(fresh));
      })
      .catch(() => {});
  }, [showProfileModal]);

  const navigateTo = (view) => {
    setActiveView(view);
    if (view === 'banks' && !userLoc) detectLocation();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredRequests = requests.filter((req) => {
    const matchBlood = selectedBloodFilter === 'All' || req.bloodGroup === selectedBloodFilter;
    const matchArea = selectedGlobalArea === 'ALL' || req.area === selectedGlobalArea;
    return matchBlood && matchArea;
  });

  const homeRequests =
    !showAllOnHome && selectedBloodFilter === 'All' && selectedGlobalArea === 'ALL'
      ? filteredRequests.slice(0, 4)
      : filteredRequests;

  const filteredDonors = donors.filter((d) => {
    const matchBlood = selectedBloodFilter === 'All' || d.bloodGroup === selectedBloodFilter;
    const matchArea = selectedGlobalArea === 'ALL' || d.area === selectedGlobalArea;
    return matchBlood && matchArea;
  });

  const handleBecomeSubmit = async (e) => {
    e.preventDefault();
    const phone = normalizePhone(regPhone);
    if (!phoneOk(phone)) {
      showToast('Sahi Pakistani mobile number daalein (e.g. 0300-1234567)');
      return;
    }
    setRegSubmitting(true);
    try {
      await registerDonor({
        name: regName.trim(),
        phone,
        bloodGroup: regBlood,
        area: regArea,
        lastDonated: null,
        available: regAvail,
      });
      const card = {
        name: regName.trim(),
        bloodGroup: regBlood,
        area: regArea,
        phone,
        available: regAvail,
      };
      setRegisteredCard(card);
      localStorage.setItem('obob_donor_profile', JSON.stringify(card));
      showToast(`Shukriya ${regName.trim()}! Aap Karachi donor list mein shamil ho gaye.`);
      loadData();
    } catch (err) {
      showToast(err.message || 'Registration fail hui.');
    } finally {
      setRegSubmitting(false);
    }
  };

  const handlePostRequest = async (e) => {
    e.preventDefault();
    const phone = normalizePhone(newPhone);
    if (!phoneOk(phone)) {
      showToast('Sahi attendant mobile number daalein (e.g. 0300-1234567)');
      return;
    }
    setPostSubmitting(true);
    try {
      await createRequest({
        patientName: newPatient.trim(),
        bloodGroup: newBlood,
        hospital: newHospital.trim(),
        area: newArea,
        units: parseInt(newBags, 10),
        contactPhone: phone,
        urgency: newUrgency,
      });
      setShowPostModal(false);
      setNewHospital('');
      setNewPatient('');
      setNewPhone('');
      showToast(`${newHospital.trim()} ke liye urgent request live ho gayi hai!`);
      loadData();
    } catch (err) {
      showToast(err.message || 'Request post karne mein error aaya.');
    } finally {
      setPostSubmitting(false);
    }
  };

  const handleFulfill = async (req) => {
    try {
      await fulfillRequest(req.id);
      setHelpReq(null);
      showToast(`JazakAllah! ${req.hospital} ki request fulfilled mark ho gayi.`);
      loadData();
    } catch (err) {
      showToast(err.message || 'Update fail hua.');
    }
  };

  const renderBloodPills = () => (
    <div className="grid grid-cols-3 sm:grid-cols-9 gap-2 pb-3.5 mb-3 border-b border-blush-200">
      {BLOOD_PILLS.map((bg) => {
        const isActive = selectedBloodFilter === bg;
        return (
          <button
            key={bg}
            type="button"
            onClick={() => setSelectedBloodFilter(bg)}
            className={`w-full py-2 rounded-xl text-xs sm:text-sm font-display font-bold text-center transition-all cursor-pointer ${
              isActive
                ? 'bg-crimson-700 text-white shadow-sm'
                : 'bg-blush-100 text-gray-700 hover:bg-blush-200 border border-blush-300/80'
            }`}
          >
            {bg}
          </button>
        );
      })}
    </div>
  );

  const renderRequestRow = (req) => (
    <div
      key={req.id}
      className="group rounded-2xl bg-blush-50/75 hover:bg-white border border-blush-300/90 hover:border-crimson-500/40 p-3.5 sm:p-4 transition-all duration-200 hover:shadow-md"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#FFE2E6] border border-blush-400/70 flex items-center justify-center shrink-0">
            <span className="font-display font-extrabold text-base sm:text-lg text-crimson-700 tracking-tight">
              {req.bloodGroup}
            </span>
            {req.urgency === 'critical' && (
              <span
                title="Critical Shortage"
                className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-crimson-700 text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-white"
              >
                !
              </span>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display font-extrabold text-[15px] sm:text-[17px] text-gray-900 leading-snug">
                {req.hospital}
              </h3>
              {(req.urgency === 'critical' || req.urgency === 'urgent') && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFE6D9] text-[#D9480F] border border-[#FFC9B0]">
                  {req.urgency === 'critical' ? 'Critical' : 'Urgent'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600 mt-1">
              <span className="inline-flex items-center gap-1">
                <svg className="w-3.5 h-3.5 text-crimson-700 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z" />
                </svg>
                <span>
                  {req.area}, {req.units} {req.units > 1 ? 'bags' : 'bag'} chahiye
                </span>
              </span>

              <span className="inline-flex items-center gap-1 text-gray-500 font-medium">
                <svg className="w-3.5 h-3.5 text-gray-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                <span>{timeAgo(req.ms)}</span>
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setHelpReq(req)}
          className="w-full sm:w-auto btn-crimson-glossy inline-flex items-center justify-center gap-2 text-white font-display font-bold text-xs sm:text-[13px] px-4 sm:px-5 py-2.5 rounded-full shrink-0 cursor-pointer"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
            <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.07 21 3 13.93 3 5a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.01l-2.2 2.2z" />
          </svg>
          <span>Madad karein</span>
          <span>→</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* 1. TOP NAVIGATION HEADER */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-blush-300/70 shadow-[0_4px_20px_-6px_rgba(217,27,50,0.08)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 min-h-[68px] py-2 sm:py-0 sm:h-[72px] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-2.5 sm:gap-3 text-left focus:outline-none group cursor-pointer"
          >
            <div className="relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <svg className="w-10 h-10 sm:w-11 sm:h-11 drop-shadow-[0_6px_10px_rgba(185,18,40,0.35)]" viewBox="0 0 48 48" fill="none">
                <defs>
                  <radialGradient id="logoDropGrad" cx="35%" cy="28%" r="70%">
                    <stop offset="0%" stopColor="#FF6B81" />
                    <stop offset="45%" stopColor="#D91B32" />
                    <stop offset="100%" stopColor="#8B0718" />
                  </radialGradient>
                </defs>
                <path d="M24 3.5C23.1 3.5 22.3 3.9 21.8 4.6C18.1 9.6 10 20.8 10 29.2C10 37.5 16.3 44 24 44C31.7 44 38 37.5 38 29.2C38 20.8 29.9 9.6 26.2 4.6C25.7 3.9 24.9 3.5 24 3.5Z" fill="url(#logoDropGrad)" />
                <ellipse cx="18.2" cy="18.5" rx="2.2" ry="4.5" transform="rotate(-24 18.2 18.5)" fill="white" fillOpacity="0.38" />
                <path d="M12.5 29.5H17.5L19.8 24.5L22.5 34.5L25.5 21.5L28 31.5L30.2 29.5H35.5" stroke="white" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div>
              <h1 className="font-display font-extrabold text-[15px] sm:text-xl tracking-tight text-gray-900 leading-none whitespace-nowrap">
                One Bag of <span className="text-crimson-700">Blood</span>
              </h1>
              <p className="text-[11px] sm:text-xs font-medium text-gray-500 mt-1 tracking-wide">
                Donate • Save • Share Life
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative">
              <div className="flex items-center gap-1.5 sm:gap-2 bg-blush-100 hover:bg-blush-200/80 border border-blush-400/70 rounded-full pl-2.5 sm:pl-3.5 pr-2 sm:pr-3 py-1.5 transition-colors">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <select
                  value={selectedGlobalArea}
                  onChange={(e) => {
                    setSelectedGlobalArea(e.target.value);
                    showToast(e.target.value === 'ALL' ? 'Poore Karachi ka live data dikhaya ja raha hai' : `${e.target.value} ke qareebi results filter ho gaye`);
                  }}
                  aria-label="Select Karachi Area"
                  className="appearance-none bg-transparent text-[11px] sm:text-xs font-semibold text-gray-800 pr-4 focus:outline-none cursor-pointer"
                >
                  <option value="ALL">Live in Karachi</option>
                  {AREA_LIST.map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
                <svg className="w-3.5 h-3.5 text-gray-600 pointer-events-none absolute right-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              aria-label="Open Donor Profile"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full btn-crimson-glossy flex items-center justify-center text-white shrink-0 cursor-pointer"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 12c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm0 2c-3.33 0-10 1.67-10 5v2h20v-2c0-3.33-6.67-5-10-5z" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="flex-grow max-w-5xl w-full mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 space-y-4 sm:space-y-6">
        {/* VIEW 1: HOME */}
        {activeView === 'home' && (
          <div className="animate-tab-in space-y-4 sm:space-y-6">
            {/* HERO BANNER CARD */}
            <section className="hero-ruby-bg relative overflow-hidden rounded-[26px] sm:rounded-[32px] p-5 sm:p-8 lg:p-10 text-white shadow-hero-glow border border-white/15">
              <div className="pointer-events-none absolute -top-12 left-1/3 w-48 h-48 rounded-full bg-rose-400/20 blur-2xl"></div>
              <div className="pointer-events-none absolute bottom-0 right-1/4 w-56 h-56 rounded-full bg-crimson-500/25 blur-3xl"></div>
              <svg className="pointer-events-none absolute top-4 left-[53%] sm:left-[52%] w-14 h-14 sm:w-20 sm:h-20 text-white/15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>

              <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-7 space-y-3.5 sm:space-y-4">
                  <h2 className="font-display font-extrabold text-[26px] sm:text-4xl lg:text-[42px] leading-[1.18] tracking-tight text-white">
                    Karachi mein sahi<br />
                    <span className="inline-block bg-gradient-to-r from-[#FF4769] to-[#FB6F88] text-white px-3 sm:px-4 py-0.5 rounded-xl shadow-[0_6px_18px_rgba(255,71,105,0.45)] border border-white/25 mr-1">
                      donor,
                    </span>
                    sahi waqt par.
                  </h2>

                  <p className="text-rose-50/95 text-xs sm:text-[15px] leading-relaxed max-w-md font-normal">
                    Blood group aur area chunein, Hum aap ko qareeb ke available donors se milate hain.
                  </p>

                  <div className="pt-1 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => navigateTo('find')}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-white hover:bg-blush-50 text-crimson-700 font-display font-extrabold text-sm sm:text-base px-6 sm:px-7 py-3 sm:py-3.5 rounded-full shadow-[0_10px_25px_rgba(95,6,18,0.35)] hover:scale-[1.02] active:scale-[0.99] transition-all cursor-pointer"
                    >
                      <svg className="w-4 h-4 sm:w-5 sm:h-5 text-crimson-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      </svg>
                      <span>Find Donor</span>
                      <span className="text-crimson-600 font-bold">→</span>
                    </button>
                  </div>

                  <div className="pt-1 pl-2 sm:pl-4">
                    <p className="font-script font-bold text-2xl sm:text-3xl leading-[0.95] text-white/95 -rotate-3 inline-block drop-shadow-[0_2px_8px_rgba(90,5,18,0.4)]">
                      Donate Blood<br />
                      <span className="pl-4">Save Lives</span>
                    </p>
                  </div>
                </div>

                {/* Hero SVG Artwork */}
                <div className="md:col-span-5 relative flex items-center justify-center md:justify-end min-h-[210px] sm:min-h-[250px]">
                  <svg className="w-full max-w-[310px] sm:max-w-[340px] h-auto animate-float-slow drop-shadow-[0_18px_28px_rgba(70,3,12,0.45)]" viewBox="0 0 340 270" fill="none">
                    <defs>
                      <linearGradient id="bloodBagFluid" x1="190" y1="30" x2="295" y2="165" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#E11D48" />
                        <stop offset="50%" stopColor="#A8071A" />
                        <stop offset="100%" stopColor="#6B0310" />
                      </linearGradient>
                      <linearGradient id="plasticBagRim" x1="185" y1="12" x2="300" y2="175" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
                        <stop offset="50%" stopColor="#FFE4E6" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.55" />
                      </linearGradient>
                      <radialGradient id="heartDrop3D" cx="35%" cy="30%" r="70%">
                        <stop offset="0%" stopColor="#FF8FA3" />
                        <stop offset="38%" stopColor="#F43F5E" />
                        <stop offset="78%" stopColor="#BE123C" />
                        <stop offset="100%" stopColor="#7F0718" />
                      </radialGradient>
                      <linearGradient id="handGradient" x1="90" y1="195" x2="320" y2="255" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#FFE0D2" />
                        <stop offset="55%" stopColor="#F3B8A0" />
                        <stop offset="100%" stopColor="#D98B70" />
                      </linearGradient>
                      <radialGradient id="centerAura" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#FFF1F2" stopOpacity="0.65" />
                        <stop offset="55%" stopColor="#FB7185" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#FB7185" stopOpacity="0" />
                      </radialGradient>
                    </defs>

                    <circle cx="132" cy="142" r="78" fill="url(#centerAura)" />
                    <g>
                      <rect x="233" y="2" width="22" height="14" rx="7" stroke="white" strokeOpacity="0.75" strokeWidth="3" />
                      <rect x="188" y="14" width="112" height="146" rx="22" fill="white" fillOpacity="0.16" stroke="url(#plasticBagRim)" strokeWidth="2.5" />
                      <rect x="196" y="24" width="96" height="126" rx="16" fill="url(#bloodBagFluid)" />
                      <path d="M202 32C220 27 268 27 286 32" stroke="#FF9AA8" strokeOpacity="0.55" strokeWidth="2.5" strokeLinecap="round" />
                      <rect x="208" y="42" width="72" height="88" rx="10" fill="white" fillOpacity="0.95" />
                      <path d="M244 50C244 50 236 60.5 236 66C236 70.4 239.6 74 244 74C248.4 74 252 70.4 252 66C252 60.5 244 50 244 50Z" fill="#D91B32" />
                      <text x="244" y="90" textAnchor="middle" fill="#18181B" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="11">DONATE</text>
                      <text x="244" y="103" textAnchor="middle" fill="#18181B" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="11">BLOOD</text>
                      <text x="244" y="116" textAnchor="middle" fill="#B91228" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="700" fontSize="7.5" letterSpacing="0.5">SAVE LIVES</text>
                      <path d="M198 36V134" stroke="white" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" />
                      <rect x="218" y="160" width="12" height="12" rx="3" fill="white" fillOpacity="0.85" />
                      <rect x="258" y="160" width="12" height="12" rx="3" fill="white" fillOpacity="0.85" />
                      <path d="M224 172C224 202 252 216 336 196" stroke="white" strokeOpacity="0.65" strokeWidth="4.5" strokeLinecap="round" />
                      <path d="M264 172C264 195 288 205 336 188" stroke="#FFE4E6" strokeOpacity="0.5" strokeWidth="3.5" strokeLinecap="round" />
                    </g>
                    <g>
                      <path d="M132 76C130.5 76 129.1 76.7 128.2 77.9C120.5 88.2 92 124.8 92 151.5C92 174.5 109.9 192 132 192C154.1 192 172 174.5 172 151.5C172 124.8 143.5 88.2 135.8 77.9C134.9 76.7 133.5 76 132 76Z" fill="url(#heartDrop3D)" stroke="#FFD1D9" strokeOpacity="0.55" strokeWidth="1.5" />
                      <ellipse cx="114" cy="126" rx="5.5" ry="12" transform="rotate(-22 114 126)" fill="white" fillOpacity="0.42" />
                      <path className="animate-ecg-line" d="M97 152H112L117 140L123 166L131 128L138 160L143 152H167" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    </g>
                    <g>
                      <path d="M84 194C108 206 146 208 182 198C214 189 246 212 288 242L262 266C212 246 164 236 116 226C95 221 80 208 84 194Z" fill="#580410" fillOpacity="0.35" />
                      <path d="M82 189C85 184 94 185 108 191C124 198 144 201 164 197C178 194 194 188 208 193C224 199 258 224 316 266H246C205 244 162 233 118 223C94 217 77 198 82 189Z" fill="url(#handGradient)" />
                      <path d="M96 196C118 205 144 207 170 202" stroke="#FFF4EE" strokeOpacity="0.65" strokeWidth="2" strokeLinecap="round" />
                    </g>
                  </svg>
                </div>
              </div>
            </section>

            {/* 3-COLUMN METRICS STRIP CARD */}
            <section className="bg-white rounded-[24px] p-4 sm:p-6 shadow-rose-card border border-blush-300/90">
              <div className="grid grid-cols-3 divide-x divide-blush-300">
                <div className="flex flex-col items-center text-center px-2 sm:px-4">
                  <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-blush-100 text-crimson-700 flex items-center justify-center mb-1.5">
                    <svg className="w-5 h-5 sm:w-6 sm:h-6" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
                    </svg>
                  </div>
                  <span className="font-display font-extrabold text-xl sm:text-3xl text-gray-900 tracking-tight tabular-nums">
                    {donors.length}
                  </span>
                  <span className="text-[11px] sm:text-xs font-medium text-gray-500 mt-0.5">
                    Available Donors
                  </span>
                </div>

                <div className="flex flex-col items-center text-center px-2 sm:px-4">
                  <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-blush-100 text-crimson-700 flex items-center justify-center mb-1.5">
                    <svg className="w-5 h-5 sm:w-6 sm:h-6" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2.25c-.45 0-.87.21-1.14.57C9.04 5.26 5 10.74 5 14.75 5 18.75 8.13 22 12 22s7-3.25 7-7.25c0-4.01-4.04-9.49-5.86-11.93-.27-.36-.69-.57-1.14-.57zm-2.35 12.1c-.39 0-.7-.31-.7-.7 0-1.69.85-3.44 1.65-4.76.2-.33.63-.44.96-.24.33.2.44.63.24.96-.72 1.19-1.45 2.71-1.45 4.04 0 .39-.31.7-.7.7z" />
                    </svg>
                  </div>
                  <span className="font-display font-extrabold text-xl sm:text-3xl text-gray-900 tracking-tight tabular-nums">
                    {requests.length}
                  </span>
                  <span className="text-[11px] sm:text-xs font-medium text-gray-500 mt-0.5">
                    Open Requests
                  </span>
                </div>

                <div className="flex flex-col items-center text-center px-2 sm:px-4">
                  <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-blush-100 text-crimson-700 flex items-center justify-center mb-1.5">
                    <svg className="w-5 h-5 sm:w-6 sm:h-6" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z" />
                    </svg>
                  </div>
                  <span className="font-display font-extrabold text-xl sm:text-3xl text-gray-900 tracking-tight tabular-nums">
                    {AREA_LIST.length}
                  </span>
                  <span className="text-[11px] sm:text-xs font-medium text-gray-500 mt-0.5">
                    Karachi Areas
                  </span>
                </div>
              </div>
            </section>

            {/* URGENT REQUESTS CARD SECTION */}
            <section className="bg-white rounded-[26px] p-4 sm:p-7 shadow-rose-card border border-blush-300/90">
              <div className="flex items-center justify-between gap-3 mb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-blush-100 text-crimson-700 flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 22c1.1 0 2-.9 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z" />
                    </svg>
                  </div>
                  <h2 className="font-display font-extrabold text-lg sm:text-2xl text-gray-900 tracking-tight">
                    Urgent Requests
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAllOnHome(!showAllOnHome)}
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-blush-100 hover:bg-blush-200 border border-blush-300 text-crimson-700 font-display font-bold text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  <span>{showAllOnHome ? 'Show Top 4' : 'View All'}</span>
                  <span>→</span>
                </button>
              </div>

              {renderBloodPills()}

              <div className="space-y-3">
                {loadingReq ? (
                  <p className="text-center py-6 text-xs text-gray-500">Requests load ho rahi hain...</p>
                ) : homeRequests.length === 0 ? (
                  <div className="text-center py-8 px-4 rounded-2xl bg-blush-50 border border-dashed border-blush-400">
                    <p className="font-display font-bold text-sm text-gray-800">Is filter ke mutabiq koi active request nahi hai.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBloodFilter('All');
                        setSelectedGlobalArea('ALL');
                      }}
                      className="mt-2.5 px-4 py-1.5 rounded-full bg-white border border-blush-300 text-xs font-bold text-crimson-700 cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  homeRequests.map(renderRequestRow)
                )}
              </div>
            </section>

            {/* KARACHI LANDMARK COMMUNITY BANNER */}
            <section className="mission-banner-bg relative overflow-hidden rounded-[24px] sm:rounded-[28px] p-4 sm:p-6 shadow-rose-card border border-blush-400/70">
              <svg className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-[360px] sm:w-[480px] h-20 sm:h-24 text-crimson-700/[0.13]" viewBox="0 0 480 100" fill="currentColor" preserveAspectRatio="xMidYMax meet">
                <rect x="20" y="68" width="14" height="32" rx="1" />
                <rect x="38" y="54" width="18" height="46" rx="1" />
                <rect x="60" y="62" width="12" height="38" rx="1" />
                <rect x="76" y="48" width="20" height="52" rx="1" />
                <rect x="102" y="66" width="16" height="34" rx="1" />
                <path d="M175 100V86H155V100H175Z" />
                <path d="M325 100V86H305V100H325Z" />
                <rect x="165" y="84" width="150" height="16" rx="2" />
                <path d="M188 84L196 42H284L292 84H188Z" />
                <path d="M228 84V62C228 55 240 50 240 50C240 50 252 55 252 62V84H228Z" fill="#FFD5DF" />
                <path d="M206 42C206 20 222 10 240 6C258 10 274 20 274 42H206Z" />
                <rect x="238.5" y="0" width="3" height="8" />
                <rect x="335" y="60" width="16" height="40" rx="1" />
                <rect x="356" y="45" width="22" height="55" rx="1" />
                <rect x="382" y="58" width="15" height="42" rx="1" />
                <rect x="402" y="65" width="18" height="35" rx="1" />
                <rect x="424" y="52" width="14" height="48" rx="1" />
              </svg>

              <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 sm:gap-4 text-center sm:text-left">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center shrink-0">
                    <svg className="w-12 h-12 sm:w-14 sm:h-14 drop-shadow-[0_6px_12px_rgba(185,18,40,0.3)]" viewBox="0 0 48 48" fill="none">
                      <defs>
                        <linearGradient id="missionHeartGrad" x1="8" y1="8" x2="40" y2="42" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#F43F5E" />
                          <stop offset="50%" stopColor="#D91B32" />
                          <stop offset="100%" stopColor="#8B0718" />
                        </linearGradient>
                      </defs>
                      <path d="M24 41.5L21.1 38.86C10.8 29.52 4 23.36 4 15.8C4 9.64 8.84 4.8 15 4.8C18.48 4.8 21.82 6.42 24 8.98C26.18 6.42 29.52 4.8 33 4.8C39.16 4.8 44 9.64 44 15.8C44 23.36 37.2 29.52 26.9 38.88L24 41.5Z" fill="url(#missionHeartGrad)" />
                      <path d="M10 21H16L18.5 15.5L21.5 27L24.5 13L27.5 23.5L30 21H38" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-display font-extrabold text-base sm:text-xl text-gray-900 leading-tight">
                      Together we can
                    </p>
                    <p className="font-script font-bold text-3xl sm:text-4xl text-crimson-700 leading-[0.85] -mt-0.5">
                      save lives
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigateTo('become')}
                  className="w-full sm:w-auto btn-crimson-glossy inline-flex items-center justify-center gap-2 text-white font-display font-bold text-xs sm:text-sm px-5 sm:px-6 py-3 rounded-full cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
                  </svg>
                  <span>Join Our Mission</span>
                  <span>→</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {/* VIEW 2: FIND DONOR DIRECTORY */}
        {activeView === 'find' && (
          <div className="animate-tab-in space-y-4 sm:space-y-6">
            <section className="bg-white rounded-[26px] p-5 sm:p-7 shadow-rose-card border border-blush-300/90">
              <div className="mb-5">
                <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-crimson-700 bg-blush-100 px-2.5 py-0.5 rounded-full mb-1">
                  Verified Donor Network
                </span>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl text-gray-900">
                  Karachi mein Qareebi Donor Talash Karein
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  Blood group aur Karachi area chunein — seedha available donors se Call ya WhatsApp par rabta karein.
                </p>
              </div>

              <label className="block text-xs font-bold text-gray-600 mb-2">Blood Group Chunein:</label>
              {renderBloodPills()}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-5 p-3.5 rounded-2xl bg-blush-50 border border-blush-300/70">
                <div className="sm:col-span-12 relative">
                  <select
                    value={selectedGlobalArea}
                    onChange={(e) => setSelectedGlobalArea(e.target.value)}
                    className="w-full appearance-none bg-white border border-blush-300 rounded-xl pl-3.5 pr-9 py-2.5 text-xs sm:text-sm font-semibold text-gray-800 focus:outline-none focus:border-crimson-600 cursor-pointer"
                  >
                    <option value="ALL">All Areas (Poore Karachi mein)</option>
                    {AREA_LIST.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                  <svg className="w-4 h-4 text-gray-500 pointer-events-none absolute right-3 top-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {loadingDonors ? (
                  <p className="col-span-full text-center py-6 text-xs text-gray-500">Donors load ho rahe hain...</p>
                ) : filteredDonors.length === 0 ? (
                  <div className="col-span-full text-center py-8 px-4 rounded-2xl bg-blush-50 border border-dashed border-blush-400">
                    <p className="font-display font-bold text-sm text-gray-800">Is selection mein koi donor nahi mila.</p>
                    <p className="text-xs text-gray-500 mt-1">All blood groups ya qareebi area select karke dekhein.</p>
                  </div>
                ) : (
                  filteredDonors.map((donor) => (
                    <div
                      key={donor.phone}
                      className="rounded-2xl bg-blush-50/70 hover:bg-white border border-blush-300 p-4 flex flex-col justify-between gap-3 transition-all hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-full bg-[#FFE2E6] border border-blush-400 flex items-center justify-center font-display font-extrabold text-base text-crimson-700 shrink-0">
                            {donor.bloodGroup}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h4 className="font-display font-extrabold text-sm sm:text-base text-gray-900">{donor.name}</h4>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">✓ Verified</span>
                            </div>
                            <p className="text-xs text-gray-600 mt-0.5">📍 {donor.area}</p>
                            <p className="text-[11px] mt-1 text-emerald-700 font-semibold">
                              ● Available Abhi {donor.lastDonated ? `(Last: ${donor.lastDonated})` : ''}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-blush-200">
                        <a
                          href={waLink(donor.phone, `Assalam-o-Alaikum ${donor.name}, One Bag of Blood par aap ka ${donor.bloodGroup} donor profile dekha. Emergency mein madad chahiye.`)}
                          target="_blank"
                          rel="noreferrer"
                          className="py-2 px-3 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs text-center transition-colors"
                        >
                          WhatsApp
                        </a>
                        <a
                          href={`tel:${normalizePhone(String(donor.phone ?? ''))}`}
                          className="py-2 px-3 rounded-full btn-crimson-glossy text-white font-bold text-xs text-center"
                        >
                          Call Now
                        </a>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* VIEW 3: REQUESTS */}
        {activeView === 'requests' && (
          <div className="animate-tab-in space-y-4 sm:space-y-6">
            <section className="bg-white rounded-[26px] p-5 sm:p-7 shadow-rose-card border border-blush-300/90">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-display font-extrabold text-xl sm:text-2xl text-gray-900">
                    All Urgent &amp; Active Blood Requests
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                    Karachi ke hospitals mein fori blood ki zaroorat — apni sahulat ke mutabiq madad karein.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPostModal(true)}
                  className="btn-crimson-glossy inline-flex items-center justify-center gap-1.5 text-white font-display font-bold text-xs sm:text-sm px-4 sm:px-5 py-2.5 rounded-full cursor-pointer shrink-0"
                >
                  <span>+ Post Blood Request</span>
                </button>
              </div>

              {renderBloodPills()}

              <div className="space-y-3">
                {loadingReq ? (
                  <p className="text-center py-6 text-xs text-gray-500">Requests load ho rahi hain...</p>
                ) : filteredRequests.length === 0 ? (
                  <div className="text-center py-8 px-4 rounded-2xl bg-blush-50 border border-dashed border-blush-400">
                    <p className="font-display font-bold text-sm text-gray-800">Koi active request nahi mili.</p>
                  </div>
                ) : (
                  filteredRequests.map(renderRequestRow)
                )}
              </div>
            </section>
          </div>
        )}

        {/* VIEW 4: BECOME A DONOR */}
        {activeView === 'become' && (
          <div className="animate-tab-in space-y-4 sm:space-y-6">
            <section className="bg-white rounded-[26px] p-5 sm:p-8 shadow-rose-card border border-blush-300/90">
              {!registeredCard ? (
                <div>
                  <div className="mb-5">
                    <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-crimson-700 bg-blush-100 px-3 py-1 rounded-full mb-1.5">
                      Become a Lifesaver
                    </span>
                    <h2 className="font-display font-extrabold text-xl sm:text-2xl text-gray-900">
                      Karachi Donor Network mein Shamil Hon
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                      Apna blood group aur area register karein taake emergency mein qareebi mareezon ki madad ho sake.
                    </p>
                  </div>

                  <form onSubmit={handleBecomeSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-2">Apna Blood Group Chunein *</label>
                      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                        {GROUPS.map((bg) => (
                          <button
                            key={bg}
                            type="button"
                            onClick={() => setRegBlood(bg)}
                            className={`py-2.5 rounded-xl font-display font-extrabold text-xs sm:text-sm border transition-all cursor-pointer ${
                              regBlood === bg
                                ? 'bg-crimson-700 text-white border-crimson-700 shadow-sm'
                                : 'bg-blush-50 text-gray-800 border-blush-300 hover:bg-blush-100'
                            }`}
                          >
                            {bg}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1.5">Poora Naam *</label>
                        <input
                          type="text"
                          required
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Maslan: Bilal Ahmed"
                          className="w-full rounded-xl border border-blush-300 px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-crimson-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1.5">WhatsApp / Mobile Number *</label>
                        <input
                          type="tel"
                          required
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="0300-1234567"
                          className="w-full rounded-xl border border-blush-300 px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-crimson-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1.5">Karachi ka Area *</label>
                      <select
                        value={regArea}
                        onChange={(e) => setRegArea(e.target.value)}
                        className="w-full rounded-xl border border-blush-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-gray-800 focus:outline-none focus:border-crimson-600"
                      >
                        {AREA_LIST.map((a) => (
                          <option key={a} value={a}>{a}</option>
                        ))}
                      </select>
                    </div>

                    <label className="flex items-center justify-between p-4 rounded-2xl bg-blush-50 border border-blush-300/80 cursor-pointer">
                      <div>
                        <p className="text-sm font-bold text-gray-900">Main abhi donate karne ke liye available hoon</p>
                        <p className="text-xs text-gray-500">Emergency requests ke liye call/WhatsApp receive kar sakta hoon</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={regAvail}
                        onChange={(e) => setRegAvail(e.target.checked)}
                        className="w-5 h-5 accent-crimson-700 cursor-pointer"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={regSubmitting}
                      className="w-full btn-crimson-glossy text-white font-display font-bold text-sm sm:text-base py-3.5 rounded-full cursor-pointer disabled:opacity-60"
                    >
                      {regSubmitting ? 'Register ho raha hai...' : 'Register as Blood Donor →'}
                    </button>
                  </form>
                </div>
              ) : (
                <div className="space-y-5 py-2">
                  <div className="text-center">
                    <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold mb-2">
                      ✓ Registration Mukammal!
                    </span>
                    <h3 className="font-display font-extrabold text-xl sm:text-2xl text-gray-900">
                      Aap ka Digital Donor Pass Tayyar Hai
                    </h3>
                  </div>

                  <div className="hero-ruby-bg max-w-md mx-auto rounded-3xl p-6 text-white shadow-hero-glow border border-white/20">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <p className="text-[11px] uppercase tracking-widest text-rose-200 font-bold">One Bag of Blood • Karachi</p>
                        <h4 className="font-display font-extrabold text-xl mt-0.5">{registeredCard.name}</h4>
                      </div>
                      <div className="px-3.5 py-2 rounded-2xl bg-white text-crimson-700 font-display font-extrabold text-xl shadow-md">
                        {registeredCard.bloodGroup}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-rose-100 pt-3 border-t border-white/15">
                      <span>📍 {registeredCard.area}</span>
                      <span className="font-mono font-bold">{registeredCard.phone}</span>
                    </div>
                  </div>

                  <div className="max-w-md mx-auto flex items-center justify-between p-4 rounded-2xl bg-blush-50 border border-blush-300">
                    <div>
                      <p className="text-sm font-bold text-gray-900">
                        {registeredCard.available ? '● Available Abhi (ON)' : '○ Unavailable (OFF)'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {registeredCard.available ? 'Aap list mein nazar aa rahe hain' : 'OFF karne par aap list se hat jate hain'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const next = !registeredCard.available;
                        try {
                          await setAvailability(registeredCard.phone, next);
                          const updated = { ...registeredCard, available: next };
                          setRegisteredCard(updated);
                          localStorage.setItem('obob_donor_profile', JSON.stringify(updated));
                          showToast(next ? 'Availability ON ho gayi.' : 'Availability OFF ho gayi.');
                          loadData();
                        } catch (err) {
                          showToast(err.message || 'Update fail hua.');
                        }
                      }}
                      className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                        registeredCard.available
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                      }`}
                    >
                      {registeredCard.available ? 'Turn OFF' : 'Turn ON'}
                    </button>
                  </div>

                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigateTo('find')}
                      className="btn-crimson-glossy text-white font-display font-bold text-xs sm:text-sm px-6 py-2.5 rounded-full cursor-pointer"
                    >
                      Donor Directory Dekhein
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRegisteredCard(null);
                        localStorage.removeItem('obob_donor_profile');
                      }}
                      className="px-5 py-2.5 rounded-full border border-blush-400 text-crimson-700 font-bold text-xs sm:text-sm hover:bg-blush-50 cursor-pointer"
                    >
                      Register Another
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* VIEW 5: KARACHI BLOOD BANKS + LIVE ROUTE */}
        {activeView === 'banks' && (
          <div className="animate-tab-in space-y-4 sm:space-y-6">
            <section className="bg-white rounded-[26px] p-5 sm:p-7 shadow-rose-card border border-blush-300/90">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <div>
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-crimson-700 bg-blush-100 px-2.5 py-0.5 rounded-full mb-1">
                    24/7 Emergency Centers
                  </span>
                  <h2 className="font-display font-extrabold text-xl sm:text-2xl text-gray-900">
                    Karachi Blood Banks &amp; Live Route
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                    {userLoc
                      ? 'Aap ki live location ke hisab se sab se qareebi Blood Banks upar dikhaye ja rahe hain.'
                      : 'Apni live location allow karein taake qareeb tareen Blood Bank aur uska route mil sake.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={detectLocation}
                  disabled={locLoading}
                  className="btn-crimson-glossy inline-flex items-center justify-center gap-2 text-white font-display font-bold text-xs sm:text-sm px-4 py-2.5 rounded-full cursor-pointer shrink-0 disabled:opacity-60"
                >
                  <span>{locLoading ? 'Detecting...' : userLoc ? '✓ Location Updated' : '📍 Use My Live Location'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {[...KARACHI_BLOOD_BANKS]
                  .map((b) => ({
                    ...b,
                    km: userLoc ? distanceKm(userLoc.lat, userLoc.lng, b.lat, b.lng) : null,
                  }))
                  .sort((a, b) => (a.km ?? 999) - (b.km ?? 999))
                  .map((bank) => (
                    <div
                      key={bank.name}
                      className="rounded-2xl bg-blush-50/75 hover:bg-white border border-blush-300 p-4 flex flex-col justify-between gap-3 transition-all hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display font-extrabold text-sm sm:text-base text-gray-900">
                            {bank.name}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                            {bank.hours}
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 mt-1">
                          📍 {bank.area}
                          {bank.km !== null && (
                            <span className="ml-2 font-bold text-crimson-700">• {bank.km.toFixed(1)} km door</span>
                          )}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-blush-200">
                        <a
                          href={`tel:${bank.phone}`}
                          className="py-2 px-3 rounded-full bg-blush-100 hover:bg-blush-200 text-crimson-700 border border-blush-300 font-bold text-xs text-center"
                        >
                          Call ({bank.phone})
                        </a>
                        <a
                          href={mapsRouteUrl(bank, userLoc)}
                          target="_blank"
                          rel="noreferrer"
                          className="py-2 px-3 rounded-full btn-crimson-glossy text-white font-bold text-xs text-center"
                        >
                          Get Route →
                        </a>
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          </div>
        )}

        {/* FOOTER + ?seed=1 */}
        <footer className="text-center pt-1 pb-4 px-2 space-y-2">
          <p className="text-xs text-gray-500">
            Donor ka number sirf emergency ke liye dikhaya jata hai. Availability OFF karne par aap list se hat jate hain.
          </p>
          {showSeed && (
            <div>
              <button
                type="button"
                onClick={async () => {
                  setSeedMsg('Ho raha hai...');
                  try {
                    await seedDemo();
                    setSeedMsg('Demo data add ho gaya.');
                    loadData();
                  } catch (e) {
                    console.error(e);
                    setSeedMsg(`Error: ${e.message}`);
                  }
                }}
                className="px-4 py-1.5 rounded-full bg-white border border-blush-300 text-xs font-bold text-crimson-700 hover:bg-blush-50 cursor-pointer"
              >
                Demo data daalein
              </button>
              {seedMsg && <p className="text-xs text-gray-600 mt-1">{seedMsg}</p>}
            </div>
          )}
        </footer>
      </main>

      {/* STICKY BOTTOM NAVIGATION BAR */}
      <nav aria-label="Primary Bottom Navigation" className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-lg border-t border-blush-300/80 shadow-[0_-8px_24px_-6px_rgba(217,27,50,0.09)]">
        <div className="max-w-2xl mx-auto px-1 sm:px-6 grid grid-cols-5 h-16 sm:h-[68px]">
          {[
            ['home', 'Home', <path key="h" d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />],
            ['find', 'Find Donor', <><circle key="f1" cx="11" cy="11" r="8" /><line key="f2" x1="21" y1="21" x2="16.65" y2="16.65" /></>],
            ['requests', 'Requests', <path key="r" d="M12 22c1.1 0 2-.9 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z" />],
            ['banks', 'Blood Banks', <path key="bk" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z" />],
            ['become', 'Donate', <path key="b" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />],
          ].map(([id, label, icon]) => {
            const active = activeView === id;
            const isStroke = id === 'find';
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`relative flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-crimson-700 font-bold' : 'text-gray-500 hover:text-crimson-700 font-medium'
                }`}
              >
                {active && <span className="absolute top-0 w-11 h-1 rounded-b-full bg-crimson-700"></span>}
                <div className="relative">
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill={isStroke ? 'none' : 'currentColor'}
                    stroke={isStroke ? 'currentColor' : 'none'}
                    strokeWidth={isStroke ? '2.2' : undefined}
                    strokeLinecap={isStroke ? 'round' : undefined}
                    strokeLinejoin={isStroke ? 'round' : undefined}
                  >
                    {icon}
                  </svg>
                  {id === 'requests' && requests.length > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-crimson-700 text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs">
                      {requests.length}
                    </span>
                  )}
                </div>
                <span className="text-[11px] sm:text-xs">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* HELP MODAL */}
      {helpReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-950/55 backdrop-blur-xs" onClick={() => setHelpReq(null)}>
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-blush-300 relative animate-tab-in" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setHelpReq(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-blush-100 hover:bg-blush-200 text-crimson-700 flex items-center justify-center cursor-pointer"
            >
              ✕
            </button>

            <div className="flex items-center gap-3.5 mb-4">
              <div className="w-14 h-14 rounded-full bg-[#FFE2E6] border border-blush-400 flex items-center justify-center font-display font-extrabold text-xl text-crimson-700 shrink-0">
                {helpReq.bloodGroup}
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-crimson-700">Emergency Blood Response</span>
                <h3 className="font-display font-extrabold text-lg text-gray-900">{helpReq.hospital}</h3>
              </div>
            </div>

            <div className="rounded-2xl bg-blush-50 border border-blush-300 p-4 space-y-2 text-xs mb-4">
              <div className="flex justify-between">
                <span className="text-gray-500">Area &amp; Units:</span>
                <span className="font-bold text-gray-900">{helpReq.area} • {helpReq.units} {helpReq.units > 1 ? 'bags' : 'bag'}</span>
              </div>
              {helpReq.patientName && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Patient:</span>
                  <span className="font-bold text-gray-900">{helpReq.patientName}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-blush-200">
                <span className="text-gray-500">Contact Phone:</span>
                <span className="font-bold text-gray-900">{helpReq.contactPhone}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={waLink(helpReq.contactPhone, `Assalam-o-Alaikum, One Bag of Blood par ${helpReq.hospital} (${helpReq.bloodGroup}) ki request dekhi. Main madad karna chahta hoon.`)}
                target="_blank"
                rel="noreferrer"
                className="py-2.5 px-3 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs text-center"
              >
                WhatsApp
              </a>
              <button
                type="button"
                onClick={() => handleFulfill(helpReq)}
                className="py-2.5 px-3 rounded-full btn-crimson-glossy text-white font-bold text-xs cursor-pointer"
              >
                Mark Fulfilled ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POST REQUEST MODAL */}
      {showPostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-950/55 backdrop-blur-xs" onClick={() => setShowPostModal(false)}>
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-blush-300 relative animate-tab-in max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowPostModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-blush-100 hover:bg-blush-200 text-crimson-700 flex items-center justify-center cursor-pointer"
            >
              ✕
            </button>
            <h3 className="font-display font-extrabold text-lg text-gray-900 mb-1">Post Urgent Blood Request</h3>
            <p className="text-xs text-gray-500 mb-4">Karachi ke qareebi donors ko fori alert dikhaya jayega.</p>

            <form onSubmit={handlePostRequest} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Hospital Name *</label>
                <input
                  required
                  value={newHospital}
                  onChange={(e) => setNewHospital(e.target.value)}
                  placeholder="Maslan: Ziauddin Hospital"
                  className="w-full rounded-xl border border-blush-300 px-3.5 py-2 text-sm focus:outline-none focus:border-crimson-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Patient Name (Optional)</label>
                <input
                  value={newPatient}
                  onChange={(e) => setNewPatient(e.target.value)}
                  placeholder="Patient ka naam"
                  className="w-full rounded-xl border border-blush-300 px-3.5 py-2 text-sm focus:outline-none focus:border-crimson-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Blood Group *</label>
                  <select
                    value={newBlood}
                    onChange={(e) => setNewBlood(e.target.value)}
                    className="w-full rounded-xl border border-blush-300 bg-white px-3 py-2 text-sm font-bold text-gray-800"
                  >
                    {GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Bags Chahiye *</label>
                  <select
                    value={newBags}
                    onChange={(e) => setNewBags(e.target.value)}
                    className="w-full rounded-xl border border-blush-300 bg-white px-3 py-2 text-sm font-bold text-gray-800"
                  >
                    <option value="1">1 bag</option>
                    <option value="2">2 bags</option>
                    <option value="3">3 bags</option>
                    <option value="4">4 bags</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Karachi Area *</label>
                  <select
                    value={newArea}
                    onChange={(e) => setNewArea(e.target.value)}
                    className="w-full rounded-xl border border-blush-300 bg-white px-3 py-2 text-sm font-semibold text-gray-800"
                  >
                    {AREA_LIST.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Urgency *</label>
                  <select
                    value={newUrgency}
                    onChange={(e) => setNewUrgency(e.target.value)}
                    className="w-full rounded-xl border border-blush-300 bg-white px-3 py-2 text-sm font-semibold text-gray-800"
                  >
                    <option value="critical">Critical</option>
                    <option value="urgent">Urgent</option>
                    <option value="planned">Planned</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Attendant Phone *</label>
                <input
                  required
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="0300-1234567"
                  className="w-full rounded-xl border border-blush-300 px-3.5 py-2 text-sm focus:outline-none focus:border-crimson-600"
                />
              </div>
              <button
                type="submit"
                disabled={postSubmitting}
                className="w-full btn-crimson-glossy text-white font-display font-bold text-sm py-3 rounded-full cursor-pointer disabled:opacity-60"
              >
                {postSubmitting ? 'Publish ho raha hai...' : 'Publish Urgent Request →'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PROFILE MODAL */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-950/55 backdrop-blur-xs" onClick={() => setShowProfileModal(false)}>
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-blush-300 relative animate-tab-in" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowProfileModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-blush-100 hover:bg-blush-200 text-crimson-700 flex items-center justify-center cursor-pointer"
            >
              ✕
            </button>
            <div className="mb-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-crimson-700">Emergency Donor Pass</span>
              <h3 className="font-display font-extrabold text-lg text-gray-900">
                {registeredCard ? 'Aap Ka Donor Profile' : 'Donor Registration'}
              </h3>
            </div>
            {registeredCard ? (
              <div className="space-y-4">
                <div className="hero-ruby-bg rounded-2xl p-5 text-white shadow-md">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[11px] text-rose-200 uppercase font-bold">Karachi Verified Member</p>
                      <h4 className="font-display font-extrabold text-xl mt-0.5">{registeredCard.name}</h4>
                      <p className="text-xs text-rose-100 mt-1">📍 {registeredCard.area} • {registeredCard.phone}</p>
                    </div>
                    <div className="px-3.5 py-2 rounded-2xl bg-white text-crimson-700 font-display font-extrabold text-xl flex items-center justify-center shadow-sm">
                      {registeredCard.bloodGroup}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-blush-50 border border-blush-300">
                  <span className="text-xs font-bold text-gray-800">
                    {registeredCard.available ? '● Available Abhi (ON)' : '○ Unavailable (OFF)'}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const next = !registeredCard.available;
                      try {
                        await setAvailability(registeredCard.phone, next);
                        const updated = { ...registeredCard, available: next };
                        setRegisteredCard(updated);
                        localStorage.setItem('obob_donor_profile', JSON.stringify(updated));
                        showToast(next ? 'Availability ON ho gayi.' : 'Availability OFF ho gayi.');
                        loadData();
                      } catch (err) {
                        showToast(err.message || 'Update fail hua.');
                      }
                    }}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      registeredCard.available ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-700'
                    }`}
                  >
                    {registeredCard.available ? 'Turn OFF' : 'Turn ON'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRegisteredCard(null);
                    localStorage.removeItem('obob_donor_profile');
                    showToast('Sign out ho gaye.');
                  }}
                  className="w-full py-2.5 rounded-full border border-blush-400 text-crimson-700 font-display font-bold text-xs hover:bg-blush-50 cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const p = normalizePhone(lookupPhone);
                    if (!phoneOk(p)) {
                      showToast('Sahi mobile number daalein (e.g. 0300-1234567)');
                      return;
                    }
                    setLookupLoading(true);
                    try {
                      const donor = await getDonorByPhone(p);
                      setRegisteredCard(donor);
                      localStorage.setItem('obob_donor_profile', JSON.stringify(donor));
                      setLookupPhone('');
                      showToast(`Khush aamdeed ${donor.name}!`);
                    } catch (err) {
                      showToast(err.message || 'Donor nahi mila.');
                    } finally {
                      setLookupLoading(false);
                    }
                  }}
                  className="space-y-2.5"
                >
                  <label className="block text-xs font-bold text-gray-700">
                    Pehle se registered hain? Phone number daalein:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="tel"
                      required
                      value={lookupPhone}
                      onChange={(e) => setLookupPhone(e.target.value)}
                      placeholder="0300-1234567"
                      className="flex-1 rounded-xl border border-blush-300 px-3.5 py-2 text-sm focus:outline-none focus:border-crimson-600"
                    />
                    <button
                      type="submit"
                      disabled={lookupLoading}
                      className="px-4 py-2 rounded-xl btn-crimson-glossy text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      {lookupLoading ? '...' : 'Open'}
                    </button>
                  </div>
                </form>

                <div className="pt-3 border-t border-blush-200">
                  <p className="text-xs text-gray-600 mb-3">
                    Naye donor hain? Apna Digital Donor Pass banayein:
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileModal(false);
                      navigateTo('become');
                    }}
                    className="w-full py-2.5 rounded-full border border-blush-400 text-crimson-700 font-display font-bold text-xs sm:text-sm hover:bg-blush-50 cursor-pointer"
                  >
                    Become a Donor →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOAST */}
      {toastMsg && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-gray-900 text-white px-4 py-2.5 rounded-full shadow-xl text-xs sm:text-sm font-medium whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
