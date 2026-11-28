package handlers

import (
	"encoding/json"
	"net/http"
	"strings"

	"smart-pharmacy/apps/backend/internal/geminiclient"
)

type AssistantHandler struct {
	geminiClient *geminiclient.Client
}

func NewAssistantHandler(gemini *geminiclient.Client) *AssistantHandler {
	return &AssistantHandler{geminiClient: gemini}
}

type AssistantChatRequest struct {
	Message string                     `json:"message"`
	History []geminiclient.ChatMessage `json:"history,omitempty"`
}

func (h *AssistantHandler) Chat(w http.ResponseWriter, r *http.Request) {
	if h.geminiClient == nil || !h.geminiClient.IsConfigured() {
		JSONError(w, http.StatusServiceUnavailable, "GEMINI_API_KEY is not configured in .env")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 512*1024)
	var req AssistantChatRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid chat request payload")
		return
	}

	msg := strings.TrimSpace(req.Message)
	if msg == "" {
		JSONError(w, http.StatusBadRequest, "Message cannot be empty")
		return
	}

	resp, err := h.geminiClient.ChatWithAssistant(r.Context(), msg, req.History)
	if err != nil {
		JSONError(w, http.StatusBadGateway, sanitizeUserFacingError(err.Error()))
		return
	}

	JSONResponse(w, http.StatusOK, resp)
}
