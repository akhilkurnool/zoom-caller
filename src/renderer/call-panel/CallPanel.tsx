import React, { useEffect, useRef } from 'react';
import './CallPanel.css';
import ringtoneUrl from './ringtone.wav';

declare global {
  interface Window {
    electronAPI: {
      acceptMeeting: (eventId: string, meetingId: string, password?: string) => Promise<void>;
      declineMeeting: (eventId: string) => Promise<void>;
    };
  }
}

export function CallPanel(): React.JSX.Element {
  const params = new URLSearchParams(window.location.search);
  const eventId = params.get('eventId') ?? '';       // calendar event ID for panel tracking
  const meetingId = params.get('meetingId') ?? '';    // Zoom meeting ID for join
  const password = params.get('password') ?? '';
  const title = params.get('title') ?? 'Zoom Meeting';
  const organizer = params.get('organizer') ?? '';
  const startTime = params.get('startTime') ?? '';

  const formattedTime = startTime
    ? new Date(Number(startTime)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : '';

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
    audio.play().catch(() => {
      // Autoplay may be blocked in some environments; silently ignore
    });

    // Auto-dismiss after 60 seconds (D-07)
    timerRef.current = setTimeout(() => {
      stopAudio();
      window.electronAPI.declineMeeting(eventId).catch(() => {});
    }, 60_000);

    return () => {
      stopAudio();
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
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
        {organizer && <p className="organizer">{organizer}</p>}
        {formattedTime && <p className="time">{formattedTime}</p>}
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
