import React, { useRef, useEffect, useState, useCallback } from 'react';

const DURATION = 8000; // 8 seconds
const FPS = 60;
const WIDTH = 1280;
const HEIGHT = 720;

export default function TyperPage() {
  const canvasRef = useRef(null);
  const [status, setStatus] = useState('idle'); // idle | recording | done
  const [videoURL, setVideoURL] = useState(null);
  const [text, setText] = useState(
    'Create a cinematic cyberpunk city at night, neon lights, rain, slow camera push, ultra detailed'
  );
  const [duration, setDuration] = useState(8);

  const startAnimation = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    // Setup MediaRecorder
    const stream = canvas.captureStream(FPS);
    const chunks = [];
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5000000 });

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      setVideoURL(url);
      setStatus('done');
    };

    const totalMs = duration * 1000;
    const chars = text.split('');
    const typingEnd = totalMs * 0.75; // typing takes 75% of duration
    const msPerChar = typingEnd / chars.length;

    // Particle system for rain
    const particles = Array.from({ length: 200 }, () => ({
      x: Math.random() * WIDTH,
      y: Math.random() * HEIGHT,
      speed: 4 + Math.random() * 8,
      len: 10 + Math.random() * 20,
      opacity: 0.1 + Math.random() * 0.3,
    }));

    // Neon glow colors
    const neonColors = ['#ff00ff', '#00ffff', '#ff6ec7', '#39ff14', '#ff3131'];

    let startTime = null;
    let animFrame;

    function drawFrame(timestamp) {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;

      if (elapsed >= totalMs) {
        // Draw final frame
        renderFrame(ctx, chars.length, elapsed, particles, neonColors, chars, text, totalMs);
        recorder.stop();
        cancelAnimationFrame(animFrame);
        return;
      }

      renderFrame(ctx, Math.floor(elapsed / msPerChar), elapsed, particles, neonColors, chars, text, totalMs);
      animFrame = requestAnimationFrame(drawFrame);
    }

    function renderFrame(ctx, charCount, elapsed, particles, neonColors, chars, fullText, totalMs) {
      // Background - dark city gradient
      const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      grad.addColorStop(0, '#0a0015');
      grad.addColorStop(0.5, '#0d0028');
      grad.addColorStop(1, '#050010');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Cityscape silhouette
      drawCityscape(ctx, elapsed);

      // Rain particles
      drawRain(ctx, particles, elapsed);

      // Neon ground reflection
      drawReflection(ctx, elapsed, neonColors);

      // Scanline overlay
      drawScanlines(ctx, elapsed);

      // Typing area - terminal style
      const visibleText = fullText.substring(0, Math.min(charCount, chars.length));
      drawTerminal(ctx, visibleText, elapsed, charCount < chars.length, totalMs);

      // Vignette
      drawVignette(ctx);
    }

    function drawCityscape(ctx, elapsed) {
      ctx.save();
      // Buildings
      const buildings = [
        { x: 50, w: 80, h: 320 },
        { x: 140, w: 60, h: 250 },
        { x: 210, w: 100, h: 380 },
        { x: 320, w: 70, h: 290 },
        { x: 400, w: 90, h: 350 },
        { x: 500, w: 55, h: 220 },
        { x: 565, w: 110, h: 400 },
        { x: 685, w: 75, h: 310 },
        { x: 770, w: 95, h: 360 },
        { x: 875, w: 65, h: 270 },
        { x: 950, w: 85, h: 340 },
        { x: 1045, w: 70, h: 280 },
        { x: 1125, w: 100, h: 390 },
      ];

      buildings.forEach((b) => {
        const baseY = HEIGHT - 120;
        ctx.fillStyle = '#0a0a18';
        ctx.fillRect(b.x, baseY - b.h, b.w, b.h + 120);

        // Window lights
        for (let wy = baseY - b.h + 15; wy < baseY - 20; wy += 22) {
          for (let wx = b.x + 8; wx < b.x + b.w - 8; wx += 16) {
            const on = Math.sin(wx * 7 + wy * 3 + elapsed * 0.001) > 0.3;
            if (on) {
              const color = neonColors[Math.floor(Math.abs(Math.sin(wx + wy)) * neonColors.length)];
              ctx.fillStyle = color + '40';
              ctx.fillRect(wx, wy, 8, 12);
              // tiny glow
              ctx.shadowColor = color;
              ctx.shadowBlur = 4;
              ctx.fillRect(wx, wy, 8, 12);
              ctx.shadowBlur = 0;
            }
          }
        }
      });

      // Neon signs on some buildings
      const signs = [
        { x: 230, y: HEIGHT - 340, text: 'CYBER', color: '#ff00ff' },
        { x: 590, y: HEIGHT - 350, text: 'NEON', color: '#00ffff' },
        { x: 800, y: HEIGHT - 300, text: 'PUNK', color: '#ff3131' },
      ];
      signs.forEach((s) => {
        const flicker = Math.sin(elapsed * 0.005 + s.x) > -0.8 ? 1 : 0.3;
        ctx.save();
        ctx.font = 'bold 18px monospace';
        ctx.fillStyle = s.color;
        ctx.globalAlpha = 0.7 * flicker;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 20 * flicker;
        ctx.fillText(s.text, s.x, s.y);
        ctx.shadowBlur = 40 * flicker;
        ctx.fillText(s.text, s.x, s.y);
        ctx.restore();
      });

      ctx.restore();
    }

    function drawRain(ctx, particles, elapsed) {
      ctx.save();
      particles.forEach((p) => {
        p.y += p.speed;
        if (p.y > HEIGHT) {
          p.y = -p.len;
          p.x = Math.random() * WIDTH;
        }
        ctx.strokeStyle = `rgba(120, 180, 255, ${p.opacity})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 1, p.y + p.len);
        ctx.stroke();
      });
      ctx.restore();
    }

    function drawReflection(ctx, elapsed, colors) {
      ctx.save();
      const baseY = HEIGHT - 120;
      const reflGrad = ctx.createLinearGradient(0, baseY, 0, HEIGHT);
      reflGrad.addColorStop(0, 'rgba(0,0,0,0.7)');
      reflGrad.addColorStop(1, 'rgba(0,0,0,0.95)');
      ctx.fillStyle = reflGrad;
      ctx.fillRect(0, baseY, WIDTH, 120);

      // Neon streaks on wet ground
      for (let i = 0; i < 15; i++) {
        const x = (i * 90 + elapsed * 0.02) % WIDTH;
        const color = colors[i % colors.length];
        ctx.fillStyle = color + '15';
        ctx.fillRect(x - 30, baseY, 60, 120);
      }
      ctx.restore();
    }

    function drawScanlines(ctx, elapsed) {
      ctx.save();
      ctx.globalAlpha = 0.04;
      for (let y = 0; y < HEIGHT; y += 3) {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, y, WIDTH, 1);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    function drawTerminal(ctx, visibleText, elapsed, isTyping, totalMs) {
      ctx.save();
      const boxX = 80;
      const boxY = HEIGHT - 280;
      const boxW = WIDTH - 160;
      const boxH = 160;

      // Terminal background
      ctx.fillStyle = 'rgba(5, 0, 20, 0.85)';
      ctx.strokeStyle = '#00ffff50';
      ctx.lineWidth = 1;
      roundRect(ctx, boxX, boxY, boxW, boxH, 8);
      ctx.fill();
      ctx.stroke();

      // Terminal border glow
      ctx.shadowColor = '#00ffff';
      ctx.shadowBlur = 15;
      ctx.strokeStyle = '#00ffff30';
      roundRect(ctx, boxX, boxY, boxW, boxH, 8);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Terminal header
      ctx.fillStyle = 'rgba(0, 255, 255, 0.1)';
      ctx.fillRect(boxX + 1, boxY + 1, boxW - 2, 28);
      ctx.fillStyle = '#00ffff80';
      ctx.font = '12px monospace';
      ctx.fillText('> prompt_generator.exe', boxX + 15, boxY + 18);

      // Dots
      const dots = ['#ff5f57', '#ffbd2e', '#28c840'];
      dots.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(boxX + boxW - 60 + i * 20, boxY + 14, 5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Text content
      ctx.font = '20px "Courier New", monospace';
      const textX = boxX + 20;
      const textY = boxY + 60;
      const maxWidth = boxW - 40;

      // Word wrap
      const words = visibleText.split(' ');
      let lines = [];
      let currentLine = '';
      words.forEach((word) => {
        const test = currentLine ? currentLine + ' ' + word : word;
        if (ctx.measureText(test).width > maxWidth) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = test;
        }
      });
      if (currentLine) lines.push(currentLine);

      lines.forEach((line, i) => {
        // Text glow
        ctx.shadowColor = '#00ffff';
        ctx.shadowBlur = 8;
        ctx.fillStyle = '#00ffff';
        ctx.fillText(line, textX, textY + i * 30);
        ctx.shadowBlur = 0;

        // Brighter overlay
        ctx.fillStyle = '#e0ffff';
        ctx.fillText(line, textX, textY + i * 30);
      });

      // Blinking cursor
      if (isTyping || Math.sin(elapsed * 0.008) > 0) {
        const lastLine = lines[lines.length - 1] || '';
        const cursorX = textX + ctx.measureText(lastLine).width + 2;
        const cursorY = textY + (lines.length - 1) * 30;
        ctx.fillStyle = '#00ffff';
        ctx.shadowColor = '#00ffff';
        ctx.shadowBlur = 10;
        ctx.fillRect(cursorX, cursorY - 16, 12, 22);
        ctx.shadowBlur = 0;
      }

      ctx.restore();
    }

    function drawVignette(ctx) {
      const grad = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.3, WIDTH / 2, HEIGHT / 2, HEIGHT * 0.9);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.6)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }

    function roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    setStatus('recording');
    recorder.start();
    animFrame = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(animFrame);
      if (recorder.state === 'recording') recorder.stop();
    };
  }, [text, duration]);

  const handleDownload = () => {
    if (!videoURL) return;
    const a = document.createElement('a');
    a.href = videoURL;
    a.download = 'typer-animation.webm';
    a.click();
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0a0015 0%, #1a0030 50%, #050010 100%)',
      color: '#e0ffff',
      fontFamily: '"Courier New", monospace',
    }}>
      {/* Header */}
      <div style={{
        padding: '20px 32px',
        borderBottom: '1px solid rgba(0,255,255,0.15)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <h1 style={{
          fontSize: '24px',
          fontWeight: 'bold',
          background: 'linear-gradient(90deg, #00ffff, #ff00ff)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          margin: 0,
        }}>
          TYPER // Typing Animation Generator
        </h1>
        <a href="/" style={{ color: '#00ffff80', textDecoration: 'none', fontSize: '14px' }}>
          &larr; Back to App
        </a>
      </div>

      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '32px' }}>
        {/* Input area */}
        <div style={{ marginBottom: '24px' }}>
          <label style={{ display: 'block', marginBottom: '8px', color: '#00ffff90', fontSize: '13px' }}>
            PROMPT TEXT
          </label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={status === 'recording'}
            rows={3}
            style={{
              width: '100%',
              padding: '14px',
              background: 'rgba(0,255,255,0.05)',
              border: '1px solid rgba(0,255,255,0.2)',
              borderRadius: '8px',
              color: '#e0ffff',
              fontFamily: '"Courier New", monospace',
              fontSize: '15px',
              resize: 'vertical',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', alignItems: 'flex-end' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '8px', color: '#00ffff90', fontSize: '13px' }}>
              DURATION (seconds)
            </label>
            <input
              type="number"
              value={duration}
              onChange={(e) => setDuration(Math.max(2, Math.min(30, Number(e.target.value))))}
              disabled={status === 'recording'}
              min={2}
              max={30}
              style={{
                width: '100px',
                padding: '10px 14px',
                background: 'rgba(0,255,255,0.05)',
                border: '1px solid rgba(0,255,255,0.2)',
                borderRadius: '8px',
                color: '#e0ffff',
                fontFamily: '"Courier New", monospace',
                fontSize: '15px',
                outline: 'none',
              }}
            />
          </div>

          <button
            onClick={startAnimation}
            disabled={status === 'recording' || !text.trim()}
            style={{
              padding: '10px 28px',
              background: status === 'recording'
                ? 'rgba(255,0,100,0.3)'
                : 'linear-gradient(90deg, #00ffff, #ff00ff)',
              border: 'none',
              borderRadius: '8px',
              color: '#fff',
              fontFamily: '"Courier New", monospace',
              fontSize: '15px',
              fontWeight: 'bold',
              cursor: status === 'recording' ? 'not-allowed' : 'pointer',
              letterSpacing: '1px',
            }}
          >
            {status === 'recording' ? 'RECORDING...' : status === 'done' ? 'RE-GENERATE' : 'GENERATE VIDEO'}
          </button>

          {videoURL && (
            <button
              onClick={handleDownload}
              style={{
                padding: '10px 28px',
                background: 'rgba(0,255,255,0.15)',
                border: '1px solid #00ffff50',
                borderRadius: '8px',
                color: '#00ffff',
                fontFamily: '"Courier New", monospace',
                fontSize: '15px',
                fontWeight: 'bold',
                cursor: 'pointer',
                letterSpacing: '1px',
              }}
            >
              DOWNLOAD .webm
            </button>
          )}
        </div>

        {/* Canvas preview */}
        <div style={{
          borderRadius: '12px',
          overflow: 'hidden',
          border: '1px solid rgba(0,255,255,0.2)',
          boxShadow: '0 0 40px rgba(0,255,255,0.08)',
        }}>
          <canvas
            ref={canvasRef}
            width={WIDTH}
            height={HEIGHT}
            style={{
              width: '100%',
              height: 'auto',
              display: 'block',
              background: '#0a0015',
            }}
          />
        </div>

        {status === 'recording' && (
          <div style={{
            marginTop: '16px',
            textAlign: 'center',
            color: '#ff00ff',
            fontSize: '14px',
            animation: 'pulse 1s ease-in-out infinite',
          }}>
            Recording animation... please wait
          </div>
        )}

        {/* Video preview */}
        {videoURL && (
          <div style={{ marginTop: '24px' }}>
            <label style={{ display: 'block', marginBottom: '8px', color: '#00ffff90', fontSize: '13px' }}>
              VIDEO PREVIEW
            </label>
            <video
              src={videoURL}
              controls
              loop
              style={{
                width: '100%',
                borderRadius: '12px',
                border: '1px solid rgba(0,255,255,0.2)',
              }}
            />
          </div>
        )}
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}
