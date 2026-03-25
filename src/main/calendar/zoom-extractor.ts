import type { calendar_v3 } from 'googleapis';
import type { ZoomMeetingInfo } from '../../shared/types';

/**
 * Regex matching all supported Zoom URL formats:
 *   - zoom.us/j/<meetingId>               (standard join link)
 *   - zoom.us/j/<meetingId>?pwd=<pw>      (with password via ? separator)
 *   - zoom.us/j/<meetingId>&pwd=<pw>      (with password via & separator)
 *   - <subdomain>.zoom.us/j/<meetingId>   (custom/company subdomain)
 *   - zoom.us/my/<slug>                   (personal room link)
 *   - zoomgov.com/j/<meetingId>           (US government Zoom — different TLD)
 */
export const ZOOM_URL_REGEX =
  /https:\/\/(?:(?:[\w-]+\.)?zoom\.us|zoomgov\.com)\/(?:j|my)\/([^\s?&"<>\n]+)(?:[?&]pwd=([^\s&"<>\n]+))?/i;

/**
 * Extract Zoom meeting info from a Google Calendar event.
 *
 * Priority order (highest fidelity first):
 *   1. conferenceData.entryPoints (type === 'video') — structured data from Google
 *   2. event.location — plain text or URL
 *   3. event.description — free text, may contain HTML (stripped before matching)
 *
 * Returns null if no Zoom URL is found in any field.
 */
export function extractZoomFromEvent(
  event: calendar_v3.Schema$Event
): ZoomMeetingInfo | null {
  // Priority 1: conferenceData.entryPoints with type 'video'
  const entryPoints = event.conferenceData?.entryPoints ?? [];
  const videoEntry = entryPoints.find((ep) => ep.entryPointType === 'video');
  if (videoEntry?.uri) {
    const info = matchZoomUrl(videoEntry.uri);
    if (info) return info;
  }

  // Priority 2: location field
  if (event.location) {
    const info = matchZoomUrl(event.location);
    if (info) return info;
  }

  // Priority 3: description field (preserve href values, then strip HTML tags)
  if (event.description) {
    // Extract href attribute values before stripping tags, so URLs inside
    // anchor tags are preserved in the plain text for regex matching.
    const withHrefs = event.description.replace(
      /<a\s[^>]*href=["']([^"']+)["'][^>]*>/gi,
      ' $1 '
    );
    const plainText = withHrefs.replace(/<[^>]*>/g, ' ');
    const info = matchZoomUrl(plainText);
    if (info) return info;
  }

  return null;
}

/**
 * Attempt to match a Zoom URL in the given text string.
 * Returns ZoomMeetingInfo if matched, null otherwise.
 */
function matchZoomUrl(text: string): ZoomMeetingInfo | null {
  const match = text.match(ZOOM_URL_REGEX);
  if (!match) return null;
  return {
    meetingId: match[1],
    ...(match[2] ? { password: match[2] } : {}),
  };
}
