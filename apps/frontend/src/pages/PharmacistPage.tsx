import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Empty,
  Input,
  Segmented,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { CheckOutlined, CloseOutlined, SolutionOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAppContext } from '../context/AppContext';
import { Order, OrderItem, Prescription, ReviewQueueItem } from '../types';

const { Title, Paragraph, Text } = Typography;

export const PharmacistPage: React.FC = () => {
  const { user } = useAppContext();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'IN_REVIEW' | 'ALL'>('IN_REVIEW');
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviewQueue, setReviewQueue] = useState<ReviewQueueItem[]>([]);
  const [rxMap, setRxMap] = useState<Record<string, Prescription>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [orderList, rqList] = await Promise.all([
        api.getAllOrders(filter === 'IN_REVIEW' ? 'IN_REVIEW' : ''),
        api.getAllReviewQueue(filter === 'IN_REVIEW' ? 'PENDING_REVIEW' : ''),
      ]);
      setOrders(orderList);
      setReviewQueue(rqList);

      const rxIds = Array.from(new Set(orderList.map((o) => o.prescription_id).filter((id): id is string => !!id)));
      const map: Record<string, Prescription> = {};
      await Promise.all(
        rxIds.map(async (id) => {
          try {
            map[id] = await api.getPrescription(id);
          } catch {
            // ignore missing rx
          }
        })
      );
      setRxMap(map);
    } catch (err: any) {
      setError(err.message || 'Failed to load pharmacist queue');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    if (user?.role === 'pharmacist') {
      loadOrders();
    } else {
      setLoading(false);
    }
  }, [user, loadOrders]);

  if (!user || user.role !== 'pharmacist') {
    return (
      <Card style={{ maxWidth: 520, margin: '36px auto', textAlign: 'center' }}>
        <Alert
          type="error"
          showIcon
          message="Pharmacist Access Required"
          description="Sign in using the Demo Pharmacist account (staff@pharmacy.local) to review student orders."
          style={{ marginBottom: 16, textAlign: 'left' }}
        />
        <Button type="primary" onClick={() => navigate('/login')}>
          Go to Sign In
        </Button>
      </Card>
    );
  }

  const handleReview = async (orderId: string, action: 'APPROVE' | 'REJECT') => {
    const note = (notes[orderId] || '').trim();
    if (action === 'REJECT' && !note) {
      message.warning('Please enter a clinical reason before rejecting an order.');
      return;
    }
    setSubmittingId(orderId);
    try {
      await api.reviewOrder(orderId, action, note || 'Verified and approved by pharmacist');
      message.success(action === 'APPROVE' ? 'Order approved' : 'Order rejected');
      await loadOrders();
    } catch (err: any) {
      message.error(err.message || 'Review submission failed');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleQueueReview = async (itemId: string, action: 'APPROVE' | 'REJECT') => {
    const note = (notes[itemId] || '').trim();
    if (action === 'REJECT' && !note) {
      message.warning('Please enter a reason before rejecting a proposed medicine.');
      return;
    }
    setSubmittingId(itemId);
    try {
      await api.reviewQueueItem(itemId, action, note || 'Approved by pharmacist');
      message.success(action === 'APPROVE' ? 'Proposed medicine approved' : 'Proposed medicine rejected');
      await loadOrders();
    } catch (err: any) {
      message.error(err.message || 'Failed to review item');
    } finally {
      setSubmittingId(null);
    }
  };

  const itemColumns: ColumnsType<OrderItem> = [
    {
      title: 'Medicine',
      dataIndex: 'medicine_name',
      key: 'medicine_name',
      render: (val) => <Text strong>{val}</Text>,
    },
    {
      title: 'Generic Salt',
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
      title: 'Subtotal',
      key: 'subtotal',
      render: (_, it) => <Text className="mono">₹{(it.unit_price * it.quantity).toFixed(2)}</Text>,
    },
  ];

  return (
    <Space direction="vertical" size={20} style={{ width: '100%', maxWidth: 980, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            Pharmacist Review Mode
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Inspect student cart orders and AI Assistant medicine proposals, check F# rule verdicts, and approve or reject.
          </Paragraph>
        </div>
        <Segmented
          value={filter}
          onChange={(val) => setFilter(val as 'IN_REVIEW' | 'ALL')}
          options={[
            { label: 'In Review Queue', value: 'IN_REVIEW' },
            { label: 'All Orders', value: 'ALL' },
          ]}
        />
      </div>

      {error && <Alert type="error" showIcon message={error} />}

      {/* AI Proposed Medicines Queue */}
      {reviewQueue.length > 0 && (
        <Card title="AI Assistant Proposed Medicines (Pending Review)" style={{ border: '1px solid #99F6E4' }}>
          <Space direction="vertical" size={14} style={{ width: '100%' }}>
            {reviewQueue.map((item) => (
              <Card key={item.item_id} size="small" style={{ background: '#F8FAFC' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  <div>
                    <Text strong>{item.raw_medicine_input}</Text> &rarr;{' '}
                    <Text className="mono" style={{ color: '#0F766E' }}>
                      {item.suggested_salt_or_composition || 'Verify salt'} ({item.strength}, QTY {item.quantity})
                    </Text>
                    <div style={{ fontSize: 12, color: '#64748B' }}>
                      Student: {item.student_name || item.student_email} &middot; Notes: {item.user_notes || 'None'}
                    </div>
                  </div>
                  <Space>
                    <Tag color={item.fsharp_validation_status === 'VALID' ? 'green' : 'orange'} className="mono">
                      F#: {item.fsharp_validation_status}
                    </Tag>
                    <Tag color={item.status === 'APPROVED' ? 'green' : item.status === 'REJECTED' ? 'red' : 'gold'} className="mono">
                      {item.status}
                    </Tag>
                  </Space>
                </div>

                {item.status === 'PENDING_REVIEW' ? (
                  <Space.Compact style={{ width: '100%' }}>
                    <Input
                      placeholder="Pharmacist verification note..."
                      value={notes[item.item_id] || ''}
                      onChange={(e) => setNotes({ ...notes, [item.item_id]: e.target.value })}
                    />
                    <Button
                      danger
                      icon={<CloseOutlined />}
                      loading={submittingId === item.item_id}
                      onClick={() => handleQueueReview(item.item_id, 'REJECT')}
                    >
                      Reject
                    </Button>
                    <Button
                      type="primary"
                      icon={<CheckOutlined />}
                      loading={submittingId === item.item_id}
                      onClick={() => handleQueueReview(item.item_id, 'APPROVE')}
                    >
                      Approve
                    </Button>
                  </Space.Compact>
                ) : (
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Reviewed by {item.reviewed_by}: {item.review_note}
                  </Text>
                )}
              </Card>
            ))}
          </Space>
        </Card>
      )}

      {loading ? (
        <Card style={{ textAlign: 'center', padding: 48 }}>
          <Spin />
        </Card>
      ) : orders.length === 0 && reviewQueue.length === 0 ? (
        <Card>
          <Empty
            image={<SolutionOutlined style={{ fontSize: 40, color: '#0F766E' }} />}
            description={
              filter === 'IN_REVIEW'
                ? 'No orders or AI proposals pending review.'
                : 'No orders submitted yet.'
            }
          />
        </Card>
      ) : (
        <Space direction="vertical" size={18} style={{ width: '100%' }}>
          {orders.map((order) => {
            const attachedRx = order.prescription_id ? rxMap[order.prescription_id] : undefined;
            const statusColor =
              order.status === 'APPROVED' ? 'green' : order.status === 'REJECTED' ? 'red' : 'orange';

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
                    <div style={{ fontSize: 13, color: '#64748B', marginTop: 2 }}>
                      Student: <Text strong>{order.student_name}</Text> (<Text className="mono">{order.student_email}</Text>) &middot;{' '}
                      <Text className="mono">{new Date(order.created_at).toLocaleString()}</Text>
                    </div>
                  </div>
                  <Space direction="vertical" align="end" size={4}>
                    <Tag color={statusColor} className="mono" style={{ marginInlineEnd: 0, fontWeight: 600 }}>
                      {order.status}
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
                  style={{ marginBottom: 14 }}
                />

                {attachedRx && (
                  <Card
                    size="small"
                    style={{ background: '#F8FAFC', marginBottom: 14 }}
                    title={
                      <span className="mono" style={{ fontSize: 12 }}>
                        ATTACHED PRESCRIPTION #{attachedRx.prescription_id.substring(0, 8)}
                      </span>
                    }
                    extra={
                      <Tag
                        color={
                          attachedRx.validation_status === 'VALID'
                            ? 'green'
                            : attachedRx.validation_status === 'INVALID'
                            ? 'red'
                            : 'orange'
                        }
                        className="mono"
                      >
                        F# VALIDATION: {attachedRx.validation_status}
                      </Tag>
                    }
                  >
                    <div className="clinical-ocr-box" style={{ maxHeight: 140 }}>
                      {attachedRx.extracted_text || '(No transcription)'}
                    </div>
                  </Card>
                )}

                {order.status === 'IN_REVIEW' ? (
                  <div>
                    <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
                      Pharmacist Review Note (Required for Reject, Optional for Approve)
                    </Text>
                    <Input.TextArea
                      rows={2}
                      placeholder="Verified ethical generic salt, dosage, and prescription details..."
                      value={notes[order.order_id] || ''}
                      onChange={(e) => setNotes({ ...notes, [order.order_id]: e.target.value })}
                    />
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
                      <Button
                        danger
                        icon={<CloseOutlined />}
                        loading={submittingId === order.order_id}
                        onClick={() => handleReview(order.order_id, 'REJECT')}
                      >
                        Reject Order
                      </Button>
                      <Button
                        type="primary"
                        icon={<CheckOutlined />}
                        loading={submittingId === order.order_id}
                        onClick={() => handleReview(order.order_id, 'APPROVE')}
                      >
                        Approve Order
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Alert
                    type={order.status === 'APPROVED' ? 'success' : 'error'}
                    showIcon
                    message={`Reviewed by ${order.reviewed_by || 'Pharmacist'}`}
                    description={order.review_note || order.status}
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
