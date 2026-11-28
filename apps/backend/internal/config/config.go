package config

import (
	"bufio"
	"os"
	"strings"
)

// Config holds runtime settings loaded from .env and environment variables.
type Config struct {
	Port                 string
	JWTSecret            string
	UploadDir            string
	GeminiAPIKey         string
	GeminiModel          string
	ValidationServiceURL string
	AllowedOrigins       []string
}

// Load reads .env files (if present) and returns application configuration.
func Load() *Config {
	loadDotEnv(".env", "../.env", "../../.env")

	port := getEnv("PORT", "8080")
	jwtSecret := getEnv("JWT_SECRET", "smart-pharmacy-btech-capstone-jwt-secret-2026")
	uploadDir := getEnv("UPLOAD_DIR", "./uploads")
	geminiKey := strings.TrimSpace(os.Getenv("GEMINI_API_KEY"))
	if geminiKey == "your_gemini_api_key_here" {
		geminiKey = ""
	}
	geminiModel := getEnv("GEMINI_MODEL", "gemini-3.8-flash")
	valURL := getEnv("VALIDATION_SERVICE_URL", "http://localhost:5005")

	originsStr := getEnv("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080")
	var origins []string
	for _, s := range strings.Split(originsStr, ",") {
		s = strings.TrimSpace(s)
		if s != "" {
			origins = append(origins, s)
		}
	}

	return &Config{
		Port:                 port,
		JWTSecret:            jwtSecret,
		UploadDir:            uploadDir,
		GeminiAPIKey:         geminiKey,
		GeminiModel:          geminiModel,
		ValidationServiceURL: valURL,
		AllowedOrigins:       origins,
	}
}

func loadDotEnv(paths ...string) {
	for _, path := range paths {
		f, err := os.Open(path)
		if err != nil {
			continue
		}
		scanner := bufio.NewScanner(f)
		for scanner.Scan() {
			line := strings.TrimSpace(scanner.Text())
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			parts := strings.SplitN(line, "=", 2)
			if len(parts) != 2 {
				continue
			}
			key := strings.TrimSpace(parts[0])
			val := strings.TrimSpace(parts[1])
			val = strings.Trim(val, `"'`)
			if key != "" && os.Getenv(key) == "" {
				_ = os.Setenv(key, val)
			}
		}
		_ = f.Close()
		return
	}
}

func getEnv(key, defaultVal string) string {
	if val, exists := os.LookupEnv(key); exists && strings.TrimSpace(val) != "" {
		return strings.TrimSpace(val)
	}
	return defaultVal
}
