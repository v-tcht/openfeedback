package sink

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

const webhookTimeout = 10 * time.Second

// WebhookSink routes feedback to the right format based on the webhook URL:
//   - Slack  (hooks.slack.com)               → Block Kit
//   - Discord (discord.com/api/webhooks)      → Discord embeds
//   - Anything else                           → generic JSON
type WebhookSink struct {
	webhookURL string
	client     *http.Client
}

func NewWebhookSink(webhookURL string) *WebhookSink {
	return &WebhookSink{
		webhookURL: webhookURL,
		client:     &http.Client{Timeout: webhookTimeout},
	}
}

func (s *WebhookSink) Send(ctx context.Context, fb Feedback) error {
	var body []byte
	var err error
	switch {
	case strings.Contains(s.webhookURL, "hooks.slack.com"):
		body, err = json.Marshal(slackPayload{Blocks: buildBlocks(fb)})
	case strings.Contains(s.webhookURL, "discord.com/api/webhooks"):
		body, err = json.Marshal(buildDiscordPayload(fb))
	default:
		body, err = json.Marshal(buildGenericPayload(fb))
	}
	if err != nil {
		return fmt.Errorf("marshal webhook payload: %w", err)
	}
	return s.post(ctx, body)
}

func (s *WebhookSink) post(ctx context.Context, body []byte) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.webhookURL, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := s.client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		return fmt.Errorf("webhook returned %d: %s", resp.StatusCode, string(b))
	}
	return nil
}

// --- Discord ---

type discordPayload struct {
	Embeds []discordEmbed `json:"embeds"`
}

type discordEmbed struct {
	Title       string         `json:"title,omitempty"`
	Description string         `json:"description,omitempty"`
	Color       int            `json:"color,omitempty"`
	Fields      []discordField `json:"fields,omitempty"`
	Footer      *discordFooter `json:"footer,omitempty"`
}

type discordField struct {
	Name   string `json:"name"`
	Value  string `json:"value"`
	Inline bool   `json:"inline,omitempty"`
}

type discordFooter struct {
	Text string `json:"text"`
}

func buildDiscordPayload(fb Feedback) discordPayload {
	embed := discordEmbed{
		Title: truncate(fb.Title, 256),
		Color: 0x4f46e5,
	}
	if fb.Description != "" {
		embed.Description = truncate(fb.Description, 4096)
	}
	for k, v := range fb.FormData {
		embed.Fields = append(embed.Fields, discordField{
			Name:  k,
			Value: truncate(fmt.Sprintf("%v", v), 1024),
		})
	}
	embed.Footer = &discordFooter{Text: "id: " + fb.ID}
	return discordPayload{Embeds: []discordEmbed{embed}}
}

// --- Generic JSON ---

type genericPayload struct {
	ID          string            `json:"id"`
	Title       string            `json:"title,omitempty"`
	Description string            `json:"description,omitempty"`
	FormData    map[string]any    `json:"formData,omitempty"`
	UserName    string            `json:"userName,omitempty"`
	UserEmail   string            `json:"userEmail,omitempty"`
	Environment any               `json:"environment,omitempty"`
}

func buildGenericPayload(fb Feedback) genericPayload {
	return genericPayload{
		ID:          fb.ID,
		Title:       fb.Title,
		Description: fb.Description,
		FormData:    fb.FormData,
		UserName:    fb.UserName,
		UserEmail:   fb.UserEmail,
		Environment: fb.Environment,
	}
}
