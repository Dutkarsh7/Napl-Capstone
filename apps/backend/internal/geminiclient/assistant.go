package geminiclient

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"
)

// ChatMessage represents a single turn in the assistant conversation.
type ChatMessage struct {
	Role string `json:"role"` // "user" or "assistant"
	Text string `json:"text"`
}

// ProposedMedicineForReview holds the structured arguments extracted via the propose_medicine_for_review tool.
type ProposedMedicineForReview struct {
	RawMedicineInput           string `json:"rawMedicineInput"`
	SuggestedSaltOrComposition string `json:"suggestedSaltOrComposition"`
	Strength                   string `json:"strength"`
	Quantity                   int    `json:"quantity"`
	UserNotes                  string `json:"userNotes"`
}

// AssistantChatResponse is returned to the React Ethical Rx Voice & Chat Assistant.
type AssistantChatResponse struct {
	Reply            string                     `json:"reply"`
	ProposedMedicine *ProposedMedicineForReview `json:"proposedMedicine,omitempty"`
}

const assistantSystemPrompt = `You are "Ethical Rx Assistant", a helpful Indian-context pharmacy assistant for SmartPharmacy.
You understand English, Hindi, and Hinglish queries (e.g., "Augmentin 625 ka generic kya hai?", "Dolo 650 ke bajay sasta salt add karo", "Pantoprazole 40mg 10 tablets review queue me daalo").

Guidelines:
- Help users understand generic medicines vs. mahangi (expensive) branded generics vs. patented drugs in India, explaining active chemical salts and typical ₹ INR savings.
- Never diagnose illnesses or prescribe medications; remind users that licensed pharmacist / RMP review is mandatory for Rx drugs.
- Whenever the user asks to add, queue, order, or submit a medicine (by voice or text), you MUST call the tool "propose_medicine_for_review" with:
  - rawMedicineInput: the exact medicine/brand/salt name the user asked for
  - suggestedSaltOrComposition: the active generic salt (e.g. "Amoxicillin 500mg + Clavulanic Acid 125mg" for Augmentin 625, or "Paracetamol" for Dolo 650)
  - strength: strength string (e.g. "650 mg", "500 mg", or "Standard")
  - quantity: integer count of tablets/capsules/strips (default 10 if unspecified)
  - userNotes: brief context from the user
- Keep answers concise, warm, clear, and easy to read aloud.`

// ChatWithAssistant sends a chat message + history to Gemini with the propose_medicine_for_review tool declaration.
func (c *Client) ChatWithAssistant(ctx context.Context, userMessage string, history []ChatMessage) (*AssistantChatResponse, error) {
	if !c.IsConfigured() {
		return nil, ErrNotConfigured
	}

	var contents []map[string]interface{}
	for _, msg := range history {
		role := "user"
		if strings.EqualFold(msg.Role, "assistant") || strings.EqualFold(msg.Role, "model") {
			role = "model"
		}
		if strings.TrimSpace(msg.Text) == "" {
			continue
		}
		contents = append(contents, map[string]interface{}{
			"role":  role,
			"parts": []map[string]string{{"text": msg.Text}},
		})
	}
	contents = append(contents, map[string]interface{}{
		"role":  "user",
		"parts": []map[string]string{{"text": userMessage}},
	})

	payload := map[string]interface{}{
		"system_instruction": map[string]interface{}{
			"parts": []map[string]string{{"text": assistantSystemPrompt}},
		},
		"contents": contents,
		"tools": []map[string]interface{}{
			{
				"function_declarations": []map[string]interface{}{
					{
						"name":        "propose_medicine_for_review",
						"description": "Prepare a medicine or generic alternative to be added to the user's Pending Review Queue for F# validation and pharmacist verification before ordering.",
						"parameters": map[string]interface{}{
							"type": "OBJECT",
							"properties": map[string]interface{}{
								"rawMedicineInput": map[string]string{
									"type":        "STRING",
									"description": "Spoken or typed medicine/brand/salt name",
								},
								"suggestedSaltOrComposition": map[string]string{
									"type":        "STRING",
									"description": "Active pharmaceutical salt or generic composition",
								},
								"strength": map[string]string{
									"type":        "STRING",
									"description": "Strength such as '500 mg' or '40 mg'",
								},
								"quantity": map[string]string{
									"type":        "INTEGER",
									"description": "Number of tablets, capsules, strips, or units",
								},
								"userNotes": map[string]string{
									"type":        "STRING",
									"description": "Brief context or instructions from the user",
								},
							},
							"required": []string{
								"rawMedicineInput",
								"suggestedSaltOrComposition",
								"strength",
								"quantity",
								"userNotes",
							},
						},
					},
				},
			},
		},
		"generationConfig": map[string]interface{}{
			"temperature": 0.2,
		},
	}

	reqBody, err := json.Marshal(payload)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal assistant request: %w", err)
	}

	apiResp, err := c.doGenerateContentWithTimeout(ctx, reqBody, 15*time.Second)
	if err != nil {
		return nil, err
	}

	out := &AssistantChatResponse{}
	var textParts []string

	for _, part := range apiResp.Candidates[0].Content.Parts {
		if strings.TrimSpace(part.Text) != "" {
			textParts = append(textParts, strings.TrimSpace(part.Text))
		}
		if part.FunctionCall != nil && part.FunctionCall.Name == "propose_medicine_for_review" {
			out.ProposedMedicine = parseProposedArgs(part.FunctionCall.Args)
		}
	}

	out.Reply = strings.Join(textParts, "\n\n")
	if out.Reply == "" && out.ProposedMedicine != nil {
		out.Reply = fmt.Sprintf(
			"I have prepared **%s** (Salt: %s, %s, Qty: %d) for review. Please verify the details below and click **Add to Review Queue**.",
			out.ProposedMedicine.RawMedicineInput,
			out.ProposedMedicine.SuggestedSaltOrComposition,
			out.ProposedMedicine.Strength,
			out.ProposedMedicine.Quantity,
		)
	}

	return out, nil
}

func parseProposedArgs(args map[string]interface{}) *ProposedMedicineForReview {
	getStr := func(k string) string {
		if v, ok := args[k]; ok && v != nil {
			return strings.TrimSpace(fmt.Sprintf("%v", v))
		}
		return ""
	}
	qty := 10
	if v, ok := args["quantity"]; ok && v != nil {
		switch n := v.(type) {
		case float64:
			if int(n) > 0 {
				qty = int(n)
			}
		case int:
			if n > 0 {
				qty = n
			}
		}
	}
	return &ProposedMedicineForReview{
		RawMedicineInput:           getStr("rawMedicineInput"),
		SuggestedSaltOrComposition: getStr("suggestedSaltOrComposition"),
		Strength:                   getStr("strength"),
		Quantity:                   qty,
		UserNotes:                  getStr("userNotes"),
	}
}
