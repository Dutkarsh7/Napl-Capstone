package geminiclient

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// ErrNotConfigured is returned when GEMINI_API_KEY is missing.
var ErrNotConfigured = errors.New("GEMINI_API_KEY is not configured in .env")

// ExtractedMedicineItem represents one medicine read from a prescription along with its ethical generic equivalent.
type ExtractedMedicineItem struct {
	PrescribedName        string  `json:"prescribed_name"`
	MedicineType          string  `json:"medicine_type"` // branded, patented, handwritten, generic
	EthicalName           string  `json:"ethical_name"`
	GenericSalt           string  `json:"generic_salt"`
	Dosage                string  `json:"dosage"`
	Quantity              int     `json:"quantity"`
	EstimatedBrandedPrice float64 `json:"estimated_branded_price"`
	EthicalPrice          float64 `json:"ethical_price"`
	RequiresRx            bool    `json:"requires_rx"`
	IsNRx                 bool    `json:"is_nrx"`
	Description           string  `json:"description"`
}

// PrescriptionAnalysis is the structured JSON output returned by Gemini Vision.
type PrescriptionAnalysis struct {
	RawTranscription string                  `json:"raw_transcription"`
	PrescriptionType string                  `json:"prescription_type"` // handwritten, branded, mixed
	PatientName      *string                 `json:"patient_name"`
	DoctorName       *string                 `json:"doctor_name"`
	DoctorRegNo      *string                 `json:"doctor_reg_no"`
	Date             *string                 `json:"date"`
	Items            []ExtractedMedicineItem `json:"items"`
}

// Client calls the Google Gemini REST API for multimodal prescription reading and ethical medicine generation.
type Client struct {
	apiKey     string
	model      string
	baseURL    string
	httpClient *http.Client
}

// New creates a Gemini REST API client.
func New(apiKey, model string) *Client {
	if model == "" {
		model = "gemini-3.8-flash"
	}
	return &Client{
		apiKey:  strings.TrimSpace(apiKey),
		model:   strings.TrimSpace(model),
		baseURL: "https://generativelanguage.googleapis.com/v1beta",
		httpClient: &http.Client{
			Timeout: 60 * time.Second,
		},
	}
}

// NewWithBaseURL creates a client targeting a custom base URL (useful for testing).
func NewWithBaseURL(apiKey, model, baseURL string) *Client {
	c := New(apiKey, model)
	c.baseURL = strings.TrimRight(baseURL, "/")
	return c
}

// IsConfigured reports whether a Gemini API key is present.
func (c *Client) IsConfigured() bool {
	return c != nil && c.apiKey != ""
}

const prescriptionPrompt = `You are a pharmaceutical prescription transcription and ethical (generic) medicine assistant.
Carefully inspect this uploaded prescription document (it may be handwritten doctor notes, a printed/typed prescription, or contain expensive branded/patented medicines).

Tasks:
1. Read and transcribe all visible text accurately (patient name, doctor name, doctor registration/license number, prescription date in YYYY-MM-DD format if visible, and every prescribed medicine).
2. For EACH prescribed medicine (whether handwritten, branded, or patented), generate its Ethical Medicine Equivalent (standard affordable generic medicine with the exact same active chemical salt/composition and strength).
3. Return ONLY valid JSON matching this exact schema (no markdown, no extra text):
{
  "raw_transcription": "Full plain-text transcription of the prescription",
  "prescription_type": "handwritten" | "branded" | "mixed",
  "patient_name": "string or null",
  "doctor_name": "string or null",
  "doctor_reg_no": "string or null",
  "date": "YYYY-MM-DD or null",
  "items": [
    {
      "prescribed_name": "Name written on prescription (e.g. Augmentin 625 Duo)",
      "medicine_type": "branded" | "patented" | "handwritten" | "generic",
      "ethical_name": "Standard ethical generic medicine name with strength & form (e.g. Amoxicillin + Clavulanate 625mg Tablet)",
      "generic_salt": "Active generic chemical salt(s)",
      "dosage": "Strength & dosage instructions (e.g. 625mg, 1 tablet twice daily)",
      "quantity": 10,
      "estimated_branded_price": 220.0,
      "ethical_price": 45.0,
      "requires_rx": true,
      "is_nrx": false,
      "description": "Short clinical usage summary and ethical generic equivalence note"
    }
  ]
}
Set "is_nrx": true if the drug is an NRx / Schedule-X narcotic or psychotropic controlled substance (e.g., Tramadol, Codeine, Morphine, Fentanyl, Zolpidem, Alprazolam, Clonazepam, Diazepam, Ketamine). If a quantity is not visible, use 10 as a standard strip count. Never invent a patient or doctor name if not present on the document; return null instead.`

type geminiRequest struct {
	Contents         []geminiContent        `json:"contents"`
	GenerationConfig map[string]interface{} `json:"generationConfig"`
}

type geminiContent struct {
	Parts []geminiPart `json:"parts"`
}

type geminiPart struct {
	Text       string            `json:"text,omitempty"`
	InlineData *geminiInlineData `json:"inline_data,omitempty"`
}

type geminiInlineData struct {
	MimeType string `json:"mime_type"`
	Data     string `json:"data"`
}

type geminiFunctionCall struct {
	Name string                 `json:"name"`
	Args map[string]interface{} `json:"args"`
}

type geminiAPIResponse struct {
	Candidates []struct {
		Content struct {
			Parts []struct {
				Text         string              `json:"text,omitempty"`
				FunctionCall *geminiFunctionCall `json:"functionCall,omitempty"`
			} `json:"parts"`
		} `json:"content"`
	} `json:"candidates"`
	Error *struct {
		Code    int    `json:"code"`
		Message string `json:"message"`
	} `json:"error,omitempty"`
}

// AnalyzePrescription sends the prescription image or PDF to Gemini Vision and returns structured analysis.
func (c *Client) AnalyzePrescription(ctx context.Context, filePath string) (*PrescriptionAnalysis, error) {
	if !c.IsConfigured() {
		return nil, ErrNotConfigured
	}

	rawBytes, err := os.ReadFile(filePath)
	if err != nil {
		return nil, fmt.Errorf("failed to read prescription file: %w", err)
	}

	mimeType := detectMimeType(filePath, rawBytes)
	encoded := base64.StdEncoding.EncodeToString(rawBytes)

	payload := geminiRequest{
		Contents: []geminiContent{
			{
				Parts: []geminiPart{
					{Text: prescriptionPrompt},
					{
						InlineData: &geminiInlineData{
							MimeType: mimeType,
							Data:     encoded,
						},
					},
				},
			},
		},
		GenerationConfig: map[string]interface{}{
			"temperature":      0.1,
			"responseMimeType": "application/json",
		},
	}

	reqBody, err := json.Marshal(payload)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal Gemini request: %w", err)
	}

	apiResp, err := c.doGenerateContent(ctx, reqBody)
	if err != nil {
		return nil, err
	}

	rawJSON := cleanJSONFence(apiResp.Candidates[0].Content.Parts[0].Text)
	var analysis PrescriptionAnalysis
	if err := json.Unmarshal([]byte(rawJSON), &analysis); err != nil {
		return nil, fmt.Errorf("failed to parse structured JSON from Gemini: %w", err)
	}

	return &analysis, nil
}

func (c *Client) doGenerateContent(ctx context.Context, reqBody []byte) (*geminiAPIResponse, error) {
	return c.doGenerateContentWithTimeout(ctx, reqBody, 0)
}

func (c *Client) doGenerateContentWithTimeout(ctx context.Context, reqBody []byte, perAttemptTimeout time.Duration) (*geminiAPIResponse, error) {
	modelsToTry := []string{c.model}
	if strings.HasPrefix(c.baseURL, "https://generativelanguage.googleapis.com") {
		for _, fb := range []string{"gemini-flash-lite-latest", "gemini-flash-latest", "gemini-3.7-flash"} {
			if fb != c.model {
				modelsToTry = append(modelsToTry, fb)
			}
		}
	}

	var lastErr error

	for _, modelName := range modelsToTry {
		apiResp, statusCode, err := c.callModelOnce(ctx, modelName, reqBody, perAttemptTimeout)
		if err != nil {
			lastErr = err
			if statusCode == 0 || statusCode == http.StatusServiceUnavailable || statusCode == http.StatusTooManyRequests || statusCode == http.StatusNotFound {
				continue
			}
			break
		}
		return apiResp, nil
	}

	if lastErr != nil {
		return nil, lastErr
	}
	return nil, errors.New("Gemini API returned empty response")
}

func (c *Client) callModelOnce(ctx context.Context, modelName string, reqBody []byte, perAttemptTimeout time.Duration) (*geminiAPIResponse, int, error) {
	endpoint := fmt.Sprintf("%s/models/%s:generateContent", c.baseURL, modelName)

	reqCtx := ctx
	if perAttemptTimeout > 0 {
		var cancel context.CancelFunc
		reqCtx, cancel = context.WithTimeout(ctx, perAttemptTimeout)
		defer cancel()
	}

	req, err := http.NewRequestWithContext(reqCtx, http.MethodPost, endpoint, bytes.NewReader(reqBody))
	if err != nil {
		return nil, 0, fmt.Errorf("failed to build Gemini HTTP request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-goog-api-key", c.apiKey)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, 0, c.sanitizeRequestError(modelName, err)
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, resp.StatusCode, fmt.Errorf("failed to read Gemini response (%s): %s", modelName, c.sanitizeString(err.Error()))
	}

	var apiResp geminiAPIResponse
	_ = json.Unmarshal(respBytes, &apiResp)

	if resp.StatusCode == http.StatusOK && apiResp.Error == nil && len(apiResp.Candidates) > 0 && len(apiResp.Candidates[0].Content.Parts) > 0 {
		return &apiResp, resp.StatusCode, nil
	}

	if apiResp.Error != nil {
		return nil, resp.StatusCode, fmt.Errorf("Gemini API error (%d): %s", apiResp.Error.Code, c.sanitizeString(apiResp.Error.Message))
	}
	return nil, resp.StatusCode, fmt.Errorf("Gemini API returned status %d", resp.StatusCode)
}

func detectMimeType(filePath string, data []byte) string {
	ext := strings.ToLower(filepath.Ext(filePath))
	switch ext {
	case ".jpg", ".jpeg":
		return "image/jpeg"
	case ".png":
		return "image/png"
	case ".pdf":
		return "application/pdf"
	default:
		return http.DetectContentType(data)
	}
}

func cleanJSONFence(s string) string {
	s = strings.TrimSpace(s)
	s = strings.TrimPrefix(s, "```json")
	s = strings.TrimPrefix(s, "```")
	s = strings.TrimSuffix(s, "```")
	return strings.TrimSpace(s)
}

var urlPattern = regexp.MustCompile(`https?://[^\s"']+`)

func (c *Client) sanitizeRequestError(modelName string, err error) error {
	if errors.Is(err, context.DeadlineExceeded) || os.IsTimeout(err) || strings.Contains(strings.ToLower(err.Error()), "timeout") {
		return fmt.Errorf("Gemini API request timed out (%s)", modelName)
	}
	var urlErr *url.Error
	if errors.As(err, &urlErr) && urlErr.Err != nil {
		return fmt.Errorf("Gemini API request failed (%s): %s", modelName, c.sanitizeString(urlErr.Err.Error()))
	}
	return fmt.Errorf("Gemini API request failed (%s): %s", modelName, c.sanitizeString(err.Error()))
}

func (c *Client) sanitizeString(s string) string {
	if c.apiKey != "" {
		s = strings.ReplaceAll(s, c.apiKey, "[REDACTED]")
	}
	s = urlPattern.ReplaceAllString(s, "[redacted-url]")
	return s
}
