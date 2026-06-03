import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Hospitals from './pages/Hospitals';
import Emergency from './pages/Emergency';
import MapView from './pages/MapView';
import AIAssistant from './pages/AIAssistant';
import Analytics from './pages/Analytics';
import UserManagement from './pages/UserManagement';
import Profile from './pages/Profile';
import Layout from './components/Layout';

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#08091a' }}>
      <div className="loading-spinner" />
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (user.role === 'ambulance_operator') return <Navigate to="/emergency" replace />;
    return <Navigate to="/" replace />;
  }
  
  return children;
}

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<ProtectedRoute allowedRoles={['system_admin', 'hospital_admin']}><Dashboard /></ProtectedRoute>} />
        <Route path="hospitals" element={<ProtectedRoute allowedRoles={['system_admin', 'hospital_admin']}><Hospitals /></ProtectedRoute>} />
        <Route path="emergency" element={<Emergency />} />
        <Route path="map" element={<MapView />} />
        <Route path="ai" element={<ProtectedRoute allowedRoles={['system_admin']}><AIAssistant /></ProtectedRoute>} />
        <Route path="analytics" element={<ProtectedRoute allowedRoles={['system_admin']}><Analytics /></ProtectedRoute>} />
        <Route path="profile" element={<Profile />} />
        <Route path="users" element={<ProtectedRoute allowedRoles={['system_admin']}><UserManagement /></ProtectedRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
