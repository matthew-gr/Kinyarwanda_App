// Notes when each module's screen is opened, for Home's suggestion (decision 227).

import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { markPractised } from '../data/practised';

export function PractiseTracker() {
  const { pathname } = useLocation();
  useEffect(() => markPractised(pathname), [pathname]);
  return null;
}
