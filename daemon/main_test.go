package main

import (
	"archive/zip"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/sc-mapping/daemon/pkg/config"
)

func createSyntheticGameRoot(t *testing.T) string {
	t.Helper()
	gameRoot := t.TempDir()
	liveDir := filepath.Join(gameRoot, "LIVE")
	if err := os.MkdirAll(liveDir, 0755); err != nil {
		t.Fatalf("failed to create LIVE dir: %v", err)
	}

	// Write a minimal build_manifest.id
	manifestJSON := `{
		"Data": {
			"Version": "5.0.205.33738",
			"Branch": "sc-alpha-5.0.0",
			"BuildDateStamp": "Wed Oct 07 2026"
		}
	}`
	if err := os.WriteFile(filepath.Join(liveDir, "build_manifest.id"), []byte(manifestJSON), 0644); err != nil {
		t.Fatalf("failed writing build_manifest.id: %v", err)
	}

	// Write synthetic Data.p4k containing defaultProfile.xml + global.ini
	p4kPath := filepath.Join(liveDir, "Data.p4k")
	f, err := os.Create(p4kPath)
	if err != nil {
		t.Fatalf("failed creating Data.p4k: %v", err)
	}
	zw := zip.NewWriter(f)

	profileW, err := zw.Create("Data/Libs/Config/defaultProfile.xml")
	if err != nil {
		t.Fatalf("failed creating defaultProfile.xml entry: %v", err)
	}
	profileXML := `<?xml version="1.0" encoding="utf-8"?>
<profile version="1">
  <actionmap name="spaceship_movement" UILabel="@ui_CGSpaceFlight" UICategory="@ui_CCSpaceFlight">
    <action name="v_pitch" UILabel="@ui_CGPitch" UIDescription="@ui_CGPitchDesc" activationMode="press"/>
  </actionmap>
</profile>`
	if _, err := profileW.Write([]byte(profileXML)); err != nil {
		t.Fatalf("failed writing profile XML: %v", err)
	}

	locW, err := zw.Create("Data/Localization/english/global.ini")
	if err != nil {
		t.Fatalf("failed creating global.ini entry: %v", err)
	}
	locContent := "ui_CGSpaceFlight=Space Flight\nui_CCSpaceFlight=Flight\nui_CGPitch=Pitch\nui_CGPitchDesc=Pitch control\nirrelevant_lore_token=Should be pruned\n"
	if _, err := locW.Write([]byte(locContent)); err != nil {
		t.Fatalf("failed writing global.ini: %v", err)
	}

	if err := zw.Close(); err != nil {
		t.Fatalf("failed closing zip writer: %v", err)
	}
	if err := f.Close(); err != nil {
		t.Fatalf("failed closing Data.p4k: %v", err)
	}

	return gameRoot
}

func TestHTTPHandler_HealthAndVersion(t *testing.T) {
	handler := newHTTPHandler(nil)

	// 1. /api/v1/health
	req := httptest.NewRequest(http.MethodGet, "/api/v1/health", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 OK from /api/v1/health, got %d", rec.Code)
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "*" {
		t.Errorf("expected CORS header '*', got %q", got)
	}
	var healthResp map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &healthResp); err != nil {
		t.Fatalf("invalid JSON from /api/v1/health: %v", err)
	}
	if healthResp["status"] != "healthy" || healthResp["version"] != Version {
		t.Errorf("unexpected health payload: %+v", healthResp)
	}

	// 2. /api/v1/version
	reqVer := httptest.NewRequest(http.MethodGet, "/api/v1/version", nil)
	recVer := httptest.NewRecorder()
	handler.ServeHTTP(recVer, reqVer)

	if recVer.Code != http.StatusOK {
		t.Fatalf("expected 200 OK from /api/v1/version, got %d", recVer.Code)
	}
	var verResp map[string]any
	if err := json.Unmarshal(recVer.Body.Bytes(), &verResp); err != nil {
		t.Fatalf("invalid JSON from /api/v1/version: %v", err)
	}
	if verResp["app"] != "sc-daemon" || verResp["version"] != Version {
		t.Errorf("unexpected version payload: %+v", verResp)
	}
}

func TestHTTPHandler_GameData_NotFoundAndSuccess(t *testing.T) {
	// 1. Nil initialData returns 404
	nilHandler := newHTTPHandler(nil)
	req404 := httptest.NewRequest(http.MethodGet, "/api/v1/game-data", nil)
	rec404 := httptest.NewRecorder()
	nilHandler.ServeHTTP(rec404, req404)

	if rec404.Code != http.StatusNotFound {
		t.Fatalf("expected 404 when initialData is nil, got %d", rec404.Code)
	}
	if !strings.Contains(rec404.Body.String(), "No game data extracted yet") {
		t.Errorf("expected error message in 404 response, got: %s", rec404.Body.String())
	}

	// 2. Populated initialData returns 200 with pruned localization
	sampleData := &config.GameDataConfig{
		Version:           Version,
		GameVersion:       "5.0.205.33738",
		GameBranch:        "sc-alpha-5.0.0",
		ExtractedAt:       time.Now().UTC(),
		DefaultProfileXML: `<profile><actionmap name="flight"><action name="v_pitch" UILabel="@ui_CGPitch"/></actionmap></profile>`,
		Localization: map[string]string{
			"ui_CGPitch":     "Pitch",
			"unrelated_lore": "Lore string to prune",
		},
	}

	handler := newHTTPHandler(sampleData)
	req200 := httptest.NewRequest(http.MethodGet, "/api/v1/game-data", nil)
	rec200 := httptest.NewRecorder()
	handler.ServeHTTP(rec200, req200)

	if rec200.Code != http.StatusOK {
		t.Fatalf("expected 200 OK from /api/v1/game-data, got %d", rec200.Code)
	}
	var out config.GameDataConfig
	if err := json.Unmarshal(rec200.Body.Bytes(), &out); err != nil {
		t.Fatalf("failed parsing game-data JSON: %v", err)
	}
	if out.GameVersion != "5.0.205.33738" {
		t.Errorf("expected GameVersion 5.0.205.33738, got %q", out.GameVersion)
	}
	if out.Localization["ui_CGPitch"] != "Pitch" {
		t.Errorf("expected ui_CGPitch to be retained, got %+v", out.Localization)
	}
	if _, exists := out.Localization["unrelated_lore"]; exists {
		t.Errorf("expected unrelated_lore token to be pruned from HTTP response")
	}
}

func TestWriteOutputFile_CreatesDirsAndPrunesLocalization(t *testing.T) {
	outDir := t.TempDir()
	outPath := filepath.Join(outDir, "nested", "sub", "game-data.json")

	data := &config.GameDataConfig{
		Version:           Version,
		GameVersion:       "5.0.205.33738",
		GameBranch:        "sc-alpha-5.0.0",
		GameBuildDate:     "Wed Oct 07 2026",
		DefaultProfileXML: `<profile><actionmap name="flight"><action name="v_boost" UILabel="@ui_CGBoost"/></actionmap></profile>`,
		Localization: map[string]string{
			"ui_CGBoost": "Boost",
			"lore_extra": "Should be pruned",
		},
	}

	if err := writeOutputFile(outPath, data); err != nil {
		t.Fatalf("writeOutputFile failed: %v", err)
	}

	raw, err := os.ReadFile(outPath)
	if err != nil {
		t.Fatalf("failed reading written file: %v", err)
	}
	if !strings.HasSuffix(string(raw), "\n") {
		t.Errorf("expected trailing newline in output JSON")
	}

	var decoded config.GameDataConfig
	if err := json.Unmarshal(raw, &decoded); err != nil {
		t.Fatalf("invalid JSON written: %v", err)
	}
	if decoded.Localization["ui_CGBoost"] != "Boost" {
		t.Errorf("expected ui_CGBoost in output, got %+v", decoded.Localization)
	}
	if _, exists := decoded.Localization["lore_extra"]; exists {
		t.Errorf("expected lore_extra to be pruned")
	}
}

func TestProcessGameData_CacheMissCacheHitAndOverrides(t *testing.T) {
	// Isolate cache directory inside test temp dir so we deterministically exercise miss then hit
	t.Setenv("TMPDIR", t.TempDir())

	gameRoot := createSyntheticGameRoot(t)
	outPath := filepath.Join(t.TempDir(), "game-data.json")

	// 1. First run: cache miss, sanitize=true, with overrides
	overrides := VersionOverrides{
		Version:   "5.0.999.1",
		Branch:    "sc-alpha-5.0.1",
		BuildDate: "Fri Nov 20 2026",
	}
	first, err := processGameData(gameRoot, outPath, true, overrides)
	if err != nil {
		t.Fatalf("processGameData (cache miss) failed: %v", err)
	}
	if first.GamePath != "StarCitizen/LIVE" {
		t.Errorf("expected sanitized GamePath 'StarCitizen/LIVE', got %q", first.GamePath)
	}
	if first.GameVersion != "5.0.999.1" || first.GameBranch != "sc-alpha-5.0.1" || first.GameBuildDate != "Fri Nov 20 2026" {
		t.Errorf("overrides not applied on cache miss: %+v", first)
	}
	if _, err := os.Stat(outPath); err != nil {
		t.Fatalf("expected output file at %s: %v", outPath, err)
	}

	// 2. Second run: cache hit, sanitize=false
	outPath2 := filepath.Join(t.TempDir(), "game-data-unsanitized.json")
	second, err := processGameData(gameRoot, outPath2, false, VersionOverrides{
		Branch: "sc-alpha-5.0.2",
	})
	if err != nil {
		t.Fatalf("processGameData (cache hit) failed: %v", err)
	}
	if second.GamePath != gameRoot {
		t.Errorf("expected unsanitized GamePath %q, got %q", gameRoot, second.GamePath)
	}
	if second.GameBranch != "sc-alpha-5.0.2" {
		t.Errorf("expected overridden branch on cache hit, got %q", second.GameBranch)
	}

	// 3. Invalid gameRoot returns error
	if _, err := processGameData(t.TempDir(), outPath2, true, VersionOverrides{}); err == nil {
		t.Errorf("expected error when Data.p4k is missing")
	}
}

func TestRunCLI_FlagsAndUpdateProjectWorkflow(t *testing.T) {
	t.Setenv("TMPDIR", t.TempDir())

	// 1. Version and help subcommands
	if err := run([]string{"--version"}); err != nil {
		t.Fatalf("expected --version to succeed, got: %v", err)
	}
	if err := run([]string{"help"}); err != nil {
		t.Fatalf("expected help to succeed, got: %v", err)
	}

	// 2. --update-project without -gb must fail
	if err := run([]string{"--update-project"}); err == nil || !strings.Contains(err.Error(), "--game-branch") {
		t.Fatalf("expected missing --game-branch error with --update-project, got: %v", err)
	}

	// 3. Invalid --game-branch must fail validation
	if err := run([]string{"--update-project", "-gb", "invalid_branch_format!"}); err == nil {
		t.Fatalf("expected error for invalid --game-branch format")
	}

	// 4. Full --update-project run against synthetic game root & temporary project root
	gameRoot := createSyntheticGameRoot(t)
	projectRoot := t.TempDir()
	if err := run([]string{
		"extract",
		"-p", gameRoot,
		"-u",
		"-gb", "sc-alpha-5.0.1",
		"-gv", "5.0.205.33738",
		"-gd", "Wed Oct 07 2026",
		"--project-root", projectRoot,
	}); err != nil {
		t.Fatalf("expected full --update-project run to succeed, got: %v", err)
	}

	expectedFiles := []string{
		filepath.Join(projectRoot, "packages", "parser", "src", "catalog", "sc_action_catalog.json"),
		filepath.Join(projectRoot, "packages", "parser", "src", "catalog", "defaultCatalog.ts"),
		filepath.Join(projectRoot, "apps", "web", "public", "data", "sc_action_catalog.json"),
		filepath.Join(projectRoot, "apps", "web", "public", "game-data.json"),
	}
	for _, f := range expectedFiles {
		if _, err := os.Stat(f); err != nil {
			t.Errorf("expected generated project file %s to exist: %v", f, err)
		}
	}

	// 5. Offline fallback --update-project using existing apps/web/public/game-data.json (no gameRoot)
	if err := run([]string{
		"-p", filepath.Join(t.TempDir(), "nonexistent"),
		"-u",
		"-gb", "sc-alpha-5.0.2",
		"-gv", "5.0.206.0",
		"-gd", "Thu Oct 08 2026",
		"--project-root", projectRoot,
	}); err != nil {
		t.Fatalf("expected offline fallback --update-project to succeed using cached game-data.json, got: %v", err)
	}

	// 6. Unknown flag returns parse error
	if err := run([]string{"--definitely-not-a-flag"}); err == nil {
		t.Errorf("expected error on unknown CLI flag")
	}
}
