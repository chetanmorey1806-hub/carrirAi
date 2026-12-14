import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createTheme, ThemeProvider, StyledEngineProvider } from '@mui/material/styles';

const Ctx = createContext(null);
export const useThemeMode = () => useContext(Ctx);

export function AppThemeProvider({ children }) {
  const [mode, setMode] = useState(() => localStorage.getItem('theme') ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', mode === 'dark');
    document.documentElement.style.colorScheme = mode;
    localStorage.setItem('theme', mode);
  }, [mode]);
  const theme = useMemo(() => {
    const dark = mode === 'dark';
    return createTheme({
      palette: {
        mode, primary: { main: dark ? '#a594ff' : '#6d4aff' }, secondary: { main: dark ? '#7fa5ff' : '#2f6bff' },
        background: { default: dark ? '#0d0f1c' : '#f5f6fc', paper: dark ? '#161929' : '#fff' },
        text: { primary: dark ? '#eceefb' : '#171a2f', secondary: dark ? '#a3a9c6' : '#5a6080' },
      },
      shape: { borderRadius: 12 },
      typography: { fontFamily: "'Plus Jakarta Sans Variable', system-ui, sans-serif", button: { textTransform: 'none', fontWeight: 700 } },
      components: {
        MuiButton: {
          defaultProps: { disableElevation: true },
          styleOverrides: { root: { borderRadius: 12, minHeight: 40, '&.MuiButton-contained.MuiButton-colorPrimary:not(.Mui-disabled)': { backgroundImage: 'linear-gradient(120deg,#6d4aff,#2f6bff)', color: '#fff' } } },
        },
        MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
        MuiTextField: { defaultProps: { fullWidth: true, size: 'small' } },
      },
    });
  }, [mode]);
  const value = useMemo(() => ({ mode, toggle: () => setMode((m) => (m === 'dark' ? 'light' : 'dark')) }), [mode]);
  return <Ctx.Provider value={value}><StyledEngineProvider enableCssLayer><ThemeProvider theme={theme}>{children}</ThemeProvider></StyledEngineProvider></Ctx.Provider>;
}
