import { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

const FeedbackContext = createContext(null);

export function FeedbackProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const [confirmation, setConfirmation] = useState(null);
    const notify = useCallback((type, message) => {
        const id = `${Date.now()}-${Math.random()}`;
        setToasts((current) => [...current, { id, type, message }]);
        window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4500);
    }, []);
    const confirm = useCallback((options) => new Promise((resolve) => {
        setConfirmation({ ...options, resolve });
    }), []);
    const settleConfirmation = (accepted) => {
        setConfirmation(null);
        confirmation?.resolve(accepted);
    };

    return <FeedbackContext.Provider value={{ notify, confirm }}>
    {children}
    <div className="fixed right-4 top-4 z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
      {toasts.map((toast) => <div key={toast.id} role="status" className={`toast-enter flex items-start gap-3 rounded-xl border p-4 shadow-lg ${toast.type === 'success' ? 'border-emerald-200 bg-white text-emerald-900' : 'border-red-200 bg-white text-red-900'}`}>
        {toast.type === 'success' ? <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={18}/> : <AlertCircle className="mt-0.5 shrink-0 text-red-600" size={18}/>}
        <p className="flex-1 text-sm font-medium">{toast.message}</p>
        <button type="button" onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))} aria-label="Dismiss notification" className="text-slate-400 hover:text-slate-700"><X size={16}/></button>
      </div>)}
    </div>
    {confirmation && <div className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/40 p-4" role="presentation">
      <section role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description" className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-amber-50 text-amber-600"><AlertCircle size={24}/></div>
        <h2 id="confirm-title" className="mt-4 text-center text-lg font-semibold text-slate-900">{confirmation.title}</h2>
        <p id="confirm-description" className="mt-2 text-center text-sm leading-6 text-slate-600">{confirmation.message}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={() => settleConfirmation(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
          <button type="button" onClick={() => settleConfirmation(true)} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">{confirmation.confirmLabel}</button>
        </div>
      </section>
    </div>}
  </FeedbackContext.Provider>;
}

export function useFeedback() {
    const context = useContext(FeedbackContext);
    if (!context)
        throw new Error('useFeedback must be used within FeedbackProvider.');
    return context;
}
