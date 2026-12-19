import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../features/auth/AuthContext';
import { CustomerOrGuestRoute } from './guards/CustomerOrGuestRoute';
import { RequireAuth } from './guards/RequireAuth';
import { RequireRole } from './guards/RequireRole';
import { Layout } from './Layout';
import { AccountPage } from '../pages/AccountPage';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { MenuPage } from '../pages/MenuPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { OrderTrackingPage } from '../pages/OrderTrackingPage';
import { OwnerDashboardPage } from '../pages/OwnerDashboardPage';
import { ProductDetailPage } from '../pages/ProductDetailPage';
import { RegisterPage } from '../pages/RegisterPage';
import { StaffQueuePage } from '../pages/StaffQueuePage';

export function AppRoutes() {
  return (
    <Layout>
      <Routes>
        <Route
          path="/"
          element={
            <CustomerOrGuestRoute>
              <HomePage />
            </CustomerOrGuestRoute>
          }
        />
        <Route
          path="/menu"
          element={
            <CustomerOrGuestRoute>
              <MenuPage />
            </CustomerOrGuestRoute>
          }
        />
        <Route
          path="/menu/:id"
          element={
            <CustomerOrGuestRoute>
              <ProductDetailPage />
            </CustomerOrGuestRoute>
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/cart"
          element={
            <RequireAuth>
              <RequireRole roles={['CUSTOMER']}>
                <CartPage />
              </RequireRole>
            </RequireAuth>
          }
        />
        <Route
          path="/checkout"
          element={
            <RequireAuth>
              <RequireRole roles={['CUSTOMER']}>
                <CheckoutPage />
              </RequireRole>
            </RequireAuth>
          }
        />
        <Route
          path="/orders/:id"
          element={
            <RequireAuth>
              <RequireRole roles={['CUSTOMER', 'BARISTA', 'ADMIN']}>
                <OrderTrackingPage />
              </RequireRole>
            </RequireAuth>
          }
        />
        <Route
          path="/account"
          element={
            <RequireAuth>
              <AccountPage />
            </RequireAuth>
          }
        />

        <Route
          path="/staff"
          element={
            <RequireRole roles={['BARISTA', 'ADMIN']}>
              <StaffQueuePage />
            </RequireRole>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireRole roles={['ADMIN']}>
              <AdminDashboardPage />
            </RequireRole>
          }
        />
        <Route
          path="/owner"
          element={
            <RequireRole roles={['OWNER']}>
              <OwnerDashboardPage />
            </RequireRole>
          }
        />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Layout>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
