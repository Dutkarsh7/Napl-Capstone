import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Empty,
  InputNumber,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { CheckCircleOutlined, DeleteOutlined, ShoppingCartOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAppContext } from '../context/AppContext';
import { CartItem, Prescription } from '../types';

const { Title, Paragraph, Text } = Typography;

export const CartPage: React.FC = () => {
  const { user, cartItems, cartTotal, updateCartQty, removeFromCart, clearCart } = useAppContext();
  const navigate = useNavigate();
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [selectedRxId, setSelectedRxId] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      api
        .getMyPrescriptions()
        .then((list) => {
          setPrescriptions(list);
          if (list.length > 0) {
            setSelectedRxId((prev) => prev ?? list[0].prescription_id);
          }
        })
        .catch(() => setPrescriptions([]));
    }
  }, [user]);

  const handlePlaceOrder = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const payload = cartItems.map((item) => ({
        medicine_id: item.medicine.medicine_id,
        quantity: item.quantity,
      }));
      const order = await api.createOrder(payload, selectedRxId);
      clearCart();
      setPlacedOrderId(order.order_id);
      setTimeout(() => navigate('/orders'), 900);
    } catch (err: any) {
      setError(err.message || 'Failed to place order');
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrderId) {
    return (
      <Card style={{ maxWidth: 640, margin: '36px auto', textAlign: 'center' }}>
        <Alert
          type="success"
          showIcon
          icon={<CheckCircleOutlined />}
          message={`Order #${placedOrderId.substring(0, 8)} Submitted for Pharmacist Review`}
          description="Your order is now in IN_REVIEW status. Redirecting to My Orders..."
        />
      </Card>
    );
  }

  if (cartItems.length === 0) {
    return (
      <Card style={{ maxWidth: 680, margin: '36px auto' }}>
        <Empty
          image={<ShoppingCartOutlined style={{ fontSize: 42, color: '#64748B' }} />}
          description={
            <Space direction="vertical" size={4}>
              <Text strong>Your Cart is Empty</Text>
              <Text type="secondary">
                Add generic or standard medicines from the Catalogue or Upload Prescription results.
              </Text>
            </Space>
          }
        >
          <Space>
            <Button type="primary" onClick={() => navigate('/catalogue')}>
              Browse Catalogue
            </Button>
            <Button onClick={() => navigate('/upload-prescription')}>Upload Prescription</Button>
          </Space>
        </Empty>
      </Card>
    );
  }

  const hasNRx = cartItems.some((item) => !!item.medicine.is_nrx);

  const columns: ColumnsType<CartItem> = [
    {
      title: 'Medicine',
      key: 'medicine',
      render: (_, record) => (
        <div>
          <Text strong>{record.medicine.name}</Text>
          <div className="mono" style={{ fontSize: 12, color: '#64748B' }}>
            {record.medicine.generic_name}
          </div>
        </div>
      ),
    },
    {
      title: 'Classification',
      key: 'classification',
      render: (_, record) => (
        <Space size={4} wrap>
          <Tag color={record.medicine.requires_rx ? 'red' : 'green'} className="mono">
            {record.medicine.requires_rx ? 'RX' : 'OTC'}
          </Tag>
          {record.medicine.is_nrx && (
            <Tag color="purple" className="mono">
              NRX · NO ONLINE SALE
            </Tag>
          )}
          {record.medicine.is_ethical && (
            <Tag color="cyan" className="mono">
              ETHICAL GENERIC
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Unit Price',
      key: 'price',
      render: (_, record) => <Text className="mono">₹{record.medicine.price.toFixed(2)}</Text>,
    },
    {
      title: 'Quantity',
      key: 'qty',
      render: (_, record) => (
        <InputNumber
          min={1}
          max={Math.max(1, record.medicine.stock_qty || 50)}
          value={record.quantity}
          onChange={(val) => updateCartQty(record.medicine.medicine_id, val || 1)}
          size="small"
        />
      ),
    },
    {
      title: 'Subtotal',
      key: 'subtotal',
      render: (_, record) => (
        <Text strong className="mono">
          ₹{(record.medicine.price * record.quantity).toFixed(2)}
        </Text>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      render: (_, record) => (
        <Button
          size="small"
          danger
          icon={<DeleteOutlined />}
          onClick={() => removeFromCart(record.medicine.medicine_id)}
        >
          Remove
        </Button>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={20} style={{ width: '100%', maxWidth: 960, margin: '0 auto' }}>
      <div>
        <Title level={2} style={{ marginBottom: 4 }}>
          Cart &amp; Pharmacist Review Submission
        </Title>
        <Paragraph type="secondary" style={{ marginBottom: 0 }}>
          Every placed order enters <Text className="mono" strong>IN_REVIEW</Text> mode for licensed pharmacist verification.
        </Paragraph>
      </div>

      {error && <Alert type="error" showIcon message={error} />}

      {hasNRx && (
        <Alert
          type="error"
          showIcon
          message="NRx / Schedule-X Controlled Medicine in Cart"
          description="NRx medicines cannot be sold online. Remove NRx item(s) to place an online order; obtain them in person at the pharmacy counter with an original physical prescription."
        />
      )}

      <Card style={{ border: '1px solid #E2E8F0' }}>
        <Table
          rowKey={(r) => r.medicine.medicine_id}
          columns={columns}
          dataSource={cartItems}
          pagination={false}
          scroll={{ x: 640 }}
        />

        <div
          style={{
            marginTop: 24,
            paddingTop: 20,
            borderTop: '1px solid #E2E8F0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: 20,
          }}
        >
          <div style={{ flex: 1, minWidth: 260 }}>
            {user ? (
              <div>
                <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
                  Attach Uploaded Prescription (Recommended for Rx items)
                </Text>
                <Select
                  allowClear
                  placeholder="Select an uploaded prescription (optional)"
                  style={{ width: '100%', maxWidth: 420 }}
                  value={selectedRxId}
                  onChange={(val) => setSelectedRxId(val)}
                  options={prescriptions.map((rx) => ({
                    value: rx.prescription_id,
                    label: `#${rx.prescription_id.substring(0, 8)} (${rx.validation_status}) — ${
                      rx.patient_name || rx.prescription_type || 'Prescription'
                    }`,
                  }))}
                />
              </div>
            ) : (
              <Alert
                type="warning"
                showIcon
                message={
                  <span>
                    Please <a onClick={() => navigate('/login')}>Sign In as Demo Student</a> to place your order.
                  </span>
                }
              />
            )}
          </div>

          <div style={{ textAlign: 'right' }}>
            <Text type="secondary" className="mono" style={{ fontSize: 12 }}>
              ORDER TOTAL (INR)
            </Text>
            <div className="mono" style={{ fontSize: 24, fontWeight: 700, color: '#0F766E', marginBottom: 10 }}>
              ₹{cartTotal.toFixed(2)}
            </div>
            <Button
              type="primary"
              size="middle"
              icon={<CheckCircleOutlined />}
              loading={submitting}
              disabled={!user || hasNRx}
              onClick={handlePlaceOrder}
            >
              Place Order for Pharmacist Review
            </Button>
          </div>
        </div>
      </Card>
    </Space>
  );
};
