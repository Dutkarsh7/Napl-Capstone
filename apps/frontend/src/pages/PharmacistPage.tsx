import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Input,
  Modal,
  Row,
  Segmented,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { CheckOutlined, CloseOutlined, EyeOutlined, FilePdfOutlined, SolutionOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAppContext } from '../context/AppContext';
import { Order, OrderItem, Prescription } from '../types';

const { Title, Paragraph, Text } = Typography;

export const PharmacistPage: React.FC = () => {
  const { user } = useAppContext();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'IN_REVIEW' | 'ALL'>('IN_REVIEW');
  const [orders, setOrders] = useState<Order[]>([]);
  const [rxMap, setRxMap] = useState<Record<string, Prescription>>({});
  const [rxFileMap, setRxFileMap] = useState<Record<string, { url: string; contentType: string }>>({});
  const [previewModal, setPreviewModal] = useState<{ rx: Prescription; file?: { url: string; contentType: string } } | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.getAllOrders(filter === 'IN_REVIEW' ? 'IN_REVIEW' : '');
      setOrders(list);

      const rxIds = Array.from(new Set(list.map((o) => o.prescription_id).filter((id): id is string => !!id)));
      const map: Record<string, Prescription> = {};
      const fileMap: Record<string, { url: string; contentType: string }> = {};
      await Promise.all(
        rxIds.map(async (id) => {
          try {
            map[id] = await api.getPrescription(id);
            fileMap[id] = await api.fetchPrescriptionFileBlob(id);
          } catch {
            // ignore missing rx or file
          }
        })
      );
      setRxMap(map);
      setRxFileMap((prev) => {
        Object.values(prev).forEach((entry) => URL.revokeObjectURL(entry.url));
        return fileMap;
      });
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
            Inspect student cart orders, check attached prescription transcriptions &amp; F# rule verdicts, and approve or reject.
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

      {loading ? (
        <Card style={{ textAlign: 'center', padding: 48 }}>
          <Spin />
        </Card>
      ) : orders.length === 0 ? (
        <Card>
          <Empty
            image={<SolutionOutlined style={{ fontSize: 40, color: '#0F766E' }} />}
            description={
              filter === 'IN_REVIEW'
                ? 'No orders pending review. Orders placed by students will appear here.'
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

                {attachedRx && (() => {
                  const rxFile = rxFileMap[attachedRx.prescription_id];
                  const isPdf = rxFile?.contentType?.includes('pdf') || attachedRx.file_path.toLowerCase().endsWith('.pdf');
                  return (
                    <Card
                      size="small"
                      style={{ background: '#F8FAFC', marginBottom: 14 }}
                      title={
                        <span className="mono" style={{ fontSize: 12 }}>
                          ATTACHED PRESCRIPTION #{attachedRx.prescription_id.substring(0, 8)}
                        </span>
                      }
                      extra={
                        <Space size={8}>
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
                          {rxFile && (
                            <Button
                              size="small"
                              icon={<EyeOutlined />}
                              onClick={() => setPreviewModal({ rx: attachedRx, file: rxFile })}
                            >
                              Zoom Original
                            </Button>
                          )}
                        </Space>
                      }
                    >
                      {attachedRx.validation_notes && attachedRx.validation_notes.length > 0 && (
                        <Alert
                          type="warning"
                          showIcon
                          message={
                            <span className="mono" style={{ fontSize: 12 }}>
                              {attachedRx.validation_notes.join(' | ')}
                            </span>
                          }
                          style={{ marginBottom: 12 }}
                        />
                      )}

                      <Row gutter={[14, 14]}>
                        <Col xs={24} md={10}>
                          <div className="mono" style={{ fontSize: 11, color: '#64748B', marginBottom: 6 }}>
                            ORIGINAL UPLOADED PRESCRIPTION
                          </div>
                          {rxFile ? (
                            isPdf ? (
                              <div
                                style={{
                                  border: '1px solid #E2E8F0',
                                  borderRadius: 6,
                                  background: '#FFFFFF',
                                  padding: 20,
                                  textAlign: 'center',
                                }}
                              >
                                <FilePdfOutlined style={{ fontSize: 32, color: '#B91C1C', marginBottom: 8 }} />
                                <div style={{ fontSize: 12.5, marginBottom: 10 }}>Uploaded PDF Prescription</div>
                                <Button
                                  size="small"
                                  type="primary"
                                  icon={<EyeOutlined />}
                                  onClick={() => setPreviewModal({ rx: attachedRx, file: rxFile })}
                                >
                                  Open PDF Viewer
                                </Button>
                              </div>
                            ) : (
                              <img
                                src={rxFile.url}
                                alt="Original uploaded prescription"
                                onClick={() => setPreviewModal({ rx: attachedRx, file: rxFile })}
                                style={{
                                  width: '100%',
                                  maxHeight: 200,
                                  objectFit: 'contain',
                                  background: '#FFFFFF',
                                  border: '1px solid #E2E8F0',
                                  borderRadius: 6,
                                  cursor: 'zoom-in',
                                  padding: 4,
                                }}
                              />
                            )
                          ) : (
                            <div
                              style={{
                                border: '1px dashed #CBD5E1',
                                borderRadius: 6,
                                padding: 20,
                                textAlign: 'center',
                                color: '#64748B',
                                fontSize: 12,
                              }}
                            >
                              Original file preview unavailable
                            </div>
                          )}
                        </Col>
                        <Col xs={24} md={14}>
                          <div className="mono" style={{ fontSize: 11, color: '#64748B', marginBottom: 6 }}>
                            GEMINI AI TRANSCRIPTION (CROSS-CHECK WITH ORIGINAL)
                          </div>
                          <div className="clinical-ocr-box" style={{ maxHeight: 200 }}>
                            {attachedRx.extracted_text || '(No transcription)'}
                          </div>
                        </Col>
                      </Row>
                    </Card>
                  );
                })()}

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

      {/* Full-Size Original Prescription Modal */}
      <Modal
        open={!!previewModal}
        onCancel={() => setPreviewModal(null)}
        width={860}
        title={
          previewModal
            ? `Original Prescription #${previewModal.rx.prescription_id.substring(0, 8)}`
            : 'Original Prescription'
        }
        footer={[
          <Button key="close" type="primary" onClick={() => setPreviewModal(null)}>
            Close Preview
          </Button>,
        ]}
      >
        {previewModal?.file && (
          <Row gutter={[16, 16]} style={{ marginTop: 12 }}>
            <Col xs={24} md={13}>
              {previewModal.file.contentType.includes('pdf') ||
              previewModal.rx.file_path.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={previewModal.file.url}
                  title="Prescription PDF"
                  style={{ width: '100%', height: 480, border: '1px solid #E2E8F0', borderRadius: 6 }}
                />
              ) : (
                <img
                  src={previewModal.file.url}
                  alt="Full original prescription"
                  style={{
                    width: '100%',
                    maxHeight: 520,
                    objectFit: 'contain',
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: 6,
                  }}
                />
              )}
            </Col>
            <Col xs={24} md={11}>
              <Text strong style={{ display: 'block', marginBottom: 6 }}>
                Gemini AI Transcription
              </Text>
              <div className="clinical-ocr-box" style={{ maxHeight: 460 }}>
                {previewModal.rx.extracted_text || '(No transcription)'}
              </div>
            </Col>
          </Row>
        )}
      </Modal>
    </Space>
  );
};
