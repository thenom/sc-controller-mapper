export const PROFILE_NAME_MAX_LENGTH = 64;

/**
 * Strict Star Citizen profile / filename pattern:
 * - Must start with a letter or digit
 * - Only ASCII letters, digits, underscores (_), and hyphens (-)
 * Ensures safe cross-platform filenames (`layout_<name>_exported.xml`)
 * and clean `pp_rebindkeys` console loading in Star Citizen.
 */
export const VALID_PROFILE_NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

export interface ProfileNameValidationResult {
  valid: boolean;
  error: string | null;
  exportFileName: string | null;
}

export function validateProfileName(rawName: string | undefined | null): ProfileNameValidationResult {
  const value = rawName ?? '';
  const trimmed = value.trim();

  if (!trimmed) {
    return {
      valid: false,
      error: 'Profile name is required before exporting XML.',
      exportFileName: null
    };
  }

  if (value !== trimmed) {
    return {
      valid: false,
      error: 'Remove leading or trailing spaces (use letters, numbers, _ or - only).',
      exportFileName: null
    };
  }

  if (trimmed.length > PROFILE_NAME_MAX_LENGTH) {
    return {
      valid: false,
      error: `Profile name must be ${PROFILE_NAME_MAX_LENGTH} characters or fewer.`,
      exportFileName: null
    };
  }

  if (!VALID_PROFILE_NAME_REGEX.test(trimmed)) {
    return {
      valid: false,
      error: 'Use only letters, numbers, underscores (_), or hyphens (-), starting with a letter or number.',
      exportFileName: null
    };
  }

  return {
    valid: true,
    error: null,
    exportFileName: `layout_${trimmed}_exported.xml`
  };
}
