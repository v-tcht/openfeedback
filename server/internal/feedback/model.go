package feedback

// Viewport describes the browser viewport dimensions of the reporting client.
type Viewport struct {
	Width            *int     `json:"width,omitempty"`
	Height           *int     `json:"height,omitempty"`
	DevicePixelRatio *float64 `json:"device_pixel_ratio,omitempty"`
}

// Screen describes the physical screen dimensions of the reporting client.
type Screen struct {
	Width  *int `json:"width,omitempty"`
	Height *int `json:"height,omitempty"`
}

// Environment is the optional client environment payload attached to feedback.
type Environment struct {
	UserAgent    string            `json:"user_agent,omitempty"`
	URL          string            `json:"url,omitempty"`
	Route        string            `json:"route,omitempty"`
	AppVersion   string            `json:"app_version,omitempty"`
	AppCommitSHA string            `json:"app_commit_sha,omitempty"`
	Viewport     *Viewport         `json:"viewport,omitempty"`
	Screen       *Screen           `json:"screen,omitempty"`
	Extra        map[string]string `json:"extra,omitempty"`
}
