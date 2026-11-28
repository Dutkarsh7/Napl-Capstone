import React, { useState } from 'react';
import { Alert, Button, Card, Divider, Form, Input, Space, Tag, Typography } from 'antd';
import { ArrowRightOutlined, LockOutlined, MailOutlined, MedicineBoxOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';

const { Title, Paragraph, Text } = Typography;

export const AuthPage: React.FC<{ isRegister?: boolean }> = ({ isRegister = false }) => {
  const { login, register } = useAppContext();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSuccessRedirect = (role: string) => {
    if (role === 'pharmacist') {
      navigate('/pharmacist');
    } else {
      navigate('/upload-prescription');
    }
  };

  const onFinish = async (values: { name?: string; email: string; password: string }) => {
    setError(null);
    setLoading(true);
    try {
      const user = isRegister
        ? await register(values.name || '', values.email, values.password)
        : await login(values.email, values.password);
      handleSuccessRedirect(user.role);
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (email: string, pass: string) => {
    setError(null);
    setLoading(true);
    try {
      const user = await login(email, pass);
      handleSuccessRedirect(user.role);
    } catch (err: any) {
      setError(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: '24px auto' }}>
      <Card style={{ border: '1px solid #E2E8F0' }}>
        <Space direction="vertical" size={4} style={{ width: '100%', marginBottom: 16 }}>
          <Title level={3} style={{ margin: 0 }}>
            {isRegister ? 'Create Student Account' : 'Clinical Portal Sign In'}
          </Title>
          <Paragraph type="secondary" style={{ margin: 0, fontSize: 13.5 }}>
            {isRegister
              ? 'Register to upload prescriptions, generate ethical generics, and place orders.'
              : 'Sign in as Student to upload prescriptions & order, or as Pharmacist to review orders.'}
          </Paragraph>
        </Space>

        {error && (
          <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />
        )}

        <Form layout="vertical" onFinish={onFinish}>
          {isRegister && (
            <Form.Item
              name="name"
              label="Full Name"
              rules={[{ required: true, message: 'Please enter your full name' }]}
            >
              <Input prefix={<UserOutlined />} placeholder="Utkarsh Shukla" />
            </Form.Item>
          )}

          <Form.Item
            name="email"
            label="Email Address"
            rules={[{ required: true, type: 'email', message: 'Enter a valid email address' }]}
          >
            <Input prefix={<MailOutlined />} placeholder="you@domain.com" />
          </Form.Item>

          <Form.Item
            name="password"
            label="Password"
            rules={[{ required: true, min: 6, message: 'Password must be at least 6 characters' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="••••••••" />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
            <Text type="secondary" style={{ fontSize: 13 }}>
              {isRegister ? (
                <>
                  Already registered?{' '}
                  <a onClick={() => navigate('/login')} style={{ fontWeight: 600 }}>
                    Sign in
                  </a>
                </>
              ) : (
                <>
                  New here?{' '}
                  <a onClick={() => navigate('/register')} style={{ fontWeight: 600 }}>
                    Create account
                  </a>
                </>
              )}
            </Text>
            <Button type="primary" htmlType="submit" loading={loading} icon={<ArrowRightOutlined />}>
              {isRegister ? 'Register' : 'Sign In'}
            </Button>
          </div>
        </Form>

        <Divider style={{ margin: '20px 0 16px' }}>
          <Text className="mono" type="secondary" style={{ fontSize: 11 }}>
            DEMO ACCESS
          </Text>
        </Divider>

        <Space direction="vertical" size={8} style={{ width: '100%' }}>
          <Button
            block
            loading={loading}
            icon={<UserOutlined />}
            onClick={() => handleDemoLogin('customer@pharmacy.local', 'CustomerPass123!')}
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <span>Login as Demo Student</span>
            <Tag className="mono" style={{ marginInlineEnd: 0, fontSize: 11 }}>
              customer@pharmacy.local
            </Tag>
          </Button>

          <Button
            block
            loading={loading}
            icon={<MedicineBoxOutlined />}
            onClick={() => handleDemoLogin('staff@pharmacy.local', 'StaffPass123!')}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderColor: '#99F6E4',
              color: '#0F766E',
            }}
          >
            <span>Login as Demo Pharmacist</span>
            <Tag color="cyan" className="mono" style={{ marginInlineEnd: 0, fontSize: 11 }}>
              staff@pharmacy.local
            </Tag>
          </Button>
        </Space>
      </Card>
    </div>
  );
};
