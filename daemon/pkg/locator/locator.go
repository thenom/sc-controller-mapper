package locator

import (
	"bufio"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// candidateDefaults lists standard Star Citizen installation paths on Windows
var candidateDefaults = []string{
	`C:\Program Files\Roberts Space Industries\StarCitizen`,
	`D:\Roberts Space Industries\StarCitizen`,
	`D:\Games\Roberts Space Industries\StarCitizen`,
	`E:\Roberts Space Industries\StarCitizen`,
	`E:\Games\Roberts Space Industries\StarCitizen`,
}

// normalizeGameRootCandidate validates that rawPath exists and resolves a StarCitizen subfolder if present.
func normalizeGameRootCandidate(rawPath string) (string, bool) {
	trimmed := strings.TrimSpace(rawPath)
	if trimmed == "" {
		return "", false
	}
	cleaned := filepath.Clean(trimmed)
	fi, err := os.Stat(cleaned)
	if err != nil {
		return "", false
	}
	if fi.IsDir() && !strings.HasSuffix(strings.ToLower(cleaned), "starcitizen") {
		subPath := filepath.Join(cleaned, "StarCitizen")
		if subFi, subErr := os.Stat(subPath); subErr == nil && subFi.IsDir() {
			return subPath, true
		}
	}
	return cleaned, true
}

// ResolveGamePath resolves the Star Citizen root directory using CLI arg, env var, local .env.local/.env, launcher logs, or standard paths
func ResolveGamePath(cliPath string) (string, error) {
	return ResolveGamePathWithRoot(cliPath, ".")
}

// ResolveGamePathWithRoot resolves the Star Citizen root directory, checking .env.local / .env under projectRoot as fallback.
func ResolveGamePathWithRoot(cliPath string, projectRoot string) (string, error) {
	// 1. Explicit CLI Path supplied by user
	if cliPath != "" {
		if resolved, ok := normalizeGameRootCandidate(cliPath); ok {
			return resolved, nil
		}
		return "", fmt.Errorf("specified game path does not exist: %s", filepath.Clean(cliPath))
	}

	// 2. Check Environment Variable
	if envPath := os.Getenv("STARCITIZEN_PATH"); envPath != "" {
		if resolved, ok := normalizeGameRootCandidate(envPath); ok {
			return resolved, nil
		}
	}

	// 3. Check git-ignored local dotenv files (.env.local, then .env) for STARCITIZEN_PATH
	if dotEnvPath, err := discoverFromDotEnv(projectRoot); err == nil && dotEnvPath != "" {
		if resolved, ok := normalizeGameRootCandidate(dotEnvPath); ok {
			return resolved, nil
		}
	}

	// 4. Inspect RSI Launcher Logs
	logPath, err := discoverFromLauncherLogs()
	if err == nil && logPath != "" {
		if _, err := os.Stat(logPath); err == nil {
			return logPath, nil
		}
	}

	// 5. Default standard locations
	for _, candidate := range candidateDefaults {
		if _, err := os.Stat(candidate); err == nil {
			return candidate, nil
		}
	}

	return "", fmt.Errorf("unable to locate Star Citizen directory. Please specify with --game-path (-p) or set STARCITIZEN_PATH in .env.local")
}

// discoverFromDotEnv reads STARCITIZEN_PATH from .env.local (preferred) or .env in projectRoot.
func discoverFromDotEnv(projectRoot string) (string, error) {
	root := strings.TrimSpace(projectRoot)
	if root == "" {
		root = "."
	}
	candidates := []string{
		filepath.Join(root, ".env.local"),
		filepath.Join(root, ".env"),
	}

	for _, envFile := range candidates {
		f, err := os.Open(envFile)
		if err != nil {
			continue
		}
		var found string
		scanner := bufio.NewScanner(f)
		for scanner.Scan() {
			line := strings.TrimSpace(scanner.Text())
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			if strings.HasPrefix(line, "export ") {
				line = strings.TrimSpace(strings.TrimPrefix(line, "export "))
			}
			key, val, ok := strings.Cut(line, "=")
			if !ok {
				continue
			}
			if strings.TrimSpace(key) != "STARCITIZEN_PATH" {
				continue
			}
			val = strings.TrimSpace(val)
			if len(val) >= 2 && ((val[0] == '"' && val[len(val)-1] == '"') || (val[0] == '\'' && val[len(val)-1] == '\'')) {
				val = val[1 : len(val)-1]
			}
			val = strings.TrimSpace(val)
			if val != "" {
				found = val
				break
			}
		}
		_ = f.Close()

		if found != "" {
			return found, nil
		}
	}

	return "", fmt.Errorf("STARCITIZEN_PATH not found in .env.local or .env")
}

func discoverFromLauncherLogs() (string, error) {
	appData := os.Getenv("APPDATA")
	if appData == "" {
		return "", fmt.Errorf("APPDATA environment variable not set")
	}

	possibleLogs := []string{
		filepath.Join(appData, "rsilauncher", "logs", "log.log"),
		filepath.Join(appData, "RSI Launcher", "logs", "log.log"),
	}

	pathRegex := regexp.MustCompile(`(?i)(?:gamePath|Library folder|Installing [^"]* to)\s*[:=]\s*["']?([A-Za-z]:\\[^"'\r\n]+?|/[^"'\r\n]+?)(?:[/\\]StarCitizen)?["']?$`)

	for _, logFile := range possibleLogs {
		f, err := os.Open(logFile)
		if err != nil {
			continue
		}
		var matched string
		scanner := bufio.NewScanner(f)
		for scanner.Scan() {
			line := scanner.Text()
			matches := pathRegex.FindStringSubmatch(line)
			if len(matches) > 1 {
				matched = strings.TrimSpace(matches[1])
			}
		}
		_ = f.Close()

		if matched != "" {
			// If path doesn't end with StarCitizen, check if subfolder exists
			if !strings.HasSuffix(strings.ToLower(matched), "starcitizen") {
				subPath := filepath.Join(matched, "StarCitizen")
				if _, err := os.Stat(subPath); err == nil {
					return subPath, nil
				}
			}
			return matched, nil
		}
	}

	return "", fmt.Errorf("no valid game path found in RSI launcher logs")
}

// BuildManifest represents the metadata stored in build_manifest.id or parsed from game logs
type BuildManifest struct {
	Data struct {
		Branch               string `json:"Branch"`
		BuildDateStamp       string `json:"BuildDateStamp"`
		BuildId              string `json:"BuildId"`
		BuildTimeStamp       string `json:"BuildTimeStamp"`
		Config               string `json:"Config"`
		Platform             string `json:"Platform"`
		RequestedP4ChangeNum string `json:"RequestedP4ChangeNum"`
		Tag                  string `json:"Tag"`
		Version              string `json:"Version"`
	} `json:"Data"`
}

// rawManifest handles both flat JSON and nested Data JSON formats
type rawManifest struct {
	Branch               string `json:"Branch"`
	BuildDateStamp       string `json:"BuildDateStamp"`
	BuildId              string `json:"BuildId"`
	BuildTimeStamp       string `json:"BuildTimeStamp"`
	Config               string `json:"Config"`
	Platform             string `json:"Platform"`
	RequestedP4ChangeNum string `json:"RequestedP4ChangeNum"`
	Tag                  string `json:"Tag"`
	Version              string `json:"Version"`
	Data                 *struct {
		Branch               string `json:"Branch"`
		BuildDateStamp       string `json:"BuildDateStamp"`
		BuildId              string `json:"BuildId"`
		BuildTimeStamp       string `json:"BuildTimeStamp"`
		Config               string `json:"Config"`
		Platform             string `json:"Platform"`
		RequestedP4ChangeNum string `json:"RequestedP4ChangeNum"`
		Tag                  string `json:"Tag"`
		Version              string `json:"Version"`
	} `json:"Data"`
}

// ReadBuildManifest attempts to find and parse build_manifest.id in gameRoot or channel subdirectories
func ReadBuildManifest(gameRoot string) (*BuildManifest, error) {
	baseDir := gameRoot
	if fi, err := os.Stat(gameRoot); err == nil && !fi.IsDir() {
		baseDir = filepath.Dir(gameRoot)
	}

	candidates := []string{
		filepath.Join(baseDir, "build_manifest.id"),
		filepath.Join(baseDir, "LIVE", "build_manifest.id"),
		filepath.Join(baseDir, "PTU", "build_manifest.id"),
		filepath.Join(baseDir, "EPTU", "build_manifest.id"),
		filepath.Join(filepath.Dir(baseDir), "build_manifest.id"),
		filepath.Join(filepath.Dir(filepath.Dir(baseDir)), "build_manifest.id"),
		filepath.Join(baseDir, "f_build.id"),
		filepath.Join(baseDir, "LIVE", "f_build.id"),
		filepath.Join(baseDir, "build.id"),
	}

	for _, c := range candidates {
		if fi, err := os.Stat(c); err == nil && !fi.IsDir() {
			content, err := os.ReadFile(c)
			if err != nil {
				continue
			}
			var raw rawManifest
			if err := json.Unmarshal(content, &raw); err == nil {
				var manifest BuildManifest
				if raw.Data != nil {
					manifest.Data.Branch = raw.Data.Branch
					manifest.Data.BuildDateStamp = raw.Data.BuildDateStamp
					manifest.Data.BuildId = raw.Data.BuildId
					manifest.Data.BuildTimeStamp = raw.Data.BuildTimeStamp
					manifest.Data.Config = raw.Data.Config
					manifest.Data.Platform = raw.Data.Platform
					manifest.Data.RequestedP4ChangeNum = raw.Data.RequestedP4ChangeNum
					manifest.Data.Tag = raw.Data.Tag
					manifest.Data.Version = raw.Data.Version
				}
				if manifest.Data.Version == "" && raw.Version != "" {
					manifest.Data.Version = raw.Version
				}
				if manifest.Data.Branch == "" && raw.Branch != "" {
					manifest.Data.Branch = raw.Branch
				}
				if manifest.Data.BuildDateStamp == "" && raw.BuildDateStamp != "" {
					manifest.Data.BuildDateStamp = raw.BuildDateStamp
				}
				if manifest.Data.BuildId == "" && raw.BuildId != "" {
					manifest.Data.BuildId = raw.BuildId
				}
				if manifest.Data.BuildTimeStamp == "" && raw.BuildTimeStamp != "" {
					manifest.Data.BuildTimeStamp = raw.BuildTimeStamp
				}

				if manifest.Data.BuildDateStamp == "" {
					manifest.Data.BuildDateStamp = fi.ModTime().Format("Mon Jan 2 2006")
				}

				if manifest.Data.Version != "" || manifest.Data.Branch != "" {
					return &manifest, nil
				}
			}
		}
	}

	// Fallback: Check Game.log
	if m, err := parseManifestFromGameLog(baseDir); err == nil && m != nil {
		return m, nil
	}

	return nil, fmt.Errorf("build_manifest.id / Game.log not found or invalid in %s", gameRoot)
}

func parseManifestFromGameLog(baseDir string) (*BuildManifest, error) {
	logCandidates := []string{
		filepath.Join(baseDir, "Game.log"),
		filepath.Join(baseDir, "game.log"),
		filepath.Join(baseDir, "LIVE", "Game.log"),
		filepath.Join(baseDir, "LIVE", "game.log"),
		filepath.Join(baseDir, "PTU", "Game.log"),
		filepath.Join(baseDir, "EPTU", "Game.log"),
		filepath.Join(filepath.Dir(baseDir), "Game.log"),
		filepath.Join(filepath.Dir(baseDir), "LIVE", "Game.log"),
	}

	branchRegex := regexp.MustCompile(`(?i)(?:Branch|Game Branch)\s*[:=]\s*([^\r\n]+)`)
	versionRegex := regexp.MustCompile(`(?i)(?:Version|Build Version|Build Version ID|Build)\s*[:=]\s*([^\r\n]+)`)
	dateRegex := regexp.MustCompile(`(?i)(?:BuildDateStamp|Build Date|Built on)\s*[:=]\s*([^\r\n]+)`)

	for _, lp := range logCandidates {
		fi, err := os.Stat(lp)
		if err != nil || fi.IsDir() {
			continue
		}
		f, err := os.Open(lp)
		if err != nil {
			continue
		}
		var manifest BuildManifest
		scanner := bufio.NewScanner(f)
		lineCount := 0
		for scanner.Scan() && lineCount < 200 {
			line := strings.TrimSpace(scanner.Text())
			lineCount++

			if m := branchRegex.FindStringSubmatch(line); len(m) > 1 && manifest.Data.Branch == "" {
				manifest.Data.Branch = strings.TrimSpace(m[1])
			}
			if m := versionRegex.FindStringSubmatch(line); len(m) > 1 && manifest.Data.Version == "" {
				manifest.Data.Version = strings.TrimSpace(m[1])
			}
			if m := dateRegex.FindStringSubmatch(line); len(m) > 1 && manifest.Data.BuildDateStamp == "" {
				manifest.Data.BuildDateStamp = strings.TrimSpace(m[1])
			}
		}
		_ = f.Close()

		if manifest.Data.BuildDateStamp == "" {
			manifest.Data.BuildDateStamp = fi.ModTime().Format("Mon Jan 2 2006")
		}

		if manifest.Data.Version != "" || manifest.Data.Branch != "" {
			return &manifest, nil
		}
	}

	return nil, fmt.Errorf("no valid game log found")
}

var validGameBranchRegex = regexp.MustCompile(`^(?i:(?:sc-alpha-|alpha-|sc-)?(\d+\.\d+(?:\.\d+)?(?:-[a-z0-9]+)?))$`)

// ValidateAndNormalizeGameBranch validates a game branch string (e.g. "sc-alpha-4.10.3" or "4.10.3")
// and normalizes it to the canonical "sc-alpha-X.Y.Z" format.
func ValidateAndNormalizeGameBranch(branch string) (string, error) {
	trimmed := strings.TrimSpace(branch)
	if trimmed == "" {
		return "", fmt.Errorf("game branch cannot be empty (expected format like \"sc-alpha-4.10.3\" or \"4.10.3\")")
	}
	matches := validGameBranchRegex.FindStringSubmatch(trimmed)
	if len(matches) < 2 {
		return "", fmt.Errorf("invalid game branch %q: expected semantic patch format \"sc-alpha-X.Y.Z\" or \"X.Y.Z\" (e.g. \"sc-alpha-4.10.3\")", branch)
	}
	return "sc-alpha-" + strings.ToLower(matches[1]), nil
}

// ResolveBuildMetadata resolves Star Citizen build info from manifest, game logs, launcher logs, and archive modtime
func ResolveBuildMetadata(gameRoot string, p4kPath string) *BuildManifest {
	manifest, _ := ReadBuildManifest(gameRoot)
	if manifest == nil {
		manifest = &BuildManifest{}
	}

	combinedPath := filepath.ToSlash(gameRoot + " " + p4kPath)

	// 1. If date is missing, infer from Data.p4k modification time
	if manifest.Data.BuildDateStamp == "" && p4kPath != "" {
		if fi, err := os.Stat(p4kPath); err == nil {
			manifest.Data.BuildDateStamp = fi.ModTime().Format("Mon Jan 2 2006")
		}
	}
	if manifest.Data.BuildDateStamp == "" {
		manifest.Data.BuildDateStamp = time.Now().Format("Mon Jan 2 2006")
	}

	// 2. If branch is missing or plain "LIVE", detect branch from path
	if manifest.Data.Branch == "" || manifest.Data.Branch == "LIVE" {
		branchRegex := regexp.MustCompile(`(?i)(?:sc-alpha-|alpha-)?(4\.\d+(?:\.\d+)?)`)
		if m := branchRegex.FindStringSubmatch(combinedPath); len(m) > 1 {
			manifest.Data.Branch = "sc-alpha-" + m[1]
		} else if strings.Contains(strings.ToLower(combinedPath), "/ptu") {
			manifest.Data.Branch = "PTU"
		} else if strings.Contains(strings.ToLower(combinedPath), "/eptu") {
			manifest.Data.Branch = "EPTU"
		} else if manifest.Data.Branch == "" {
			manifest.Data.Branch = "LIVE"
		}
	}

	// 3. If version is missing or matches branch, attempt build number extraction from path
	if manifest.Data.Version == "" || manifest.Data.Version == manifest.Data.Branch || manifest.Data.Version == "LIVE" {
		buildNumRegex := regexp.MustCompile(`(?i)(?:build|live)[._-]?(\d{7,10})`)
		if m := buildNumRegex.FindStringSubmatch(combinedPath); len(m) > 1 {
			manifest.Data.Version = m[1]
		} else {
			buildRegex := regexp.MustCompile(`(?i)(4\.\d+(?:\.\d+)?(?:[._-](?:live|ptu|eptu))?(?:[._-]\d{4,10})?)`)
			if m := buildRegex.FindStringSubmatch(combinedPath); len(m) > 1 {
				manifest.Data.Version = m[1]
			}
		}
	}
	if manifest.Data.Version == "" {
		manifest.Data.Version = manifest.Data.Branch
	}

	return manifest
}
