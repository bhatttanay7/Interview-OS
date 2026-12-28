import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowLeft, ArrowRight, Bell, BookOpen, BriefcaseBusiness, Building2, CalendarDays, Check, CircleHelp, Clock3, Eye, EyeOff, ExternalLink, FileQuestion, FolderPlus, ImagePlus, LayoutDashboard, LogOut, Menu, Plus, Search, ShieldCheck, Sparkles, Trash2, UsersRound, X, } from 'lucide-react';
import { AuthProvider, useAuth } from '../framework/AuthContext';
import { api } from '../repository/ims';
import { FeedbackProvider, useFeedback } from '../framework/FeedbackContext';
import { apiAssetUrl } from '../network/http';
const initialPhases = [
    { phaseType: 'online', title: 'Written interview', mode: 'online', startsAt: '', durationMinutes: 45, location: '', notes: '', questionIds: [], taskId: null },
    { phaseType: 'oral', title: 'Oral interview', mode: 'in_person', startsAt: '', durationMinutes: 30, location: '', notes: '', questionIds: [], taskId: null },
    { phaseType: 'technical', title: 'Tech interview', mode: 'in_person', startsAt: '', durationMinutes: 60, location: '', notes: '', questionIds: [], taskId: null },
];
function AppRoot() {
    const { user, ready } = useAuth();
    if (!ready)
        return <div className="grid min-h-screen place-items-center bg-slate-50 text-sm text-slate-500">Preparing your workspace…</div>;
    return user ? <Workspace /> : <AuthScreen />;
}
export default function App() {
    return <FeedbackProvider><AuthProvider><AppRoot /></AuthProvider></FeedbackProvider>;
}
function AuthScreen() {
    const { signIn, signUp, startupError } = useAuth();
    const [register, setRegister] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [remember, setRemember] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [name, setName] = useState('');
    const [mobileNumber, setMobileNumber] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    async function submit(event) {
        event.preventDefault();
        setError('');
        setBusy(true);
        try {
            if (register)
                await signUp(name, mobileNumber, email, password);
            else
                await signIn(email, password, remember);
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Unable to continue. Please try again.');
        }
        finally {
            setBusy(false);
        }
    }
    return (<main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl items-center">
        <section className="relative hidden min-h-[620px] flex-1 flex-col justify-between overflow-hidden rounded-l-[2rem] bg-gradient-to-br from-[#162b4d] via-[#183256] to-[#0f766e] p-10 text-white lg:flex xl:p-12">
          <Brand light/>
          <div className="relative z-10 max-w-lg">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-blue-100">
              <Sparkles size={14}/> A more structured hiring process
            </div>
            <h1 className="text-5xl font-semibold leading-[1.12] tracking-tight">A clear path from application to offer.</h1>
            <p className="mt-5 max-w-md text-base leading-7 text-blue-100/75">
              Manage candidate requests, interview stages, assessments, and hiring decisions in one workspace.
            </p>
            <div className="mt-10 flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.07] p-4">
              <div className="grid size-11 place-items-center rounded-xl bg-teal-300/15 text-teal-200"><ShieldCheck size={21}/></div>
              <div><p className="text-sm font-medium">Designed for your workflow</p><p className="mt-1 text-xs text-blue-100/70">A consistent view from request through final stage</p></div>
              <ArrowRight className="ml-auto text-blue-100/70" size={18}/>
            </div>
          </div>
          <p className="text-xs text-blue-100/50">INTERVIEWOS · INTERVIEW MANAGEMENT</p>
          <div className="pointer-events-none absolute -left-20 bottom-10 size-72 rounded-full border border-white/10"/>
          <div className="pointer-events-none absolute bottom-28 left-24 size-44 rounded-full border border-white/10"/>
        </section>

        <section className="mx-auto w-full max-w-lg rounded-[2rem] border border-slate-200 bg-white p-7 shadow-[0_24px_80px_-38px_rgba(0,0,0,0.15)] sm:p-11 lg:min-h-[620px] lg:w-1/2 lg:max-w-none lg:rounded-l-none">
          <div className="mb-10 lg:hidden"><Brand /></div>
          {startupError && <div className="mb-5"><ErrorBanner message={startupError}/></div>}
          <div className="mb-8">
            <p className="text-sm font-semibold tracking-[0.12em] text-teal-700">{register ? 'CREATE ACCOUNT' : 'WELCOME BACK'}</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">{register ? 'Create your account' : 'Sign in to InterviewOS'}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {register ? 'Create your profile to explore companies and interview opportunities.' : 'Sign in to continue to your interview workspace.'}
            </p>
          </div>

          <form onSubmit={submit} className="space-y-5">
            {register && <Field label="Full name" value={name} onChange={setName} placeholder="For example, Alex Morgan" autoComplete="name"/>}
            {register && <Field label="Mobile number" type="tel" value={mobileNumber} onChange={setMobileNumber} placeholder="+1 555 010 1234" autoComplete="tel" maxLength={25}/>}
            <Field label="Email address" type="email" value={email} onChange={setEmail} placeholder="you@company.com" autoComplete="email"/>
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Password</label>
              <div className="relative">
                <input required minLength={register ? 8 : undefined} type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={register ? 'new-password' : 'current-password'} className={inputClass + ' pr-12'} placeholder={register ? 'At least 8 characters' : 'Enter your password'}/>
                <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-400 hover:text-slate-700">
                  {showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}
                </button>
              </div>
            </div>
            {!register && <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="size-4 accent-teal-700"/>Keep me signed in on this device</label>}
            {error && <ErrorBanner message={error}/>}
            <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#183256] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#23456f] disabled:cursor-wait disabled:opacity-60">
              {busy ? 'Processing…' : register ? 'Create account' : 'Sign in'} {!busy && <ArrowRight size={16}/>}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-slate-500">
            {register ? 'Already have an account?' : 'New to InterviewOS?'}{' '}
            <button type="button" onClick={() => { setError(''); setRegister((value) => !value); }} className="font-semibold text-teal-700 hover:text-teal-900">
              {register ? 'Sign in' : 'Create an account'}
            </button>
          </p>
          <div className="mt-10 border-t border-slate-100 pt-5 text-center text-xs text-slate-400">
            After signing in, open My profile to register a company or manage your account.
          </div>
        </section>
      </div>
    </main>);
}
const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10';
function Field({ label, value, onChange, placeholder, type = 'text', autoComplete, required = true, minLength, maxLength }) {
    return <div><label className="mb-2 block text-sm font-medium text-slate-700">{label}</label>
    <input required={required} minLength={minLength} maxLength={maxLength} type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} autoComplete={autoComplete} className={inputClass}/></div>;
}
function Brand({ light = false }) {
    return <div className="flex items-center gap-3">
    <div className={`grid size-10 place-items-center rounded-xl ${light ? 'bg-white/15 text-white' : 'bg-[#183256] text-white'}`}><InterviewOSMark/></div>
    <div><p className={`text-lg font-semibold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>InterviewOS</p><p className={`text-[11px] ${light ? 'text-blue-100/65' : 'text-slate-500'}`}>A coordinated interview workspace.</p></div>
  </div>;
}
function InterviewOSMark() {
    return <svg aria-hidden="true" viewBox="0 0 32 32" className="size-6" fill="none">
      <path d="M5.5 7.5h21v15h-9l-6.5 4v-4h-5.5v-15Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round"/>
      <path d="m11 14.5 3.2 3.2 6.8-7" stroke="#5eead4" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>;
}
function Workspace() {
    const { user, signOut } = useAuth();
    const [page, setPage] = useState('overview');
    const [mobileNav, setMobileNav] = useState(false);
    const [stats, setStats] = useState({});
    const [requests, setRequests] = useState([]);
    const [myRequests, setMyRequests] = useState([]);
    const [libraries, setLibraries] = useState([]);
    const [company, setCompany] = useState(null);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [showGuide, setShowGuide] = useState(false);
    const [interviewStartQueue, setInterviewStartQueue] = useState([]);
    const [interviewOpenTarget, setInterviewOpenTarget] = useState(null);
    const seenNotificationIds = useRef(new Set());
    const seenInterviewStartIds = useRef(new Set());
    const hasNotificationSnapshot = useRef(false);
    const audioContextRef = useRef(null);
    const admin = Boolean(user?.companyId);
    const greeting = useMemo(() => user?.name.split(' ')[0] ?? 'there', [user?.name]);
    const playNotificationSound = useCallback(() => {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) {
            console.warn('Notification sound is unavailable in this browser.');
            return;
        }
        try {
            audioContextRef.current ??= new AudioContextClass();
            const context = audioContextRef.current;
            const playTone = () => {
                const oscillator = context.createOscillator();
                const volume = context.createGain();
                const start = context.currentTime;
                oscillator.type = 'sine';
                oscillator.frequency.setValueAtTime(880, start);
                oscillator.frequency.setValueAtTime(660, start + 0.1);
                volume.gain.setValueAtTime(0.0001, start);
                volume.gain.exponentialRampToValueAtTime(0.08, start + 0.015);
                volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
                oscillator.connect(volume);
                volume.connect(context.destination);
                oscillator.start(start);
                oscillator.stop(start + 0.29);
            };
            if (context.state === 'suspended')
                void context.resume().then(playTone).catch((reason) => console.warn('Could not play the notification sound.', reason));
            else
                playTone();
        }
        catch (reason) {
            console.warn('Could not play the notification sound.', reason);
        }
    }, []);
    const applyNotificationSnapshot = useCallback((notificationData) => {
        const incoming = notificationData.notifications ?? [];
        const fresh = incoming.filter((notification) => !seenNotificationIds.current.has(notification.id));
        if (hasNotificationSnapshot.current) {
            fresh.forEach(() => playNotificationSound());
        }
        else {
            incoming.filter((notification) => !notification.read_at &&
                Date.now() - new Date(notification.created_at).getTime() < 60_000)
                .forEach(() => playNotificationSound());
        }
        const startAlerts = incoming.filter((notification) => notification.type === 'interview_start' &&
            (!hasNotificationSnapshot.current || fresh.includes(notification)) &&
            !notification.read_at && !seenInterviewStartIds.current.has(notification.id));
        for (const notification of startAlerts)
            seenInterviewStartIds.current.add(notification.id);
        if (startAlerts.length)
            setInterviewStartQueue((current) => [...current, ...startAlerts]);
        for (const notification of incoming)
            seenNotificationIds.current.add(notification.id);
        hasNotificationSnapshot.current = true;
        setNotifications(incoming);
        setUnreadCount(notificationData.unreadCount);
    }, [playNotificationSound]);
    useEffect(() => () => {
        if (audioContextRef.current && audioContextRef.current.state !== 'closed')
            void audioContextRef.current.close();
    }, []);
    useEffect(() => {
        const unlockAudio = () => {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass)
                return;
            try {
                audioContextRef.current ??= new AudioContextClass();
                if (audioContextRef.current.state === 'suspended')
                    void audioContextRef.current.resume().catch((reason) => console.warn('Could not enable notification audio.', reason));
            }
            catch (reason) {
                console.warn('Could not enable notification audio.', reason);
            }
            window.removeEventListener('pointerdown', unlockAudio);
            window.removeEventListener('keydown', unlockAudio);
        };
        window.addEventListener('pointerdown', unlockAudio);
        window.addEventListener('keydown', unlockAudio);
        return () => {
            window.removeEventListener('pointerdown', unlockAudio);
            window.removeEventListener('keydown', unlockAudio);
        };
    }, []);
    const refresh = useCallback(async () => {
        if (!user)
            return;
        setError('');
        setLoading(true);
        try {
            const [dashboard, notificationData] = await Promise.all([api.dashboard(), api.notifications()]);
            setStats(dashboard.stats);
            applyNotificationSnapshot(notificationData);
            if (admin) {
                const [requestData, libraryData, companyData] = await Promise.all([
                    api.companyRequests(), api.libraries(), api.myCompany(),
                ]);
                setRequests(requestData.requests);
                setMyRequests([]);
                setLibraries(libraryData.libraries);
                setCompany(companyData.company);
            }
            else {
                const requestData = await api.requests();
                setRequests(requestData.requests);
                setMyRequests(requestData.requests);
                setLibraries([]);
                setCompany(null);
            }
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not load your workspace.');
        }
        finally {
            setLoading(false);
        }
    }, [user, admin, applyNotificationSnapshot]);
    useEffect(() => { void refresh(); }, [refresh]);
    useEffect(() => {
        if (!user)
            return undefined;
        let active = true;
        const pollNotifications = async () => {
            try {
                const notificationData = await api.notifications();
                if (active)
                    applyNotificationSnapshot(notificationData);
            }
            catch (reason) {
                if (active)
                    setError(reason instanceof Error ? reason.message : 'Unable to refresh notifications.');
            }
        };
        const timer = window.setInterval(() => { void pollNotifications(); }, 15_000);
        return () => {
            active = false;
            window.clearInterval(timer);
        };
    }, [user, applyNotificationSnapshot]);
    async function acknowledgeInterviewStart(notification) {
        try {
            const result = await api.markNotificationRead(notification.id);
            setNotifications((current) => current.map((item) => item.id === notification.id ? result.notification : item));
            setUnreadCount((current) => Math.max(0, current - (notification.read_at ? 0 : 1)));
            setInterviewStartQueue((current) => current.filter((item) => item.id !== notification.id));
            setError('');
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Unable to update the interview notification.');
        }
    }
    async function goToInterview(notification) {
        const phaseId = notification.event_key?.startsWith('candidate-start:')
            ? notification.event_key.slice('candidate-start:'.length)
            : '';
        if (!phaseId) {
            setError('This interview link is no longer available. Open My interviews to review your schedule.');
            return;
        }
        try {
            const { requests: latestRequests } = await api.requests();
            const targetRequest = latestRequests.find((item) => item.phases.some((phase) => phase.id === phaseId));
            if (!targetRequest) {
                setError('This interview is no longer available. Review your current schedule in My interviews.');
                return;
            }
            setRequests(latestRequests);
            setMyRequests(latestRequests);
            setInterviewOpenTarget({ requestId: targetRequest.id, phaseId, nonce: Date.now() });
            setPage('interviews');
            await acknowledgeInterviewStart(notification);
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Unable to open this interview.');
        }
    }
    const navItems = [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        ...(admin ? [
            { id: 'company-requests', label: 'Company requests', icon: CalendarDays },
        ] : [{ id: 'interviews', label: 'My interviews', icon: CalendarDays }]),
        ...(admin ? [{ id: 'libraries', label: 'Interview Library', icon: BookOpen }] : []),
        ...(!admin ? [{ id: 'companies', label: 'Explore companies', icon: Building2 }] : []),
        { id: 'notifications', label: 'Notifications', icon: Bell },
        { id: 'me', label: 'My profile', icon: UsersRound },
    ];
    return <div className="min-h-screen bg-slate-50 text-slate-900">
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[258px] flex-col border-r border-slate-200/80 bg-white px-5 py-6 lg:flex">
      <Brand />
      <div className="mt-10 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Workspace</div>
      <nav className="mt-3 space-y-1">
        {navItems.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setPage(id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${page === id ? 'bg-[#edf4f5] text-[#17645d]' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
          <Icon size={18} strokeWidth={1.8}/>{label}
          {id === 'company-requests' && Number(stats.pending_requests) > 0 && <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">{stats.pending_requests}</span>}
        </button>)}
      </nav>
      <button type="button" onClick={() => setShowGuide(true)} className="mt-auto rounded-2xl bg-[#f5f7fa] p-4 text-left transition hover:bg-[#edf4f5]" aria-label="Open the InterviewOS usage guide">
        <span className="mb-3 grid size-9 place-items-center rounded-xl bg-white text-teal-700 shadow-sm"><CircleHelp size={18}/></span>
        <span className="block text-sm font-semibold">How to use InterviewOS</span>
        <span className="mt-1 block text-xs leading-5 text-slate-500">Open the step-by-step guide.</span>
      </button>
      <UserCard user={user} onSignOut={signOut}/>
    </aside>

    <div className="lg:pl-[258px]">
      <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200/70 bg-white/90 px-3 backdrop-blur-md sm:px-8 lg:px-10">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <button onClick={() => setMobileNav((value) => !value)} className="grid size-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 lg:hidden" aria-label="Toggle menu"><Menu size={18}/></button>
          <div className="min-w-0"><p className="truncate text-xs text-slate-500">Workspace <span className="mx-1.5 text-slate-300">/</span>{navItems.find((item) => item.id === page)?.label}</p><p className="mt-0.5 truncate text-sm font-semibold">{admin ? `${company?.name ?? 'Company'} workspace` : 'Candidate workspace'}</p></div>
        </div>
        <div className="ml-2 flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500 sm:flex"><span className="size-1.5 rounded-full bg-emerald-500"/>Connected</div>
          <button onClick={() => setPage('notifications')} className="relative grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-slate-800" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}><Bell size={17}/>{unreadCount > 0 && <span className="absolute right-2 top-2 size-1.5 rounded-full bg-teal-500"/>}</button>
          <div className="grid size-9 place-items-center rounded-full bg-[#dcebe8] text-xs font-semibold text-[#17645d]">{initials(user?.name ?? '')}</div>
        </div>
      </header>

      {mobileNav && <nav className="fixed inset-x-0 top-[76px] z-20 border-b border-slate-200 bg-white px-4 py-2 shadow-lg lg:hidden">
        {navItems.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => { setPage(id); setMobileNav(false); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-700 hover:bg-slate-50"><Icon size={17}/>{label}</button>)}
        <button type="button" onClick={() => { setShowGuide(true); setMobileNav(false); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-700 hover:bg-slate-50"><CircleHelp size={17}/>How to use InterviewOS</button>
        <button onClick={() => void signOut()} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-700 hover:bg-slate-50"><LogOut size={17}/>Sign out</button>
      </nav>}

      <main className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500">{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-[28px]">{page === 'overview' ? `Welcome, ${greeting}` : navItems.find((item) => item.id === page)?.label}</h1>
            <p className="mt-1.5 text-sm text-slate-500">{page === 'overview' ? 'Review current activity and upcoming interview milestones.' : page === 'interviews' || page === 'company-requests' ? 'Review requests, scheduled stages, and candidate progress.' : page === 'libraries' ? 'Manage written interview questions and reusable Tech tasks.' : page === 'companies' ? 'Explore company profiles and submit interview requests.' : page === 'notifications' ? 'Review account alerts and interview updates.' : page === 'me' ? 'Manage your profile, company details, and account settings.' : ''}</p>
          </div>
          {page === 'overview' && <button onClick={() => setPage(admin ? 'company-requests' : 'companies')} className="inline-flex items-center gap-2 rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#23456f]">
            {admin ? <><UsersRound size={16}/>Review requests</> : <><Plus size={16}/>Request an interview</>}
          </button>}
        </div>
        {error && <div className="mb-5"><ErrorBanner message={error}/></div>}
        {loading ? <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading workspace data…</div> :
            page === 'overview' ? <Overview admin={admin} stats={stats} requests={requests} setPage={setPage}/> :
                page === 'company-requests' ? <Interviews admin requests={requests} onRefresh={refresh}/> :
                        page === 'interviews' ? <Interviews admin={false} canRequest requests={myRequests} onRefresh={refresh} openTarget={interviewOpenTarget} onTargetHandled={() => setInterviewOpenTarget(null)}/> :
                    page === 'libraries' ? <Libraries libraries={libraries} onRefresh={refresh}/> :
                        page === 'companies' ? <CompanyExplorer companyAdmin={admin} requests={myRequests} onRefresh={refresh}/> :
                            page === 'notifications' ? <NotificationsPage notifications={notifications} unreadCount={unreadCount} onRefresh={refresh}/> :
                                <MePage company={company} companyAdmin={admin} onRefresh={refresh}/>}
      </main>
    </div>
    {showGuide && <HowToUseModal admin={admin} onClose={() => setShowGuide(false)}/>}
    {interviewStartQueue[0] && <InterviewStartAlert notification={interviewStartQueue[0]} onOkay={() => void acknowledgeInterviewStart(interviewStartQueue[0])} onGoToInterview={() => void goToInterview(interviewStartQueue[0])}/>}
  </div>;
}
function InterviewStartAlert({ notification, onOkay, onGoToInterview }) {
    return <div className="fixed inset-0 z-[110] grid place-items-center overflow-y-auto bg-slate-950/55 p-4 backdrop-blur-sm" role="presentation">
      <section role="alertdialog" aria-modal="true" aria-labelledby="interview-start-title" aria-describedby="interview-start-message" className="w-full max-w-md rounded-3xl border border-white/70 bg-white p-6 shadow-2xl sm:p-8">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal-800"><CalendarDays size={25}/></div>
        <p className="mt-5 text-center text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Interview update</p>
        <h2 id="interview-start-title" className="mt-2 text-center text-xl font-semibold text-slate-900">{notification.title}</h2>
        <p id="interview-start-message" className="mt-3 text-center text-sm leading-6 text-slate-600">{notification.message}</p>
        <p className="mt-3 text-center text-xs leading-5 text-slate-500">Open your schedule to review the interview details and join or begin the scheduled stage.</p>
        <div className="mt-7 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={onOkay} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">Okay</button>
          <button type="button" onClick={onGoToInterview} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#183256] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#23456f]"><span>Go to Interview</span><ArrowRight size={16}/></button>
        </div>
      </section>
    </div>;
}
function HowToUseModal({ admin, onClose }) {
    const sections = admin
        ? [
            {
                title: '1. Set up your company',
                text: 'Open Me to create or update your company profile. Your company workspace and its candidate, interview, question, task, and offer data are managed through the connected database.',
            },
            {
                title: '2. Review candidate requests',
                text: 'Open Company requests to review qualifications and the attached certificate. Approve a request to schedule its first stage, reject it to allow a later re-application, or restrict the candidate to prevent future requests to your company. If you propose a different interview type, the candidate must respond before you decide.',
            },
            {
                title: '3. Prepare the Interview Library',
                text: 'Use Written Interview to organize questions and Tech Interview to save task instructions. Select written questions or a saved Tech task when scheduling the corresponding stage.',
            },
            {
                title: '4. Schedule each stage',
                text: 'Schedule stages in order: Written, Oral, then Tech. Written interviews are Live. Choose Live or Local for Oral and Tech; Live stages require a Google Meet link, while Local stages require an address. The next stage becomes available after the candidate passes the previous one.',
            },
            {
                title: '5. Review results and submissions',
                text: 'Review written free-response answers and assign points in the assessment review. Complete Oral interviews with a Passed or Failed result. For Tech interviews, inspect the submitted source code and optional ZIP before recording the result. Candidate code is stored as text and is never executed by the application.',
            },
            {
                title: '6. Send an offer',
                text: 'After a candidate passes the Tech stage, prepare an offer with salary and joining details. Choose Local and provide an address, choose Live, or select Joining later and attach a PDF or DOCX document. The candidate can accept or decline, and you will receive a notification of their response.',
            },
          ]
        : [
            {
                title: '1. Create your profile',
                text: 'Register with your name, mobile number, email address, and password. Your mobile number must be unique after spaces and punctuation are removed.',
            },
            {
                title: '2. Explore companies and apply',
                text: 'Open Explore companies, select a role, provide your qualifications, attach a certificate image, and choose Live or Local as your preferred interview type. You may have one active request with each company while applying to other companies.',
            },
            {
                title: '3. Follow your request status',
                text: 'A company may approve or reject your request, or restrict future requests. Rejection and missed-interview dismissal allow you to apply again; a restriction prevents further requests to that company. If a company proposes a different interview type, approve or decline the proposal in My interviews.',
            },
            {
                title: '4. Attend each stage on time',
                text: 'Stages are scheduled in sequence: Written, Oral, then Tech. Attendance opens at the scheduled time. A stage is dismissed if you do not attend within five minutes. Written interviews are completed in the browser; Live Oral or Tech stages open the provided Google Meet link, and Local stages display the meeting address.',
            },
            {
                title: '5. Submit your work and review results',
                text: 'For a Tech interview, read the task, write your solution, and optionally attach a ZIP archive. Your code is stored for the company to review and is never executed by the application. The company records the result after reviewing your work.',
            },
            {
                title: '6. Respond to an offer',
                text: 'If you pass the Tech stage, the company may send an offer containing salary, joining date, Local address or Live details, or a Joining later document. Review the details and attached document, then accept or decline the offer.',
            },
          ];
    return <Modal title="How to use InterviewOS" subtitle={admin ? 'A practical guide for company administrators' : 'A practical guide for candidates'} onClose={onClose}>
      <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
        {sections.map((section) => <section key={section.title} className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-slate-900">{section.title}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">{section.text}</p>
        </section>)}
        <section className="rounded-xl bg-teal-50 p-4">
          <h3 className="text-sm font-semibold text-teal-950">Notifications and help</h3>
          <p className="mt-2 text-sm leading-6 text-teal-900">Notifications are refreshed while your workspace is open. New updates play a brief tone when your browser permits audio. Interview-start alerts include a direct link to the scheduled stage. Use the Notifications page to review or mark alerts as read.</p>
        </section>
      </div>
      <div className="mt-5 flex justify-end border-t border-slate-100 pt-4"><button type="button" onClick={onClose} className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#23456f]">Close guide</button></div>
    </Modal>;
}
function Overview({ admin, stats, requests, setPage }) {
    const cards = admin
        ? [
            { label: 'Awaiting review', value: stats.pending_requests, hint: 'Candidate requests awaiting a decision', icon: ArrowDownLeft, color: 'amber' },
            { label: 'Scheduled interviews', value: stats.scheduled_interviews, hint: 'Across your candidate pipeline', icon: CalendarDays, color: 'teal' },
            { label: 'Candidate accounts', value: stats.candidates, hint: 'Candidates in your company workspace', icon: UsersRound, color: 'blue' },
            { label: 'Question folders', value: stats.libraries, hint: 'Written interview collections', icon: BookOpen, color: 'violet' },
        ]
        : [
            { label: 'Requests in review', value: stats.pending_requests, hint: 'Awaiting a company decision', icon: Clock3, color: 'amber' },
            { label: 'Scheduled interviews', value: stats.scheduled_interviews, hint: 'Your confirmed interview stages', icon: CalendarDays, color: 'teal' },
            { label: 'Upcoming stages', value: stats.upcoming_phases, hint: 'Scheduled rounds in your pipeline', icon: BriefcaseBusiness, color: 'blue' },
        ];
    const tones = { amber: 'bg-amber-50 text-amber-700', teal: 'bg-teal-50 text-teal-700', blue: 'bg-blue-50 text-blue-700', violet: 'bg-violet-50 text-violet-700' };
    const recent = requests.slice(0, 5);
    return <div className="space-y-6">
    <div className={`grid gap-4 ${admin ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-3'}`}>
      {cards.map(({ label, value, hint, icon: Icon, color }) => <div key={label} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_20px_-15px_rgba(15,23,42,0.24)]">
        <div className="flex items-start justify-between"><div className={`grid size-10 place-items-center rounded-xl ${tones[color]}`}><Icon size={19}/></div><span className="text-[11px] font-medium text-slate-400">DATABASE</span></div>
        <p className="mt-5 text-3xl font-semibold tracking-tight">{value ?? '—'}</p><p className="mt-1 text-sm font-medium text-slate-700">{label}</p><p className="mt-1 text-xs text-slate-500">{hint}</p>
      </div>)}
    </div>

    <div className="grid gap-5 xl:grid-cols-[1.55fr_0.85fr]">
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div><h2 className="text-sm font-semibold">Recent interview activity</h2><p className="mt-1 text-xs text-slate-500">The latest requests, stages, and recorded results</p></div>
          <button onClick={() => setPage(admin ? 'company-requests' : 'interviews')} className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900">View all activity <ArrowRight size={14}/></button>
        </div>
        {recent.length ? <div className="divide-y divide-slate-100">
          {recent.map((item) => {
              const scoreSummary = item.phases
                  .filter((phase) => phase.score != null)
                  .map((phase) => `${phaseLabel(phase.phaseType)}: ${phase.score}/${phase.totalPoints}`)
                  .join(' · ');
              return <div key={item.id} className="flex items-center gap-3 px-5 py-4 sm:px-6">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-600"><BriefcaseBusiness size={17}/></div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.position}</p><p className="mt-1 truncate text-xs text-slate-500">{item.company}{item.candidate_name ? ` · ${item.candidate_name}` : ''}{scoreSummary ? ` · ${scoreSummary}` : ''}</p></div>
            <StatusBadge status={displayRequestStatus(item)}/>
          </div>;
          })}
        </div> : <EmptyState icon={CalendarDays} title="No interview activity yet" text={admin ? 'Candidate requests will appear here when submitted.' : 'Submit an interview request to begin the process.'}/>}
      </section>

      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-[#e8f4f2] text-teal-800"><Sparkles size={19}/></div><div><h2 className="text-sm font-semibold">Interview workflow</h2><p className="mt-1 text-xs text-slate-500">A concise overview of the process</p></div></div>
        <div className="mt-6 space-y-5">
          {[
            { step: '01', title: 'Request', text: 'The candidate submits qualifications and a preferred interview type.' },
            { step: '02', title: 'Schedule', text: 'The company reviews the request and schedules each stage in sequence.' },
            { step: '03', title: 'Evaluate and decide', text: 'Review results, complete the final stage, and share an offer when appropriate.' },
        ].map((item, index) => <div key={item.step} className="flex gap-3">
            <div className="flex flex-col items-center"><span className="grid size-7 place-items-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">{item.step}</span>{index < 2 && <span className="mt-1 h-full min-h-5 w-px bg-slate-200"/>}</div>
            <div className="pb-2"><p className="text-sm font-semibold">{item.title}</p><p className="mt-1 text-xs leading-5 text-slate-500">{item.text}</p></div>
          </div>)}
        </div>
      </section>
    </div>
  </div>;
}
function CompanyExplorer({ companyAdmin, requests, onRefresh }) {
    const [companies, setCompanies] = useState([]);
    const [error, setError] = useState('');
    const [selectedCompany, setSelectedCompany] = useState('');
    const [page, setPage] = useState(1);
    useEffect(() => {
        let active = true;
        api.companies()
            .then(({ companies: result }) => { if (active)
            setCompanies(result); })
            .catch((reason) => { if (active)
            setError(reason instanceof Error ? reason.message : 'Could not load companies.'); });
        return () => { active = false; };
    }, []);
    const pageCompanies = paginateItems(companies, page, 9);
    const activeRequests = requests.filter((request) => ['requested', 'approved', 'scheduled'].includes(request.status));
    return <div className="space-y-5">
    {error && <ErrorBanner message={error}/>}
    {companyAdmin && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Your account administers a company, so interview requests to other companies are disabled.</div>}
    {!companyAdmin && activeRequests.length > 0 && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">You can have one active request per company. You can still request interviews from other companies.</div>}
    {companies.length ? <><div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{pageCompanies.map((company) => <article key={company.id} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
      {company.media.length ? <CompanyImageCarousel images={company.media} companyName={company.name}/> : <div className="grid h-48 place-items-center bg-gradient-to-br from-slate-100 to-teal-50 text-teal-800"><Building2 size={40} strokeWidth={1.4}/></div>}
      <div className="p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="text-base font-semibold">{company.name}</h2><p className="mt-1 text-xs text-teal-800">{company.industry}</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-600">{company.location}</span></div>
        <p className="mt-3 line-clamp-3 min-h-12 text-sm leading-6 text-slate-600">{company.description || 'Review this company profile and available interview opportunities.'}</p>
        {company.website && <a href={company.website} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs font-medium text-teal-800 hover:underline">Visit company website</a>}
        {(() => {
            const restricted = requests.some((request) => request.company_id === company.id && request.status === 'restricted');
            const alreadyRequested = activeRequests.some((request) => request.company_id === company.id);
            const disabled = companyAdmin || alreadyRequested || restricted;
            return <button disabled={disabled} onClick={() => setSelectedCompany(company.id)} className="mt-5 w-full rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#23456f] disabled:cursor-not-allowed disabled:bg-slate-300">{companyAdmin ? 'Requests unavailable for company admins' : restricted ? 'Request restricted by company' : alreadyRequested ? 'Request already in progress' : 'Request an interview'}</button>;
        })()}
      </div>
    </article>)}</div><Pagination page={page} pageSize={9} totalItems={companies.length} onPageChange={setPage}/></> : !error && <EmptyState icon={Building2} title="No companies are available" text="Company profiles will appear here when they have been registered."/>}
    {selectedCompany && <RequestModal requests={requests} initialCompanyId={selectedCompany} onClose={() => setSelectedCompany('')} onDone={async () => { setSelectedCompany(''); await onRefresh(); }}/>}
  </div>;
}
function CompanyImageCarousel({ images, companyName }) {
    const [activeIndex, setActiveIndex] = useState(0);
    useEffect(() => {
        setActiveIndex(0);
        if (images.length < 2)
            return undefined;
        const timer = window.setInterval(() => {
            setActiveIndex((index) => (index + 1) % images.length);
        }, 3500);
        return () => window.clearInterval(timer);
    }, [images]);
    return <div className="relative h-48 overflow-hidden bg-slate-100" aria-label={`${companyName} photos`}>
      {images.map((image, index) => <img key={image.id} src={apiAssetUrl(image.url)} alt={`${companyName} photo ${index + 1}`} className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${index === activeIndex ? 'opacity-100' : 'opacity-0'}`}/>)}
      {images.length > 1 && <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-hidden="true">
        {images.map((image, index) => <span key={image.id} className={`size-1.5 rounded-full shadow ${index === activeIndex ? 'bg-white' : 'bg-white/50'}`}/>)}
      </div>}
    </div>;
}
function MePage({ company, companyAdmin, onRefresh }) {
    const { user, registerCompany, signOut } = useAuth();
    const { confirm, notify } = useFeedback();
    const [details, setDetails] = useState({ name: '', industry: '', location: '', website: '', description: '' });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [mediaBusy, setMediaBusy] = useState(false);
    const [mediaPage, setMediaPage] = useState(1);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPasswords, setShowPasswords] = useState(false);
    const [passwordBusy, setPasswordBusy] = useState(false);
    const [passwordError, setPasswordError] = useState('');
    const [passwordNotice, setPasswordNotice] = useState('');
    const [showDeleteAccount, setShowDeleteAccount] = useState(false);
    const visibleMedia = paginateItems(company?.media ?? [], mediaPage, 6);
    useEffect(() => {
        if (company)
            setDetails({ name: company.name, industry: company.industry, location: company.location, website: company.website, description: company.description });
    }, [company]);
    function update(field, value) {
        setDetails((current) => ({ ...current, [field]: value }));
    }
    async function saveCompany(event) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setNotice('');
        try {
            if (companyAdmin) {
                await api.updateCompany(details);
                await onRefresh();
                setNotice('Company profile updated.');
            }
            else {
                await registerCompany(details);
                setNotice('Company registered. Your account now has company administrator access.');
            }
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not save your company profile.');
        }
        finally {
            setBusy(false);
        }
    }
    async function uploadMedia(event) {
        const files = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = '';
        if (!files.length)
            return;
        setMediaBusy(true);
        setError('');
        setNotice('');
        try {
            await api.uploadCompanyMedia(files);
            await onRefresh();
            setNotice('Company images uploaded.');
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not upload company images.');
        }
        finally {
            setMediaBusy(false);
        }
    }
    async function removeMedia(mediaId) {
        setError('');
        setNotice('');
        try {
            await api.deleteCompanyMedia(mediaId);
            await onRefresh();
            setNotice('Company image removed.');
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not remove company image.');
        }
    }
    async function clearCompanyMedia() {
        const accepted = await confirm({
            title: 'Clear all company images?',
            message: 'Every image in your public company profile will be permanently removed.',
            confirmLabel: 'Clear images',
        });
        if (!accepted)
            return;
        setMediaBusy(true);
        setError('');
        try {
            const result = await api.clearCompanyMedia();
            await onRefresh();
            notify('success', `${result.deleted} company image${result.deleted === 1 ? '' : 's'} removed.`);
        }
        catch (reason) {
            const message = reason instanceof Error ? reason.message : 'Could not clear company images.';
            setError(message);
            notify('error', message);
        }
        finally {
            setMediaBusy(false);
        }
    }
    async function changePassword(event) {
        event.preventDefault();
        setPasswordError('');
        setPasswordNotice('');
        if (newPassword !== confirmPassword) {
            setPasswordError('New password and confirmation do not match.');
            return;
        }
        setPasswordBusy(true);
        try {
            const result = await api.changePassword(currentPassword, newPassword);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setPasswordNotice(result.message);
        }
        catch (reason) {
            setPasswordError(reason instanceof Error ? reason.message : 'Could not change your password.');
        }
        finally {
            setPasswordBusy(false);
        }
    }
    return <div className="mx-auto max-w-3xl space-y-5">
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="grid size-11 place-items-center rounded-xl bg-teal-50 text-teal-800"><UsersRound size={20}/></div><div><h2 className="text-sm font-semibold">{user?.name}</h2><p className="mt-1 text-xs text-slate-500">{user?.mobileNumber ? `${user.mobileNumber} · ` : ''}{user?.email}</p></div></div><button type="button" onClick={() => void signOut()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><LogOut size={16}/>Sign out</button></div>
    </section>
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
      <div className="mb-5"><h2 className="text-base font-semibold">{companyAdmin ? 'Company profile' : 'Register a company'}</h2><p className="mt-1 text-sm leading-6 text-slate-500">{companyAdmin ? 'Your public profile is shown to candidates exploring companies.' : 'Register your company to become its administrator. Company administrators cannot request interviews at other companies.'}</p></div>
      {error && <div className="mb-4"><ErrorBanner message={error}/></div>}{notice && <p className="mb-4 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">{notice}</p>}
      <form onSubmit={saveCompany} className="grid gap-4 sm:grid-cols-2">
        <Field label="Company name" value={details.name} onChange={(value) => update('name', value)} placeholder="For example, Northstar Labs"/>
        <Field label="Industry" value={details.industry} onChange={(value) => update('industry', value)} placeholder="For example, Software"/>
        <Field label="Location" value={details.location} onChange={(value) => update('location', value)} placeholder="City, country"/>
        <Field label="Website (optional)" required={false} value={details.website} onChange={(value) => update('website', value)} placeholder="https://example.com"/>
        <div className="sm:col-span-2"><label className="mb-2 block text-sm font-medium text-slate-700">Company description (optional)</label><textarea rows={4} maxLength={2000} value={details.description} onChange={(event) => update('description', event.target.value)} className={inputClass + ' resize-y'} placeholder="Tell candidates about your company and the roles you hire for."/></div>
        <div className="sm:col-span-2"><button disabled={busy} className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : companyAdmin ? 'Save company profile' : 'Register company'}</button></div>
      </form>
    </section>
    <section className="rounded-2xl border border-red-200 bg-red-50/50 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-base font-semibold text-red-900">Delete account</h2><p className="mt-1 max-w-xl text-sm leading-6 text-red-800/80">Permanently remove your account and associated company, interview, library, and notification data. This cannot be undone.</p></div><button type="button" onClick={() => setShowDeleteAccount(true)} className="inline-flex items-center gap-2 rounded-xl border border-red-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-red-800 hover:bg-red-100"><Trash2 size={16}/>Delete account</button></div>
    </section>
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-semibold">Change password</h2><p className="mt-1 text-sm leading-6 text-slate-500">Enter your current password and choose a new password with at least 8 characters.</p></div><button type="button" onClick={() => setShowPasswords((visible) => !visible)} className="text-xs font-semibold text-teal-800 hover:text-teal-950">{showPasswords ? 'Hide passwords' : 'Show passwords'}</button></div>
      {passwordError && <div className="mb-4"><ErrorBanner message={passwordError}/></div>}{passwordNotice && <p className="mb-4 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">{passwordNotice}</p>}
      <form onSubmit={changePassword} className="space-y-4">
        <Field label="Current password" type={showPasswords ? 'text' : 'password'} autoComplete="current-password" maxLength={128} value={currentPassword} onChange={setCurrentPassword} placeholder="Enter your current password"/>
        <Field label="New password" type={showPasswords ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={128} value={newPassword} onChange={setNewPassword} placeholder="At least 8 characters"/>
        <Field label="Confirm new password" type={showPasswords ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={128} value={confirmPassword} onChange={setConfirmPassword} placeholder="Re-enter the new password"/>
        <button disabled={passwordBusy} className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{passwordBusy ? 'Updating…' : 'Update password'}</button>
      </form>
    </section>
    {companyAdmin && <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold">Company media</h2><p className="mt-1 text-sm text-slate-500">JPEG, PNG, or WebP images up to 5 MB each (maximum 8 per upload).</p></div><div className="flex gap-2">{company?.media?.length > 0 && <button type="button" onClick={() => void clearCompanyMedia()} disabled={mediaBusy} className="rounded-xl border border-red-200 px-3.5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">Clear all</button>}<label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><ImagePlus size={16}/>{mediaBusy ? 'Uploading…' : 'Add images'}<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={mediaBusy} onChange={uploadMedia} className="sr-only"/></label></div></div>
      {company?.media?.length ? <><div className="mt-5 grid gap-3 sm:grid-cols-2">{visibleMedia.map((image) => <div key={image.id} className="group relative overflow-hidden rounded-xl border border-slate-100"><img src={apiAssetUrl(image.url)} alt={image.filename} className="h-44 w-full object-cover"/><div className="flex items-center justify-between gap-2 p-3"><span className="truncate text-xs text-slate-600">{image.filename}</span><button type="button" onClick={() => removeMedia(image.id)} aria-label={`Remove ${image.filename}`} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 size={15}/></button></div></div>)}</div><Pagination page={mediaPage} pageSize={6} totalItems={company.media.length} onPageChange={setMediaPage}/></> : <div className="mt-5 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">No company images have been uploaded.</div>}
    </section>}
    {showDeleteAccount && <DeleteAccountModal onClose={() => setShowDeleteAccount(false)}/>}
  </div>;
}
function DeleteAccountModal({ onClose }) {
    const { deleteAccount } = useAuth();
    const [currentPassword, setCurrentPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    async function submit(event) {
        event.preventDefault();
        setError('');
        if (confirmation !== 'DELETE') {
            setError('Type DELETE exactly to confirm account deletion.');
            return;
        }
        setBusy(true);
        try {
            await deleteAccount(currentPassword);
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not delete the account.');
            setBusy(false);
        }
    }
    return <Modal title="Delete your account?" subtitle="This permanently deletes your account and its company data." onClose={onClose}>
    <form onSubmit={submit} className="space-y-4">
      <Field label="Current password" type="password" autoComplete="current-password" maxLength={128} value={currentPassword} onChange={setCurrentPassword} placeholder="Confirm your password"/>
      <Field label="Type DELETE to confirm" value={confirmation} onChange={setConfirmation} placeholder="DELETE"/>
      {error && <ErrorBanner message={error}/>}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button><button disabled={busy || confirmation !== 'DELETE'} className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50">{busy ? 'Deleting…' : 'Permanently delete account'}</button></div>
    </form>
  </Modal>;
}
function NotificationsPage({ notifications, unreadCount, onRefresh }) {
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [page, setPage] = useState(1);
    const pageNotifications = paginateItems(notifications, page, 10);
    const { confirm, notify } = useFeedback();
    async function markAsRead(notificationId) {
        setError('');
        setBusy(true);
        try {
            await api.markNotificationRead(notificationId);
            await onRefresh();
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not update this notification.');
        }
        finally {
            setBusy(false);
        }
    }
    async function markAllAsRead() {
        setError('');
        setBusy(true);
        try {
            await api.markAllNotificationsRead();
            await onRefresh();
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not update notifications.');
        }
        finally {
            setBusy(false);
        }
    }
    async function clearAll() {
        const accepted = await confirm({
            title: 'Clear all notifications?',
            message: 'This permanently removes all of your notifications.',
            confirmLabel: 'Clear all',
        });
        if (!accepted)
            return;
        setError('');
        setBusy(true);
        try {
            const result = await api.clearNotifications();
            await onRefresh();
            notify('success', `${result.deleted} notification${result.deleted === 1 ? '' : 's'} cleared.`);
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not clear notifications.');
            notify('error', reason instanceof Error ? reason.message : 'Could not clear notifications.');
        }
        finally {
            setBusy(false);
        }
    }
    return <div className="space-y-5">
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6"><div><h2 className="text-sm font-semibold">Account notifications</h2><p className="mt-1 text-xs text-slate-500">{unreadCount ? `${unreadCount} unread` : 'You are all caught up.'}</p></div><div className="flex gap-2"><button type="button" onClick={markAllAsRead} disabled={busy || !unreadCount} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Mark all as read</button><button type="button" onClick={clearAll} disabled={busy || !notifications.length} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40">Clear all</button></div></div>
      {error && <div className="p-5"><ErrorBanner message={error}/></div>}
      {notifications.length ? <div className="divide-y divide-slate-100">{pageNotifications.map((notification) => <article key={notification.id} className={`flex gap-3 px-5 py-5 sm:px-6 ${notification.read_at ? '' : 'bg-teal-50/40'}`}>
        <div className={`grid size-10 shrink-0 place-items-center rounded-xl ${notification.type === 'login_failure' ? 'bg-amber-100 text-amber-800' : 'bg-teal-100 text-teal-800'}`}><Bell size={17}/></div>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold">{notification.title}</h3>{!notification.read_at && <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-semibold text-teal-800">New</span>}</div><p className="mt-1.5 text-sm leading-6 text-slate-600">{notification.message}</p><p className="mt-2 text-xs text-slate-400">{new Date(notification.created_at).toLocaleString()}</p></div>
        {!notification.read_at && <button type="button" disabled={busy} onClick={() => markAsRead(notification.id)} className="self-center rounded-lg px-2.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50">Mark read</button>}
      </article>)}</div> : <div className="p-8"><EmptyState icon={Bell} title="No notifications to display" text="Account alerts and interview updates will appear here."/></div>}
    </section>
    <Pagination page={page} pageSize={10} totalItems={notifications.length} onPageChange={setPage}/>
  </div>;
}
function Interviews({ admin, canRequest = !admin, requests, onRefresh, openTarget = null, onTargetHandled }) {
    const [showRequest, setShowRequest] = useState(false);
    const [scheduleRequest, setScheduleRequest] = useState(null);
    const [scheduleFocusPhaseId, setScheduleFocusPhaseId] = useState(null);
    const [detailRequest, setDetailRequest] = useState(null);
    const [deleteBusy, setDeleteBusy] = useState(false);
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(1);
    const { confirm, notify } = useFeedback();
    useEffect(() => {
        if (!openTarget || admin)
            return;
        const targetRequest = requests.find((request) => request.id === openTarget.requestId);
        if (targetRequest) {
            setScheduleRequest(targetRequest);
            setScheduleFocusPhaseId(openTarget.phaseId);
            onTargetHandled?.();
        }
    }, [admin, onTargetHandled, openTarget, requests]);
    const activeCompanyCount = new Set(requests
        .filter(isRequestActive)
        .map((request) => request.company_id)).size;
    const filtered = requests.filter((request) => `${request.company} ${request.position} ${request.candidate_name ?? ''} ${request.status} ${displayRequestStatus(request)}`.toLowerCase().includes(query.toLowerCase()));
    const pageRequests = paginateItems(filtered, page, 10);
    async function deletePendingRequest(request) {
        const accepted = await confirm({
            title: 'Delete this interview request?',
            message: 'Only pending requests can be removed by the company administrator. This action cannot be undone.',
            confirmLabel: 'Delete request',
        });
        if (!accepted)
            return;
        setDeleteBusy(true);
        try {
            await api.deleteRequest(request.id);
            await onRefresh();
            notify('success', 'Interview request deleted.');
        }
        catch (reason) {
            notify('error', reason instanceof Error ? reason.message : 'Could not delete the interview request.');
        }
        finally {
            setDeleteBusy(false);
        }
    }
    return <div className="space-y-5">
    {canRequest && activeCompanyCount > 0 && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">You have active requests with {activeCompanyCount} {activeCompanyCount === 1 ? 'company' : 'companies'}. You can still request interviews from other companies.</div>}
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
      <div className="relative min-w-[220px] flex-1 sm:max-w-sm"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search company, role, candidate…" className={inputClass + ' pl-9'}/></div>
      {canRequest && <button onClick={() => setShowRequest(true)} className="inline-flex items-center gap-2 rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#23456f]"><Plus size={16}/>New request</button>}
    </div>
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
      <div className="hidden grid-cols-[1.4fr_1.2fr_0.8fr_0.8fr_auto] gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 md:grid">
        <span>Role & company</span><span>{admin ? 'Candidate' : 'Interview stages'}</span><span>Requested</span><span>Status</span><span>Action</span>
      </div>
      {filtered.length ? <div className="divide-y divide-slate-100">{pageRequests.map((request) => <div key={request.id} className="grid gap-3 px-5 py-5 md:grid-cols-[1.4fr_1.2fr_0.8fr_0.8fr_auto] md:items-center md:gap-4 md:px-6">
        <div className="flex items-center gap-3"><div className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><BriefcaseBusiness size={17}/></div><div><p className="text-sm font-semibold">{request.position}</p><p className="mt-1 text-xs text-slate-500">{request.company}</p></div></div>
        <div className="text-sm text-slate-600">{admin ? <><p className="font-medium">{request.candidate_name}</p><p className="mt-1 text-xs text-slate-500">{request.candidate_email}</p></> : request.phases.length ? <div className="flex flex-wrap gap-1.5">{request.phases.map((phase) => <span key={phase.id} className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600">{phase.title}</span>)}</div> : <span className="text-xs text-slate-400">Stages not scheduled yet</span>}</div>
        <p className="text-xs text-slate-500">{formatDate(request.created_at)}</p><StatusBadge status={displayRequestStatus(request)}/>
        <div className="flex items-center gap-1 md:justify-end"><button onClick={() => admin ? setDetailRequest(request) : setScheduleRequest(request)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">{admin ? request.status === 'requested' ? 'Review' : 'Details' : 'Details'}<ArrowRight size={13}/></button>{admin && request.status === 'requested' && <button type="button" disabled={deleteBusy} onClick={() => void deletePendingRequest(request)} aria-label={`Delete ${request.position} request`} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"><Trash2 size={15}/></button>}</div>
        {request.message && <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600 md:col-span-5"><span className="font-semibold">Note: </span>{request.message}</p>}
        {request.phases.length > 0 && <div className="space-y-2 md:col-span-5">{request.phases.map((phase) => <div key={phase.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-100 px-3 py-2 text-xs text-slate-600"><CalendarDays size={14} className="text-teal-700"/><span className="font-semibold">{phase.title}</span><span>{formatDate(phase.startsAt)}</span><span>{phase.durationMinutes} min</span><StatusBadge status={phase.status}/>{phase.score != null && <span className="font-semibold text-teal-800">Score: {phase.score} / {phase.totalPoints}{phase.passed === null ? '' : phase.passed ? ' · Passed' : ' · Failed'}</span>}{phase.location && <span>· {phase.location}</span>}</div>)}</div>}
      </div>)}</div> : <EmptyState icon={CalendarDays} title={query ? 'No matching interviews' : 'No interview requests yet'} text={query ? 'Adjust your search criteria and try again.' : admin ? 'Candidate requests will appear here when submitted.' : 'Submit an interview request to begin the process.'}/>}
    </section>
    <Pagination page={page} pageSize={10} totalItems={filtered.length} onPageChange={setPage}/>
    {showRequest && <RequestModal requests={requests} onClose={() => setShowRequest(false)} onDone={async () => { setShowRequest(false); await onRefresh(); }}/> }
    {scheduleRequest && <ScheduleModal request={scheduleRequest} admin={admin} focusPhaseId={scheduleFocusPhaseId} onClose={() => { setScheduleRequest(null); setScheduleFocusPhaseId(null); }} onDone={async () => { setScheduleRequest(null); setScheduleFocusPhaseId(null); await onRefresh(); }}/>}
    {detailRequest && <RequestDetailModal request={detailRequest} onClose={() => setDetailRequest(null)} onRefresh={onRefresh} onSchedule={(requestToSchedule) => { setScheduleRequest(requestToSchedule); setDetailRequest(null); }}/>}
  </div>;
}
function RequestModal({ onClose, onDone, initialCompanyId = '', requests = [] }) {
    const [companies, setCompanies] = useState([]);
    const [companyId, setCompanyId] = useState(initialCompanyId);
    const [position, setPosition] = useState('');
    const [message, setMessage] = useState('');
    const [qualification, setQualification] = useState('');
    const [certificate, setCertificate] = useState(null);
    const [preferredMode, setPreferredMode] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const unavailableCompanyIds = new Set(requests
        .filter((request) => isRequestActive(request) || request.status === 'restricted')
        .map((request) => request.company_id));
    const selectedCompanyUnavailable = unavailableCompanyIds.has(companyId);
    useEffect(() => {
        let active = true;
        api.companies()
            .then(({ companies: result }) => {
                if (!active)
                    return;
                setCompanies(result);
                if (!initialCompanyId) {
                    const availableCompany = result.find((item) => !unavailableCompanyIds.has(item.id));
                    if (availableCompany)
                        setCompanyId(availableCompany.id);
                }
            })
            .catch((reason) => {
                if (active)
                    setError(reason instanceof Error ? reason.message : 'Could not load companies.');
            });
        return () => { active = false; };
    }, [initialCompanyId, requests]);
    async function submit(event) {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            await api.createRequest({ companyId, position, message, qualification, preferredMode, certificate });
            await onDone();
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not send request.');
        }
        finally {
            setBusy(false);
        }
    }
    return <Modal title="Request an interview" subtitle="Share your qualifications and attach a certificate image for the company to review." onClose={onClose}><form onSubmit={submit} className="space-y-4">
    <div><label className="mb-2 block text-sm font-medium text-slate-700">Company</label><select required value={companyId} onChange={(event) => setCompanyId(event.target.value)} className={inputClass}><option value="">Select a company</option>{companies.map((item) => <option key={item.id} value={item.id} disabled={unavailableCompanyIds.has(item.id)}>{item.name} · {item.location}{unavailableCompanyIds.has(item.id) ? ' · request unavailable' : ''}</option>)}</select>{companies.length === 0 && <p className="mt-1.5 text-xs text-slate-500">No registered companies are available yet.</p>}{selectedCompanyUnavailable && <p className="mt-1.5 text-xs text-amber-700">You already have an active request with this company, or the company has restricted requests.</p>}</div>
    <Field label="Role or position" value={position} onChange={setPosition} placeholder="For example, Frontend Engineer"/>
    <div><label className="mb-2 block text-sm font-medium text-slate-700">Preferred interview type</label><div className="grid grid-cols-2 gap-2">{[['live', 'Live'], ['local', 'Local']].map(([value, label]) => <button key={value} type="button" aria-pressed={preferredMode === value} onClick={() => setPreferredMode(value)} className={`rounded-xl border px-4 py-3 text-sm font-semibold ${preferredMode === value ? 'border-teal-600 bg-teal-50 text-teal-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{label}</button>)}</div><p className="mt-1 text-xs text-slate-500">Choose one type. The company may propose the other type before approving your request.</p></div>
    <div><label className="mb-2 block text-sm font-medium text-slate-700">Qualifications</label><textarea required minLength={2} maxLength={2000} rows={3} value={qualification} onChange={(event) => setQualification(event.target.value)} className={inputClass + ' resize-y'} placeholder="Degree, field of study, and relevant qualifications"/></div>
    <div><label className="mb-2 block text-sm font-medium text-slate-700">Certificate image</label><input required type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setCertificate(event.target.files?.[0] ?? null)} className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700"/><p className="mt-1 text-xs text-slate-500">JPEG, PNG, or WebP, up to 5 MB.</p></div>
    <div><label className="mb-2 block text-sm font-medium text-slate-700">Message to the company <span className="font-normal text-slate-400">(optional)</span></label><textarea rows={3} value={message} onChange={(event) => setMessage(event.target.value)} className={inputClass + ' resize-y'} placeholder="Share your availability or any additional information."/></div>
    {error && <ErrorBanner message={error}/>}
    <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button><button disabled={busy || !companies.length || !companyId || selectedCompanyUnavailable || !preferredMode || !certificate} className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Sending…' : 'Send request'}</button></div>
  </form></Modal>;
}
function ScheduleModal({ request, admin, onClose, onDone, focusPhaseId = null }) {
    const phaseOrder = ['online', 'oral', 'technical'];
    const nextPhaseType = phaseOrder[request.phases.length] ?? 'online';
    const phaseTemplate = initialPhases.find((item) => item.phaseType === nextPhaseType) ?? initialPhases[0];
    const [phase, setPhase] = useState(() => ({
        ...phaseTemplate,
        mode: nextPhaseType === 'online' ? 'online' : request.preferred_mode === 'live' ? 'online' : 'in_person',
        questionIds: [],
    }));
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [attendanceBusy, setAttendanceBusy] = useState(false);
    const [attendanceError, setAttendanceError] = useState('');
    const [modeResponseBusy, setModeResponseBusy] = useState(false);
    const [modeResponseError, setModeResponseError] = useState('');
    const [questionBank, setQuestionBank] = useState([]);
    const [questionPage, setQuestionPage] = useState(1);
    const [technicalTasks, setTechnicalTasks] = useState([]);
    const [assessmentPhase, setAssessmentPhase] = useState(null);
    const [technicalSubmissionPhase, setTechnicalSubmissionPhase] = useState(null);
    const [now, setNow] = useState(Date.now());
    const { confirm, notify } = useFeedback();
    useEffect(() => {
        if (!admin)
            return;
        let active = true;
        const load = phase.phaseType === 'online' ? api.questionBank() : phase.phaseType === 'technical' ? api.technicalTasks() : null;
        if (load) {
            load.then((result) => {
                if (!active)
                    return;
                if (phase.phaseType === 'online')
                    setQuestionBank(result.questions);
                else
                    setTechnicalTasks(result.tasks);
            }).catch((reason) => {
                if (active)
                    setError(reason instanceof Error ? reason.message : 'Could not load interview library items.');
            });
        }
        return () => { active = false; };
    }, [admin, phase.phaseType]);
    useEffect(() => {
        if (admin)
            return undefined;
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, [admin]);
    useEffect(() => {
        if (admin || !focusPhaseId)
            return undefined;
        const frame = window.requestAnimationFrame(() => {
            document.getElementById(`interview-phase-${focusPhaseId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        return () => window.cancelAnimationFrame(frame);
    }, [admin, focusPhaseId]);
    async function respondToTypeChange(response) {
        setModeResponseBusy(true);
        setModeResponseError('');
        try {
            await api.respondToInterviewType(request.id, response);
            await onDone();
        }
        catch (reason) {
            setModeResponseError(reason instanceof Error ? reason.message : 'Could not respond to the interview type change.');
        }
        finally {
            setModeResponseBusy(false);
        }
    }
    if (!admin) {
        if (assessmentPhase)
            return <AssessmentModal phase={assessmentPhase} onClose={() => setAssessmentPhase(null)}/>;
        if (technicalSubmissionPhase)
            return <TechnicalSubmissionModal phase={technicalSubmissionPhase} onClose={() => setTechnicalSubmissionPhase(null)} onDone={onDone}/>;
        async function attend(phase) {
            setAttendanceBusy(true);
            setAttendanceError('');
            try {
                await api.attendPhase(phase.id);
                if (phase.mode === 'online' && phase.location)
                    window.location.assign(phase.location);
                else
                    await onDone();
            }
            catch (reason) {
                setAttendanceError(reason instanceof Error ? reason.message : 'Could not record interview attendance.');
            }
            finally {
                setAttendanceBusy(false);
            }
        }
        async function respondToOffer(response) {
            if (response === 'rejected') {
                const accepted = await confirm({
                    title: 'Decline this job offer?',
                    message: 'The company will be notified that you declined the offer.',
                    confirmLabel: 'Decline offer',
                });
                if (!accepted)
                    return;
            }
            setAttendanceBusy(true);
            setAttendanceError('');
            try {
                const result = await api.respondToOffer(request.id, response);
                notify('success', result.message);
                await onDone();
            }
            catch (reason) {
                setAttendanceError(reason instanceof Error ? reason.message : 'Could not respond to this job offer.');
            }
            finally {
                setAttendanceBusy(false);
            }
        }
        return <Modal title={request.position} subtitle={`${request.company} · ${displayRequestStatus(request)}`} onClose={onClose}>
      <div className="space-y-3">
        <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Preferred interview type: <span className="font-semibold">{request.preferred_mode === 'local' ? 'Local' : 'Live'}</span></p>
        {request.mode_change_status === 'pending' && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="text-sm font-semibold text-amber-900">The company asked to change your interview type to {request.proposed_mode === 'local' ? 'Local' : 'Live'}.</p><p className="mt-1 text-xs leading-5 text-amber-800">Approve the change to approve the interview request, or decline to keep your original preference.</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={modeResponseBusy} onClick={() => void respondToTypeChange('approve')} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{modeResponseBusy ? 'Sending…' : 'Approve change'}</button><button type="button" disabled={modeResponseBusy} onClick={() => void respondToTypeChange('decline')} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">Decline change</button></div>{modeResponseError && <div className="mt-3"><ErrorBanner message={modeResponseError}/></div>}</div>}
        {request.mode_change_status === 'declined' && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">You declined the requested type change. The company will decide whether to approve or reject the request.</p>}
        {request.offer && <section className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold text-emerald-950">Job offer</h3><StatusBadge status={request.offer.response}/></div>
          <dl className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
            <div><dt className="text-xs text-slate-500">Salary</dt><dd className="font-medium">{request.offer.salary}</dd></div>
            <div><dt className="text-xs text-slate-500">Joining type</dt><dd className="font-medium">{request.offer.joiningMode === 'later' ? 'Joining later' : request.offer.joiningMode === 'live' ? 'Live' : 'Local'}</dd></div>
            {request.offer.joiningDate && <div><dt className="text-xs text-slate-500">Joining date</dt><dd className="font-medium">{formatDate(`${request.offer.joiningDate}T00:00:00`)}</dd></div>}
            {request.offer.address && <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Address</dt><dd className="whitespace-pre-wrap font-medium">{request.offer.address}</dd></div>}
          </dl>
          {request.offer.documentFilename && <button type="button" disabled={attendanceBusy} onClick={async () => {
              try {
                  const file = await api.offerDocument(request.id);
                  downloadBlob(file, request.offer.documentFilename);
              }
              catch (reason) {
                  setAttendanceError(reason instanceof Error ? reason.message : 'Could not download the offer document.');
              }
          }} className="mt-3 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-900 disabled:opacity-50">Download {request.offer.documentFilename}</button>}
          {request.offer.response === 'pending' && <div className="mt-4 flex flex-wrap gap-2 border-t border-emerald-200 pt-3"><button type="button" disabled={attendanceBusy} onClick={() => void respondToOffer('accepted')} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Accept offer</button><button type="button" disabled={attendanceBusy} onClick={() => void respondToOffer('rejected')} className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50">Decline offer</button></div>}
        </section>}
        {!request.phases.length && <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">{request.status === 'approved' ? 'Your request is approved. The company will schedule the Written interview.' : `This request is ${request.status}.`}</p>}
        {request.phases.map((phase) => {
                const startsAt = new Date(phase.startsAt).getTime();
                const canAttend = phase.status === 'scheduled' && now >= startsAt && now < startsAt + 5 * 60_000;
                const isWritten = phase.phaseType === 'online';
                const assessmentCanOpen = Boolean(phase.attemptStatus) || canAttend;
                const attendanceLabel = phase.status === 'dismissed' || now >= startsAt + 5 * 60_000
                    ? 'Attendance window closed'
                    : now < startsAt ? `Available ${formatDate(phase.startsAt)}` : 'Mark attended';
                return <div key={phase.id} id={`interview-phase-${phase.id}`} className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-2"><p className="font-semibold">{phaseLabel(phase.phaseType)}</p><StatusBadge status={phase.status}/></div>
            <p className="mt-2 text-sm text-slate-600">{formatDate(phase.startsAt)} · {phase.durationMinutes} minutes · {phase.mode === 'online' ? 'Live' : 'Local'}</p>
            {phase.location && phase.mode === 'in_person' && <p className="mt-1 text-sm text-slate-500">{phase.location}</p>}
            {phase.notes && <p className="mt-2 text-sm text-slate-600">{phase.notes}</p>}
            {phase.score != null && <p className="mt-2 text-sm font-semibold text-teal-800">Score: {phase.score} / {phase.totalPoints}{phase.passed === null ? '' : phase.passed ? ' · Passed' : ' · Failed'}</p>}
            {phase.passed != null && phase.score == null && <p className={`mt-2 text-sm font-semibold ${phase.passed ? 'text-emerald-700' : 'text-red-700'}`}>{phase.passed ? 'Passed' : 'Failed'}</p>}
            {isWritten && phase.status !== 'dismissed' && <button disabled={!assessmentCanOpen} onClick={() => setAssessmentPhase(phase)} className="mt-3 rounded-lg bg-[#183256] px-3 py-2 text-xs font-semibold text-white hover:bg-[#23456f] disabled:cursor-not-allowed disabled:bg-slate-300">{phase.attemptStatus && phase.attemptStatus !== 'in_progress' ? 'View Written interview score' : phase.status === 'in_progress' ? 'Continue Written interview' : canAttend ? 'Start Written interview' : attendanceLabel}</button>}
            {!isWritten && phase.status === 'scheduled' && <button disabled={!canAttend || attendanceBusy} onClick={() => void attend(phase)} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#183256] px-3 py-2 text-xs font-semibold text-white hover:bg-[#23456f] disabled:cursor-not-allowed disabled:bg-slate-300">{canAttend ? phase.mode === 'online' ? `Join ${phaseLabel(phase.phaseType)}` : 'Mark attended' : attendanceLabel}{canAttend && phase.mode === 'online' && <ExternalLink size={13}/>}</button>}
            {phase.phaseType === 'technical' && phase.status === 'in_progress' && <div className="mt-3"><button type="button" onClick={() => setTechnicalSubmissionPhase(phase)} className="rounded-lg bg-[#183256] px-3 py-2 text-xs font-semibold text-white">{phase.technicalSubmissionStatus ? 'Update Tech submission' : 'Submit Tech work'}</button>{phase.technicalSubmissionStatus && <p className="mt-2 text-xs text-emerald-700">Your latest Tech submission was received.</p>}</div>}
            {phase.status === 'in_progress' && phase.phaseType !== 'technical' && <p className="mt-3 text-xs font-medium text-blue-700">Attendance confirmed. The company will record your result after the interview.</p>}
          </div>;
            })}
        {attendanceError && <ErrorBanner message={attendanceError}/>}
      </div>
    </Modal>;
    }
    async function submit(event) {
        event.preventDefault();
        if (!phase.startsAt) {
            setError('Choose a date and time for this interview stage.');
            return;
        }
        if (new Date(phase.startsAt).getTime() <= Date.now()) {
            setError('Interview dates must be in the future.');
            return;
        }
        if (phase.phaseType === 'online' && !phase.questionIds.length) {
            setError('Select at least one question for the Written interview.');
            return;
        }
        if (phase.phaseType === 'technical' && !phase.taskId) {
            setError('Select a task from the Tech Interview library.');
            return;
        }
        setBusy(true);
        setError('');
        try {
            await api.schedule(request.id, { ...phase, startsAt: new Date(phase.startsAt).toISOString() });
            await onDone();
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not schedule this interview.');
        }
        finally {
            setBusy(false);
        }
    }
    return <Modal title={`Schedule · ${request.position}`} onClose={onClose} subtitle={`${request.company} · ${request.candidate_name ?? ''}`}>
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-xl border border-slate-200 p-3.5">
        <div className="mb-3 flex items-center gap-2"><span className="grid size-6 place-items-center rounded-lg bg-teal-50 text-[10px] font-bold text-teal-800">0{request.phases.length + 1}</span><p className="text-sm font-semibold">{phase.title}</p></div>
        <p className="mb-3 text-xs leading-5 text-slate-500">Only this stage is scheduled now. A candidate must pass it before the next stage can be arranged.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="mb-1.5 block text-xs font-medium text-slate-600">Date & time</label><input required type="datetime-local" value={phase.startsAt} onChange={(event) => setPhase((item) => ({ ...item, startsAt: event.target.value }))} className={inputClass + ' py-2.5'}/></div>
          <div><label className="mb-1.5 block text-xs font-medium text-slate-600">Duration (minutes)</label><input type="number" min={5} max={480} value={phase.durationMinutes} onChange={(event) => setPhase((item) => ({ ...item, durationMinutes: Number(event.target.value) }))} className={inputClass + ' py-2.5'}/></div>
          <div><label className="mb-1.5 block text-xs font-medium text-slate-600">Interview type</label>{phase.phaseType === 'online' ? <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">Live · Written interview</div> : <select value={phase.mode} onChange={(event) => setPhase((item) => ({ ...item, mode: event.target.value, location: '' }))} className={inputClass}><option value="in_person">Local</option><option value="online">Live</option></select>}</div>
          {phase.phaseType !== 'online' && <div><label className="mb-1.5 block text-xs font-medium text-slate-600">{phase.mode === 'online' ? 'Google Meet link' : 'Local interview location'}</label><input required value={phase.location} onChange={(event) => setPhase((item) => ({ ...item, location: event.target.value }))} className={inputClass + ' py-2.5'} placeholder={phase.mode === 'online' ? 'https://meet.google.com/…' : 'Building, room, and address'}/></div>}
        </div>
        {phase.phaseType === 'technical' && <div className="mt-4"><label className="mb-1.5 block text-xs font-medium text-slate-600">Tech Interview task</label>{technicalTasks.length ? <select required value={phase.taskId ?? ''} onChange={(event) => setPhase((item) => ({ ...item, taskId: event.target.value || null }))} className={inputClass}><option value="">Choose a saved task</option>{technicalTasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select> : <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Create a task in Interview Library → Tech Interview before scheduling.</p>}{phase.taskId && <p className="mt-2 text-xs leading-5 text-slate-500">{technicalTasks.find((task) => task.id === phase.taskId)?.description}</p>}</div>}
        {phase.phaseType !== 'online' && <div className="mt-4"><label className="mb-1.5 block text-xs font-medium text-slate-600">Additional instructions <span className="font-normal text-slate-400">(optional)</span></label><textarea rows={2} value={phase.notes} onChange={(event) => setPhase((item) => ({ ...item, notes: event.target.value }))} className={inputClass + ' resize-y'} placeholder="Share anything the candidate should prepare"/></div>}
        {phase.phaseType === 'online' && <fieldset className="mt-4 border-t border-slate-100 pt-3">
          <legend className="text-xs font-semibold text-slate-700">Written Interview questions</legend>
          {questionBank.length ? <><div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
            {paginateItems(questionBank, questionPage, 8).map((question) => <label key={question.id} className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-2 hover:bg-slate-50">
              <input type="checkbox" checked={phase.questionIds.includes(question.id)} onChange={(event) => setPhase((item) => ({ ...item, questionIds: event.target.checked ? [...item.questionIds, question.id] : item.questionIds.filter((id) => id !== question.id) }))} className="mt-0.5 accent-teal-700"/>
              <span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium text-slate-700">{question.prompt}</span><span className="mt-1 block text-[10px] text-slate-400">{question.library_name} · {question.question_type} · {question.points} points · {question.timer_seconds}s</span></span>
            </label>)}
          </div><Pagination page={questionPage} pageSize={8} totalItems={questionBank.length} onPageChange={setQuestionPage}/></> : <p className="mt-2 text-xs text-amber-700">Create at least one question in Interview Library → Written Interview before scheduling.</p>}
        </fieldset>}
      </div>
      {error && <ErrorBanner message={error}/>}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button><button disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : <><Check size={15}/>Schedule this stage</>}</button></div>
    </form>
  </Modal>;
}
function RequestDetailModal({ request, onClose, onRefresh, onSchedule }) {
    const [reviewPhase, setReviewPhase] = useState(null);
    const [outcomePhase, setOutcomePhase] = useState(null);
    const [technicalReviewPhase, setTechnicalReviewPhase] = useState(null);
    const [offerModalOpen, setOfferModalOpen] = useState(false);
    const [certificateUrl, setCertificateUrl] = useState('');
    const [certificateError, setCertificateError] = useState('');
    const [certificatePreview, setCertificatePreview] = useState(false);
    const [decisionBusy, setDecisionBusy] = useState(false);
    const [decisionError, setDecisionError] = useState('');
    const [typeChangeBusy, setTypeChangeBusy] = useState(false);
    const { confirm, notify } = useFeedback();
    useEffect(() => {
        let objectUrl = '';
        let active = true;
        if (request.certificate_filename) {
            api.requestCertificate(request.id)
                .then((blob) => {
                    if (!active)
                        return;
                    objectUrl = URL.createObjectURL(blob);
                    setCertificateUrl(objectUrl);
                })
                .catch((reason) => {
                    if (active)
                        setCertificateError(reason instanceof Error ? reason.message : 'Could not load the certificate.');
                });
        }
        return () => {
            active = false;
            if (objectUrl)
                URL.revokeObjectURL(objectUrl);
        };
    }, [request.id, request.certificate_filename]);
    if (reviewPhase)
        return <AssessmentReviewModal phase={reviewPhase} onClose={() => setReviewPhase(null)} onDone={async () => { await onRefresh(); onClose(); }}/>;
    if (outcomePhase)
        return <PassFailModal phase={outcomePhase} onClose={() => setOutcomePhase(null)} onDone={async () => { await onRefresh(); onClose(); }}/>;
    if (technicalReviewPhase)
        return <TechnicalReviewModal phase={technicalReviewPhase} onClose={() => setTechnicalReviewPhase(null)} onDone={async () => { await onRefresh(); onClose(); }}/>;
    if (offerModalOpen)
        return <OfferModal request={request} onClose={() => setOfferModalOpen(false)} onDone={async () => { await onRefresh(); onClose(); }}/>;
    async function decide(decision) {
        if (decision !== 'approve') {
            const accepted = await confirm({
                title: decision === 'reject' ? 'Reject this interview request?' : 'Restrict this candidate?',
                message: decision === 'restrict'
                    ? 'This candidate will not be able to request another interview with your company.'
                    : 'The candidate may submit another interview request after rejection.',
                confirmLabel: decision === 'reject' ? 'Reject request' : 'Restrict candidate',
            });
            if (!accepted)
                return;
        }
        setDecisionBusy(true);
        setDecisionError('');
        try {
            const result = await api.decideRequest(request.id, decision);
            await onRefresh();
            notify('success', result.message);
            onClose();
            if (decision === 'approve')
                onSchedule({ ...request, status: 'approved' });
        }
        catch (reason) {
            setDecisionError(reason instanceof Error ? reason.message : 'Could not update this interview request.');
        }
        finally {
            setDecisionBusy(false);
        }
    }
    async function proposeTypeChange() {
        setTypeChangeBusy(true);
        setDecisionError('');
        try {
            const result = await api.proposeInterviewType(request.id);
            notify('success', result.message);
            await onRefresh();
            onClose();
        }
        catch (reason) {
            setDecisionError(reason instanceof Error ? reason.message : 'Could not request an interview type change.');
        }
        finally {
            setTypeChangeBusy(false);
        }
    }
    const latestPhase = request.phases[request.phases.length - 1];
    const canScheduleNext = latestPhase?.passed === true && request.phases.length < 3 && request.status === 'scheduled';
    const canScheduleFirst = request.status === 'approved' && request.phases.length === 0;
    return <>
    <Modal title={request.position} subtitle={`${request.company} · ${request.candidate_name ?? ''} · ${displayRequestStatus(request)}`} onClose={onClose}>
    {request.message && <p className="mb-4 rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-600">{request.message}</p>}
    <section className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <h3 className="text-sm font-semibold">Candidate details</h3>
      <p className="mt-2 text-sm text-slate-700">{request.candidate_name} · {request.candidate_email}</p>
      {request.candidate_mobile && <p className="mt-1 text-xs text-slate-600">Mobile: {request.candidate_mobile}</p>}
      <p className="mt-2 text-xs text-slate-600">Preferred interview type: <span className="font-semibold">{request.preferred_mode === 'local' ? 'Local' : 'Live'}</span></p>
      {request.mode_change_status === 'pending' && <p className="mt-2 rounded-lg bg-amber-50 p-2.5 text-xs leading-5 text-amber-900">Waiting for the candidate to approve or decline a change to {request.proposed_mode === 'local' ? 'Local' : 'Live'}.</p>}
      {request.mode_change_status === 'declined' && <p className="mt-2 rounded-lg bg-amber-50 p-2.5 text-xs leading-5 text-amber-900">The candidate declined the type change. You can approve the original {request.preferred_mode === 'local' ? 'Local' : 'Live'} preference or reject the request.</p>}
      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Qualifications</p>
      <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{request.qualification || 'No qualification details provided.'}</p>
      {request.certificate_filename && <div className="mt-3">
        <p className="text-xs font-semibold text-slate-600">Certificate · {request.certificate_filename}</p>
        {certificateError ? <p className="mt-1 text-xs text-red-700">{certificateError}</p> : certificateUrl ? <><button type="button" onClick={() => setCertificatePreview(true)} className="mt-2 block cursor-zoom-in rounded-lg focus:outline-none focus:ring-4 focus:ring-teal-600/20"><img src={certificateUrl} alt={`Qualification certificate for ${request.candidate_name}; open full-size preview`} className="max-h-64 max-w-full rounded-lg border border-slate-200 object-contain"/></button><button type="button" onClick={() => setCertificatePreview(true)} className="mt-2 text-xs font-semibold text-teal-800 hover:underline">Open full-size certificate</button></> : <p className="mt-1 text-xs text-slate-500">Loading certificate…</p>}
      </div>}
      {request.offer && <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-emerald-950">Job offer sent</p><StatusBadge status={request.offer.response}/></div><p className="mt-2 text-xs text-emerald-900">Salary: {request.offer.salary} · {request.offer.joiningMode === 'later' ? 'Joining later' : request.offer.joiningMode === 'live' ? 'Live' : 'Local'}{request.offer.joiningDate ? ` · ${formatDate(`${request.offer.joiningDate}T00:00:00`)}` : ''}</p></div>}
    </section>
    <div className="space-y-3">
      {request.phases.map((phase) => <div key={phase.id} className="rounded-xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{phase.title}</p><StatusBadge status={phase.status}/></div>
        <p className="mt-2 text-sm text-slate-600">{formatDate(phase.startsAt)} · {phase.durationMinutes} minutes · {phase.mode === 'online' ? 'Live' : 'Local'}</p>
        {phase.location && phase.mode === 'in_person' && <p className="mt-1 text-xs text-slate-500">{phase.location}</p>}
        {phase.score != null && <p className="mt-2 text-sm font-semibold text-teal-800">Score: {phase.score} / {phase.totalPoints} · {phase.passed ? 'Passed' : 'Failed'}</p>}
        {phase.passed != null && phase.score == null && <p className={`mt-2 text-sm font-semibold ${phase.passed ? 'text-emerald-700' : 'text-red-700'}`}>{phase.passed ? 'Passed' : 'Failed'}</p>}
        {phase.phaseType === 'online' && phase.attemptStatus && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div><p className="text-xs font-medium text-slate-700">Assessment: {phase.attemptStatus === 'awaiting_review' ? 'Needs review' : phase.attemptStatus === 'graded' ? 'Graded' : 'In progress'}</p>{phase.score != null && <p className="mt-1 text-xs text-slate-500">Current score {phase.score} / {phase.totalPoints}</p>}</div>
          <button onClick={() => setReviewPhase(phase)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">{phase.attemptStatus === 'awaiting_review' ? 'Review answers' : 'View results'}</button>
        </div>}
        {phase.phaseType === 'oral' && phase.status === 'in_progress' && phase.passed == null && <button type="button" onClick={() => setOutcomePhase(phase)} className="mt-3 rounded-lg bg-[#183256] px-3 py-2 text-xs font-semibold text-white hover:bg-[#23456f]">Complete Oral interview</button>}
        {phase.phaseType === 'technical' && phase.status === 'in_progress' && phase.passed == null && (phase.technicalSubmissionStatus
            ? <button type="button" onClick={() => setTechnicalReviewPhase(phase)} className="mt-3 rounded-lg bg-[#183256] px-3 py-2 text-xs font-semibold text-white hover:bg-[#23456f]">Review Tech submission</button>
            : <p className="mt-3 text-xs text-amber-700">Waiting for the candidate to submit Tech work.</p>)}
        {phase.phaseType === 'technical' && phase.status === 'completed' && phase.passed === true && !request.offer && <button type="button" onClick={() => setOfferModalOpen(true)} className="mt-3 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800">Prepare job offer</button>}
      </div>)}
    </div>
    {decisionError && <div className="mt-4"><ErrorBanner message={decisionError}/></div>}
    {request.status === 'requested' && request.mode_change_status === 'none' && <div className="mt-4 border-t border-slate-100 pt-4"><button type="button" disabled={typeChangeBusy} onClick={() => void proposeTypeChange()} className="w-full rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50">{typeChangeBusy ? 'Sending request…' : `Ask candidate to switch to ${request.preferred_mode === 'live' ? 'Local' : 'Live'}`}</button></div>}
    {request.status === 'requested' && request.mode_change_status !== 'pending' && <div className="mt-4 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-3">
      <button type="button" disabled={decisionBusy} onClick={() => void decide('approve')} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">Approve</button>
      <button type="button" disabled={decisionBusy} onClick={() => void decide('reject')} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Reject</button>
      <button type="button" disabled={decisionBusy} onClick={() => void decide('restrict')} className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">Restrict</button>
    </div>}
    {(canScheduleFirst || canScheduleNext) && <div className="mt-4 flex justify-end"><button type="button" onClick={() => onSchedule(request)} className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#23456f]">{canScheduleFirst ? 'Schedule Written interview' : 'Schedule next interview'}</button></div>}
    </Modal>
    {certificatePreview && certificateUrl && <div role="dialog" aria-modal="true" aria-label="Full-size qualification certificate" className="fixed inset-0 z-[60] grid place-items-center overflow-auto bg-slate-950/80 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget)
        setCertificatePreview(false); }}>
      <div className="flex max-h-[95vh] w-full max-w-5xl flex-col rounded-2xl bg-white p-4 shadow-2xl sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-3"><p className="truncate text-sm font-semibold">{request.certificate_filename}</p><button type="button" onClick={() => setCertificatePreview(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close certificate preview"><X size={18}/></button></div>
        <div className="min-h-0 flex-1 overflow-auto rounded-xl bg-slate-100 p-2 text-center"><img src={certificateUrl} alt={`Full-size qualification certificate for ${request.candidate_name}`} className="mx-auto max-h-[75vh] max-w-full object-contain"/></div>
        <a href={certificateUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex w-fit items-center gap-2 text-xs font-semibold text-teal-800 hover:underline">Open original in a new tab <ExternalLink size={14}/></a>
      </div>
    </div>}
    </>;
}
function TechnicalSubmissionModal({ phase, onClose, onDone }) {
    const [sourceCode, setSourceCode] = useState('');
    const [archive, setArchive] = useState(null);
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const { notify } = useFeedback();
    useEffect(() => {
        let active = true;
        api.candidateTechnicalSubmission(phase.id).then((submission) => {
            if (active)
                setSourceCode(submission.source_code);
        }).catch((reason) => {
            if (active && reason?.status !== 404)
                setError(reason instanceof Error ? reason.message : 'Could not load your previous submission.');
        }).finally(() => { if (active)
            setLoading(false); });
        return () => { active = false; };
    }, [phase.id]);
    async function submit(event) {
        event.preventDefault();
        if (!sourceCode.trim()) {
            setError('Write your solution before submitting.');
            return;
        }
        setBusy(true);
        setError('');
        try {
            await api.submitTechnicalWork(phase.id, sourceCode, archive);
            notify('success', 'Your Tech interview submission was sent to the company.');
            await onDone();
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not submit your Tech interview work.');
        }
        finally {
            setBusy(false);
        }
    }
    return <Modal title="Submit Tech interview work" subtitle={`${phase.title} · ${phase.durationMinutes} minutes`} onClose={onClose}>
      {phase.notes && <div className="mb-4 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-700">{phase.notes}</div>}
      {loading ? <p className="text-sm text-slate-500">Loading your previous work…</p> : <form onSubmit={submit} className="space-y-4">
        <div><label className="mb-2 block text-sm font-medium text-slate-700">Your code</label><textarea required maxLength={100000} rows={14} value={sourceCode} onChange={(event) => setSourceCode(event.target.value)} className={inputClass + ' resize-y font-mono text-xs'} placeholder="Write your solution here…"/><p className="mt-1 text-xs text-slate-500">Up to 100,000 characters. Your code is stored for review and is never executed.</p></div>
        <div><label className="mb-2 block text-sm font-medium text-slate-700">Optional ZIP attachment</label><input type="file" accept=".zip,application/zip,application/x-zip-compressed" onChange={(event) => setArchive(event.target.files?.[0] ?? null)} className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700"/><p className="mt-1 text-xs text-slate-500">ZIP files up to 10 MB. {archive?.name ?? ''}</p></div>
        {error && <ErrorBanner message={error}/>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button><button disabled={busy} className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Submitting…' : 'Submit work'}</button></div>
      </form>}
    </Modal>;
}

function PassFailModal({ phase, onClose, onDone }) {
    const [passed, setPassed] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    async function submit(event) {
        event.preventDefault();
        if (passed === null) {
            setError('Choose whether the candidate passed or failed.');
            return;
        }
        setBusy(true);
        setError('');
        try {
            await api.completePhase(phase.id, passed);
            await onDone();
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not complete this interview.');
        }
        finally {
            setBusy(false);
        }
    }
    return <Modal title={`Complete · ${phase.title}`} onClose={onClose} subtitle="Record the candidate’s result for this stage.">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3"><button type="button" aria-pressed={passed === true} onClick={() => setPassed(true)} className={`rounded-xl border px-4 py-4 text-sm font-semibold ${passed === true ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>Passed</button><button type="button" aria-pressed={passed === false} onClick={() => setPassed(false)} className={`rounded-xl border px-4 py-4 text-sm font-semibold ${passed === false ? 'border-red-600 bg-red-50 text-red-900' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>Failed</button></div>
        {error && <ErrorBanner message={error}/>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button><button disabled={busy || passed === null} className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Complete interview'}</button></div>
      </form>
    </Modal>;
}

function TechnicalReviewModal({ phase, onClose, onDone }) {
    const [submission, setSubmission] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [passed, setPassed] = useState(null);
    const { notify } = useFeedback();
    useEffect(() => {
        let active = true;
        api.technicalSubmission(phase.id).then((result) => {
            if (active)
                setSubmission(result);
        }).catch((reason) => {
            if (active)
                setError(reason instanceof Error ? reason.message : 'Could not load the Tech submission.');
        }).finally(() => { if (active)
            setLoading(false); });
        return () => { active = false; };
    }, [phase.id]);
    async function downloadArchive() {
        try {
            const file = await api.technicalArchive(phase.id);
            downloadBlob(file, submission.archive_filename);
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not download the ZIP archive.');
        }
    }
    async function complete() {
        if (passed === null)
            return;
        setBusy(true);
        setError('');
        try {
            await api.completePhase(phase.id, passed);
            notify('success', `Tech interview marked ${passed ? 'passed' : 'failed'}.`);
            await onDone();
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not record the Tech interview result.');
        }
        finally {
            setBusy(false);
        }
    }
    return <Modal title="Review Tech interview" subtitle={submission?.candidate_name ?? phase.title} onClose={onClose}>
      {loading ? <p className="text-sm text-slate-500">Loading the candidate’s submission…</p> : error && !submission ? <ErrorBanner message={error}/> : submission && <>
        <p className="mb-3 text-xs text-slate-500">Submitted {new Date(submission.submitted_at).toLocaleString()}. Candidate code is displayed as text and is never executed.</p>
        <pre className="max-h-[45vh] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-950 p-4 text-xs leading-5 text-slate-100">{submission.source_code}</pre>
        {submission.archive_filename && <button type="button" onClick={() => void downloadArchive()} className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Download {submission.archive_filename}</button>}
        <div className="mt-4 grid grid-cols-2 gap-3"><button type="button" aria-pressed={passed === true} onClick={() => setPassed(true)} className={`rounded-xl border px-4 py-3 text-sm font-semibold ${passed === true ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-700'}`}>Passed</button><button type="button" aria-pressed={passed === false} onClick={() => setPassed(false)} className={`rounded-xl border px-4 py-3 text-sm font-semibold ${passed === false ? 'border-red-600 bg-red-50 text-red-900' : 'border-slate-200 text-slate-700'}`}>Failed</button></div>
        {error && <div className="mt-3"><ErrorBanner message={error}/></div>}
        <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button><button type="button" disabled={busy || passed === null} onClick={() => void complete()} className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Complete Tech interview'}</button></div>
      </>}
    </Modal>;
}

function OfferModal({ request, onClose, onDone }) {
    const [joiningDate, setJoiningDate] = useState('');
    const [salary, setSalary] = useState('');
    const [joiningMode, setJoiningMode] = useState('live');
    const [address, setAddress] = useState('');
    const [document, setDocument] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const { notify } = useFeedback();
    async function submit(event) {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            const result = await api.createOffer(request.id, { joiningDate, salary, joiningMode, address, document });
            notify('success', result.message);
            await onDone();
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not send the job offer.');
        }
        finally {
            setBusy(false);
        }
    }
    return <Modal title="Prepare job offer" subtitle={`${request.candidate_name} · ${request.position}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Salary and pay period" value={salary} onChange={setSalary} maxLength={100} placeholder="For example, 80,000 USD per year"/>
        <div><label className="mb-2 block text-sm font-medium text-slate-700">Joining type</label><select value={joiningMode} onChange={(event) => setJoiningMode(event.target.value)} className={inputClass}><option value="live">Live</option><option value="local">Local</option><option value="later">Joining later</option></select></div>
        {joiningMode !== 'later' && <div><label className="mb-2 block text-sm font-medium text-slate-700">Joining date</label><input required type="date" min={new Date().toISOString().slice(0, 10)} value={joiningDate} onChange={(event) => setJoiningDate(event.target.value)} className={inputClass}/></div>}
        {joiningMode === 'local' && <div><label className="mb-2 block text-sm font-medium text-slate-700">Joining address</label><textarea required maxLength={500} rows={3} value={address} onChange={(event) => setAddress(event.target.value)} className={inputClass + ' resize-y'} placeholder="Office address"/></div>}
        {joiningMode === 'later' && <div><label className="mb-2 block text-sm font-medium text-slate-700">Joining document</label><input required type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => setDocument(event.target.files?.[0] ?? null)} className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700"/><p className="mt-1 text-xs text-slate-500">PDF or DOCX, up to 10 MB. This document will be available to the candidate.</p></div>}
        {error && <ErrorBanner message={error}/>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button><button disabled={busy || !salary.trim()} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Sending…' : 'Send offer'}</button></div>
      </form>
    </Modal>;
}
function AssessmentReviewModal({ phase, onClose, onDone }) {
    const [data, setData] = useState(null);
    const [points, setPoints] = useState({});
    const [answerPage, setAnswerPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        api.assessmentResults(phase.id)
            .then((result) => {
            setData(result);
            setPoints(Object.fromEntries(result.answers.filter((answer) => answer.question_type !== 'mcq').map((answer) => [answer.question_id, answer.awarded_points])));
        })
            .catch((reason) => setError(reason instanceof Error ? reason.message : 'Could not load assessment results.'))
            .finally(() => setLoading(false));
    }, [phase.id]);
    async function submitReview(event) {
        event.preventDefault();
        if (!data)
            return;
        setBusy(true);
        setError('');
        try {
            await api.reviewAssessment(phase.id, data.answers.filter((answer) => answer.question_type !== 'mcq').map((answer) => ({
                questionId: answer.question_id,
                pointsAwarded: points[answer.question_id] ?? 0,
            })));
            await onDone();
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not save your review.');
        }
        finally {
            setBusy(false);
        }
    }
    const visibleAnswers = paginateItems(data?.answers ?? [], answerPage, 10);
    return <Modal title="Written assessment results" subtitle={`${data?.attempt.candidate_name ?? ''} · ${phase.title}`} onClose={onClose}>
    {loading ? <p className="text-sm text-slate-500">Loading submitted answers…</p> : error && !data ? <ErrorBanner message={error}/> : !data ? <p className="text-sm text-slate-500">No assessment results are available.</p> : <>
      <div className="mb-4 rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Current score</p><p className="mt-1 text-2xl font-semibold">{data.attempt.score}<span className="text-sm font-medium text-slate-400"> / {data.attempt.total_points}</span></p><p className="mt-1 text-xs text-slate-500">{data.attempt.candidate_email}</p></div>
      {data.attempt.status === 'in_progress' ? <p className="text-sm text-slate-500">The candidate has not submitted this assessment yet.</p> : <form onSubmit={submitReview} className="space-y-3">
        <div className="max-h-[50vh] space-y-3 overflow-y-auto pr-1">{visibleAnswers.map((answer) => <div key={answer.question_id} className="rounded-xl border border-slate-200 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-semibold uppercase text-slate-600">{answer.question_type}</span><span className="text-xs text-slate-500">{answer.awarded_points} / {answer.max_points} points{answer.is_correct === null ? '' : answer.is_correct ? ' · Correct' : ' · Incorrect'}</span></div>
          <p className="mt-2 text-sm font-medium leading-6">{answer.prompt}</p>
          <p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-2.5 text-xs leading-5 text-slate-700"><span className="font-semibold">Candidate response: </span>{answer.answer_text || 'No response'}</p>
          {answer.question_type !== 'mcq' && <><p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-500"><span className="font-semibold">Reference / rubric: </span>{answer.expected_answer || 'No reference answer provided.'}</p>{data.attempt.status === 'awaiting_review' && <label className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-700">Award points<input type="number" min={0} max={answer.max_points} value={points[answer.question_id] ?? 0} onChange={(event) => setPoints((current) => ({ ...current, [answer.question_id]: Number(event.target.value) }))} className={inputClass + ' w-24 py-2'}/><span className="text-slate-400">/ {answer.max_points}</span></label>}</>}
        </div>)}</div><Pagination page={answerPage} pageSize={10} totalItems={data.answers.length} onPageChange={setAnswerPage}/>
        {error && <ErrorBanner message={error}/>}
        {data.attempt.status === 'awaiting_review' && <div className="flex justify-end border-t border-slate-100 pt-4"><button disabled={busy} className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving review…' : 'Complete manual review'}</button></div>}
      </form>}
    </>}
  </Modal>;
}
function AssessmentModal({ phase, onClose }) {
    const [session, setSession] = useState(null);
    const [answers, setAnswers] = useState({});
    const [questionIndex, setQuestionIndex] = useState(0);
    const [questionSeconds, setQuestionSeconds] = useState(0);
    const [now, setNow] = useState(Date.now());
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const submitLock = useRef(false);
    const deadlineSubmit = useRef(false);
    const answersRef = useRef(answers);
    useEffect(() => { answersRef.current = answers; }, [answers]);
    useEffect(() => {
        let active = true;
        api.startAssessment(phase.id)
            .then((result) => { if (active)
            setSession(result); })
            .catch((reason) => { if (active)
            setError(reason instanceof Error ? reason.message : 'Could not open this assessment.'); })
            .finally(() => { if (active)
            setLoading(false); });
        return () => { active = false; };
    }, [phase.id]);
    const questions = session?.status === 'in_progress' ? session.questions : [];
    const currentQuestion = questions[questionIndex];
    const finish = useCallback(async () => {
        if (!session || session.status !== 'in_progress' || submitLock.current)
            return;
        submitLock.current = true;
        setSubmitting(true);
        setError('');
        try {
            const result = await api.submitAssessment(phase.id, questions.map((question) => ({
                questionId: question.id,
                answer: answersRef.current[question.id] ?? '',
            })));
            setSession(result);
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not submit the assessment.');
            submitLock.current = false;
        }
        finally {
            setSubmitting(false);
        }
    }, [phase.id, questions, session]);
    useEffect(() => {
        if (session?.status !== 'in_progress')
            return;
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, [session?.status]);
    useEffect(() => {
        if (!currentQuestion || session?.status !== 'in_progress')
            return;
        const openedAt = Date.now();
        setQuestionSeconds(currentQuestion.timer_seconds);
        const timer = window.setInterval(() => {
            const secondsLeft = Math.max(0, currentQuestion.timer_seconds - Math.floor((Date.now() - openedAt) / 1000));
            setQuestionSeconds(secondsLeft);
            if (secondsLeft === 0) {
                window.clearInterval(timer);
                if (questionIndex + 1 < questions.length)
                    setQuestionIndex((index) => index + 1);
                else
                    void finish();
            }
        }, 250);
        return () => window.clearInterval(timer);
    }, [currentQuestion?.id, finish, questionIndex, questions.length, session?.status]);
    useEffect(() => {
        if (session?.status === 'in_progress' && now >= new Date(session.deadlineAt).getTime() && !deadlineSubmit.current) {
            deadlineSubmit.current = true;
            void finish();
        }
    }, [finish, now, session]);
    if (loading)
        return <Modal title="Opening written assessment" onClose={onClose}><p className="text-sm text-slate-500">Checking the scheduled time and loading questions…</p></Modal>;
    if (error && !session)
        return <Modal title="Assessment unavailable" onClose={onClose}><ErrorBanner message={error}/><div className="mt-4 flex justify-end"><button onClick={onClose} className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white">Close</button></div></Modal>;
    if (session && session.status !== 'in_progress')
        return <Modal title="Assessment result" onClose={onClose}>
    <div className="rounded-2xl bg-[#eff8f5] p-5 text-center"><div className="mx-auto grid size-12 place-items-center rounded-full bg-white text-teal-700"><Check size={23}/></div><p className="mt-3 text-sm font-medium text-slate-600">Assessment score</p><p className="mt-1 text-4xl font-semibold tracking-tight text-slate-900">{session.score}<span className="text-xl text-slate-400"> / {session.totalPoints}</span></p>{session.passed != null && <p className={`mt-2 text-sm font-semibold ${session.passed ? 'text-emerald-700' : 'text-red-700'}`}>{session.passed ? 'Stage passed' : 'Stage failed'}</p>}</div>
    <p className="mt-4 text-sm leading-6 text-slate-600">{session.needsReview ? 'Objective questions were scored automatically. Your written and code responses are waiting for administrator review; the next stage unlocks after the final score is recorded.' : session.passed ? 'You passed this stage. The administrator can now schedule the next interview.' : 'This score did not meet the stage passing mark. No further stage can be scheduled.'}</p>
    <div className="mt-5 flex justify-end"><button onClick={onClose} className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white">Done</button></div>
  </Modal>;
    if (!session || !currentQuestion)
        return <Modal title="Assessment unavailable" onClose={onClose}><ErrorBanner message={error || 'No questions are assigned to this assessment.'}/></Modal>;
    const overallSeconds = Math.max(0, Math.ceil((new Date(session.deadlineAt).getTime() - now) / 1000));
    const formatSeconds = (seconds) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
    return <Modal title={phase.title} subtitle={`${questionIndex + 1} of ${questions.length} · ${phase.durationMinutes} minute stage`} onClose={onClose}>
    <div className="mb-4 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5"><span className="text-xs font-medium text-slate-600">Stage time remaining</span><span className={`font-mono text-sm font-semibold ${overallSeconds < 60 ? 'text-rose-700' : 'text-slate-800'}`}>{formatSeconds(overallSeconds)}</span></div>
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="mb-3 flex items-center justify-between gap-3"><span className="rounded-md bg-blue-50 px-2 py-1 text-[10px] font-semibold uppercase text-blue-700">{currentQuestion.question_type}</span><span className="font-mono text-xs font-semibold text-amber-700">{formatSeconds(questionSeconds)} left</span></div>
      <p className="text-sm font-semibold leading-6">{currentQuestion.prompt}</p>
      {currentQuestion.question_type === 'mcq' ? <div className="mt-4 space-y-2">{currentQuestion.options.map((option) => <label key={option} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${answers[currentQuestion.id] === option ? 'border-teal-500 bg-teal-50/60' : 'border-slate-200 hover:bg-slate-50'}`}><input type="radio" name={`answer-${currentQuestion.id}`} checked={answers[currentQuestion.id] === option} onChange={() => setAnswers((current) => ({ ...current, [currentQuestion.id]: option }))} className="accent-teal-700"/>{option}</label>)}</div> :
            <textarea value={answers[currentQuestion.id] ?? ''} onChange={(event) => setAnswers((current) => ({ ...current, [currentQuestion.id]: event.target.value }))} rows={currentQuestion.question_type === 'code' || currentQuestion.question_type === 'long' ? 8 : 4} className={inputClass + ` mt-4 resize-y ${currentQuestion.question_type === 'code' ? 'font-mono text-xs' : ''}`} placeholder={currentQuestion.question_type === 'code' ? 'Write your solution…' : 'Write your response…'}/>}
    </div>
    {error && <div className="mt-4"><ErrorBanner message={error}/></div>}
    <div className="mt-4 flex justify-between gap-2"><button type="button" onClick={() => { if (questionIndex + 1 < questions.length)
        setQuestionIndex((index) => index + 1); }} disabled={questionIndex + 1 >= questions.length || submitting} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40">Next question</button><button type="button" onClick={() => void finish()} disabled={submitting} className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{submitting ? 'Submitting…' : questionIndex === questions.length - 1 ? 'Submit assessment' : 'Finish now'}</button></div>
  </Modal>;
}
function Libraries({ libraries, onRefresh }) {
    const [activeSection, setActiveSection] = useState('written');
    const [selected, setSelected] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [technicalTasks, setTechnicalTasks] = useState([]);
    const [folderModal, setFolderModal] = useState(false);
    const [questionModal, setQuestionModal] = useState(false);
    const [taskModal, setTaskModal] = useState(false);
    const [error, setError] = useState('');
    const [folderPage, setFolderPage] = useState(1);
    const [questionPage, setQuestionPage] = useState(1);
    const [taskPage, setTaskPage] = useState(1);
    const { confirm, notify } = useFeedback();
    const folders = libraries.filter((library) => library.parent_id === (selected?.id ?? null));
    const visibleFolders = paginateItems(folders, folderPage, 9);
    const visibleQuestions = paginateItems(questions, questionPage, 10);
    const visibleTasks = paginateItems(technicalTasks, taskPage, 10);
    async function loadTechnicalTasks() {
        try {
            const result = await api.technicalTasks();
            setTechnicalTasks(result.tasks);
            setError('');
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not load Tech Interview tasks.');
        }
    }
    useEffect(() => {
        if (!selected) {
            setQuestions([]);
            return;
        }
        api.questions(selected.id).then(({ questions: result }) => { setQuestions(result); setError(''); })
            .catch((reason) => setError(reason instanceof Error ? reason.message : 'Could not load questions.'));
    }, [selected]);
    useEffect(() => {
        if (activeSection === 'technical')
            void loadTechnicalTasks();
    }, [activeSection]);
    async function deleteTask(task) {
        const accepted = await confirm({
            title: 'Delete this Tech Interview task?',
            message: 'Scheduled interviews keep their saved task instructions. This removes the task from the library.',
            confirmLabel: 'Delete task',
        });
        if (!accepted)
            return;
        try {
            await api.deleteTechnicalTask(task.id);
            await loadTechnicalTasks();
            notify('success', 'Tech Interview task deleted.');
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not delete the task.');
            notify('error', reason instanceof Error ? reason.message : 'Could not delete the task.');
        }
    }
    return <div className="space-y-5">
    <div role="tablist" aria-label="Interview Library sections" className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
      <button type="button" role="tab" aria-selected={activeSection === 'written'} onClick={() => { setActiveSection('written'); setFolderPage(1); setQuestionPage(1); }} className={`rounded-lg px-4 py-2 text-sm font-semibold ${activeSection === 'written' ? 'bg-[#183256] text-white' : 'text-slate-600 hover:bg-slate-50'}`}>Written Interview</button>
      <button type="button" role="tab" aria-selected={activeSection === 'technical'} onClick={() => { setActiveSection('technical'); setTaskPage(1); }} className={`rounded-lg px-4 py-2 text-sm font-semibold ${activeSection === 'technical' ? 'bg-[#183256] text-white' : 'text-slate-600 hover:bg-slate-50'}`}>Tech Interview</button>
    </div>
    {activeSection === 'written' ? <>
    <section className="rounded-2xl border border-slate-200/80 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 text-sm"><button disabled={!selected} onClick={() => { setSelected(selected?.parent_id ? libraries.find((item) => item.id === selected.parent_id) ?? null : null); setFolderPage(1); setQuestionPage(1); }} className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 disabled:hidden"><ArrowLeft size={15}/>Folders</button>{selected && <><span className="text-slate-300">/</span><span className="truncate font-semibold">{selected.name}</span></>}</div>
        <div className="flex gap-2">
          <button onClick={() => setFolderModal(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><FolderPlus size={15}/>New folder</button>
          {selected && <button onClick={() => setQuestionModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#183256] px-3 py-2 text-xs font-semibold text-white hover:bg-[#23456f]"><Plus size={15}/>Add question</button>}
        </div>
      </div>
      {error && <div className="p-5"><ErrorBanner message={error}/></div>}
      {!selected ? folders.length ? <><div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3">{visibleFolders.map((folder) => <button key={folder.id} onClick={() => { setSelected(folder); setFolderPage(1); setQuestionPage(1); }} className="group flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-left transition hover:border-teal-300 hover:bg-teal-50/30">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><BookOpen size={18}/></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{folder.name}</p><p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{folder.description || 'Question collection'}</p><p className="mt-3 text-[11px] font-medium text-slate-400">{folder.question_count} questions</p></div><ArrowRight className="mt-1 text-slate-300 transition group-hover:text-teal-700" size={16}/>
      </button>)}</div><Pagination page={folderPage} pageSize={9} totalItems={folders.length} onPageChange={setFolderPage}/></> : <EmptyState icon={BookOpen} title="Your Written Interview library starts with a folder" text="Create collections for MCQs, short answers, long answers, and code questions."/> :
            <div className="divide-y divide-slate-100">
          {folders.length > 0 && <><div className="grid gap-2 p-4 sm:grid-cols-2">{visibleFolders.map((folder) => <button key={folder.id} onClick={() => { setSelected(folder); setFolderPage(1); setQuestionPage(1); }} className="flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-left text-sm font-medium hover:bg-teal-50"><FolderPlus size={16} className="text-amber-700"/>{folder.name}<span className="ml-auto text-xs text-slate-400">{folder.question_count}</span></button>)}</div><Pagination page={folderPage} pageSize={9} totalItems={folders.length} onPageChange={setFolderPage}/></>}
          {visibleQuestions.map((question) => <div key={question.id} className="flex gap-3 px-5 py-4 sm:px-6"><div className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><FileQuestion size={16}/></div><div className="min-w-0 flex-1"><p className="text-sm font-medium leading-6">{question.prompt}</p><div className="mt-2 flex flex-wrap gap-2"><span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-semibold uppercase text-slate-600">{question.question_type}</span><span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600">{question.points} points</span><span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600">{Math.round(question.timer_seconds / 60)} min</span></div></div></div>)}
          <Pagination page={questionPage} pageSize={10} totalItems={questions.length} onPageChange={setQuestionPage}/>
          {!questions.length && !folders.length && <EmptyState icon={FileQuestion} title="This folder is empty" text="Add a question or create a subfolder to start organizing."/>}
        </div>}
    </section>
    {folderModal && <FolderModal parentId={selected?.id ?? null} onClose={() => setFolderModal(false)} onDone={async () => { setFolderModal(false); await onRefresh(); }}/>}
    {questionModal && selected && <QuestionModal libraryId={selected.id} onClose={() => setQuestionModal(false)} onDone={async () => { setQuestionModal(false); await onRefresh(); const result = await api.questions(selected.id); setQuestions(result.questions); }}/>}
    </> : <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6"><div><h2 className="text-sm font-semibold">Tech Interview tasks</h2><p className="mt-1 text-xs text-slate-500">Save task briefs to assign during a Tech interview.</p></div><button type="button" onClick={() => setTaskModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#183256] px-3 py-2 text-xs font-semibold text-white hover:bg-[#23456f]"><Plus size={15}/>Add task</button></div>
      {error && <div className="p-5"><ErrorBanner message={error}/></div>}
      {technicalTasks.length ? <><div className="divide-y divide-slate-100">{visibleTasks.map((task) => <article key={task.id} className="flex items-start gap-3 px-5 py-4 sm:px-6"><div className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><FileQuestion size={16}/></div><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">{task.title}</h3><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600">{task.description}</p></div><button type="button" onClick={() => void deleteTask(task)} aria-label={`Delete ${task.title}`} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"><Trash2 size={15}/></button></article>)}</div><Pagination page={taskPage} pageSize={10} totalItems={technicalTasks.length} onPageChange={setTaskPage}/></> : !error && <EmptyState icon={FileQuestion} title="No Tech Interview tasks yet" text="Add a saved task brief, then assign it when scheduling the Tech interview."/>}
      {taskModal && <TechnicalTaskModal onClose={() => setTaskModal(false)} onDone={async () => { setTaskModal(false); await loadTechnicalTasks(); }}/>}
    </section>}
  </div>;
}
function FolderModal({ parentId, onClose, onDone }) {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [error, setError] = useState('');
    async function submit(event) {
        event.preventDefault();
        try {
            await api.createLibrary(name, description, parentId);
            await onDone();
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not create folder.');
        }
    }
    return <Modal title="Create an interview folder" onClose={onClose}><form onSubmit={submit} className="space-y-4"><Field label="Folder name" value={name} onChange={setName} placeholder="For example, React fundamentals"/><Field label="Description" value={description} onChange={setDescription} placeholder="Describe the contents of this folder." />{error && <ErrorBanner message={error}/>}<ModalActions onClose={onClose} submitLabel="Create folder"/></form></Modal>;
}
function QuestionModal({ libraryId, onClose, onDone }) {
    const [type, setType] = useState('mcq');
    const [prompt, setPrompt] = useState('');
    const [optionsText, setOptionsText] = useState('');
    const [expectedAnswer, setExpectedAnswer] = useState('');
    const [points, setPoints] = useState(1);
    const [timerSeconds, setTimerSeconds] = useState(60);
    const [error, setError] = useState('');
    async function submit(event) {
        event.preventDefault();
        const options = optionsText.split('\n').map((item) => item.trim()).filter(Boolean);
        try {
            await api.createQuestion(libraryId, { type, prompt, options, expectedAnswer, points, timerSeconds });
            await onDone();
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not save this question.');
        }
    }
    return <Modal title="Add a question" onClose={onClose}><form onSubmit={submit} className="space-y-4">
    <div><label className="mb-2 block text-sm font-medium text-slate-700">Question type</label><select value={type} onChange={(event) => setType(event.target.value)} className={inputClass}><option value="mcq">Multiple choice</option><option value="short">Short answer</option><option value="long">Long answer</option><option value="code">Code exercise</option></select></div>
    <div><label className="mb-2 block text-sm font-medium text-slate-700">Prompt</label><textarea required minLength={5} rows={3} value={prompt} onChange={(event) => setPrompt(event.target.value)} className={inputClass + ' resize-y'} placeholder="Write the question…"/></div>
    {type === 'mcq' && <><div><label className="mb-2 block text-sm font-medium text-slate-700">Choices <span className="font-normal text-slate-400">(one per line)</span></label><textarea required rows={4} value={optionsText} onChange={(event) => setOptionsText(event.target.value)} className={inputClass + ' resize-y'} placeholder={'First choice\nSecond choice'}/></div><Field label="Correct choice (exact text)" value={expectedAnswer} onChange={setExpectedAnswer} placeholder="Enter one of the choices exactly"/></>}
    {type !== 'mcq' && <div><label className="mb-2 block text-sm font-medium text-slate-700">Expected answer / grading rubric</label><textarea rows={3} value={expectedAnswer} onChange={(event) => setExpectedAnswer(event.target.value)} className={inputClass + ' resize-y'} placeholder="Reference answer for reviewer"/><p className="mt-1 text-[11px] text-slate-400">Free-response and code submissions are reviewed by a company administrator.</p></div>}
    <div className="grid grid-cols-2 gap-3"><div><label className="mb-2 block text-sm font-medium text-slate-700">Points</label><input type="number" min={1} max={100} value={points} onChange={(event) => setPoints(Number(event.target.value))} className={inputClass}/></div><div><label className="mb-2 block text-sm font-medium text-slate-700">Timer (seconds)</label><input type="number" min={10} max={7200} value={timerSeconds} onChange={(event) => setTimerSeconds(Number(event.target.value))} className={inputClass}/></div></div>
    {error && <ErrorBanner message={error}/>}<ModalActions onClose={onClose} submitLabel="Save question"/>
  </form></Modal>;
}
function TechnicalTaskModal({ onClose, onDone }) {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    async function submit(event) {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            await api.createTechnicalTask({ title, description });
            await onDone();
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not save this Tech Interview task.');
        }
        finally {
            setBusy(false);
        }
    }
    return <Modal title="Add a Tech Interview task" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Task title" value={title} onChange={setTitle} placeholder="For example, Build a searchable product list"/>
        <div><label className="mb-2 block text-sm font-medium text-slate-700">Task instructions</label><textarea required minLength={5} maxLength={10000} rows={7} value={description} onChange={(event) => setDescription(event.target.value)} className={inputClass + ' resize-y'} placeholder="Describe the problem, expected behavior, and any constraints."/></div>
        {error && <ErrorBanner message={error}/>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button><button disabled={busy} className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save task'}</button></div>
      </form>
    </Modal>;
}
function Modal({ title, subtitle, onClose, children }) {
    return <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget)
        onClose(); }}>
    <section className="my-auto max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-4"><div><h2 className="text-lg font-semibold tracking-tight">{title}</h2>{subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}</div><button onClick={onClose} className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close"><X size={18}/></button></div>
      {children}
    </section>
  </div>;
}
function ModalActions({ onClose, submitLabel }) {
    return <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button><button className="rounded-xl bg-[#183256] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#23456f]">{submitLabel}</button></div>;
}
function UserCard({ user, onSignOut }) {
    return <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-4">
    <div className="grid size-9 shrink-0 place-items-center rounded-full bg-[#dcebe8] text-xs font-semibold text-[#17645d]">{initials(user.name)}</div>
    <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{user.name}</p><p className="mt-0.5 truncate text-[10px] text-slate-500">{user.email}</p></div>
    <button onClick={onSignOut} title="Sign out" className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"><LogOut size={16}/></button>
  </div>;
}
function StatusBadge({ status }) {
    const style = status === 'scheduled' || status === 'approved' ? 'bg-emerald-50 text-emerald-700'
        : status === 'in_progress' ? 'bg-blue-50 text-blue-700'
            : status === 'requested' || status === 'awaiting_response' ? 'bg-amber-50 text-amber-800'
                : status === 'completed' ? 'bg-slate-100 text-slate-700'
                    : status === 'cancelled' || status === 'rejected' || status === 'restricted' || status === 'dismissed' ? 'bg-red-50 text-red-700'
                        : 'bg-slate-100 text-slate-600';
    const label = status === 'requested' ? 'Awaiting review'
        : status === 'awaiting_response' ? 'Awaiting response'
        : status === 'in_progress' ? 'In progress'
            : status.charAt(0).toUpperCase() + status.slice(1);
    return <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${style}`}><span className="size-1.5 rounded-full bg-current opacity-70"/>{label}</span>;
}
function paginateItems(items, page, pageSize) {
    const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
    const currentPage = Math.min(Math.max(page, 1), pageCount);
    const start = (currentPage - 1) * pageSize;
    return items.slice(start, start + pageSize);
}
function Pagination({ page, pageSize, totalItems, onPageChange }) {
    const pageCount = Math.ceil(totalItems / pageSize);
    if (pageCount <= 1)
        return null;
    const currentPage = Math.min(page, pageCount);
    const firstItem = (currentPage - 1) * pageSize + 1;
    const lastItem = Math.min(currentPage * pageSize, totalItems);
    return <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs text-slate-500 sm:px-6">
      <span>Showing {firstItem}–{lastItem} of {totalItems}</span>
      <div className="flex items-center gap-2">
        <button type="button" disabled={currentPage === 1} onClick={() => onPageChange(currentPage - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
        <span className="min-w-16 text-center">Page {currentPage} of {pageCount}</span>
        <button type="button" disabled={currentPage === pageCount} onClick={() => onPageChange(currentPage + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Next</button>
      </div>
    </nav>;
}
function displayRequestStatus(request) {
    const latestPhase = request.phases?.[request.phases.length - 1];
    if (request.mode_change_status === 'pending')
        return 'awaiting_response';
    if (request.status === 'scheduled' && request.phases?.some((phase) => phase.status === 'dismissed'))
        return 'dismissed';
    return request.status === 'scheduled' && latestPhase?.status === 'completed' ? 'completed' : request.status;
}
function isRequestActive(request) {
    return ['requested', 'approved'].includes(request.status) ||
        (request.status === 'scheduled' && !request.phases?.some((phase) => phase.status === 'dismissed'));
}
function EmptyState({ icon: Icon, title, text }) {
    return <div className="flex flex-col items-center px-5 py-12 text-center"><div className="grid size-12 place-items-center rounded-2xl bg-slate-50 text-slate-400"><Icon size={21}/></div><p className="mt-4 text-sm font-semibold">{title}</p><p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">{text}</p></div>;
}
function ErrorBanner({ message }) {
    return <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800">{message}</div>;
}
function formatDate(value) {
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}
function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function phaseLabel(phaseType) {
    return phaseType === 'online' ? 'Written interview'
        : phaseType === 'oral' ? 'Oral interview' : 'Tech interview';
}
function initials(name) {
    return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('');
}
