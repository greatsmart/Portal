'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from './icons';

/** Tries out the camera. The picture stays on this phone or computer and nobody else sees it. */
export function GoLive() {
  const player = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [side, setSide] = useState<'environment' | 'user'>('environment');
  const [state, setState] = useState<'off' | 'asking' | 'on' | 'practice'>('off');
  const [title, setTitle] = useState('');
  const [adult, setAdult] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');

  const stop = useCallback(() => { stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null; }, []);
  useEffect(() => stop, [stop]);
  useEffect(() => {
    if (state !== 'practice') return;
    setSeconds(0);
    const clock = setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => clearInterval(clock);
  }, [state]);

  async function open(facing: typeof side) {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) return setError('This browser can’t open the camera. Try Chrome or Safari.');
    if (state === 'off') setState('asking');
    stop();
    try {
      const found = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, height: { ideal: 1280 } }, audio: true });
      if (!player.current) return found.getTracks().forEach((track) => track.stop());
      stream.current = found;
      player.current.srcObject = found;
      setSide(facing);
      setState((now) => (now === 'practice' ? now : 'on'));
    } catch (reason) {
      setState('off');
      setError(reason instanceof DOMException && reason.name === 'NotAllowedError'
        ? 'Portal can’t see your camera yet. Allow the camera and microphone for this site, then try again.'
        : 'We couldn’t open a camera. Check that another app isn’t using it.');
    }
  }
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const ready = title.trim().length >= 3 && adult;

  return (
    <div className="go-live">
      <div className="go-live-stage" data-side={side}>
        <video ref={player} autoPlay muted playsInline />
        {(state === 'off' || state === 'asking') && (
          <div className="go-live-start">
            <Icon name="live" size={56} />
            <button type="button" className="button" disabled={state === 'asking'} onClick={() => void open(side)}>{state === 'asking' ? 'Waiting for your camera…' : 'Open my camera'}</button>
          </div>
        )}
        {state === 'practice' && <p className="go-live-top"><span className="live-mark">Practice</span><span>{time}</span></p>}
        {state === 'practice' && title && <p className="go-live-title">{title}</p>}
        {(state === 'on' || state === 'practice') && <button type="button" className="round go-live-flip" onClick={() => void open(side === 'user' ? 'environment' : 'user')}><Icon name="flip" /><span className="sr">Switch camera</span></button>}
      </div>
      <div className="stack">
        {error && <p className="notice notice-bad" role="alert">{error}</p>}
        <label className="field"><span className="label">What are you showing?</span><input value={title} maxLength={80} placeholder="Two-bedroom flat in Woji, ask me anything" onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="tick"><input type="checkbox" checked={adult} onChange={(event) => setAdult(event.target.checked)} /><span>I am 18 or older</span></label>
        {state === 'practice'
          ? <button type="button" className="button button-stop" onClick={() => { stop(); if (player.current) player.current.srcObject = null; setState('off'); }}>End practice</button>
          : <button type="button" className="button" disabled={state !== 'on' || !ready} onClick={() => setState('practice')}>Start practice</button>}
        <p className="hint">This is a practice run. Your camera stays on this device and nobody else can see it. Real broadcasts open after launch.</p>
      </div>
    </div>
  );
}
