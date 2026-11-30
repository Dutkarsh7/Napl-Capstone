import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Progress,
  Row,
  Space,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { UploadFile } from 'antd/es/upload/interface';
import {
  CheckCircleOutlined,
  ExperimentOutlined,
  EyeOutlined,
  FileTextOutlined,
  InboxOutlined,
  PlusOutlined,
  ShoppingCartOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAppContext } from '../context/AppContext';
import { EthicalAlternative, Medicine, Prescription } from '../types';

const { Title, Paragraph, Text } = Typography;
const { Dragger } = Upload;

export const UploadPrescriptionPage: React.FC = () => {
  const { user, addToCart } = useAppContext();
  const navigate = useNavigate();

  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<Prescription | null>(null);
  const [history, setHistory] = useState<Prescription[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    setHistoryLoading(true);
    try {
      const list = await api.getMyPrescriptions();
      setHistory(list);
    } catch {
      // ignore if unauthenticated
    } finally {
      setHistoryLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const toCartMedicine = (alt: EthicalAlternative): Medicine => ({
    medicine_id: alt.catalogue_medicine_id,
    name: alt.ethical_name,
    generic_name: alt.generic_salt,
    description: alt.description,
    price: alt.ethical_price > 0 ? alt.ethical_price : 15,
    stock_qty: 50,
    requires_rx: alt.requires_rx,
    is_nrx: alt.is_nrx,
    is_ethical: true,
    source_brand: alt.prescribed_name,
  });

  const handleAnalyze = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!selectedFile) return;

    setError(null);
    setUploading(true);
    setProgressPercent(35);

    try {
      const timer = setInterval(() => {
        setProgressPercent((prev) => (prev < 85 ? prev + 10 : prev));
      }, 600);

      const created = await api.uploadPrescription(selectedFile);
      clearInterval(timer);
      setProgressPercent(100);
      setActiveResult(created);
      message.success('Prescription analyzed and ethical equivalents generated.');
      await loadHistory();
    } catch (err: any) {
      setProgressPercent(0);
      setError(err.message || 'Failed to upload prescription');
    } finally {
      setUploading(false);
    }
  };

  const handleAddAllToCart = () => {
    if (!activeResult) return;
    const valid = (activeResult.ethical_alternatives || []).filter((a) => a.catalogue_medicine_id && !a.is_nrx);
    if (valid.length === 0) return;
    valid.forEach((alt) => addToCart(toCartMedicine(alt), 1));
    message.success(`Added ${valid.length} ethical medicine(s) to cart.`);
    navigate('/cart');
  };

  const altColumns: ColumnsType<EthicalAlternative> = [
    {
      title: 'Prescribed (Branded / Handwritten)',
      key: 'prescribed',
      render: (_, alt) => (
        <div>
          <Text strong>{alt.prescribed_name}</Text>
          <div>
            <Tag className="mono" style={{ marginTop: 4, fontSize: 11 }}>
              {alt.medicine_type.toUpperCase()}
            </Tag>
          </div>
        </div>
      ),
    },
    {
      title: 'Ethical Generic Equivalent',
      key: 'ethical',
      render: (_, alt) => (
        <div>
          <Text strong style={{ color: '#0F766E' }}>
            {alt.ethical_name}
          </Text>
          <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>{alt.description}</div>
        </div>
      ),
    },
    {
      title: 'Active Salt / Composition',
      dataIndex: 'generic_salt',
      key: 'generic_salt',
      render: (val) => (
        <Text className="mono" style={{ fontSize: 12 }}>
          {val}
        </Text>
      ),
    },
    {
      title: 'Dosage & Qty',
      key: 'dosage',
      render: (_, alt) => (
        <div className="mono" style={{ fontSize: 12 }}>
          <div>{alt.dosage}</div>
          <Text type="secondary">QTY: {alt.quantity}</Text>
        </div>
      ),
    },
    {
      title: 'Price & Savings (₹)',
      key: 'price',
      render: (_, alt) => {
        const savings =
          alt.estimated_branded_price > alt.ethical_price && alt.estimated_branded_price > 0
            ? Math.round(((alt.estimated_branded_price - alt.ethical_price) / alt.estimated_branded_price) * 100)
            : 0;
        return (
          <div className="mono">
            <Text strong style={{ color: '#0F766E' }}>
              ₹{alt.ethical_price.toFixed(2)}
            </Text>
            {alt.estimated_branded_price > 0 && (
              <div style={{ fontSize: 11.5, color: '#94A3B8', textDecoration: 'line-through' }}>
                MRP ₹{alt.estimated_branded_price.toFixed(2)}
              </div>
            )}
            {savings > 0 && (
              <Tag color="green" style={{ marginTop: 4, fontSize: 11 }}>
                SAVE {savings}%
              </Tag>
            )}
          </div>
        );
      },
    },
    {
      title: 'Catalogue & Cart',
      key: 'action',
      render: (_, alt) => (
        <Space direction="vertical" size={6}>
          {alt.is_nrx ? (
            <>
              <Tag color="purple" className="mono">
                NRX · NO ONLINE SALE
              </Tag>
              <Text type="secondary" style={{ fontSize: 11.5 }}>
                In-person pharmacy counter only
              </Text>
            </>
          ) : (
            <>
              <Tag color={alt.added_to_catalogue ? 'green' : 'blue'} className="mono">
                {alt.added_to_catalogue ? 'ADDED TO CATALOGUE' : 'MATCHED IN CATALOGUE'}
              </Tag>
              {alt.catalogue_medicine_id && (
                <Button
                  size="small"
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    addToCart(toCartMedicine(alt), 1);
                    message.success(`Added ${alt.ethical_name} to cart`);
                  }}
                >
                  Add to Cart
                </Button>
              )}
            </>
          )}
        </Space>
      ),
    },
  ];

  const historyColumns: ColumnsType<Prescription> = [
    {
      title: 'Prescription ID',
      dataIndex: 'prescription_id',
      key: 'id',
      render: (id: string) => <Text code>{id.substring(0, 8)}</Text>,
    },
    {
      title: 'Date Uploaded',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (dt: string) => (
        <Text className="mono" style={{ fontSize: 12 }}>
          {new Date(dt).toLocaleString()}
        </Text>
      ),
    },
    {
      title: 'Format',
      dataIndex: 'prescription_type',
      key: 'type',
      render: (t: string) => <Tag className="mono">{(t || 'mixed').toUpperCase()}</Tag>,
    },
    {
      title: 'F# Validation Status',
      dataIndex: 'validation_status',
      key: 'validation',
      render: (status: string) => {
        const color = status === 'VALID' ? 'green' : status === 'INVALID' ? 'red' : 'orange';
        return (
          <Tag color={color} className="mono">
            {status}
          </Tag>
        );
      },
    },
    {
      title: 'Ethical Items',
      key: 'items',
      render: (_, p) => (
        <Text strong className="mono">
          {(p.ethical_alternatives || []).length} item(s)
        </Text>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      render: (_, p) => (
        <Button size="small" icon={<EyeOutlined />} onClick={() => setActiveResult(p)}>
          View Result
        </Button>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={24} style={{ width: '100%', maxWidth: 1040, margin: '0 auto' }}>
      <div>
        <Title level={2} style={{ marginBottom: 4 }}>
          Upload Prescription &amp; Ethical Salt Matcher
        </Title>
        <Paragraph type="secondary" style={{ marginBottom: 0 }}>
          Supports Indian handwritten doctor slips, hospital OPD/IPD prescriptions, printed clinic sheets, and branded/patented medicine lists.
        </Paragraph>
      </div>

      {!user && (
        <Alert
          type="warning"
          showIcon
          message="Sign In Required to Upload Prescriptions"
          description={
            <Space>
              <span>Use Demo Student credentials to upload prescriptions and save your history.</span>
              <Button size="small" type="primary" onClick={() => navigate('/login')}>
                Sign In
              </Button>
            </Space>
          }
        />
      )}

      <Alert
        type="info"
        showIcon
        message="Prescription Legibility & Pharmacist Verification"
        description="Ensure the doctor name, registration number, date, and medicine strengths are clearly visible. All generated ethical generic alternatives require licensed pharmacist verification before dispensing."
      />

      {/* Upload Dragger Card */}
      <Card
        title={
          <Space>
            <FileTextOutlined style={{ color: '#0F766E' }} />
            <span>Upload Prescription Document (JPEG, PNG, PDF &middot; Max 5 MB)</span>
          </Space>
        }
        style={{ border: '1px solid #E2E8F0' }}
      >
        {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}

        <Row gutter={[20, 20]}>
          <Col xs={24} lg={16}>
            <Dragger
              name="file"
              multiple={false}
              maxCount={1}
              accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
              fileList={fileList}
              beforeUpload={(file) => {
                if (file.size > 5 * 1024 * 1024) {
                  setError('File size exceeds 5 MB limit. Please upload a smaller image or compressed PDF.');
                  return Upload.LIST_IGNORE;
                }
                setError(null);
                setSelectedFile(file);
                setFileList([file]);
                return false;
              }}
              onRemove={() => {
                setSelectedFile(null);
                setFileList([]);
                setProgressPercent(0);
              }}
            >
              <p className="ant-upload-drag-icon">
                <InboxOutlined style={{ color: '#0F766E' }} />
              </p>
              <p className="ant-upload-text">Click or drag Indian prescription image / PDF to this area</p>
              <p className="ant-upload-hint">
                Accepted formats: JPEG, PNG, PDF up to 5 MB. Handwritten OPD slips &amp; branded Rx lists supported.
              </p>
            </Dragger>
          </Col>

          <Col xs={24} lg={8}>
            <Card size="small" style={{ background: '#F8FAFC', height: '100%' }}>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                Tips for Accurate Salt Matching
              </Text>
              <ul style={{ paddingLeft: 18, margin: 0, color: '#475569', fontSize: 13, lineHeight: 1.7 }}>
                <li>Take photo in good lighting without shadows across handwriting.</li>
                <li>Keep the full prescription including date &amp; doctor registration visible.</li>
                <li>Branded &amp; patented drugs are automatically mapped to generic salts in ₹.</li>
              </ul>
            </Card>
          </Col>
        </Row>

        {uploading && (
          <div style={{ marginTop: 16 }}>
            <Text className="mono" style={{ fontSize: 12, color: '#0F766E' }}>
              Reading prescription with Gemini Vision &amp; validating with F#...
            </Text>
            <Progress percent={progressPercent} status="active" strokeColor="#0F766E" />
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <Button
            type="primary"
            icon={<ExperimentOutlined />}
            loading={uploading}
            disabled={!selectedFile}
            onClick={handleAnalyze}
          >
            Analyze &amp; Generate Ethical Medicines
          </Button>
        </div>
      </Card>

      {/* Live Analysis Result */}
      {activeResult && (
        <Card
          title={
            <Space>
              <CheckCircleOutlined style={{ color: '#0F766E' }} />
              <span>Analysis &amp; Generated Ethical Equivalents</span>
            </Space>
          }
          extra={
            <Space wrap>
              <Tag
                color={
                  activeResult.validation_status === 'VALID'
                    ? 'green'
                    : activeResult.validation_status === 'INVALID'
                    ? 'red'
                    : 'orange'
                }
                className="mono"
              >
                F# VALIDATION: {activeResult.validation_status}
              </Tag>
              <Tag color="cyan" className="mono">
                TYPE: {(activeResult.prescription_type || 'mixed').toUpperCase()}
              </Tag>
            </Space>
          }
          style={{ border: '1px solid #E2E8F0' }}
        >
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            {activeResult.validation_notes && activeResult.validation_notes.length > 0 && (
              <Alert
                type="warning"
                showIcon
                message="F# Validation Notes"
                description={
                  <span className="mono" style={{ fontSize: 12 }}>
                    {activeResult.validation_notes.join(' | ')}
                  </span>
                }
              />
            )}

            <Descriptions bordered size="small" column={{ xs: 1, sm: 3 }}>
              <Descriptions.Item label="Patient">{activeResult.patient_name || 'Not detected'}</Descriptions.Item>
              <Descriptions.Item label="Doctor">{activeResult.doctor_name || 'Not detected'}</Descriptions.Item>
              <Descriptions.Item label="Date">
                <Text className="mono">{activeResult.date || 'Not detected'}</Text>
              </Descriptions.Item>
            </Descriptions>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <Text strong>Generated Ethical Generic Equivalents (₹ INR)</Text>
              {(activeResult.ethical_alternatives || []).some((a) => a.catalogue_medicine_id && !a.is_nrx) && (
                <Button type="primary" size="small" icon={<ShoppingCartOutlined />} onClick={handleAddAllToCart}>
                  Add All Ethical Meds to Cart
                </Button>
              )}
            </div>

            <Table
              rowKey={(alt, idx) => `${alt.prescribed_name}-${idx}`}
              columns={altColumns}
              dataSource={activeResult.ethical_alternatives || []}
              pagination={false}
              scroll={{ x: 760 }}
            />

            <div>
              <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
                Gemini Vision Prescription Transcription
              </Text>
              <div className="clinical-ocr-box">{activeResult.extracted_text || '(No text detected)'}</div>
            </div>
          </Space>
        </Card>
      )}

      {/* Processed Prescriptions History */}
      <Card title="My Processed Prescriptions" style={{ border: '1px solid #E2E8F0' }}>
        <Table
          rowKey="prescription_id"
          loading={historyLoading}
          columns={historyColumns}
          dataSource={history}
          pagination={{ pageSize: 5 }}
          locale={{ emptyText: 'No prescriptions uploaded yet.' }}
          scroll={{ x: 640 }}
        />
      </Card>
    </Space>
  );
};
