import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  FloatButton,
  Input,
  Space,
  Switch,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  AudioMutedOutlined,
  AudioOutlined,
  CheckCircleOutlined,
  ExperimentOutlined,
  MessageOutlined,
  SendOutlined,
  SoundOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { sendAssistantMessage } from '../services/geminiAssistant';
import { AssistantChatMessage } from '../types';

const { Text, Paragraph } = Typography;

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const QUICK_PROMPTS = [
  'Augmentin 625 ka generic salt kya hai?',
  'Add Dolo 650 10 tablets to review queue',
  'Difference between mahangi branded & generic?',
];

export const EthicalRxAssistant: React.FC = () => {
  const { pendingReviewItems, addToReviewQueue } = useAppContext();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [readAloud, setReadAloud] = useState(false);
  const [messages, setMessages] = useState<AssistantChatMessage[]>([
    {
      role: 'assistant',
      text: 'Namaste! Ask me in English or Hinglish about generic salt alternatives for expensive branded/patented medicines, or say/type e.g. "Add Augmentin 625 10 tablets for review".',
    },
  ]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const speechApiSupported =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const speakText = (text: string) => {
    if (!readAloud || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/\*\*/g, '');
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.lang = 'en-IN';
      utterance.rate = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore speech synthesis errors
    }
  };

  const handleSend = async (overrideText?: string) => {
    const query = (overrideText ?? inputValue).trim();
    if (!query || loading) return;

    const nextUserMsg: AssistantChatMessage = { role: 'user', text: query };
    const updatedHistory = [...messages, nextUserMsg];
    setMessages(updatedHistory);
    if (!overrideText) setInputValue('');
    setLoading(true);

    try {
      const resp = await sendAssistantMessage(query, messages);
      const assistantMsg: AssistantChatMessage = {
        role: 'assistant',
        text: resp.reply,
        proposedMedicine: resp.proposedMedicine,
        queued: false,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      speakText(resp.reply);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Unable to reach AI assistant: ${err.message || 'Please check backend & GEMINI_API_KEY.'}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    if (!speechApiSupported) {
      message.warning('Voice input is not supported in this browser. Please type your query.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    try {
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition: SpeechRecognitionInstance = new SpeechRec();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setInputValue(transcript);
          handleSend(transcript);
        }
      };

      recognition.onerror = () => {
        setListening(false);
        message.error('Could not capture voice audio. Check microphone permissions.');
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      message.error('Failed to start voice recognition.');
    }
  };

  const handleConfirmQueue = async (msgIndex: number) => {
    const target = messages[msgIndex];
    if (!target?.proposedMedicine || target.queued) return;

    try {
      const created = await addToReviewQueue(target.proposedMedicine);
      setMessages((prev) =>
        prev.map((m, idx) => (idx === msgIndex ? { ...m, queued: true } : m))
      );
      message.success(
        `Added to Pending Review Queue (${created.status} · F#: ${created.fsharp_validation_status})`
      );
    } catch (err: any) {
      message.error(err.message || 'Failed to add to review queue');
    }
  };

  const pendingCount = pendingReviewItems.filter((i) => i.status === 'PENDING_REVIEW').length;

  return (
    <>
      <FloatButton
        type="primary"
        icon={listening ? <AudioOutlined /> : <MessageOutlined />}
        tooltip="Ethical Rx Voice & Chat Assistant"
        badge={{ count: pendingCount, color: '#B45309' }}
        onClick={() => setOpen(true)}
        style={{ right: 24, bottom: 24 }}
      />

      <Drawer
        title={
          <Space>
            <ExperimentOutlined style={{ color: '#0F766E' }} />
            <span>Ethical Rx Voice &amp; Chat Assistant</span>
          </Space>
        }
        placement="right"
        width={430}
        open={open}
        onClose={() => setOpen(false)}
        extra={
          <Space size={8}>
            <Tooltip title="Read assistant responses aloud">
              <Space size={4}>
                <SoundOutlined style={{ color: readAloud ? '#0F766E' : '#64748B' }} />
                <Switch size="small" checked={readAloud} onChange={setReadAloud} />
              </Space>
            </Tooltip>
          </Space>
        }
        styles={{ body: { display: 'flex', flexDirection: 'column', padding: 16, gap: 12 } }}
      >
        <Alert
          type="info"
          showIcon
          message="AI Generic Salt Lookup & Review Queue"
          description="AI helps look up generic salts and queue medicines for review. F# rule validation & licensed pharmacist verification are required before dispensing."
        />

        {/* Quick Review Queue Status Bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '6px 10px',
            background: '#F8FAFC',
            border: '1px solid #E2E8F0',
            borderRadius: 6,
          }}
        >
          <Text className="mono" style={{ fontSize: 12 }}>
            PENDING REVIEW: <strong>{pendingCount}</strong> item(s)
          </Text>
          <Button
            size="small"
            type="link"
            style={{ padding: 0 }}
            onClick={() => {
              setOpen(false);
              navigate('/orders');
            }}
          >
            View Queue &rarr;
          </Button>
        </div>

        {/* Quick Hinglish / English Suggestions */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {QUICK_PROMPTS.map((prompt) => (
            <Button
              key={prompt}
              size="small"
              onClick={() => handleSend(prompt)}
              disabled={loading}
              style={{ fontSize: 11.5, height: 'auto', padding: '3px 8px', whiteSpace: 'normal', textAlign: 'left' }}
            >
              {prompt}
            </Button>
          ))}
        </div>

        {/* Chat Messages */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            padding: '4px 2px',
          }}
        >
          {messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={idx}
                style={{
                  alignSelf: isUser ? 'flex-end' : 'flex-start',
                  maxWidth: '90%',
                }}
              >
                <div
                  style={{
                    background: isUser ? '#0F766E' : '#F8FAFC',
                    color: isUser ? '#FFFFFF' : '#0F172A',
                    border: isUser ? 'none' : '1px solid #E2E8F0',
                    borderRadius: 8,
                    padding: '9px 12px',
                    fontSize: 13.5,
                    lineHeight: 1.5,
                  }}
                >
                  <Paragraph
                    style={{
                      margin: 0,
                      color: isUser ? '#FFFFFF' : '#0F172A',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {msg.text}
                  </Paragraph>
                </div>

                {/* Confirmation Card for propose_medicine_for_review */}
                {msg.proposedMedicine && (
                  <Card
                    size="small"
                    style={{
                      marginTop: 8,
                      borderColor: msg.queued ? '#10B981' : '#99F6E4',
                      background: '#F0FDFA',
                    }}
                    title={
                      <Space size={6}>
                        <CheckCircleOutlined style={{ color: '#0F766E' }} />
                        <span style={{ fontSize: 13 }}>Confirm Medicine for Review</span>
                      </Space>
                    }
                  >
                    <Descriptions size="small" column={1} style={{ marginBottom: 10 }}>
                      <Descriptions.Item label="Requested">
                        <Text strong>{msg.proposedMedicine.rawMedicineInput}</Text>
                      </Descriptions.Item>
                      <Descriptions.Item label="Generic Salt">
                        <Text className="mono" style={{ fontSize: 12 }}>
                          {msg.proposedMedicine.suggestedSaltOrComposition || 'To be verified'}
                        </Text>
                      </Descriptions.Item>
                      <Descriptions.Item label="Strength & Qty">
                        <Text className="mono" style={{ fontSize: 12 }}>
                          {msg.proposedMedicine.strength || 'Standard'} &middot; QTY {msg.proposedMedicine.quantity}
                        </Text>
                      </Descriptions.Item>
                      {msg.proposedMedicine.userNotes && (
                        <Descriptions.Item label="Notes">{msg.proposedMedicine.userNotes}</Descriptions.Item>
                      )}
                    </Descriptions>

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      {msg.queued ? (
                        <Tag color="green" className="mono">
                          PENDING_REVIEW · QUEUED
                        </Tag>
                      ) : (
                        <Button
                          size="small"
                          type="primary"
                          onClick={() => handleConfirmQueue(idx)}
                        >
                          Add to Review Queue
                        </Button>
                      )}
                    </div>
                  </Card>
                )}
              </div>
            );
          })}

          {loading && (
            <div style={{ alignSelf: 'flex-start' }}>
              <Tag color="cyan" className="mono">
                Thinking with Gemini AI...
              </Tag>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input & Voice Controls */}
        <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: 12 }}>
          {listening && (
            <Tag color="red" className="mono" style={{ marginBottom: 8 }}>
              LISTENING (EN-IN / HINGLISH)... SPEAK NOW
            </Tag>
          )}
          <Space.Compact style={{ width: '100%' }}>
            <Tooltip
              title={
                speechApiSupported
                  ? listening
                    ? 'Stop listening'
                    : 'Speak medicine query (English / Hinglish)'
                  : 'Web Speech API not supported in this browser'
              }
            >
              <Button
                type={listening ? 'primary' : 'default'}
                danger={listening}
                disabled={!speechApiSupported || loading}
                icon={listening ? <AudioMutedOutlined /> : <AudioOutlined />}
                onClick={toggleVoiceInput}
              />
            </Tooltip>
            <Input
              placeholder="Ask salt, ₹ price, or 'Add Dolo 650 for review'..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onPressEnter={() => handleSend()}
              disabled={loading}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              loading={loading}
              onClick={() => handleSend()}
            >
              Send
            </Button>
          </Space.Compact>
        </div>
      </Drawer>
    </>
  );
};
