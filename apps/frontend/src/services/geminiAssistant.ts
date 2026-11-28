import { AssistantChatMessage, ProposedMedicineForReview } from '../types';

/**
 * Gemini Assistant Service Layer
 *
 * SECURITY BEST PRACTICE:
 * In this architecture, all Gemini API calls are proxied through our Go backend endpoint
 * (`POST /api/assistant/chat`), which reads `GEMINI_API_KEY` from `.env` on the server
 * and passes it via the `x-goog-api-key` header. This prevents exposing your Gemini API key
 * in client-side JavaScript bundles.
 *
 * Optional standalone fallback: if `VITE_GEMINI_API_KEY` is provided in a Vite-only setup
 * without the Go proxy, you could call Gemini directly, though server-side proxying is
 * strongly recommended for production.
 */

const BACKEND_ASSISTANT_URL = 'http://localhost:8080/api/assistant/chat';

export const PROPOSE_MEDICINE_TOOL_DECLARATION = {
  name: 'propose_medicine_for_review',
  description:
    'Prepare a medicine or generic alternative to be added to the user Pending Review Queue for F# validation and pharmacist review.',
  parameters: {
    type: 'OBJECT',
    properties: {
      rawMedicineInput: { type: 'STRING', description: 'Spoken or typed medicine/brand/salt name' },
      suggestedSaltOrComposition: { type: 'STRING', description: 'Active pharmaceutical salt or composition' },
      strength: { type: 'STRING', description: 'Strength such as 500 mg or 40 mg' },
      quantity: { type: 'INTEGER', description: 'Number of tablets, capsules, or strips' },
      userNotes: { type: 'STRING', description: 'Brief context from the user' },
    },
    required: ['rawMedicineInput', 'suggestedSaltOrComposition', 'strength', 'quantity', 'userNotes'],
  },
};

export interface AssistantBackendResponse {
  reply: string;
  proposedMedicine?: ProposedMedicineForReview;
}

export async function sendAssistantMessage(
  message: string,
  history: AssistantChatMessage[]
): Promise<AssistantBackendResponse> {
  const payload = {
    message,
    history: history.slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    })),
  };

  const response = await fetch(BACKEND_ASSISTANT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Assistant request failed (HTTP ${response.status})`);
  }

  return data as AssistantBackendResponse;
}
