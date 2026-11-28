import React from 'react';
import { Alert, Badge, Button, Layout, Menu, Space, Tag, Typography } from 'antd';
import type { MenuProps } from 'antd';
import {
  FileAddOutlined,
  HomeOutlined,
  LogoutOutlined,
  MedicineBoxOutlined,
  OrderedListOutlined,
  SafetyCertificateOutlined,
  ShoppingCartOutlined,
  SolutionOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { EthicalRxAssistant } from './EthicalRxAssistant';

const { Header, Content, Footer } = Layout;

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, cartCount, logout } = useAppContext();
  const navigate = useNavigate();
  const location = useLocation();

  const selectedKey = (() => {
    if (location.pathname.startsWith('/upload-prescription')) return '/upload-prescription';
    if (location.pathname.startsWith('/catalogue')) return '/catalogue';
    if (location.pathname.startsWith('/orders')) return '/orders';
    if (location.pathname.startsWith('/pharmacist')) return '/pharmacist';
    if (location.pathname.startsWith('/cart')) return '/cart';
    if (location.pathname === '/') return '/';
    return '';
  })();

  const menuItems: MenuProps['items'] = [
    {
      key: '/',
      icon: <HomeOutlined />,
      label: 'Home',
    },
    {
      key: '/upload-prescription',
      icon: <FileAddOutlined />,
      label: 'Upload Prescription',
    },
    {
      key: '/catalogue',
      icon: <MedicineBoxOutlined />,
      label: 'Medicines Catalogue',
    },
    {
      key: '/orders',
      icon: <OrderedListOutlined />,
      label: 'My Orders',
    },
    ...(user?.role === 'pharmacist'
      ? [
          {
            key: '/pharmacist',
            icon: <SolutionOutlined />,
            label: 'Pharmacist Review',
          },
        ]
      : []),
    {
      key: '/cart',
      icon: (
        <Badge count={cartCount} size="small" offset={[4, -2]} color="#0F766E">
          <ShoppingCartOutlined />
        </Badge>
      ),
      label: <span style={{ marginLeft: cartCount > 0 ? 6 : 0 }}>Cart</span>,
    },
  ];

  return (
    <Layout style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      {/* Top Clinical Safety Banner */}
      <Alert
        type="info"
        showIcon
        icon={<SafetyCertificateOutlined />}
        banner
        style={{
          borderBottom: '1px solid #E2E8F0',
          background: '#F0FDFA',
          fontSize: 13,
        }}
        message={
          <span>
            <strong>Clinical Safety Notice:</strong> Gemini Vision transcription and F# rule checks assist ethical generic discovery.{' '}
            Licensed pharmacist and Registered Medical Practitioner (RMP) verification is required before dispensing any Rx medicine.
          </span>
        }
      />

      {/* Top Navigation Bar */}
      <Header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #E2E8F0',
          height: 64,
          gap: 16,
        }}
      >
        <div
          onClick={() => navigate('/')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 6,
              background: '#0F766E',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 16,
            }}
          >
            <MedicineBoxOutlined />
          </div>
          <span style={{ fontWeight: 700, fontSize: 16, color: '#0F172A', letterSpacing: '-0.02em' }}>
            SmartPharmacy
          </span>
          <Tag color="cyan" className="mono" style={{ marginInlineEnd: 0, fontWeight: 600, fontSize: 11 }}>
            ETHICAL RX
          </Tag>
        </div>

        <Menu
          mode="horizontal"
          selectedKeys={selectedKey ? [selectedKey] : []}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          className="clinical-header-menu"
          style={{ flex: 1, minWidth: 0, justifyContent: 'center' }}
        />

        <div style={{ flexShrink: 0 }}>
          {user ? (
            <Space size={8}>
              <Tag
                icon={<UserOutlined />}
                color={user.role === 'pharmacist' ? 'teal' : 'default'}
                style={{ padding: '3px 10px', marginInlineEnd: 0, fontWeight: 600 }}
              >
                {user.name}
              </Tag>
              <Tag className="mono" style={{ marginInlineEnd: 0, fontSize: 11 }}>
                {user.role === 'pharmacist' ? 'PHARMACIST' : 'STUDENT'}
              </Tag>
              <Button
                size="small"
                icon={<LogoutOutlined />}
                onClick={() => {
                  logout();
                  navigate('/');
                }}
              >
                Sign Out
              </Button>
            </Space>
          ) : (
            <Space size={8}>
              <Button size="small" onClick={() => navigate('/login')}>
                Sign In
              </Button>
              <Button size="small" type="primary" onClick={() => navigate('/register')}>
                Register
              </Button>
            </Space>
          )}
        </div>
      </Header>

      <Content style={{ padding: '28px 24px', maxWidth: 1200, width: '100%', margin: '0 auto' }}>
        {children}
      </Content>

      <EthicalRxAssistant />

      <Footer
        style={{
          textAlign: 'center',
          borderTop: '1px solid #E2E8F0',
          padding: '18px 24px',
          color: '#64748B',
          fontSize: 13,
        }}
      >
        <Typography.Text strong style={{ color: '#0F172A' }}>
          SmartPharmacy Ethical Rx
        </Typography.Text>{' '}
        &middot; Affordable Quality Generic Discovery for Indian Households
        <div className="mono" style={{ fontSize: 11.5, marginTop: 4, color: '#64748B' }}>
          Go REST Backend &middot; F# Functional Validator &middot; Gemini Vision AI
        </div>
      </Footer>
    </Layout>
  );
};
