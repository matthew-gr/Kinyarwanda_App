// Says so when the device has no internet (learner feedback of 10 December: "When something
// does not work because the internet connection is missing, show a message"). Practice goes on
// offline; what needs the server waits.

import { useSyncExternalStore } from 'react';

const subscribe = (fn: () => void) => {
  window.addEventListener('online', fn);
  window.addEventListener('offline', fn);
  return () => {
    window.removeEventListener('online', fn);
    window.removeEventListener('offline', fn);
  };
};

export function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine);
  if (online) return null;
  return (
    <div className="update-banner offline-banner" role="status">
      <p className="body-small">
        No internet connection. You can keep practising; saving to your account, new stories and
        recordings wait until you’re back online.
      </p>
    </div>
  );
}
