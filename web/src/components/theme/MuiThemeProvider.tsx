import React, { useMemo } from 'react';
import { createTheme, ThemeProvider as MUIThemeProvider, CssBaseline } from '@mui/material';
import { ThemeContext } from './themeContext';

export const AppMuiThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // White theme only — dark mode is disabled
  const mode: 'light' | 'dark' = 'light';

  // No-op: dark mode toggling is intentionally disabled
  const toggleTheme = () => {};

  // Ensure the document always has the light theme attribute
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', 'light');
    localStorage.removeItem('echo_theme');
  }

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: {
            main: mode === 'light' ? '#1E3A5F' : '#3B6CB5',
            light: mode === 'light' ? '#eeeffe' : '#1e1b4b',
            dark: mode === 'light' ? '#4338ca' : '#818cf8',
          },
          secondary: {
            main: mode === 'light' ? '#9333ea' : '#a855f7',
          },
          background: {
            default: mode === 'light' ? '#f8fafc' : '#0b0f19',
            paper: mode === 'light' ? '#ffffff' : '#111827',
          },
          text: {
            primary: mode === 'light' ? '#0f172a' : '#f8fafc',
            secondary: mode === 'light' ? '#64748b' : '#94a3b8',
          },
        },
        typography: {
          fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
          h1: { fontFamily: "'Outfit', 'Inter', sans-serif", fontWeight: 700 },
          h2: { fontFamily: "'Outfit', 'Inter', sans-serif", fontWeight: 700 },
          h3: { fontFamily: "'Outfit', 'Inter', sans-serif", fontWeight: 700 },
          h4: { fontFamily: "'Outfit', 'Inter', sans-serif", fontWeight: 700 },
          h5: { fontFamily: "'Outfit', 'Inter', sans-serif", fontWeight: 600 },
          h6: { fontFamily: "'Outfit', 'Inter', sans-serif", fontWeight: 600 },
          subtitle1: { fontFamily: "'Inter', sans-serif" },
          subtitle2: { fontFamily: "'Inter', sans-serif" },
          button: { fontFamily: "'Inter', sans-serif", fontWeight: 600, textTransform: 'none' },
        },
        shape: {
          borderRadius: 12,
        },
        components: {
          MuiButton: {
            styleOverrides: {
              root: {
                borderRadius: '12px',
                padding: '10px 20px',
                boxShadow: 'none',
                '&:hover': {
                  boxShadow: '0 4px 12px rgba(79, 70, 229, 0.25)',
                },
              },
            },
          },
          MuiPaper: {
            styleOverrides: {
              root: {
                borderRadius: '16px',
                backgroundImage: 'none',
              },
            },
          },
        },
      }),
    [mode]
  );

  return (
    <ThemeContext.Provider value={{ mode, toggleTheme }}>
      <MUIThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MUIThemeProvider>
    </ThemeContext.Provider>
  );
};
