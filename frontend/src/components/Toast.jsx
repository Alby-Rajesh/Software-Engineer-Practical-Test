import { useEffect } from 'react';
import { CircleCheck, CircleX } from 'lucide-react';

export default function Toast({ toast, onDone }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDone, 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const Icon = toast?.type === 'error' ? CircleX : CircleCheck;
  return (
    <div className="toast-region" aria-live="polite">
      {toast && (
        <div key={toast.id} className={`toast toast-${toast.type}`}>
          <Icon size={18} />
          {toast.text}
        </div>
      )}
    </div>
  );
}
