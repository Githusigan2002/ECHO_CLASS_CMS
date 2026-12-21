import { createTheme } from '@mui/material/styles';

export const universityAdminTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#00E5FF', contrastText: '#121212' },
    secondary: { main: '#98989D' },
    error: { main: '#FF453A' },
    warning: { main: '#FF453A' },
    success: { main: '#32D74B' },
    info: { main: '#00E5FF' },
    background: { default: '#121212', paper: '#1E1E1E' },
    text: { primary: '#FFFFFF', secondary: '#98989D' },
    divider: '#2C2C2E',
  },
  typography: {
    fontFamily: "'Inter', system-ui, sans-serif", fontSize: 14,
    h6: { fontSize: 24, fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  shape: { borderRadius: 8 },
  components: {
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none', boxShadow: 'none', border: '1px solid #2C2C2E' } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 16, colorScheme: 'dark' } } },
    MuiDialogTitle: { styleOverrides: { root: { padding: 24, fontSize: 24, fontWeight: 600 } } },
    MuiDialogContent: { styleOverrides: { root: { padding: 24 } } },
    MuiDialogActions: { styleOverrides: { root: { padding: '16px 24px', borderTop: '1px solid #2C2C2E' } } },
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 8, padding: '10px 16px', boxShadow: 'none', '&:hover': { boxShadow: 'none' } } } },
    MuiOutlinedInput: { styleOverrides: { root: { backgroundColor: '#181818', '& .MuiOutlinedInput-notchedOutline': { borderColor: '#2C2C2E' }, '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#98989D' } } } },
    MuiMenuItem: { styleOverrides: { root: { fontSize: 14, '&.Mui-selected': { backgroundColor: '#163237' } } } },
    MuiAlert: { styleOverrides: {
      root: { borderRadius: 8, marginBottom: 16 },
      colorError: { background: '#3A1C1C', color: '#FF453A', borderLeft: '4px solid #FF453A' },
      colorWarning: { background: '#3A1C1C', color: '#FF453A', borderLeft: '4px solid #FF453A' },
      colorSuccess: { background: '#192B1D', color: '#32D74B' },
      colorInfo: { background: '#163237', color: '#00E5FF' },
    } },
  },
});
