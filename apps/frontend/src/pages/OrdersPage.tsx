import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, Empty, Space, Spin, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PlusOutlined, ShoppingOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAppContext } from '../context/AppContext';
import { Order, OrderItem, ReviewQueueItem } from '../types';

const { Title, Paragraph, Text } = Typography;

export const OrdersPage: React.FC = () => {
  const { user, pendingReviewItems, refreshReviewQueue } = useAppContext();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    refreshReviewQueue();
    api
      .getMyOrders()
      .then((list) => setOrders(list))
      .catch((err) => setError(err.message || 'Failed to load orders'))
      .finally(() => setLoading(false));
  }, [user, navigate, refreshReviewQueue]);

  const itemColumns: ColumnsType<OrderItem> = [
    {
      title: 'Medicine',
      dataIndex: 'medicine_name',
      key: 'medicine_name',
      render: (val) => <Text strong>{val}</Text>,
    },
    {
      title: 'Active Generic Salt',
      dataIndex: 'generic_name',
      key: 'generic_name',
      render: (val) => <Text className="mono" style={{ fontSize: 12 }}>{val}</Text>,
    },
    {
      title: 'Type',
      key: 'type',
      render: (_, it) => (
        <Space size={4}>
          <Tag color={it.requires_rx ? 'red' : 'green'} className="mono">
            {it.requires_rx ? 'RX' : 'OTC'}
          </Tag>
          {it.is_ethical && (
            <Tag color="cyan" className="mono">
              ETHICAL
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Qty',
      dataIndex: 'quantity',
      key: 'quantity',
      render: (val) => <Text className="mono">{val}</Text>,
    },
    {
      title: 'Amount',
      key: 'amount',
      render: (_, it) => (
        <Text strong className="mono">
          ₹{(it.unit_price * it.quantity).toFixed(2)}
        </Text>
      ),
    },
  ];

  const reviewQueueColumns: ColumnsType<ReviewQueueItem> = [
    {
      title: 'Requested Medicine',
      key: 'raw',
      render: (_, it) => (
        <div>
          <Text strong>{it.raw_medicine_input}</Text>
          {it.user_notes && (
            <div style={{ fontSize: 12, color: '#64748B' }}>{it.user_notes}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Suggested Generic Salt',
      dataIndex: 'suggested_salt_or_composition',
      key: 'salt',
      render: (val) => <Text className="mono" style={{ fontSize: 12 }}>{val || 'Pending verification'}</Text>,
    },
    {
      title: 'Strength & Qty',
      key: 'dosage',
      render: (_, it) => (
        <Text className="mono" style={{ fontSize: 12 }}>
          {it.strength || 'Standard'} &middot; QTY {it.quantity}
        </Text>
      ),
    },
    {
      title: 'F# Rule Check',
      key: 'fsharp',
      render: (_, it) => {
        const c =
          it.fsharp_validation_status === 'VALID'
            ? 'green'
            : it.fsharp_validation_status === 'INVALID'
            ? 'red'
            : 'orange';
        return (
          <Tag color={c} className="mono">
            {it.fsharp_validation_status}
          </Tag>
        );
      },
    },
    {
      title: 'Review Status',
      key: 'status',
      render: (_, it) => {
        const c = it.status === 'APPROVED' ? 'green' : it.status === 'REJECTED' ? 'red' : 'gold';
        return (
          <div>
            <Tag color={c} className="mono">
              {it.status}
            </Tag>
            {it.review_note && (
              <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>{it.review_note}</div>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <Space direction="vertical" size={20} style={{ width: '100%', maxWidth: 960, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            My Orders &amp; Pending Review Queue
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Track cart orders and AI Assistant medicine proposals awaiting licensed pharmacist verification.
          </Paragraph>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/catalogue')}>
          Browse Catalogue
        </Button>
      </div>

      {pendingReviewItems.length > 0 && (
        <Card
          title="AI Assistant Proposed Medicines (Pending Review Queue)"
          style={{ border: '1px solid #99F6E4' }}
        >
          <Table
            rowKey="item_id"
            columns={reviewQueueColumns}
            dataSource={pendingReviewItems}
            pagination={false}
            size="small"
            scroll={{ x: 680 }}
          />
        </Card>
      )}

      {error && <Alert type="error" showIcon message={error} />}

      {loading ? (
        <Card style={{ textAlign: 'center', padding: 48 }}>
          <Spin />
        </Card>
      ) : orders.length === 0 ? (
        <Card>
          <Empty
            image={<ShoppingOutlined style={{ fontSize: 40, color: '#64748B' }} />}
            description="No cart orders placed yet. Add medicines to your cart to submit an order."
          >
            <Button type="primary" onClick={() => navigate('/catalogue')}>
              Open Medicines Catalogue
            </Button>
          </Empty>
        </Card>
      ) : (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          {orders.map((order) => {
            const statusColor =
              order.status === 'APPROVED' ? 'green' : order.status === 'REJECTED' ? 'red' : 'orange';
            const statusText =
              order.status === 'IN_REVIEW' ? 'IN_REVIEW · AWAITING PHARMACIST' : order.status;

            return (
              <Card key={order.order_id} style={{ border: '1px solid #E2E8F0' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: 12,
                    marginBottom: 14,
                  }}
                >
                  <div>
                    <Text strong className="mono" style={{ fontSize: 15 }}>
                      ORDER #{order.order_id.substring(0, 8)}
                    </Text>
                    <div className="mono" style={{ fontSize: 12, color: '#64748B' }}>
                      {new Date(order.created_at).toLocaleString()}
                      {order.prescription_id && ` · RX: #${order.prescription_id.substring(0, 8)}`}
                    </div>
                  </div>
                  <Space direction="vertical" align="end" size={4}>
                    <Tag color={statusColor} className="mono" style={{ marginInlineEnd: 0, fontWeight: 600 }}>
                      {statusText}
                    </Tag>
                    <Text strong className="mono" style={{ fontSize: 17, color: '#0F766E' }}>
                      ₹{order.total.toFixed(2)}
                    </Text>
                  </Space>
                </div>

                <Table
                  rowKey={(it) => it.medicine_id}
                  columns={itemColumns}
                  dataSource={order.items}
                  pagination={false}
                  size="small"
                  style={{ marginBottom: 12 }}
                />

                {order.review_note || order.reviewed_by ? (
                  <Alert
                    type={order.status === 'REJECTED' ? 'error' : 'success'}
                    showIcon
                    message={`Pharmacist Review (${order.reviewed_by || 'Pharmacist'})`}
                    description={order.review_note}
                  />
                ) : (
                  <Alert
                    type="warning"
                    showIcon
                    message="Pending Pharmacist Review"
                    description="Sign in as Demo Pharmacist (staff@pharmacy.local) to approve or reject this order."
                  />
                )}
              </Card>
            );
          })}
        </Space>
      )}
    </Space>
  );
};
