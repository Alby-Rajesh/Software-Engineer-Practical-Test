import { useEffect } from 'react';
import { CircleCheck, CircleX } from 'lucide-react';

// Notification in the bottom-right corner that hides itself after 3.5 seconds.
export default function Toast({ toast, onDone }) {
  // Start the auto-hide timer whenever a new toast appears.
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
