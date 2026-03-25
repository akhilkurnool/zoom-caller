import { describe, it, expect, vi } from 'vitest';

// Mock fs before importing the module
vi.mock('fs', () => ({
  existsSync: vi.fn(() => false),
}));

// Mock electron modules (not available in test environment)
vi.mock('electron', () => ({
  shell: { openExternal: vi.fn() },
  Notification: vi.fn().mockImplementation(() => ({ show: vi.fn() })),
}));

import { buildZoomUrl, isZoomInstalled } from '../src/main/deep-link';
import { existsSync } from 'fs';

describe('buildZoomUrl', () => {
  it('builds URL with meeting ID only', () => {
    const url = buildZoomUrl('12345678901');
    expect(url).toBe('zoommtg://zoom.us/join?confno=12345678901&zc=0');
  });

  it('builds URL with meeting ID and password', () => {
    const url = buildZoomUrl('12345678901', 'abc123');
    expect(url).toBe('zoommtg://zoom.us/join?confno=12345678901&zc=0&pwd=abc123');
  });

  it('URL-encodes special characters in password', () => {
    const url = buildZoomUrl('12345678901', 'pass word&test=1');
    expect(url).toContain('&pwd=pass%20word%26test%3D1');
  });
});

describe('isZoomInstalled', () => {
  it('returns false when Zoom is not at either path', () => {
    vi.mocked(existsSync).mockReturnValue(false);
    expect(isZoomInstalled()).toBe(false);
  });

  it('returns true when Zoom is at /Applications/zoom.us.app', () => {
    vi.mocked(existsSync).mockImplementation((p) =>
      p === '/Applications/zoom.us.app'
    );
    expect(isZoomInstalled()).toBe(true);
  });
});
