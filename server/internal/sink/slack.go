package sink

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"sort"
	"strings"
	"time"

	"openfeedback/internal/feedback"
)

const slackTimeout = 10 * time.Second

// SlackSink posts feedback as a Block Kit message to an incoming webhook.
type SlackSink struct {
	webhookURL string
	client     *http.Client
}

func NewSlackSink(webhookURL string) *SlackSink {
	return &SlackSink{
		webhookURL: webhookURL,
		client:     &http.Client{Timeout: slackTimeout},
	}
}

// Block Kit payload types (minimal subset we emit).
type slackPayload struct {
	Blocks []slackBlock `json:"blocks"`
}

type slackBlock struct {
	Type string     `json:"type"`
	Text *slackText `json:"text,omitempty"`
}

type slackText struct {
	Type string `json:"type"`
	Text string `json:"text"`
}

func header(text string) slackBlock {
	// Header blocks only accept plain_text and have a hard length limit.
	return slackBlock{Type: "header", Text: &slackText{Type: "plain_text", Text: truncate(text, 150)}}
}

func section(mrkdwn string) slackBlock {
	return slackBlock{Type: "section", Text: &slackText{Type: "mrkdwn", Text: truncate(mrkdwn, 3000)}}
}

func (s *SlackSink) Send(ctx context.Context, fb Feedback) error {
	payload := slackPayload{Blocks: buildBlocks(fb)}
	body, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("marshal slack payload: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.webhookURL, bytes.NewReader(body))
	if err != nil {
		return fmt.Errorf("build slack request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := s.client.Do(req)
	if err != nil {
		return fmt.Errorf("post to slack: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		respBody, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		return fmt.Errorf("slack webhook returned %d: %s", resp.StatusCode, string(respBody))
	}
	return nil
}

func buildBlocks(fb Feedback) []slackBlock {
	title := fb.Title
	if title == "" && len(fb.FormData) > 0 {
		title = "New Feedback"
	}
	blocks := []slackBlock{header(escapeSlack(title))}

	if len(fb.FormData) > 0 {
		if b := formatFormDataBlock(fb.FormData); b != "" {
			blocks = append(blocks, section(b))
		}
	} else if fb.Description != "" {
		blocks = append(blocks, section(escapeSlack(fb.Description)))
	}

	if userBlock := formatUserBlock(fb.UserName, fb.UserEmail); userBlock != "" {
		blocks = append(blocks, section(userBlock))
	}
	if envBlock := formatEnvBlock(fb.Environment); envBlock != "" {
		blocks = append(blocks, section(envBlock))
	}
	if scBlock := formatScreenshotBlock(fb.Screenshots); scBlock != "" {
		blocks = append(blocks, section(scBlock))
	}
	blocks = append(blocks, section("_id: `"+fb.ID+"`_"))

	return blocks
}

func formatFormDataBlock(data map[string]any) string {
	if len(data) == 0 {
		return ""
	}
	keys := make([]string, 0, len(data))
	for k := range data {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	lines := make([]string, 0, len(data))
	for _, k := range keys {
		lines = append(lines, fmt.Sprintf("• *%s:* %v", escapeSlack(k), escapeSlack(fmt.Sprintf("%v", data[k]))))
	}
	return strings.Join(lines, "\n")
}

func formatUserBlock(name, email string) string {
	var lines []string
	if name != "" {
		lines = append(lines, "• *Name:* "+escapeSlack(name))
	}
	if email != "" {
		lines = append(lines, "• *Email:* "+escapeSlack(email))
	}
	if len(lines) == 0 {
		return ""
	}
	return "*User*\n" + strings.Join(lines, "\n")
}

func formatEnvBlock(env feedback.Environment) string {
	var lines []string
	if env.AppVersion != "" {
		lines = append(lines, "• *App version:* "+escapeSlack(env.AppVersion))
	}
	if env.AppCommitSHA != "" {
		lines = append(lines, "• *Commit SHA:* "+escapeSlack(env.AppCommitSHA))
	}
	if env.URL != "" {
		lines = append(lines, "• *URL:* "+escapeSlack(env.URL))
	}
	if env.Route != "" {
		lines = append(lines, "• *Route:* "+escapeSlack(env.Route))
	}
	if env.UserAgent != "" {
		lines = append(lines, "• *User agent:* "+escapeSlack(env.UserAgent))
	}
	if vp := formatViewport(env.Viewport); vp != "" {
		lines = append(lines, "• *Viewport:* "+vp)
	}
	if sc := formatScreen(env.Screen); sc != "" {
		lines = append(lines, "• *Screen:* "+sc)
	}
	if len(env.Extra) > 0 {
		keys := make([]string, 0, len(env.Extra))
		for k := range env.Extra {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			lines = append(lines, "• *"+escapeSlack(k)+":* "+escapeSlack(env.Extra[k]))
		}
	}
	if len(lines) == 0 {
		return ""
	}
	return "*Environment*\n" + strings.Join(lines, "\n")
}

func formatViewport(vp *feedback.Viewport) string {
	if vp == nil || vp.Width == nil || vp.Height == nil {
		return ""
	}
	s := fmt.Sprintf("%dx%d", *vp.Width, *vp.Height)
	if vp.DevicePixelRatio != nil {
		s += fmt.Sprintf(" @ %gx", *vp.DevicePixelRatio)
	}
	return s
}

func formatScreen(sc *feedback.Screen) string {
	if sc == nil || sc.Width == nil || sc.Height == nil {
		return ""
	}
	return fmt.Sprintf("%dx%d", *sc.Width, *sc.Height)
}

func formatScreenshotBlock(screenshots []Screenshot) string {
	if len(screenshots) == 0 {
		return ""
	}
	lines := make([]string, 0, len(screenshots)+1)
	lines = append(lines, "*Screenshots*")
	for i, sc := range screenshots {
		label := sc.Filename
		if label == "" {
			label = fmt.Sprintf("screenshot %d", i+1)
		}
		lines = append(lines, fmt.Sprintf("• <%s|%s>", sc.URL, escapeSlack(label)))
	}
	return strings.Join(lines, "\n")
}

// escapeSlack escapes the three characters Slack treats as special in mrkdwn:
// < (link/mention), > (end tag), and & (entity). This prevents user-supplied
// content from being interpreted as Slack formatting.
func escapeSlack(s string) string {
	s = strings.ReplaceAll(s, "&", "&amp;")
	s = strings.ReplaceAll(s, "<", "&lt;")
	s = strings.ReplaceAll(s, ">", "&gt;")
	return s
}

func truncate(s string, max int) string {
	r := []rune(s)
	if len(r) <= max {
		return s
	}
	if max <= 1 {
		return string(r[:max])
	}
	return string(r[:max-1]) + "…"
}
