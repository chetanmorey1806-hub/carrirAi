import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AppThemeProvider } from './context/ThemeContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ConfirmProvider } from './context/ConfirmContext.jsx';
import ErrorBoundary from './components/common/ErrorBoundary.jsx';
import AppRoutes from './routes/AppRoutes.jsx';

export default function App() {
  return (
    <AppThemeProvider>
      <ErrorBoundary>
        <BrowserRouter>
          <AuthProvider>
            <ConfirmProvider><AppRoutes /></ConfirmProvider>
          </AuthProvider>
        </BrowserRouter>
      </ErrorBoundary>
      <Toaster position="top-center" toastOptions={{ style: { background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line)' } }} />
    </AppThemeProvider>
  );
}
