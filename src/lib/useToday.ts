import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { todayStr } from './due';

/**
 * Today's local date that updates on its own: when the app comes back to the
 * front and at midnight while it stays open. Screens that show "today" things,
 * like the tip of the day, use this so they never show yesterday's.
 */
export function useToday(): string {
  const [today, setToday] = useState(todayStr());
  useEffect(() => {
    const check = () => setToday((cur) => (cur === todayStr() ? cur : todayStr()));
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
      timer = setTimeout(() => {
        check();
        arm();
      }, next.getTime() - now.getTime());
    };
    arm();
    return () => {
      sub.remove();
      clearTimeout(timer);
    };
  }, []);
  return today;
}
