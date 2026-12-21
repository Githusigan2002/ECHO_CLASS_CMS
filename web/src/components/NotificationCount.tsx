import { useEffect, useState } from 'react';
import { apiClient } from '../services/apiClient';
export function NotificationCount() {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    const refresh = () => { if (!document.hidden) apiClient.get('/communications/notifications/unread').then(response => { if (active) setCount(response.data.data.unread); }).catch(() => { if (active) setCount(null); }); };
    refresh(); const timer = window.setInterval(refresh, 30000); window.addEventListener('notifications-changed', refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('notifications-changed', refresh); };
  }, []);
  return count ? <span aria-label={`${count} unread notifications`} style={{ fontSize: 11, fontWeight: 700 }}>{count > 99 ? '99+' : count}</span> : null;
}
