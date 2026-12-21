import type { ComponentProps } from 'react';
import { Drawer, useMediaQuery } from '@mui/material';

// MUI's modal owns focus trapping, Escape/backdrop dismissal, scroll locking,
// background accessibility hiding and focus return. Closed mobile links unmount.
export function ResponsiveNavigation({ open, onClose, themeClassName, children, ...props }: ComponentProps<'aside'> & { open: boolean; onClose: () => void; themeClassName?: string }) {
  const mobile = useMediaQuery('(max-width:800px)');
  if (!mobile) return <aside {...props}>{children}</aside>;
  return <Drawer className={themeClassName} open={open} onClose={onClose} slotProps={{ paper: { sx: { width: 260, maxWidth: 'calc(100vw - 44px)' } } }}>
    <aside {...props} className={`${props.className || ''} mobile-navigation`} style={{ ...props.style, position: 'static', width: '100%', minWidth: 0, height: '100dvh' }}>{children}</aside>
  </Drawer>;
}
