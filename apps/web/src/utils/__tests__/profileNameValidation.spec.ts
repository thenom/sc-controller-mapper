import { describe, it, expect } from 'vitest';
import {
  PROFILE_NAME_MAX_LENGTH,
  validateProfileName
} from '../profileNameValidation';

describe('validateProfileName', () => {
  it('accepts valid alphanumeric, underscore, and hyphen profile names', () => {
    const res = validateProfileName('Hybrid_VKB-Warthog_01');
    expect(res.valid).toBe(true);
    expect(res.error).toBeNull();
    expect(res.exportFileName).toBe('layout_Hybrid_VKB-Warthog_01_exported.xml');
  });

  it('rejects empty or whitespace-only names', () => {
    expect(validateProfileName('').valid).toBe(false);
    expect(validateProfileName('   ').valid).toBe(false);
    expect(validateProfileName(undefined).valid).toBe(false);
  });

  it('rejects spaces, path separators, and punctuation', () => {
    expect(validateProfileName('My Rig').valid).toBe(false);
    expect(validateProfileName('my/rig').valid).toBe(false);
    expect(validateProfileName('rig:1').valid).toBe(false);
    expect(validateProfileName('rig*?.xml').valid).toBe(false);
    expect(validateProfileName(' MyRig').valid).toBe(false);
  });

  it('rejects names starting with hyphen or underscore', () => {
    expect(validateProfileName('_leading').valid).toBe(false);
    expect(validateProfileName('-leading').valid).toBe(false);
  });

  it('rejects names exceeding max length', () => {
    const exactMax = 'a'.repeat(PROFILE_NAME_MAX_LENGTH);
    const overMax = 'a'.repeat(PROFILE_NAME_MAX_LENGTH + 1);
    expect(validateProfileName(exactMax).valid).toBe(true);
    expect(validateProfileName(overMax).valid).toBe(false);
  });
});
