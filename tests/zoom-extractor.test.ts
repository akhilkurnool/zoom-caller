import { describe, it, expect } from 'vitest';
import { extractZoomFromEvent, ZOOM_URL_REGEX } from '../src/main/calendar/zoom-extractor';

// Minimal shape matching calendar_v3.Schema$Event — no googleapis import needed in tests
type TestEvent = {
  conferenceData?: {
    entryPoints?: Array<{
      entryPointType: string;
      uri: string;
    }>;
  };
  location?: string;
  description?: string;
};

describe('ZOOM_URL_REGEX', () => {
  it('matches zoom.us/j/ with numeric ID', () => {
    const match = 'https://zoom.us/j/12345678901'.match(ZOOM_URL_REGEX);
    expect(match).not.toBeNull();
    expect(match![1]).toBe('12345678901');
  });

  it('matches zoom.us/j/ with password via ?pwd=', () => {
    const match = 'https://zoom.us/j/12345678901?pwd=abc123'.match(ZOOM_URL_REGEX);
    expect(match).not.toBeNull();
    expect(match![1]).toBe('12345678901');
    expect(match![2]).toBe('abc123');
  });

  it('matches subdomain.zoom.us/j/', () => {
    const match = 'https://mycompany.zoom.us/j/98765432109'.match(ZOOM_URL_REGEX);
    expect(match).not.toBeNull();
    expect(match![1]).toBe('98765432109');
  });

  it('matches zoom.us/my/ personal link', () => {
    const match = 'https://zoom.us/my/john.doe'.match(ZOOM_URL_REGEX);
    expect(match).not.toBeNull();
    expect(match![1]).toBe('john.doe');
  });

  it('matches zoomgov.com/j/', () => {
    const match = 'https://zoomgov.com/j/12345678901'.match(ZOOM_URL_REGEX);
    expect(match).not.toBeNull();
    expect(match![1]).toBe('12345678901');
  });

  it('does not match non-Zoom URLs', () => {
    const match = 'https://meet.google.com/abc-defg-hij'.match(ZOOM_URL_REGEX);
    expect(match).toBeNull();
  });

  it('extracts pwd with & separator', () => {
    const match = 'https://zoom.us/j/12345678901&pwd=xyz789'.match(ZOOM_URL_REGEX);
    expect(match).not.toBeNull();
    expect(match![1]).toBe('12345678901');
    expect(match![2]).toBe('xyz789');
  });
});

describe('extractZoomFromEvent', () => {
  it('extracts from conferenceData.entryPoints (video type)', () => {
    const event: TestEvent = {
      conferenceData: {
        entryPoints: [
          { entryPointType: 'phone', uri: 'tel:+11234567890' },
          { entryPointType: 'video', uri: 'https://zoom.us/j/12345678901?pwd=testpwd' },
        ],
      },
    };
    const result = extractZoomFromEvent(event as any);
    expect(result).not.toBeNull();
    expect(result!.meetingId).toBe('12345678901');
    expect(result!.password).toBe('testpwd');
  });

  it('extracts from location field', () => {
    const event: TestEvent = {
      location: 'https://zoom.us/j/55566677780?pwd=locpwd',
    };
    const result = extractZoomFromEvent(event as any);
    expect(result).not.toBeNull();
    expect(result!.meetingId).toBe('55566677780');
    expect(result!.password).toBe('locpwd');
  });

  it('extracts from description field', () => {
    const event: TestEvent = {
      description: 'Join the meeting at https://zoom.us/j/11122233344',
    };
    const result = extractZoomFromEvent(event as any);
    expect(result).not.toBeNull();
    expect(result!.meetingId).toBe('11122233344');
  });

  it('strips HTML from description before extraction', () => {
    const event: TestEvent = {
      description:
        '<p>Join us: <a href="https://zoom.us/j/99988877766?pwd=htmlpwd">Zoom Link</a></p>',
    };
    const result = extractZoomFromEvent(event as any);
    expect(result).not.toBeNull();
    expect(result!.meetingId).toBe('99988877766');
    expect(result!.password).toBe('htmlpwd');
  });

  it('prefers conferenceData over location over description', () => {
    const event: TestEvent = {
      conferenceData: {
        entryPoints: [
          { entryPointType: 'video', uri: 'https://zoom.us/j/11111111111' },
        ],
      },
      location: 'https://zoom.us/j/22222222222',
      description: 'Backup: https://zoom.us/j/33333333333',
    };
    const result = extractZoomFromEvent(event as any);
    expect(result).not.toBeNull();
    expect(result!.meetingId).toBe('11111111111');
  });

  it('returns null for event with no Zoom URL', () => {
    const event: TestEvent = {
      description: 'Regular meeting — no video link provided.',
    };
    const result = extractZoomFromEvent(event as any);
    expect(result).toBeNull();
  });

  it('returns null for Google Meet conference', () => {
    const event: TestEvent = {
      conferenceData: {
        entryPoints: [
          { entryPointType: 'video', uri: 'https://meet.google.com/abc-defg-hij' },
        ],
      },
      location: 'https://meet.google.com/abc-defg-hij',
    };
    const result = extractZoomFromEvent(event as any);
    expect(result).toBeNull();
  });

  it('extracts from personal room URL in location', () => {
    const event: TestEvent = {
      location: 'https://zoom.us/my/john.doe.meetings',
    };
    const result = extractZoomFromEvent(event as any);
    expect(result).not.toBeNull();
    expect(result!.meetingId).toBe('john.doe.meetings');
  });

  it('extracts from zoomgov.com in description', () => {
    const event: TestEvent = {
      description: 'Gov meeting: https://zoomgov.com/j/12345678901',
    };
    const result = extractZoomFromEvent(event as any);
    expect(result).not.toBeNull();
    expect(result!.meetingId).toBe('12345678901');
  });

  it('returns null for empty event', () => {
    const result = extractZoomFromEvent({} as any);
    expect(result).toBeNull();
  });

  it('falls back to location when conferenceData has no video entryPoint', () => {
    const event: TestEvent = {
      conferenceData: {
        entryPoints: [
          { entryPointType: 'phone', uri: 'tel:+11234567890' },
        ],
      },
      location: 'https://zoom.us/j/44455566677',
    };
    const result = extractZoomFromEvent(event as any);
    expect(result).not.toBeNull();
    expect(result!.meetingId).toBe('44455566677');
  });
});
