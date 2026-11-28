import React, { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Collapse,
  Descriptions,
  Row,
  Segmented,
  Space,
  Statistic,
  Steps,
  Tag,
  Typography,
} from 'antd';
import {
  ArrowRightOutlined,
  CheckCircleOutlined,
  ExperimentOutlined,
  FileTextOutlined,
  MedicineBoxOutlined,
  SafetyCertificateOutlined,
  ShoppingCartOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';

const { Title, Paragraph, Text } = Typography;

type MedicineCategory = 'Generic (Ethical)' | 'Branded Generic' | 'Patented Drug';

const categoryDetails: Record<
  MedicineCategory,
  {
    subtitle: string;
    tagColor: string;
    badgeText: string;
    samplePair: string;
    mrpExample: string;
    genericExample: string;
    savings: string;
    points: { label: string; value: string }[];
  }
> = {
  'Generic (Ethical)': {
    subtitle: 'Sahi Salt, Sasta Daam — Same active molecule without brand markup',
    tagColor: 'green',
    badgeText: 'WHO-GMP & Jan Aushadhi Standard',
    samplePair: 'Amoxicillin 500mg + Clavulanic Acid 125mg Tablet',
    mrpExample: '₹220 / strip (Branded)',
    genericExample: '₹45 – ₹60 / strip',
    savings: 'Save up to 70%–85%',
    points: [
      {
        label: 'Active Salt / Composition',
        value: '100% identical Active Pharmaceutical Ingredient (API), strength, and dosage form.',
      },
      {
        label: 'Quality Assurance',
        value: 'Manufactured under CDSCO / Schedule-M & WHO-GMP norms; bioequivalent to innovator drugs.',
      },
      {
        label: 'Out-of-Pocket Impact',
        value: 'Eliminates heavy marketing margins so Indian families pay for medicine, not packaging.',
      },
    ],
  },
  'Branded Generic': {
    subtitle: 'Mahangi Branded Medicine — Common generic salt sold under a premium brand name',
    tagColor: 'orange',
    badgeText: 'High Brand Markup',
    samplePair: 'Augmentin 625 Duo / Pan-D / Dolo-650 / Azithral 500',
    mrpExample: '₹150 – ₹280 / strip',
    genericExample: '₹25 – ₹55 / strip (Generic Salt)',
    savings: 'Often 3x–5x costlier than unbranded generic',
    points: [
      {
        label: 'Active Salt / Composition',
        value: 'Off-patent molecule (like Paracetamol, Atorvastatin, Pantoprazole) sold with a trademarked brand name.',
      },
      {
        label: 'Why Prices Vary',
        value: 'Different brands of the exact same chemical salt carry vastly different MRPs across pharmacies.',
      },
      {
        label: 'Smart Switch',
        value: 'Matching by exact generic salt & mg strength gives the same clinical effect at a fraction of MRP.',
      },
    ],
  },
  'Patented Drug': {
    subtitle: 'Active Patent Exclusivity — Newly invented molecules sold only by the patent holder',
    tagColor: 'red',
    badgeText: 'Patent Protected',
    samplePair: 'Novel biologics / targeted cardiac & oncology therapies',
    mrpExample: '₹1,200 – ₹15,000+ / pack',
    genericExample: 'Generic enters after patent expiry',
    savings: 'Highest out-of-pocket burden',
    points: [
      {
        label: 'Exclusivity Window',
        value: 'Protected under patent law; generic equivalents cannot be sold until patent expiry or compulsory licensing.',
      },
      {
        label: 'Clinical Guidance',
        value: 'Our AI flags patented drugs clearly and suggests pharmacist + doctor consultation for therapeutic options.',
      },
      {
        label: 'Mandatory RMP Review',
        value: 'Never substitute a patented or narrow-therapeutic-index drug without your doctor or pharmacist approving.',
      },
    ],
  },
};

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<MedicineCategory>('Generic (Ethical)');
  const activeDetail = categoryDetails[selectedCategory];

  return (
    <Space direction="vertical" size={28} style={{ width: '100%' }}>
      {/* Hero Section */}
      <Card
        style={{
          border: '1px solid #E2E8F0',
          background: '#FFFFFF',
        }}
        styles={{ body: { padding: '36px 32px' } }}
      >
        <Row gutter={[32, 24]} align="middle">
          <Col xs={24} lg={15}>
            <Space direction="vertical" size={14} style={{ width: '100%' }}>
              <Tag color="cyan" className="mono" style={{ fontWeight: 600 }}>
                FOR INDIAN HOUSEHOLDS &middot; SALT-MATCHED ETHICAL GENERICS
              </Tag>
              <Title level={1} style={{ margin: 0, fontSize: 34, lineHeight: 1.2, letterSpacing: '-0.025em' }}>
                Cut High Medicine Bills Without Compromising Clinical Quality
              </Title>
              <Paragraph style={{ fontSize: 16, color: '#475569', marginBottom: 4, maxWidth: 640 }}>
                Indian families spend over 60% of healthcare expenses out-of-pocket on expensive{' '}
                <Text strong>(&ldquo;mahangi&rdquo;)</Text> branded and patented prescriptions. Upload any handwritten or printed
                prescription slip — Gemini Vision identifies exact chemical salts, F# validates prescription safety, and
                we surface affordable ethical generic equivalents in <Text className="mono" strong>₹ INR</Text>.
              </Paragraph>

              <Space wrap size={12} style={{ marginTop: 8 }}>
                <Button
                  type="primary"
                  size="large"
                  icon={<FileTextOutlined />}
                  onClick={() => navigate('/upload-prescription')}
                >
                  Upload Prescription
                </Button>
                <Button
                  size="large"
                  icon={<MedicineBoxOutlined />}
                  onClick={() => navigate('/catalogue')}
                >
                  Browse Generic Catalogue <ArrowRightOutlined />
                </Button>
              </Space>
            </Space>
          </Col>

          <Col xs={24} lg={9}>
            <Row gutter={[12, 12]}>
              <Col span={12}>
                <Card size="small" style={{ background: '#F8FAFC', borderColor: '#E2E8F0' }}>
                  <Statistic
                    title={<span className="mono" style={{ fontSize: 11 }}>AVG GENERIC SAVINGS</span>}
                    value="50–80%"
                    valueStyle={{ color: '#0F766E', fontWeight: 700, fontFamily: 'var(--font-mono)' }}
                  />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Vs. branded MRP
                  </Text>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small" style={{ background: '#F8FAFC', borderColor: '#E2E8F0' }}>
                  <Statistic
                    title={<span className="mono" style={{ fontSize: 11 }}>CATALOGUE SALTS</span>}
                    value={105}
                    suffix="+"
                    valueStyle={{ color: '#0F172A', fontWeight: 700, fontFamily: 'var(--font-mono)' }}
                  />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Standard &amp; ethical items
                  </Text>
                </Card>
              </Col>
              <Col span={24}>
                <Card size="small" style={{ background: '#F0FDFA', borderColor: '#99F6E4' }}>
                  <Space align="start">
                    <SafetyCertificateOutlined style={{ color: '#0F766E', fontSize: 18, marginTop: 2 }} />
                    <div>
                      <Text strong style={{ color: '#0F172A', display: 'block' }}>
                        100% Pharmacist-Reviewed Dispensing
                      </Text>
                      <Text style={{ fontSize: 12.5, color: '#334155' }}>
                        Every student cart order enters <Text className="mono" strong>IN_REVIEW</Text> mode for licensed
                        pharmacist approval before fulfillment.
                      </Text>
                    </div>
                  </Space>
                </Card>
              </Col>
            </Row>
          </Col>
        </Row>
      </Card>

      {/* 3-Step Workflow */}
      <Card
        title={
          <Space>
            <ExperimentOutlined style={{ color: '#0F766E' }} />
            <span>How SmartPharmacy Works</span>
          </Space>
        }
        style={{ border: '1px solid #E2E8F0' }}
      >
        <Steps
          responsive
          current={-1}
          items={[
            {
              title: '1. Upload Prescription',
              description: 'Upload a photo or PDF of handwritten clinic OPD/IPD slips or branded medicine lists.',
              icon: <FileTextOutlined style={{ color: '#0F766E' }} />,
            },
            {
              title: '2. Salt & F# Rule Validation',
              description: 'Gemini Vision reads active salts while F# checks dates, dosages, quantities, and controlled drugs.',
              icon: <CheckCircleOutlined style={{ color: '#0F766E' }} />,
            },
            {
              title: '3. Compare in ₹ & Add to Cart',
              description: 'Compare branded MRP vs. ethical generic prices in ₹, add to cart, and submit for pharmacist review.',
              icon: <ShoppingCartOutlined style={{ color: '#0F766E' }} />,
            },
          ]}
        />
      </Card>

      {/* Trust & Awareness Section */}
      <Card
        title="Ethical vs. Branded vs. Patented Medicines — Explained for India"
        extra={
          <Segmented
            value={selectedCategory}
            onChange={(val) => setSelectedCategory(val as MedicineCategory)}
            options={['Generic (Ethical)', 'Branded Generic', 'Patented Drug']}
          />
        }
        style={{ border: '1px solid #E2E8F0' }}
      >
        <Row gutter={[24, 24]}>
          <Col xs={24} lg={14}>
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
              <Space wrap>
                <Tag color={activeDetail.tagColor} className="mono" style={{ fontWeight: 600 }}>
                  {activeDetail.badgeText}
                </Tag>
                <Text type="secondary">{activeDetail.subtitle}</Text>
              </Space>

              <Descriptions
                bordered
                size="small"
                column={1}
                styles={{ label: { width: 210, fontWeight: 600, background: '#F8FAFC' } }}
              >
                <Descriptions.Item label="Typical Example">
                  <Text className="mono">{activeDetail.samplePair}</Text>
                </Descriptions.Item>
                <Descriptions.Item label="Branded / Innovator MRP">
                  <Text className="mono">{activeDetail.mrpExample}</Text>
                </Descriptions.Item>
                <Descriptions.Item label="Generic / Ethical Price">
                  <Text className="mono" strong style={{ color: '#0F766E' }}>
                    {activeDetail.genericExample}
                  </Text>
                </Descriptions.Item>
                <Descriptions.Item label="Household Savings">
                  <Tag color="green" className="mono" style={{ fontWeight: 600 }}>
                    {activeDetail.savings}
                  </Tag>
                </Descriptions.Item>
              </Descriptions>

              <Alert
                type="success"
                showIcon
                message="Mahangi Branded vs. Ethical Generic: Same Salt, Lower Bill"
                description="Under Indian pharmacy guidelines, two medicines with the identical active salt, strength (mg/mcg), and dosage form have the same therapeutic action when sourced from WHO-GMP certified manufacturers."
              />
            </Space>
          </Col>

          <Col xs={24} lg={10}>
            <Collapse
              defaultActiveKey={['0', '1', '2']}
              items={activeDetail.points.map((pt, idx) => ({
                key: String(idx),
                label: <Text strong>{pt.label}</Text>,
                children: <Paragraph style={{ margin: 0, color: '#475569' }}>{pt.value}</Paragraph>,
              }))}
            />
          </Col>
        </Row>
      </Card>
    </Space>
  );
};
