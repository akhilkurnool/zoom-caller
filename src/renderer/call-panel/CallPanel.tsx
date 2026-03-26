import React, { useEffect, useRef, useState } from 'react';
import './CallPanel.css';
import ringtoneUrl from './ringtone.wav';

declare global {
  interface Window {
    electronAPI: {
      acceptMeeting: (eventId: string, meetingId: string, password?: string) => Promise<void>;
      declineMeeting: (eventId: string) => Promise<void>;
      onMeetingData?: (callback: (data: { description: string; attendeeCount: number }) => void) => () => void;
    };
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#?\w+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function CallPanel(): React.JSX.Element {
  const params = new URLSearchParams(window.location.search);
  const eventId = params.get('eventId') ?? '';
  const meetingId = params.get('meetingId') ?? '';
  const password = params.get('password') ?? '';
  const title = params.get('title') ?? 'Zoom Meeting';
  const organizer = params.get('organizer') ?? '';
  const startTime = params.get('startTime') ?? '';

  const [description, setDescription] = useState('');
  const [attendeeCount, setAttendeeCount] = useState(0);

  const formattedTime = startTime
    ? new Date(Number(startTime)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : '';

  const plainDescription = stripHtml(description);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopAudio = (): void => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  const dismiss = (): void => {
    stopAudio();
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    const audio = new Audio(ringtoneUrl);
    audio.loop = true;
    audioRef.current = audio;
    audio.play().catch(() => {});

    // Auto-dismiss after 60 seconds (D-07)
    timerRef.current = setTimeout(() => {
      stopAudio();
      window.electronAPI.declineMeeting(eventId).catch(() => {});
    }, 60_000);

    // Receive meeting data (description, attendeeCount) via IPC
    const cleanupData = window.electronAPI.onMeetingData?.((data) => {
      if (data.description) setDescription(data.description);
      if (data.attendeeCount) setAttendeeCount(data.attendeeCount);
    });

    return () => {
      stopAudio();
      if (timerRef.current) clearTimeout(timerRef.current);
      cleanupData?.();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAccept = (): void => {
    dismiss();
    window.electronAPI.acceptMeeting(eventId, meetingId, password).catch(() => {});
  };

  const handleDecline = (): void => {
    dismiss();
    window.electronAPI.declineMeeting(eventId).catch(() => {});
  };

  return (
    <div className="call-panel">
      <div className="panel-header">
        <span className="panel-label">Incoming Meeting</span>
      </div>
      <div className="meeting-info">
        <h2 title={title}>{title}</h2>
        <p className="meeting-meta">
          {organizer && <span>{organizer}</span>}
          {formattedTime && <span>{formattedTime}</span>}
          {attendeeCount > 0 && <span>{attendeeCount} participant{attendeeCount !== 1 ? 's' : ''}</span>}
        </p>
        {plainDescription && (
          <p className="description" title={plainDescription}>{plainDescription}</p>
        )}
      </div>
      <div className="actions">
        <div className="action-item">
          <button
            className="btn-decline"
            onClick={handleDecline}
            aria-label="Decline meeting"
          >
            &#x2715;
          </button>
          <span className="label">Decline</span>
        </div>
        <div className="action-item">
          <button
            className="btn-accept"
            onClick={handleAccept}
            aria-label="Accept meeting"
          >
            &#x2706;
          </button>
          <span className="label">Accept</span>
        </div>
      </div>
    </div>
  );
}
