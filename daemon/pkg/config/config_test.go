package config

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func TestGameDataConfigJSONRoundTrip(t *testing.T) {
	ts := time.Date(2026, 10, 7, 12, 30, 0, 0, time.UTC)
	orig := GameDataConfig{
		Version:           "1.0.0",
		GameVersion:       "5.0.205.33738",
		GameBranch:        "sc-alpha-5.0.0",
		GameBuildDate:     "Wed Oct 07 2026",
		GamePath:          "StarCitizen/LIVE",
		P4kSignature:      "sha256:abc123",
		ExtractedAt:       ts,
		DefaultProfileXML: `<profile><actionmap name="spaceship_movement"/></profile>`,
		Localization: map[string]string{
			"ui_CGPitch": "Pitch",
		},
	}

	raw, err := json.Marshal(&orig)
	if err != nil {
		t.Fatalf("failed to marshal GameDataConfig: %v", err)
	}

	var decoded GameDataConfig
	if err := json.Unmarshal(raw, &decoded); err != nil {
		t.Fatalf("failed to unmarshal GameDataConfig: %v", err)
	}

	if decoded.Version != orig.Version ||
		decoded.GameVersion != orig.GameVersion ||
		decoded.GameBranch != orig.GameBranch ||
		decoded.GameBuildDate != orig.GameBuildDate ||
		decoded.GamePath != orig.GamePath ||
		decoded.P4kSignature != orig.P4kSignature ||
		!decoded.ExtractedAt.Equal(orig.ExtractedAt) ||
		decoded.DefaultProfileXML != orig.DefaultProfileXML ||
		decoded.Localization["ui_CGPitch"] != "Pitch" {
		t.Fatalf("round-trip mismatch:\ngot:  %+v\nwant: %+v", decoded, orig)
	}
}

func TestGameDataConfigOmitsEmptyBuildDate(t *testing.T) {
	cfg := GameDataConfig{
		Version:     "1.0.0",
		GameVersion: "5.0.205.33738",
		GameBranch:  "sc-alpha-5.0.0",
	}

	raw, err := json.Marshal(&cfg)
	if err != nil {
		t.Fatalf("failed to marshal GameDataConfig: %v", err)
	}

	if strings.Contains(string(raw), "game_build_date") {
		t.Errorf("expected empty game_build_date to be omitted from JSON, got: %s", string(raw))
	}
}
