import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Input,
  InputNumber,
  Modal,
  Pagination,
  Row,
  Segmented,
  Space,
  Spin,
  Statistic,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  CalculatorOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAppContext } from '../context/AppContext';
import { Medicine } from '../types';

const { Title, Paragraph, Text } = Typography;

type FilterType = 'all' | 'ethical' | 'otc' | 'rx';

export const CataloguePage: React.FC = () => {
  const { addToCart } = useAppContext();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMed, setSelectedMed] = useState<Medicine | null>(null);

  // INR Savings Calculator state
  const [brandedMrp, setBrandedMrp] = useState<number>(220);
  const [genericPrice, setGenericPrice] = useState<number>(48);
  const [monthlyPacks, setMonthlyPacks] = useState<number>(2);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const loadMedicines = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rxParam = filter === 'rx' ? true : filter === 'otc' ? false : undefined;
      const ethicalOnly = filter === 'ethical';
      const res = await api.getMedicines(debouncedQuery, page, pageSize, rxParam, ethicalOnly);
      setMedicines(res.data);
      setTotal(res.total);
    } catch (err: any) {
      setError(err.message || 'Failed to load medicines catalogue');
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, page, filter]);

  useEffect(() => {
    loadMedicines();
  }, [loadMedicines]);

  const monthlySavings = Math.max(0, (brandedMrp - genericPrice) * monthlyPacks);
  const annualSavings = monthlySavings * 12;
  const savingsPct = brandedMrp > 0 ? Math.max(0, Math.round(((brandedMrp - genericPrice) / brandedMrp) * 100)) : 0;

  return (
    <Space direction="vertical" size={24} style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            Medicines &amp; Ethical Generics Catalogue
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Search 105+ pharmaceuticals and Gemini-generated ethical alternatives by active salt, brand name, or Rx classification in ₹ INR.
          </Paragraph>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/upload-prescription')}>
          Upload Prescription
        </Button>
      </div>

      {/* INR Savings Calculator */}
      <Card
        size="small"
        title={
          <Space>
            <CalculatorOutlined style={{ color: '#0F766E' }} />
            <span>Family Medicine Savings Calculator (₹ INR)</span>
          </Space>
        }
        style={{ border: '1px solid #E2E8F0', background: '#FFFFFF' }}
      >
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={8} md={5}>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
              Branded MRP / strip (₹)
            </Text>
            <InputNumber
              min={1}
              value={brandedMrp}
              onChange={(v) => setBrandedMrp(v || 0)}
              prefix="₹"
              style={{ width: '100%' }}
            />
          </Col>
          <Col xs={24} sm={8} md={5}>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
              Generic Price / strip (₹)
            </Text>
            <InputNumber
              min={1}
              value={genericPrice}
              onChange={(v) => setGenericPrice(v || 0)}
              prefix="₹"
              style={{ width: '100%' }}
            />
          </Col>
          <Col xs={24} sm={8} md={4}>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
              Strips / Month
            </Text>
            <InputNumber
              min={1}
              max={30}
              value={monthlyPacks}
              onChange={(v) => setMonthlyPacks(v || 1)}
              style={{ width: '100%' }}
            />
          </Col>
          <Col xs={12} sm={12} md={5}>
            <Statistic
              title={<span className="mono" style={{ fontSize: 11 }}>MONTHLY SAVINGS</span>}
              value={monthlySavings.toFixed(0)}
              prefix="₹"
              suffix={<Tag color="green" className="mono">{savingsPct}% OFF</Tag>}
              valueStyle={{ color: '#0F766E', fontSize: 20, fontWeight: 700, fontFamily: 'var(--font-mono)' }}
            />
          </Col>
          <Col xs={12} sm={12} md={5}>
            <Statistic
              title={<span className="mono" style={{ fontSize: 11 }}>ANNUAL HOUSEHOLD SAVINGS</span>}
              value={annualSavings.toFixed(0)}
              prefix="₹"
              valueStyle={{ color: '#0F172A', fontSize: 20, fontWeight: 700, fontFamily: 'var(--font-mono)' }}
            />
          </Col>
        </Row>
      </Card>

      {/* Search & Filter Controls */}
      <Row gutter={[12, 12]} align="middle" justify="space-between">
        <Col xs={24} md={12}>
          <Input
            allowClear
            size="large"
            prefix={<SearchOutlined style={{ color: '#64748B' }} />}
            placeholder="Search by medicine name, active salt, or original brand (e.g. Amoxicillin, Augmentin, Paracetamol)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </Col>
        <Col xs={24} md={12} style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Segmented
            value={filter}
            onChange={(val) => {
              setFilter(val as FilterType);
              setPage(1);
            }}
            options={[
              { label: 'All Medicines', value: 'all' },
              { label: 'Ethical (Generated)', value: 'ethical' },
              { label: 'OTC Only', value: 'otc' },
              { label: 'Rx Only', value: 'rx' },
            ]}
          />
        </Col>
      </Row>

      {error && <Alert type="error" showIcon message={error} />}

      {loading ? (
        <Card style={{ textAlign: 'center', padding: 48 }}>
          <Spin />
        </Card>
      ) : medicines.length === 0 ? (
        <Card style={{ textAlign: 'center', padding: 48 }}>
          <Text strong style={{ display: 'block', marginBottom: 4 }}>
            No medicines matched your search
          </Text>
          <Text type="secondary">
            {filter === 'ethical'
              ? 'Upload a prescription on the Upload Prescription page to generate ethical generic medicines here.'
              : 'Try adjusting your search keywords or category filter.'}
          </Text>
        </Card>
      ) : (
        <Row gutter={[16, 16]}>
          {medicines.map((med) => {
            const outOfStock = med.stock_qty <= 0;
            const isNRx = !!med.is_nrx;
            return (
              <Col xs={24} sm={12} lg={8} xl={6} key={med.medicine_id}>
                <Card
                  hoverable
                  onClick={() => setSelectedMed(med)}
                  style={{ height: '100%', display: 'flex', flexDirection: 'column', border: '1px solid #E2E8F0' }}
                  styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column', padding: 18 } }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 6, flexWrap: 'wrap' }}>
                    <Tag color={isNRx ? 'purple' : med.requires_rx ? 'red' : 'green'} className="mono" style={{ marginInlineEnd: 0 }}>
                      {isNRx ? 'NRX · NO ONLINE SALE' : med.requires_rx ? 'RX' : 'OTC'}
                    </Tag>
                    {med.is_ethical ? (
                      <Tag color="cyan" className="mono" style={{ marginInlineEnd: 0 }}>
                        ETHICAL GENERIC
                      </Tag>
                    ) : (
                      <Text className="mono" style={{ fontSize: 11.5, color: outOfStock ? '#B91C1C' : '#0F766E' }}>
                        {outOfStock ? 'OUT OF STOCK' : `QTY: ${med.stock_qty}`}
                      </Text>
                    )}
                  </div>

                  <Text strong style={{ fontSize: 15, marginBottom: 4, display: 'block' }}>
                    {med.name}
                  </Text>
                  <Text className="mono" style={{ fontSize: 12, color: '#64748B', marginBottom: 6, display: 'block' }}>
                    Salt: {med.generic_name}
                  </Text>
                  {med.source_brand && (
                    <Text className="mono" style={{ fontSize: 11.5, color: '#0F766E', marginBottom: 8, display: 'block' }}>
                      For Brand: {med.source_brand}
                    </Text>
                  )}

                  <Paragraph
                    ellipsis={{ rows: 2 }}
                    style={{ fontSize: 13, color: '#475569', flex: 1, marginBottom: 14 }}
                  >
                    {med.description || 'Standard pharmaceutical preparation.'}
                  </Paragraph>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingTop: 12,
                      borderTop: '1px solid #E2E8F0',
                    }}
                  >
                    <Text strong className="mono" style={{ fontSize: 16 }}>
                      ₹{med.price.toFixed(2)}
                    </Text>
                    <Space size={6}>
                      <Button
                        size="small"
                        icon={<InfoCircleOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMed(med);
                        }}
                      >
                        Info
                      </Button>
                      <Button
                        size="small"
                        type="primary"
                        disabled={outOfStock || isNRx}
                        icon={<PlusOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isNRx) return;
                          addToCart(med, 1);
                          message.success(`Added ${med.name} to cart`);
                        }}
                      >
                        {isNRx ? 'In-Person' : 'Cart'}
                      </Button>
                    </Space>
                  </div>
                </Card>
              </Col>
            );
          })}
        </Row>
      )}

      {total > pageSize && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 8 }}>
          <Pagination
            current={page}
            pageSize={pageSize}
            total={total}
            showSizeChanger={false}
            onChange={(p) => setPage(p)}
          />
        </div>
      )}

      {/* Salt & Composition Details Modal */}
      <Modal
        open={!!selectedMed}
        onCancel={() => setSelectedMed(null)}
        title={selectedMed?.name}
        footer={[
          <Button key="close" onClick={() => setSelectedMed(null)}>
            Close
          </Button>,
          <Button
            key="add"
            type="primary"
            disabled={!selectedMed || selectedMed.stock_qty <= 0 || !!selectedMed.is_nrx}
            icon={<PlusOutlined />}
            onClick={() => {
              if (selectedMed && !selectedMed.is_nrx) {
                addToCart(selectedMed, 1);
                message.success(`Added ${selectedMed.name} to cart`);
                setSelectedMed(null);
              }
            }}
          >
            {selectedMed?.is_nrx ? 'No Online Sale (NRx)' : 'Add to Cart'}
          </Button>,
        ]}
      >
        {selectedMed && (
          <Space direction="vertical" size={12} style={{ width: '100%', marginTop: 12 }}>
            {selectedMed.is_nrx && (
              <Alert
                type="error"
                showIcon
                message="NRx / Schedule-X Controlled Medicine — No Online Sale"
                description="Online ordering and delivery are blocked for NRx / narcotic & psychotropic medicines. Visit the pharmacy counter in person with a valid original prescription."
              />
            )}
            <Descriptions bordered size="small" column={1}>
              <Descriptions.Item label="Active Salt / Composition">
                <Text className="mono" strong>
                  {selectedMed.generic_name}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="Classification">
                <Space wrap>
                  <Tag color={selectedMed.requires_rx ? 'red' : 'green'} className="mono">
                    {selectedMed.requires_rx ? 'RX REQUIRED' : 'OTC'}
                  </Tag>
                  {selectedMed.is_nrx && (
                    <Tag color="purple" className="mono">
                      NRX · NO ONLINE SALE
                    </Tag>
                  )}
                  {selectedMed.is_ethical && (
                    <Tag color="cyan" className="mono">
                      ETHICAL GENERIC
                    </Tag>
                  )}
                </Space>
              </Descriptions.Item>
              {selectedMed.source_brand && (
                <Descriptions.Item label="Equivalent For Brand">
                  <Text className="mono">{selectedMed.source_brand}</Text>
                </Descriptions.Item>
              )}
              <Descriptions.Item label="Price (₹ INR)">
                <Text strong className="mono" style={{ color: '#0F766E', fontSize: 16 }}>
                  ₹{selectedMed.price.toFixed(2)}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="Available Stock">
                <Text className="mono">{selectedMed.stock_qty} units</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Clinical Description">
                {selectedMed.description || 'Standard pharmaceutical grade preparation.'}
              </Descriptions.Item>
            </Descriptions>
          </Space>
        )}
      </Modal>
    </Space>
  );
};
