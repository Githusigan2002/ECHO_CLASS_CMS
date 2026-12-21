import { createContext, useContext } from 'react';

export const ThemeContext = createContext<{ mode: 'light' | 'dark'; toggleTheme: () => void }>({
  mode: 'light',
  toggleTheme: () => {},
});

export const useAppTheme = () => useContext(ThemeContext);
