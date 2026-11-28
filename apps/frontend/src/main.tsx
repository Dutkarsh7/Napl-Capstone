import React from 'react';
import ReactDOM from 'react-dom/client';
import { App as AntdApp, ConfigProvider } from 'antd';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { clinicalTheme } from './theme';
import { AppProvider } from './context/AppContext';
import { AppLayout } from './components/AppLayout';
import { HomePage } from './pages/HomePage';
import { UploadPrescriptionPage } from './pages/UploadPrescriptionPage';
import { CataloguePage } from './pages/CataloguePage';
import { CartPage } from './pages/CartPage';
import { OrdersPage } from './pages/OrdersPage';
import { PharmacistPage } from './pages/PharmacistPage';
import { AuthPage } from './pages/AuthPage';

const App: React.FC = () => {
  return (
    <ConfigProvider theme={clinicalTheme}>
      <AntdApp>
        <AppProvider>
          <BrowserRouter>
            <AppLayout>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/upload-prescription" element={<UploadPrescriptionPage />} />
                <Route path="/catalogue" element={<CataloguePage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/pharmacist" element={<PharmacistPage />} />
                <Route path="/login" element={<AuthPage isRegister={false} />} />
                <Route path="/register" element={<AuthPage isRegister={true} />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </AppLayout>
          </BrowserRouter>
        </AppProvider>
      </AntdApp>
    </ConfigProvider>
  );
};

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
