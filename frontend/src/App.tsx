import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { Layout } from './components/Layout';
import { ChangePasswordPage } from './pages/ChangePassword';
import { ConsultBeneficiaryPage } from './pages/ConsultBeneficiary';
import { HomePage } from './pages/Home';
import { ImportExcelPage } from './pages/ImportExcel';
import { LoginPage } from './pages/Login';
import { PaymentsPage } from './pages/Payments';
import { RegisterPage } from './pages/Register';
import { ReportsPage } from './pages/Reports';
import { UsersPage } from './pages/Users';

function Protected({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-slate-600">Cargando...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword) return <Navigate to="/cambiar-contrasena" replace />;
  return children;
}

function AdminOnly({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-6">Cargando...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'ADMIN') return <Navigate to="/" replace />;
  return children;
}

function MustChangeOnly({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-6">Cargando...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registro" element={<RegisterPage />} />
          <Route path="/cambiar-contrasena" element={<MustChangeOnly><ChangePasswordPage /></MustChangeOnly>} />

          <Route element={<Protected><Layout /></Protected>}>
            <Route path="/" element={<HomePage />} />
            <Route path="/consultar" element={<ConsultBeneficiaryPage />} />
            <Route path="/pagos" element={<PaymentsPage />} />
            <Route path="/reportes" element={<AdminOnly><ReportsPage /></AdminOnly>} />
            <Route path="/importar" element={<AdminOnly><ImportExcelPage /></AdminOnly>} />
            <Route path="/usuarios" element={<AdminOnly><UsersPage /></AdminOnly>} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
