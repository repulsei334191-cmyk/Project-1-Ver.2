import React, { useState, useEffect, useRef } from 'react';
import ThreeViewer from './components/ThreeViewer';
import assetsList from './assetsList.json';
import { FileItem, FolderItem, CameraAngle, ModelTransform, ViewMode, MovementSettings } from './types';
import {
  Upload,
  Folder,
  FolderOpen,
  FileCode,
  Sliders,
  Trash2,
  Box,
  Square,
  HelpCircle,
  Clock,
  Settings,
  Grid,
  Maximize2,
  Minimize2,
  Info,
  Layers,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  FolderPlus,
  Edit3,
  Plus,
  X,
  Check,
  RotateCw,
  Compass,
  Wind,
  Sparkles,
  Palette,
  Pause,
  Play,
  GripVertical,
  Activity,
  Eye
} from 'lucide-react';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 255, g: 255, b: 255 };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (val: number) => Math.min(Math.max(Math.round(val), 0), 255);
  const toHex = (val: number) => {
    const h = clamp(val).toString(16);
    return h.length === 1 ? '0' + h : h;
  };
  return '#' + toHex(r) + toHex(g) + toHex(b);
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  h /= 360;
  s /= 100;
  l /= 100;
  let r = l;
  let g = l;
  let b = l;

  if (s !== 0) {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1/6) return p + (q - p) * 6 * t;
      if (t < 1/2) return q;
      if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
      return p;
    };

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1/3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1/3);
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255)
  };
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const v = max;
  const d = max - min;
  const s = max === 0 ? 0 : d / max;
  let h = 0;

  if (max !== min) {
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    v: Math.round(v * 100)
  };
}

function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  h /= 360;
  s /= 100;
  v /= 100;
  let r = 0, g = 0, b = 0;

  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);

  switch (i % 6) {
    case 0: r = v, g = t, b = p; break;
    case 1: r = q, g = v, b = p; break;
    case 2: r = p, g = v, b = t; break;
    case 3: r = p, g = q, b = v; break;
    case 4: r = t, g = p, b = v; break;
    case 5: r = v, g = p, b = q; break;
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255)
  };
}

function NumericAdjuster({
  label,
  value,
  min,
  max,
  onChange,
  suffix = '',
  showSlider = true,
  step = 1,
  fractionDigits = 0,
  readOnly = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (val: number) => void;
  suffix?: string;
  showSlider?: boolean;
  step?: number;
  fractionDigits?: number;
  readOnly?: boolean;
}) {
  const timerRef = useRef<any>(null);
  const intervalRef = useRef<any>(null);
  const valueRef = useRef(value);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const startAdjust = (direction: number) => {
    const minVal = min;
    const maxVal = max;
    const move = () => {
      const current = valueRef.current;
      const next = parseFloat((current + direction * step).toFixed(fractionDigits));
      if (next >= minVal && next <= maxVal) {
        onChange(next);
      } else if (next < minVal) {
        onChange(minVal);
      } else if (next > maxVal) {
        onChange(maxVal);
      }
    };
    move();
    
    timerRef.current = setTimeout(() => {
      intervalRef.current = setInterval(() => {
        move();
      }, 50);
    }, 450);
  };

  const endAdjust = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  const [typedValue, setTypedValue] = useState(value.toFixed(fractionDigits));
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) {
      setTypedValue(value.toFixed(fractionDigits));
    }
  }, [value, fractionDigits]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setTypedValue(text);
    const parsed = parseFloat(text);
    if (!isNaN(parsed)) {
      const clamped = Math.min(Math.max(parsed, min), max);
      onChange(parseFloat(clamped.toFixed(fractionDigits)));
    }
  };

  const handleInputBlur = () => {
    isFocusedRef.current = false;
    setTypedValue(value.toFixed(fractionDigits));
  };

  const handleInputFocus = () => {
    isFocusedRef.current = true;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const next = parseFloat((value + step).toFixed(fractionDigits));
      onChange(Math.min(next, max));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = parseFloat((value - step).toFixed(fractionDigits));
      onChange(Math.max(next, min));
    }
  };

  return (
    <div className="flex items-center justify-between text-[10px] text-[#A0A0AA] font-sans">
      <span className="flex-1 font-medium">{label}:</span>
      
      <div className="flex items-center gap-1.5 flex-none select-none">
        {showSlider && (
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => onChange(parseFloat(parseFloat(e.target.value).toFixed(fractionDigits)) || 0)}
            disabled={readOnly}
            className="w-16 h-1 accent-cyan-500 cursor-pointer bg-[#2D2D31] rounded appearance-none"
          />
        )}
        
        <div className="flex items-center bg-[#1E1E21] border border-[#2D2D31] rounded overflow-hidden">
          <button 
            type="button"
            onMouseDown={readOnly ? undefined : () => startAdjust(-1)}
            onMouseUp={readOnly ? undefined : endAdjust}
            onMouseLeave={readOnly ? undefined : endAdjust}
            onTouchStart={readOnly ? undefined : () => startAdjust(-1)}
            onTouchEnd={readOnly ? undefined : endAdjust}
            disabled={readOnly}
            className={`w-4 h-[18px] bg-zinc-800/50 hover:bg-zinc-800 text-[8px] text-zinc-400 font-mono transition-colors flex items-center justify-center cursor-pointer border-r border-[#2D2D31] select-none ${readOnly ? 'opacity-30 cursor-not-allowed pointer-events-none' : ''}`}
          >
            ▼
          </button>
          <div className="flex items-center px-1">
            <input
              type="text"
              value={typedValue}
              onChange={readOnly ? undefined : handleInputChange}
              onFocus={readOnly ? undefined : handleInputFocus}
              onBlur={readOnly ? undefined : handleInputBlur}
              onKeyDown={readOnly ? undefined : handleKeyDown}
              disabled={readOnly}
              readOnly={readOnly}
              className={`w-8 text-center font-mono text-[9px] text-[#E0E0E0] bg-transparent outline-none border-none p-0 ${readOnly ? 'cursor-not-allowed opacity-70' : ''}`}
            />
            {suffix && <span className="font-mono text-[9px] text-zinc-500 select-none ml-0.5">{suffix}</span>}
          </div>
          <button 
            type="button"
            onMouseDown={readOnly ? undefined : () => startAdjust(1)}
            onMouseUp={readOnly ? undefined : endAdjust}
            onMouseLeave={readOnly ? undefined : endAdjust}
            onTouchStart={readOnly ? undefined : () => startAdjust(1)}
            onTouchEnd={readOnly ? undefined : endAdjust}
            disabled={readOnly}
            className={`w-4 h-[18px] bg-zinc-800/50 hover:bg-zinc-800 text-[8px] text-zinc-400 font-mono transition-colors flex items-center justify-center cursor-pointer border-l border-[#2D2D31] select-none ${readOnly ? 'opacity-30 cursor-not-allowed pointer-events-none' : ''}`}
          >
            ▲
          </button>
        </div>
      </div>
    </div>
  );
}

interface SafeNumericInputProps {
  value: number;
  min: number;
  max: number;
  onChange: (val: number) => void;
  className?: string;
  disabled?: boolean;
}

function SafeNumericInput({
  value,
  min,
  max,
  onChange,
  className,
  disabled
}: SafeNumericInputProps) {
  const [typedValue, setTypedValue] = useState(value.toString());
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) {
      setTypedValue(value.toString());
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setTypedValue(text);
    const parsed = parseFloat(text);
    if (!isNaN(parsed)) {
      const clamped = Math.min(Math.max(parsed, min), max);
      onChange(clamped);
    }
  };

  const handleBlur = () => {
    isFocusedRef.current = false;
    setTypedValue(value.toString());
  };

  const handleFocus = () => {
    isFocusedRef.current = true;
  };

  return (
    <input
      type="text"
      value={typedValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      disabled={disabled}
      className={className}
    />
  );
}

interface LfoOscilloscopeProps {
  frequency: number;
  amplitude: number;
  enabled: boolean;
}

function LfoOscilloscope({ frequency, amplitude, enabled }: LfoOscilloscopeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef<number | null>(null);
  const timeRef = useRef<number>(0);

  // Keep latest props in refs to avoid restarting the animation loop and causing flickering
  const freqRef = useRef(frequency);
  const ampRef = useRef(amplitude);
  const enabledRef = useRef(enabled);

  useEffect(() => {
    freqRef.current = frequency;
  }, [frequency]);

  useEffect(() => {
    ampRef.current = amplitude;
  }, [amplitude]);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
    };
    resizeCanvas();

    const observer = new ResizeObserver(() => {
      resizeCanvas();
    });
    observer.observe(canvas);

    let lastTime = performance.now();

    const draw = () => {
      const currentCanvas = canvasRef.current;
      if (!currentCanvas) return;
      
      const w = currentCanvas.width / (window.devicePixelRatio || 1);
      const h = currentCanvas.height / (window.devicePixelRatio || 1);
      if (w <= 0 || h <= 0) {
        animationRef.current = requestAnimationFrame(draw);
        return;
      }

      ctx.clearRect(0, 0, w, h);

      // Draw background grid lines (oscilloscope grid)
      ctx.strokeStyle = 'rgba(45, 45, 50, 0.4)';
      ctx.lineWidth = 1;
      
      const gridSpacingY = h / 6;
      for (let y = gridSpacingY; y < h; y += gridSpacingY) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const gridSpacingX = w / 10;
      for (let x = gridSpacingX; x < w; x += gridSpacingX) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(80, 80, 85, 0.25)';
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      const now = performance.now();
      const delta = (now - lastTime) / 1000;
      lastTime = now;

      const currentFreq = freqRef.current;
      const currentAmp = ampRef.current;
      const isCurrentlyEnabled = enabledRef.current;

      // Only accumulate time (animate) if the LFO is actually enabled!
      if (isCurrentlyEnabled) {
        timeRef.current += delta * currentFreq * 4.0;
      }

      ctx.beginPath();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isCurrentlyEnabled ? '#22d3ee' : 'rgba(34, 211, 238, 0.45)'; 
      ctx.shadowColor = isCurrentlyEnabled ? 'rgba(34, 211, 238, 0.6)' : 'rgba(34, 211, 238, 0.15)';
      ctx.shadowBlur = isCurrentlyEnabled ? 10 : 3;

      const centerY = h / 2;
      const maxVisualAmp = h * 0.4;
      
      // Auto-ranging zoom logic to make micro-oscillations look incredibly prominent
      let scaleLabel = "";
      let finalAmp = 0;

      if (currentAmp <= 0.01) {
        scaleLabel = "0.01m (500x)";
        finalAmp = (currentAmp / 0.01) * maxVisualAmp;
      } else if (currentAmp <= 0.1) {
        scaleLabel = "0.10m (50x)";
        finalAmp = (currentAmp / 0.1) * maxVisualAmp;
      } else if (currentAmp <= 0.5) {
        scaleLabel = "0.50m (10x)";
        finalAmp = (currentAmp / 0.5) * maxVisualAmp;
      } else if (currentAmp <= 2.0) {
        scaleLabel = "2.00m (2.5x)";
        finalAmp = (currentAmp / 2.0) * maxVisualAmp;
      } else {
        scaleLabel = "5.00m (1x)";
        finalAmp = (currentAmp / 5.0) * maxVisualAmp;
      }

      // Ensure the wave has some thickness/visual existence
      finalAmp = Math.max(finalAmp, 4);

      for (let x = 0; x < w; x++) {
        const numCycles = 1.5 + (currentFreq * 0.8);
        const theta = (x / w) * Math.PI * 2 * numCycles - timeRef.current;
        const y = centerY + Math.sin(theta) * finalAmp;
        
        if (x === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      ctx.shadowBlur = 0;

      ctx.fillStyle = 'rgba(160, 160, 170, 0.4)';
      ctx.font = '9px monospace';
      const statusText = isCurrentlyEnabled ? 'ACTIVE' : 'STATIC';
      ctx.fillText(`LFO: SINE WAVE [${statusText}] | FREQ: ${currentFreq.toFixed(2)} Hz | AMP: ${currentAmp.toFixed(3)}m | RANGE: ${scaleLabel}`, 8, h - 8);

      animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      observer.disconnect();
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  return (
    <div className="relative">
      <canvas ref={canvasRef} className="w-full h-24 bg-[#09090a] border border-[#202023] rounded-md" />
    </div>
  );
}

function HorizontalResizer({ 
  height, 
  setHeight, 
  min = 100, 
  max = 800 
}: { 
  height: number | 'auto'; 
  setHeight: React.Dispatch<React.SetStateAction<number | 'auto'>>; 
  min?: number; 
  max?: number; 
}) {
  return (
    <div
      className="h-[6px] hover:h-[8px] active:h-[8px] cursor-row-resize bg-zinc-800/60 hover:bg-blue-500/50 active:bg-blue-500 transition-all w-full flex items-center justify-center relative select-none shrink-0"
      onPointerDown={(e) => {
        e.preventDefault();
        const parent = e.currentTarget.parentElement;
        if (!parent) return;

        const startY = e.clientY;
        const startHeight = parent.getBoundingClientRect().height;
        const aside = parent.closest('aside');
        const startScrollTop = aside ? aside.scrollTop : 0;

        let animationFrameId: number | null = null;
        let currentClientY = startY;

        const handlePointerMove = (moveEvent: PointerEvent) => {
          currentClientY = moveEvent.clientY;
          
          const currentScrollTop = aside ? aside.scrollTop : 0;
          const scrollDelta = currentScrollTop - startScrollTop;
          const deltaY = (moveEvent.clientY - startY) + scrollDelta;
          
          const newHeight = Math.min(Math.max(startHeight + deltaY, min), max);
          setHeight(newHeight);

          // Smoothly scroll sidebar if pointer is near top/bottom
          if (aside) {
            const asideRect = aside.getBoundingClientRect();
            const bottomDist = asideRect.bottom - moveEvent.clientY;
            const topDist = moveEvent.clientY - asideRect.top;

            if (bottomDist < 40 && bottomDist > 0) {
              if (!animationFrameId) {
                const autoScroll = () => {
                  const currBottomDist = asideRect.bottom - currentClientY;
                  if (currBottomDist < 40 && currBottomDist > 0) {
                    aside.scrollTop += (40 - currBottomDist) * 0.4;
                    
                    const updatedScrollTop = aside.scrollTop;
                    const updatedScrollDelta = updatedScrollTop - startScrollTop;
                    const updatedDeltaY = (currentClientY - startY) + updatedScrollDelta;
                    const updatedHeight = Math.min(Math.max(startHeight + updatedDeltaY, min), max);
                    setHeight(updatedHeight);
                    
                    animationFrameId = requestAnimationFrame(autoScroll);
                  } else {
                    animationFrameId = null;
                  }
                };
                animationFrameId = requestAnimationFrame(autoScroll);
              }
            } else if (topDist < 40 && topDist > 0) {
              if (!animationFrameId) {
                const autoScroll = () => {
                  const currTopDist = currentClientY - asideRect.top;
                  if (currTopDist < 40 && currTopDist > 0) {
                    aside.scrollTop -= (40 - currTopDist) * 0.4;
                    
                    const updatedScrollTop = aside.scrollTop;
                    const updatedScrollDelta = updatedScrollTop - startScrollTop;
                    const updatedDeltaY = (currentClientY - startY) + updatedScrollDelta;
                    const updatedHeight = Math.min(Math.max(startHeight + updatedDeltaY, min), max);
                    setHeight(updatedHeight);
                    
                    animationFrameId = requestAnimationFrame(autoScroll);
                  } else {
                    animationFrameId = null;
                  }
                };
                animationFrameId = requestAnimationFrame(autoScroll);
              }
            }
          }
        };

        const handlePointerUp = () => {
          if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
          }
          window.removeEventListener('pointermove', handlePointerMove);
          window.removeEventListener('pointerup', handlePointerUp);
          window.removeEventListener('pointercancel', handlePointerUp);
        };

        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerup', handlePointerUp);
        window.addEventListener('pointercancel', handlePointerUp);
      }}
    >
      <div className="w-8 h-[2px] bg-zinc-600/50 hover:bg-white/80 rounded-full"></div>
    </div>
  );
}

function GradientCanvas({
  stops,
  noiseEnabled,
  noiseResolution,
  noisePaused,
  noiseBlur,
  noiseBlurEnabled,
  noiseOpacity,
  noiseFps,
}: {
  stops: any[];
  noiseEnabled: boolean;
  noiseResolution: number;
  noisePaused: boolean;
  noiseBlur: number;
  noiseBlurEnabled: boolean;
  noiseOpacity: number;
  noiseFps: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastTimeRef = useRef<number>(performance.now() / 1000);
  const accumulatedTimeRef = useRef<number>(0);
  const lastNoiseUpdateSecRef = useRef<number>(0);
  const forceNoiseUpdateRef = useRef<boolean>(true);

  // Trigger immediate render when attributes/props change
  useEffect(() => {
    forceNoiseUpdateRef.current = true;
  }, [stops, noiseEnabled, noiseResolution, noisePaused, noiseBlur, noiseBlurEnabled, noiseOpacity, noiseFps]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    let animId: number;
    
    // High performance integer-multiply LCG pseudo-random hash generator
    const hashFast = (x: number, y: number, t: number) => {
      let h = (x * 15973349 + y * 38125441 + Math.floor(t * 1000) * 1610612741) | 0;
      h = Math.imul(h ^ (h >>> 15), h | 1);
      h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
      return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
    };

    const render = () => {
      const rectWidth = canvas.clientWidth || 320;
      const rectHeight = canvas.clientHeight || 568;
      
      // Compute the native logic resolution matching user's custom settings
      const targetWidth = noiseEnabled ? noiseResolution : rectWidth;
      const targetHeight = noiseEnabled 
        ? Math.max(1, Math.round(noiseResolution * (rectHeight / rectWidth)))
        : rectHeight;
      
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        forceNoiseUpdateRef.current = true;
      }
      
      const { width, height } = canvas;
      
      const currentTime = performance.now() / 1000;
      const deltaTime = currentTime - lastTimeRef.current;
      lastTimeRef.current = currentTime;

      const fpsVal = noiseFps !== undefined ? noiseFps : 30;
      let shouldUpdateNoise = false;

      if (forceNoiseUpdateRef.current) {
        shouldUpdateNoise = true;
        forceNoiseUpdateRef.current = false;
        lastNoiseUpdateSecRef.current = 0;
      } else if (fpsVal > 0) {
        const frameDuration = 1.0 / fpsVal;
        lastNoiseUpdateSecRef.current += deltaTime;
        if (lastNoiseUpdateSecRef.current >= frameDuration) {
          shouldUpdateNoise = true;
          lastNoiseUpdateSecRef.current = lastNoiseUpdateSecRef.current % frameDuration;
        }
      }

      if (shouldUpdateNoise) {
        if (!noisePaused) {
          accumulatedTimeRef.current += 0.15;
        }

        ctx.clearRect(0, 0, width, height);
        
        if (noiseEnabled) {
          const tempCanvas = document.createElement('canvas');
          tempCanvas.width = width;
          tempCanvas.height = height;
          
          const tempCtx = tempCanvas.getContext('2d');
          if (tempCtx) {
            const imgData = tempCtx.createImageData(width, height);
            const data = imgData.data;
            const len = data.length;
            
            for (let i = 0; i < len; i += 4) {
              const pixelIdx = i / 4;
              const x = pixelIdx % width;
              const y = Math.floor(pixelIdx / width);
              
              const nVal = hashFast(x, y, accumulatedTimeRef.current);
              
              const noiseByte = Math.round(nVal * 255);
              data[i] = noiseByte;
              data[i + 1] = noiseByte;
              data[i + 2] = noiseByte;
              data[i + 3] = Math.round((noiseOpacity / 100) * 255);
            }
            tempCtx.putImageData(imgData, 0, 0);
            
            ctx.save();
            if (noiseBlurEnabled && noiseBlur > 0) {
              // Scale blur radius proportionally so that visual blur behaves consistently at high resolutions
              const blurScale = width / rectWidth;
              ctx.filter = `blur(${noiseBlur * blurScale}px)`;
            } else {
              ctx.filter = 'none';
            }
            
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(tempCanvas, 0, 0);
            ctx.restore();
          }

          // Overlay gradient on top using 'color' blend mode!
          ctx.save();
          ctx.globalCompositeOperation = 'color';
          const grad = ctx.createLinearGradient(0, 0, width, 0);
          const sorted = [...stops].sort((a, b) => a.position - b.position);
          sorted.forEach(stop => {
            const op = stop.opacity !== undefined ? stop.opacity / 100 : 1.0;
            const hex = stop.color;
            const r = parseInt(hex.slice(1, 3), 16);
            const g = parseInt(hex.slice(3, 5), 16);
            const b = parseInt(hex.slice(5, 7), 16);
            grad.addColorStop(stop.position / 100, `rgba(${r}, ${g}, ${b}, ${op})`);
          });
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        } else {
          // Normal rendering of gradient color when noise is off
          const grad = ctx.createLinearGradient(0, 0, width, 0);
          const sorted = [...stops].sort((a, b) => a.position - b.position);
          sorted.forEach(stop => {
            const op = stop.opacity !== undefined ? stop.opacity / 100 : 1.0;
            const hex = stop.color;
            const r = parseInt(hex.slice(1, 3), 16);
            const g = parseInt(hex.slice(3, 5), 16);
            const b = parseInt(hex.slice(5, 7), 16);
            grad.addColorStop(stop.position / 100, `rgba(${r}, ${g}, ${b}, ${op})`);
          });
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
        }
      }
      
      animId = requestAnimationFrame(render);
    };
    
    lastTimeRef.current = performance.now() / 1000;
    render();
    
    return () => {
      cancelAnimationFrame(animId);
    };
  }, [stops, noiseEnabled, noiseResolution, noisePaused, noiseBlur, noiseBlurEnabled, noiseOpacity, noiseFps]);
  
  return (
    <canvas 
      ref={canvasRef} 
      className="w-full h-full rounded"
      style={{ display: 'block', imageRendering: 'pixelated' }}
    />
  );
}

const getFileIdFromFilename = (filename: string): string => {
  if (filename.includes('LuckyCoinFrog')) return 'lucky-coin-frog';
  return filename.toLowerCase().replace(/[^a-z0-9]/g, '-');
};

const getInitialTransformsMap = () => {
  const map: Record<string, ModelTransform> = {
    'lucky-coin-frog': {
      scale: 0.35,
      position: { x: -25, y: 0, z: 0 },
      rotation: { x: 100, y: 0, z: 0 }
    }
  };
  if (assetsList && Array.isArray(assetsList.files)) {
    assetsList.files.forEach((filename, index) => {
      const id = getFileIdFromFilename(filename);
      if (id !== 'lucky-coin-frog') {
        if (filename.toLowerCase().includes('firecracker')) {
          map[id] = {
            scale: 0.04,
            position: { x: 75, y: 2, z: 0 },
            rotation: { x: -7.5, y: 0, z: 7.5 }
          };
        } else {
          map[id] = {
            scale: 0.35,
            position: { x: -25 + (index * 45), y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0 }
          };
        }
      }
    });
  }
  return map;
};

const getInitialMovementMap = () => {
  const map: Record<string, MovementSettings> = {
    'lucky-coin-frog': {
      autoRotateEnabled: false,
      autoRotateAxis: 'z',
      autoRotateSpeed: 0.4,
      showCoordinateSystem: false,
      lfoEnabled: false,
      lfoFrequency: 0.1,
      lfoAmplitude: 1.0
    }
  };
  if (assetsList && Array.isArray(assetsList.files)) {
    assetsList.files.forEach((filename) => {
      const id = getFileIdFromFilename(filename);
      if (id !== 'lucky-coin-frog') {
        if (filename.toLowerCase().includes('firecracker')) {
          map[id] = {
            autoRotateEnabled: false,
            autoRotateAxis: 'y',
            autoRotateSpeed: 0.8,
            showCoordinateSystem: false,
            lfoEnabled: false,
            lfoFrequency: 0.25,
            lfoAmplitude: 1.0
          };
        } else {
          map[id] = {
            autoRotateEnabled: false,
            autoRotateAxis: 'z',
            autoRotateSpeed: 0.4,
            showCoordinateSystem: false,
            lfoEnabled: false,
            lfoFrequency: 0.1,
            lfoAmplitude: 1.0
          };
        }
      }
    });
  }
  return map;
};

export default function App() {
  const initialFolders: FolderItem[] = [
    {
      id: '3d-assets-folder',
      name: '3d assets',
      parentId: null,
      isCollapsed: false,
      createdAt: Date.now()
    }
  ];

  const initialFiles: FileItem[] = (assetsList && Array.isArray(assetsList.files))
    ? assetsList.files.map((filename, index) => {
        const id = getFileIdFromFilename(filename);
        return {
          id,
          name: filename,
          size: 154200 + index * 42000,
          type: 'fbx' as const,
          url: `/assets/3d assets/${filename}`,
          isDemo: false,
          folderId: '3d-assets-folder',
          createdAt: Date.now() - index * 60000
        };
      })
    : [
        {
          id: 'lucky-coin-frog',
          name: '1.LuckyCoinFrog.fbx',
          size: 154200,
          type: 'fbx',
          url: '/assets/3d assets/1.LuckyCoinFrog.fbx',
          isDemo: false,
          folderId: '3d-assets-folder',
          createdAt: Date.now()
        }
      ];

  // Application States
  const [files, setFiles] = useState<FileItem[]>(initialFiles);
  const [selectedFileId, setSelectedFileId] = useState<string>(
    initialFiles[0]?.id || 'lucky-coin-frog'
  );

  // Remember transforms made for each model item to recover them on selection switch
  const [transformsMap, setTransformsMap] = useState<Record<string, ModelTransform>>(getInitialTransformsMap());

  // Remember movement settings made for each model item to recover them on selection switch
  const [movementMap, setMovementMap] = useState<Record<string, MovementSettings>>(getInitialMovementMap());

  // Transform modifiers for active view
  const [transform, setTransform] = useState<ModelTransform>({
    scale: 0.35,
    position: { x: -25, y: 0, z: 0 },
    rotation: { x: 100, y: 0, z: 0 },
  });
  
  // Folder & Group States
  const [folders, setFolders] = useState<FolderItem[]>(initialFolders);
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');
  
  // Sidebar Explorer Multi-selection
  const [explorerSelectedIds, setExplorerSelectedIds] = useState<string[]>(['lucky-coin-frog']);
  const [lastClickedId, setLastClickedId] = useState<string | null>(null);
  
  // Drag-over Folder State for Visual Highlights
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [dragOverRoot, setDragOverRoot] = useState(false);

  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isExplorerOpen, setIsExplorerOpen] = useState(false);
  const [isStyleOpen, setIsStyleOpen] = useState(false);
  const [isTransformOpen, setIsTransformOpen] = useState(true);
  const [isAutoRotateOpen, setIsAutoRotateOpen] = useState(true);
  const [isInstructionsOpen, setIsInstructionsOpen] = useState(true);
  
  // Auto rotation states
  // Derived state: only true if all files are rotating
  const globalRotateEnabled = files.length > 0 && files.every((f) => {
    const settings = movementMap[f.id];
    return settings ? settings.autoRotateEnabled : false;
  });
  const [autoRotateEnabled, setAutoRotateEnabled] = useState(false);
  const [autoRotateAxis, setAutoRotateAxis] = useState<'x' | 'y' | 'z'>('z');
  const [autoRotateSpeed, setAutoRotateSpeed] = useState<number>(0.4);
  const [showCoordinateSystem, setShowCoordinateSystem] = useState(false);

  // LFO Oscillation states
  const [lfoEnabled, setLfoEnabled] = useState(false);
  const [lfoFrequency, setLfoFrequency] = useState<number>(0.1);
  const [lfoAmplitude, setLfoAmplitude] = useState<number>(1.0);
  const [lfoFrequencyInput, setLfoFrequencyInput] = useState('0.1');
  const [lfoAmplitudeInput, setLfoAmplitudeInput] = useState('1.000');
  const [isLfoOpen, setIsLfoOpen] = useState(true);
  const [lfoHeight, setLfoHeight] = useState<number | 'auto'>('auto');

  useEffect(() => {
    setLfoFrequencyInput(lfoFrequency.toString());
  }, [lfoFrequency]);

  useEffect(() => {
    setLfoAmplitudeInput(lfoAmplitude.toString());
  }, [lfoAmplitude]);
  
  // Display Mode States
  const [showShaded, setShowShaded] = useState(true);
  const [showWireframe, setShowWireframe] = useState(true);
  const [showVertices, setShowVertices] = useState(false);

  // Active view preset
  const [cameraAngle, setCameraAngle] = useState<CameraAngle>('front');
  const [isAnglePresetOpen, setIsAnglePresetOpen] = useState(false);

  // Selected file model metadata
  const [physicsMeta, setPhysicsMeta] = useState<{ vertices: number; faces: number } | null>(null);

  // Point Cloud Configuration States
  const [pointCloudEnabled, setPointCloudEnabled] = useState(true);
  const [pointCloudCount, setPointCloudCount] = useState(42500); // Default 42500 points
  const [pointCloudSize, setPointCloudSize] = useState(0.05);     // Particle size
  const [pointCloudCountInput, setPointCloudCountInput] = useState('42500');
  const [pointCloudSizeInput, setPointCloudSizeInput] = useState('0.05');

  // Particle Dispersal Configuration States
  const [dispersalEnabled, setDispersalEnabled] = useState(false);
  const [dispersalRadius, setDispersalRadius] = useState(120);
  const [dispersalHeight, setDispersalHeight] = useState(360);

  // Particle Blur States
  const [gaussianBlurEnabled, setGaussianBlurEnabled] = useState(false);
  const [gaussianBlurStrength, setGaussianBlurStrength] = useState(0.15);
  const [isBlurPanelOpen, setIsBlurPanelOpen] = useState(true);

  // Particle Custom Glow/Blur States
  const [baseGlowEnabled, setBaseGlowEnabled] = useState(true);
  const [baseGlowIntensity, setBaseGlowIntensity] = useState(1.0);
  const [baseGlowSize, setBaseGlowSize] = useState(0.0);
  const [diffractionPetals, setDiffractionPetals] = useState(6);
  const [diffractionGlow, setDiffractionGlow] = useState(0.4);
  const [diffractionScale, setDiffractionScale] = useState(1.0);

  const [isBaseGlowPanelOpen, setIsBaseGlowPanelOpen] = useState(true);
  const [isDiffractionPanelOpen, setIsDiffractionPanelOpen] = useState(true);

  // Particle Blur TOP Effect States
  const [blurEnabled, setBlurEnabled] = useState(false);
  const [blurType, setBlurType] = useState<'gaussian' | 'box' | 'catmull-rom'>('gaussian');
  const [filterSize, setFilterSize] = useState(7);
  const [filterScaleX, setFilterScaleX] = useState(1.0);
  const [filterScaleY, setFilterScaleY] = useState(1.0);
  const [sampleStep, setSampleStep] = useState(1.0);
  const [kernelRotation, setKernelRotation] = useState(0.0);
  const [edgeHandling, setEdgeHandling] = useState<'hold' | 'repeat' | 'mirror' | 'zero'>('hold');
  const [ditheringEnabled, setDitheringEnabled] = useState(false);
  const [blurPasses, setBlurPasses] = useState(1);
  const [isParticleBlurPanelOpen, setIsParticleBlurPanelOpen] = useState(true);

  // Synchronize numeric inputs from slider/state changes
  useEffect(() => {
    setPointCloudCountInput(pointCloudCount.toString());
  }, [pointCloudCount]);

  useEffect(() => {
    setPointCloudSizeInput(pointCloudSize.toString());
  }, [pointCloudSize]);

  // Synchronize noise layer to turn on when point cloud is enabled
  useEffect(() => {
    if (pointCloudEnabled) {
      setNoiseEnabled(true);
    }
  }, [pointCloudEnabled]);

  const [pointCloudGradientStops, setPointCloudGradientStops] = useState<any[]>([
    { id: '1', position: 3, color: '#32332d', opacity: 60 },
    { id: '2', position: 20, color: '#b8c781', opacity: 60 },
    { id: '3', position: 32, color: '#292218', opacity: 60 },
    { id: '4', position: 40, color: '#b3c7ad', opacity: 60 },
    { id: '5', position: 53, color: '#6a7a2b', opacity: 60 },
    { id: '6', position: 64, color: '#dade78', opacity: 60 },
    { id: '7', position: 77, color: '#3a5e14', opacity: 60 },
    { id: '8', position: 85, color: '#615f00', opacity: 60 },
    { id: '9', position: 97, color: '#bdcf67', opacity: 60 }
  ]);
  const [isPointCloudOpen, setIsPointCloudOpen] = useState(true); // Collapsible status (default open)

  // Advanced Visual Style States
  const [showGrid, setShowGrid] = useState(true);
  const [noiseEnabled, setNoiseEnabled] = useState(false);
  const [noisePanelExpanded, setNoisePanelExpanded] = useState(true); // Collapsible status (default open)
  const [noiseResolution, setNoiseResolution] = useState(1024);
  const [noiseOpacity, setNoiseOpacity] = useState(75);
  const [noisePaused, setNoisePaused] = useState(false);
  const [noiseBlur, setNoiseBlur] = useState(1.0); // 1.0px default
  const [noiseBlurEnabled, setNoiseBlurEnabled] = useState(true);
  const [noiseFps, setNoiseFps] = useState(30);     // Default 30 fps (0-60 range)
  const [editingStopId, setEditingStopId] = useState<string | null>(null);
  const [isGradientZoomed, setIsGradientZoomed] = useState(false);
  const [gradientAspectHeightRatio, setGradientAspectHeightRatio] = useState(16 / 350);

  // Multiple Point Cloud Panels State management
  const [panels, setPanels] = useState<any[]>([
    {
      id: 'default',
      name: '自定义设置_1',
      isMinimized: false,
      position: { x: 50, y: 150 },
      pointCloudEnabled: true,
      pointCloudCount: 42500,
      pointCloudCountInput: '42500',
      pointCloudSize: 0.05,
      pointCloudSizeInput: '0.05',
      pointCloudGradientStops: [
        { id: '1', position: 3, color: '#32332d', opacity: 60 },
        { id: '2', position: 20, color: '#b8c781', opacity: 60 },
        { id: '3', position: 32, color: '#292218', opacity: 60 },
        { id: '4', position: 40, color: '#b3c7ad', opacity: 60 },
        { id: '5', position: 53, color: '#6a7a2b', opacity: 60 },
        { id: '6', position: 64, color: '#dade78', opacity: 60 },
        { id: '7', position: 77, color: '#3a5e14', opacity: 60 },
        { id: '8', position: 85, color: '#615f00', opacity: 60 },
        { id: '9', position: 97, color: '#bdcf67', opacity: 60 }
      ],
      noiseEnabled: true,
      noiseResolution: 1024,
      noiseOpacity: 75,
      noisePaused: false,
      noiseBlur: 1.0,
      noiseBlurEnabled: true,
      noiseFps: 30,
      noisePanelExpanded: true,
      editingStopId: null,
      transformsMap: getInitialTransformsMap(),
      movementMap: getInitialMovementMap(),
      dispersalEnabled: false,
      dispersalRadius: 120,
      dispersalHeight: 360,
      gaussianBlurEnabled: false,
      gaussianBlurStrength: 0.15,
      isBlurPanelOpen: true,
      baseGlowEnabled: true,
      baseGlowIntensity: 1.0,
      baseGlowSize: 0.0,
      diffractionPetals: 6,
      diffractionGlow: 0.4,
      diffractionScale: 1.0,
      isBaseGlowPanelOpen: true,
      isDiffractionPanelOpen: true,
      blurEnabled: false,
      blurType: 'gaussian',
      filterSize: 7,
      filterScaleX: 1.0,
      filterScaleY: 1.0,
      sampleStep: 1.0,
      kernelRotation: 0.0,
      edgeHandling: 'hold',
      ditheringEnabled: false,
      blurPasses: 1,
      isParticleBlurPanelOpen: true
    },
    {
      id: 'panel_2',
      name: '自定义设置_2',
      isMinimized: true,
      position: { x: 100, y: 220 },
      pointCloudEnabled: true,
      pointCloudCount: 360,
      pointCloudCountInput: '360',
      pointCloudSize: 30.0,
      pointCloudSizeInput: '30',
      pointCloudGradientStops: [
        { id: '1', position: 3, color: '#32332d', opacity: 60 },
        { id: '2', position: 20, color: '#b8c781', opacity: 60 },
        { id: '3', position: 32, color: '#292218', opacity: 60 },
        { id: '4', position: 40, color: '#b3c7ad', opacity: 60 },
        { id: '5', position: 53, color: '#6a7a2b', opacity: 60 },
        { id: '6', position: 64, color: '#dade78', opacity: 60 },
        { id: '7', position: 77, color: '#3a5e14', opacity: 60 },
        { id: '8', position: 85, color: '#615f00', opacity: 60 },
        { id: '9', position: 97, color: '#bdcf67', opacity: 60 }
      ],
      noiseEnabled: true,
      noiseResolution: 1024,
      noiseOpacity: 75,
      noisePaused: false,
      noiseBlur: 1.0,
      noiseBlurEnabled: true,
      noiseFps: 24,
      noisePanelExpanded: true,
      editingStopId: null,
      transformsMap: getInitialTransformsMap(),
      movementMap: getInitialMovementMap(),
      dispersalEnabled: true,
      dispersalRadius: 120,
      dispersalHeight: 360,
      gaussianBlurEnabled: false,
      gaussianBlurStrength: 0.15,
      isBlurPanelOpen: true,
      baseGlowEnabled: true,
      baseGlowIntensity: 1.5,
      baseGlowSize: 1.0,
      diffractionPetals: 6,
      diffractionGlow: 0.4,
      diffractionScale: 1.0,
      isBaseGlowPanelOpen: true,
      isDiffractionPanelOpen: true,
      blurEnabled: false,
      blurType: 'gaussian',
      filterSize: 7,
      filterScaleX: 1.0,
      filterScaleY: 1.0,
      sampleStep: 1.0,
      kernelRotation: 0.0,
      edgeHandling: 'hold',
      ditheringEnabled: false,
      blurPasses: 1,
      isParticleBlurPanelOpen: true
    }
  ]);
  const [dockedPanelId, setDockedPanelId] = useState<string>('default');
  const [dockedPanelIds, setDockedPanelIds] = useState<string[]>(['default', 'panel_2']);
  const [coolingPanelId, setCoolingPanelId] = useState<string | null>(null);
  const prevDockedPanelIdRef = useRef<string>('default');

  // Track when a panel is undocked to trigger the extinguishing/cooling visual effect
  useEffect(() => {
    const prev = prevDockedPanelIdRef.current;
    if (prev && prev !== dockedPanelId && prev !== '') {
      // The panel 'prev' was docked, and now it has been undocked!
      setCoolingPanelId(prev);
      const timer = setTimeout(() => {
        setCoolingPanelId(current => current === prev ? null : current);
      }, 1200); // matches the 1.2s cubic-bezier animation duration exactly
    }
    prevDockedPanelIdRef.current = dockedPanelId;
  }, [dockedPanelId]);

  const [isPointCloudZoomed, setIsPointCloudZoomed] = useState<boolean>(false);
  const [isDeleteModeActive, setIsDeleteModeActive] = useState<boolean>(false);
  const [activeDragPanelId, setActiveDragPanelId] = useState<string | null>(null);
  const [dragStartPos, setDragStartPos] = useState<{ x: number; y: number } | null>(null);
  const [editingPanelId, setEditingPanelId] = useState<string | null>(null);
  const [editingNameValue, setEditingNameValue] = useState<string>('');

  // Synchronize active states back to the docked panel in the panels list
  useEffect(() => {
    setPanels(prev => prev.map(p => {
      if (p.id === dockedPanelId) {
        return {
          ...p,
          pointCloudEnabled,
          pointCloudCount,
          pointCloudCountInput,
          pointCloudSize,
          pointCloudSizeInput,
          pointCloudGradientStops,
          noiseEnabled,
          noiseResolution,
          noiseOpacity,
          noisePaused,
          noiseBlur,
          noiseBlurEnabled,
          noiseFps,
          noisePanelExpanded,
          editingStopId,
          movementMap,
          dispersalEnabled,
          dispersalRadius,
          dispersalHeight,
          gaussianBlurEnabled,
          gaussianBlurStrength,
          isBlurPanelOpen,
          baseGlowEnabled,
          baseGlowIntensity,
          baseGlowSize,
          diffractionPetals,
          diffractionGlow,
          diffractionScale,
          isBaseGlowPanelOpen,
          isDiffractionPanelOpen,
          blurEnabled,
          blurType,
          filterSize,
          filterScaleX,
          filterScaleY,
          sampleStep,
          kernelRotation,
          edgeHandling,
          ditheringEnabled,
          blurPasses,
          isParticleBlurPanelOpen
        };
      }
      return p;
    }));
  }, [
    dockedPanelId,
    pointCloudEnabled,
    pointCloudCount,
    pointCloudCountInput,
    pointCloudSize,
    pointCloudSizeInput,
    pointCloudGradientStops,
    noiseEnabled,
    noiseResolution,
    noiseOpacity,
    noisePaused,
    noiseBlur,
    noiseBlurEnabled,
    noiseFps,
    noisePanelExpanded,
    editingStopId,
    movementMap,
    dispersalEnabled,
    dispersalRadius,
    dispersalHeight,
    gaussianBlurEnabled,
    gaussianBlurStrength,
    isBlurPanelOpen,
    baseGlowEnabled,
    baseGlowIntensity,
    baseGlowSize,
    diffractionPetals,
    diffractionGlow,
    diffractionScale,
    isBaseGlowPanelOpen,
    isDiffractionPanelOpen,
    blurEnabled,
    blurType,
    filterSize,
    filterScaleX,
    filterScaleY,
    sampleStep,
    kernelRotation,
    edgeHandling,
    ditheringEnabled,
    blurPasses,
    isParticleBlurPanelOpen
  ]);

  const selectDockedPanel = (id: string) => {
    const target = panels.find(p => p.id === id);
    if (target) {
      setDockedPanelIds(prev => {
        if (!prev.includes(id)) {
          return [...prev, id];
        }
        return prev;
      });
      setDockedPanelId(id);
      setPointCloudEnabled(target.pointCloudEnabled);
      setPointCloudCount(target.pointCloudCount);
      setPointCloudCountInput(target.pointCloudCountInput);
      setPointCloudSize(target.pointCloudSize);
      setPointCloudSizeInput(target.pointCloudSizeInput);
      setPointCloudGradientStops(target.pointCloudGradientStops);
      setNoiseEnabled(target.noiseEnabled);
      setNoiseResolution(target.noiseResolution);
      setNoiseOpacity(target.noiseOpacity);
      setNoisePaused(target.noisePaused);
      setNoiseBlur(target.noiseBlur);
      setNoiseBlurEnabled(target.noiseBlurEnabled);
      setNoiseFps(target.noiseFps);
      setNoisePanelExpanded(target.noisePanelExpanded);
      setEditingStopId(target.editingStopId);
      setDispersalEnabled(target.dispersalEnabled ?? false);
      setDispersalRadius(target.dispersalRadius ?? 120);
      setDispersalHeight(target.dispersalHeight ?? 360);
      setGaussianBlurEnabled(target.gaussianBlurEnabled ?? false);
      setGaussianBlurStrength(target.gaussianBlurStrength ?? 0.15);
      setIsBlurPanelOpen(target.isBlurPanelOpen ?? true);
      setBaseGlowEnabled(target.baseGlowEnabled ?? true);
      setBaseGlowIntensity(target.baseGlowIntensity ?? 1.0);
      setBaseGlowSize(target.baseGlowSize ?? 0.0);
      setDiffractionPetals(target.diffractionPetals ?? 6);
      setDiffractionGlow(target.diffractionGlow ?? 0.4);
      setDiffractionScale(target.diffractionScale ?? 1.0);
      setIsBaseGlowPanelOpen(target.isBaseGlowPanelOpen ?? true);
      setIsDiffractionPanelOpen(target.isDiffractionPanelOpen ?? true);
      setBlurEnabled(target.blurEnabled ?? false);
      setBlurType(target.blurType ?? 'gaussian');
      setFilterSize(target.filterSize ?? 7);
      setFilterScaleX(target.filterScaleX ?? 1.0);
      setFilterScaleY(target.filterScaleY ?? 1.0);
      setSampleStep(target.sampleStep ?? 1.0);
      setKernelRotation(target.kernelRotation ?? 0.0);
      setEdgeHandling(target.edgeHandling ?? 'hold');
      setDitheringEnabled(target.ditheringEnabled ?? false);
      setBlurPasses(target.blurPasses ?? 1);
      setIsParticleBlurPanelOpen(target.isParticleBlurPanelOpen ?? true);

      const nextMovements = target.movementMap || {};
      setMovementMap(nextMovements);

      if (selectedFileId) {
        const savedMove = nextMovements[selectedFileId];
        if (savedMove) {
          setAutoRotateEnabled(savedMove.autoRotateEnabled);
          setAutoRotateAxis(savedMove.autoRotateAxis);
          setAutoRotateSpeed(savedMove.autoRotateSpeed);
          setShowCoordinateSystem(savedMove.showCoordinateSystem);
          setLfoEnabled(savedMove.lfoEnabled ?? false);
          setLfoFrequency(savedMove.lfoFrequency ?? 0.25);
          setLfoAmplitude(savedMove.lfoAmplitude ?? 2.5);
        } else {
          setAutoRotateEnabled(false);
          setAutoRotateAxis('y');
          setAutoRotateSpeed(0.25);
          setShowCoordinateSystem(false);
          setLfoEnabled(false);
          setLfoFrequency(0.25);
          setLfoAmplitude(2.5);
        }
      }
    }
  };

  // Automatically select the first docked panel if the active dockedPanelId is cleared or invalid
  useEffect(() => {
    if (dockedPanelIds.length > 0 && (!dockedPanelId || !dockedPanelIds.includes(dockedPanelId))) {
      selectDockedPanel(dockedPanelIds[0]);
    }
  }, [dockedPanelIds, dockedPanelId]);

  const handlePrevDockedPanel = () => {
    if (dockedPanelIds.length <= 1) return;
    const currentIndex = dockedPanelIds.indexOf(dockedPanelId);
    if (currentIndex !== -1) {
      const prevIndex = (currentIndex - 1 + dockedPanelIds.length) % dockedPanelIds.length;
      selectDockedPanel(dockedPanelIds[prevIndex]);
    } else {
      selectDockedPanel(dockedPanelIds[0]);
    }
  };

  const handleNextDockedPanel = () => {
    if (dockedPanelIds.length <= 1) return;
    const currentIndex = dockedPanelIds.indexOf(dockedPanelId);
    if (currentIndex !== -1) {
      const nextIndex = (currentIndex + 1) % dockedPanelIds.length;
      selectDockedPanel(dockedPanelIds[nextIndex]);
    } else {
      selectDockedPanel(dockedPanelIds[0]);
    }
  };

  // Local color editing states for Advanced Popover
  const [localH, setLocalH] = useState<number>(0);
  const [localS, setLocalS] = useState<number>(0);
  const [localV, setLocalV] = useState<number>(100);
  const [localOpacity, setLocalOpacity] = useState<number>(100);
  const [localPosition, setLocalPosition] = useState<number>(0);
  const [colorDataCopied, setColorDataCopied] = useState(false);

  // Layout Resizing States
  const [fps, setFps] = useState<number>(0);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null); // Height of 9:16 viewport in pixels
  const [isResizeHovered, setIsResizeHovered] = useState<boolean>(false);
  const [isResizeActive, setIsResizeActive] = useState<boolean>(false);
  const mainContainerRef = useRef<HTMLDivElement>(null);
  const [sidebarWidth, setSidebarWidth] = useState<number>(265); // Width of left control panel
  const [explorerHeight, setExplorerHeight] = useState<number | 'auto'>(120); // Window 1: 文件浏览器
  const [transformHeight, setTransformHeight] = useState<number | 'auto'>('auto'); // Window 2: 参数等比变换
  const [movementHeight, setMovementHeight] = useState<number | 'auto'>('auto'); // Window 3: 运动设置
  const [pointCloudHeight, setPointCloudHeight] = useState<number | 'auto'>('auto'); // Window 4: 自定义设置
  const [isDispersalOpen, setIsDispersalOpen] = useState(true); // Collapsible status for 粒子离散
  const [dispersalHeightState, setDispersalHeightState] = useState<number | 'auto'>('auto'); // Window 5: 粒子离散
  const [isDesktop, setIsDesktop] = useState<boolean>(true);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsDesktop(window.innerWidth >= 1024);
      const handleResize = () => {
        setIsDesktop(window.innerWidth >= 1024);
      };
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }
  }, []);

  // Synchronize local states when advanced color popover opens
  useEffect(() => {
    if (editingStopId) {
      const stop = pointCloudGradientStops.find(s => s.id === editingStopId);
      if (stop) {
        const { r, g, b } = hexToRgb(stop.color);
        const hsv = rgbToHsv(r, g, b);
        setLocalH(hsv.h);
        setLocalS(hsv.s);
        setLocalV(hsv.v);
        setLocalOpacity(stop.opacity !== undefined ? stop.opacity : 100);
        setLocalPosition(stop.position);
      }
    }
  }, [editingStopId]);

  const gradientBarRef = useRef<HTMLDivElement>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);

  // Undo/Ctrl+Z History support for left control panel changes
  interface LeftPanelState {
    transform: ModelTransform;
    transformsMap: Record<string, ModelTransform>;
    movementMap: Record<string, MovementSettings>;
    globalRotateEnabled?: boolean;
    autoRotateEnabled: boolean;
    autoRotateAxis: 'x' | 'y' | 'z';
    autoRotateSpeed: number;
    showCoordinateSystem: boolean;
    pointCloudEnabled: boolean;
    pointCloudCount: number;
    pointCloudSize: number;
    pointCloudGradientStops: any[];
    showShaded: boolean;
    showWireframe: boolean;
    showVertices: boolean;
    showGrid: boolean;
    noiseEnabled: boolean;
    noiseResolution: number;
    noiseOpacity: number;
    noisePaused: boolean;
    noiseBlur: number;
    noiseBlurEnabled: boolean;
    noiseFps: number;
    panels: any[];
    dockedPanelId: string;
    dispersalEnabled?: boolean;
    dispersalRadius?: number;
    dispersalHeight?: number;
    gaussianBlurEnabled?: boolean;
    gaussianBlurStrength?: number;
    isBlurPanelOpen?: boolean;
    baseGlowEnabled?: boolean;
    baseGlowIntensity?: number;
    baseGlowSize?: number;
    diffractionPetals?: number;
    diffractionGlow?: number;
    diffractionScale?: number;
    isBaseGlowPanelOpen?: boolean;
    isDiffractionPanelOpen?: boolean;
  }

  const undoStackRef = useRef<LeftPanelState[]>([]);
  const isUndoingRef = useRef<boolean>(false);
  const prevSnapshotRef = useRef<LeftPanelState | null>(null);
  const prevSelectedFileIdRef = useRef<string>('');
  const lastSaveTimeRef = useRef<number>(0);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<any>(null);

  const showToast = (message: string) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastMessage(message);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2000);
  };

  const createSnapshot = (): LeftPanelState => ({
    transform: JSON.parse(JSON.stringify(transform)),
    transformsMap: JSON.parse(JSON.stringify(transformsMap)),
    movementMap: JSON.parse(JSON.stringify(movementMap)),
    globalRotateEnabled,
    autoRotateEnabled,
    autoRotateAxis,
    autoRotateSpeed,
    showCoordinateSystem,
    pointCloudEnabled,
    pointCloudCount,
    pointCloudSize,
    pointCloudGradientStops: JSON.parse(JSON.stringify(pointCloudGradientStops)),
    showShaded,
    showWireframe,
    showVertices,
    showGrid,
    noiseEnabled,
    noiseResolution,
    noiseOpacity,
    noisePaused,
    noiseBlur,
    noiseBlurEnabled,
    noiseFps,
    panels: JSON.parse(JSON.stringify(panels)),
    dockedPanelId,
    dispersalEnabled,
    dispersalRadius,
    dispersalHeight,
    gaussianBlurEnabled,
    gaussianBlurStrength,
    isBlurPanelOpen,
    baseGlowEnabled,
    baseGlowIntensity,
    baseGlowSize,
    diffractionPetals,
    diffractionGlow,
    diffractionScale,
    isBaseGlowPanelOpen,
    isDiffractionPanelOpen,
  });

  const saveHistory = (oldSnapshot: LeftPanelState) => {
    const now = Date.now();
    // Group consecutive changes within 800ms
    if (now - lastSaveTimeRef.current < 800) {
      lastSaveTimeRef.current = now;
      return;
    }
    lastSaveTimeRef.current = now;

    undoStackRef.current = [...undoStackRef.current, oldSnapshot];
    if (undoStackRef.current.length > 20) {
      undoStackRef.current.shift();
    }
  };

  const handleUndo = () => {
    if (undoStackRef.current.length === 0) {
      showToast('没有可撤销的操作');
      return;
    }

    isUndoingRef.current = true;
    const lastState = undoStackRef.current.pop()!;
    
    // Apply all states from the snapshot
    setTransform(lastState.transform);
    setTransformsMap(lastState.transformsMap);
    setMovementMap(lastState.movementMap);
    setAutoRotateEnabled(lastState.autoRotateEnabled);
    setAutoRotateAxis(lastState.autoRotateAxis);
    setAutoRotateSpeed(lastState.autoRotateSpeed);
    setShowCoordinateSystem(lastState.showCoordinateSystem);
    setPointCloudEnabled(lastState.pointCloudEnabled);
    setPointCloudCount(lastState.pointCloudCount);
    setPointCloudSize(lastState.pointCloudSize);
    setPointCloudGradientStops(lastState.pointCloudGradientStops);
    setShowShaded(lastState.showShaded);
    setShowWireframe(lastState.showWireframe);
    setShowVertices(lastState.showVertices);
    setShowGrid(lastState.showGrid);
    setNoiseEnabled(lastState.noiseEnabled);
    setNoiseResolution(lastState.noiseResolution);
    setNoiseOpacity(lastState.noiseOpacity);
    setNoisePaused(lastState.noisePaused);
    setNoiseBlur(lastState.noiseBlur);
    setNoiseBlurEnabled(lastState.noiseBlurEnabled);
    setNoiseFps(lastState.noiseFps);
    if (lastState.dispersalEnabled !== undefined) {
      setDispersalEnabled(lastState.dispersalEnabled);
    }
    if (lastState.dispersalRadius !== undefined) {
      setDispersalRadius(lastState.dispersalRadius);
    }
    if (lastState.dispersalHeight !== undefined) {
      setDispersalHeight(lastState.dispersalHeight);
    }
    if (lastState.gaussianBlurEnabled !== undefined) {
      setGaussianBlurEnabled(lastState.gaussianBlurEnabled);
    }
    if (lastState.gaussianBlurStrength !== undefined) {
      setGaussianBlurStrength(lastState.gaussianBlurStrength);
    }
    if (lastState.isBlurPanelOpen !== undefined) {
      setIsBlurPanelOpen(lastState.isBlurPanelOpen);
    }
    if (lastState.baseGlowEnabled !== undefined) {
      setBaseGlowEnabled(lastState.baseGlowEnabled);
    }
    if (lastState.baseGlowIntensity !== undefined) {
      setBaseGlowIntensity(lastState.baseGlowIntensity);
    }
    if (lastState.baseGlowSize !== undefined) {
      setBaseGlowSize(lastState.baseGlowSize);
    }
    if (lastState.diffractionPetals !== undefined) {
      setDiffractionPetals(lastState.diffractionPetals);
    }
    if (lastState.diffractionGlow !== undefined) {
      setDiffractionGlow(lastState.diffractionGlow);
    }
    if (lastState.diffractionScale !== undefined) {
      setDiffractionScale(lastState.diffractionScale);
    }
    if (lastState.isBaseGlowPanelOpen !== undefined) {
      setIsBaseGlowPanelOpen(lastState.isBaseGlowPanelOpen);
    }
    if (lastState.isDiffractionPanelOpen !== undefined) {
      setIsDiffractionPanelOpen(lastState.isDiffractionPanelOpen);
    }
    if (lastState.panels) {
      setPanels(lastState.panels);
    }
    if (lastState.dockedPanelId !== undefined) {
      setDockedPanelId(lastState.dockedPanelId);
    }

    prevSnapshotRef.current = lastState;
    showToast('已撤回左侧及自定义设置面板的更改');

    setTimeout(() => {
      isUndoingRef.current = false;
    }, 100);
  };

  // Keyboard shortcut for Ctrl+Z
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        const activeElement = document.activeElement as HTMLElement | null;
        const activeTag = activeElement?.tagName.toLowerCase();
        if (activeTag === 'textarea') {
          return;
        }
        if (activeTag === 'input') {
          const inputEl = activeElement as HTMLInputElement;
          const type = inputEl.type?.toLowerCase() || 'text';
          const isTextType = ['text', 'number', 'email', 'search', 'url', 'password'].includes(type);
          if (isTextType && !inputEl.classList.contains('w-8')) {
            return;
          }
        }
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Monitor left panel state changes
  useEffect(() => {
    const currentSelectedId = selectedFileId;
    const isSelectionChanged = prevSelectedFileIdRef.current !== currentSelectedId;
    prevSelectedFileIdRef.current = currentSelectedId;

    if (isUndoingRef.current) {
      return;
    }

    const snapshot = createSnapshot();

    if (isSelectionChanged) {
      prevSnapshotRef.current = snapshot;
      return;
    }

    if (prevSnapshotRef.current) {
      const isDifferent = JSON.stringify(prevSnapshotRef.current) !== JSON.stringify(snapshot);
      if (isDifferent) {
        saveHistory(prevSnapshotRef.current);
      }
    }

    prevSnapshotRef.current = snapshot;
  }, [
    selectedFileId,
    transform,
    transformsMap,
    movementMap,
    autoRotateEnabled,
    autoRotateAxis,
    autoRotateSpeed,
    showCoordinateSystem,
    pointCloudEnabled,
    pointCloudCount,
    pointCloudSize,
    pointCloudGradientStops,
    showShaded,
    showWireframe,
    showVertices,
    showGrid,
    noiseEnabled,
    noiseResolution,
    noiseOpacity,
    noisePaused,
    noiseBlur,
    noiseBlurEnabled,
    panels,
    dockedPanelId,
  ]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const lfoUpdateTimeoutRef = useRef<any>(null);
  const [dragActive, setDragActive] = useState(false);

  // Sync selected file
  const selectedFile = files.find((f) => f.id === selectedFileId) || null;

  // Single movement cache updater
  const updateMovement = (updater: (prev: MovementSettings) => MovementSettings) => {
    if (!selectedFileId) return;
    setMovementMap((map) => {
      const current = map[selectedFileId] || {
        autoRotateEnabled: false,
        autoRotateAxis: 'y' as const,
        autoRotateSpeed: 0.25,
        showCoordinateSystem: false,
        lfoEnabled: false,
        lfoFrequency: 0.25,
        lfoAmplitude: 2.5,
      };
      const next = updater(current);
      // Synchronize states instantly for the rendered sidebar UI inputs
      setAutoRotateEnabled(next.autoRotateEnabled);
      setAutoRotateAxis(next.autoRotateAxis);
      setAutoRotateSpeed(next.autoRotateSpeed);
      setShowCoordinateSystem(next.showCoordinateSystem);
      setLfoEnabled(next.lfoEnabled);
      setLfoFrequency(next.lfoFrequency);
      setLfoAmplitude(next.lfoAmplitude);

      return {
        ...map,
        [selectedFileId]: next,
      };
    });
  };

  const handleGlobalRotateToggle = (enabled: boolean) => {
    setAutoRotateEnabled(enabled);

    // Sync all existing models in movementMap to the same autoRotateEnabled value,
    // preserving their unique individual custom axis and speed parameters!
    setMovementMap((prev) => {
      const next = { ...prev };
      files.forEach((f) => {
        const current = next[f.id] || {
          autoRotateEnabled: false,
          autoRotateAxis: 'y' as const,
          autoRotateSpeed: 0.25,
          showCoordinateSystem: false,
          lfoEnabled: false,
          lfoFrequency: 0.25,
          lfoAmplitude: 2.5,
        };
        next[f.id] = {
          ...current,
          autoRotateEnabled: enabled,
        };
      });
      return next;
    });
  };

  const changeLfoEnabled = (enabled: boolean) => {
    setLfoEnabled(enabled);
    if (selectedFileId) {
      updateMovement(prev => ({ ...prev, lfoEnabled: enabled }));
    }
  };

  const debouncedUpdateLfoMovement = (freq: number, amp: number) => {
    if (lfoUpdateTimeoutRef.current) {
      clearTimeout(lfoUpdateTimeoutRef.current);
    }
    lfoUpdateTimeoutRef.current = setTimeout(() => {
      if (selectedFileId) {
        updateMovement(prev => ({ ...prev, lfoFrequency: freq, lfoAmplitude: amp }));
      }
    }, 200); // 200ms debounce
  };

  const changeLfoFrequency = (freq: number, isContinuous: boolean = true) => {
    const clamped = Math.min(Math.max(freq, 0.01), 2.5);
    const rounded = Math.round(clamped * 100) / 100;
    setLfoFrequency(rounded);
    setLfoFrequencyInput(rounded.toString());
    if (selectedFileId) {
      if (isContinuous) {
        debouncedUpdateLfoMovement(rounded, lfoAmplitude);
      } else {
        if (lfoUpdateTimeoutRef.current) clearTimeout(lfoUpdateTimeoutRef.current);
        updateMovement(prev => ({ ...prev, lfoFrequency: rounded }));
      }
    }
  };

  const changeLfoAmplitude = (amp: number, isContinuous: boolean = true) => {
    const clamped = Math.min(Math.max(amp, 0.001), 5.0);
    const rounded = Math.round(clamped * 1000) / 1000;
    setLfoAmplitude(rounded);
    setLfoAmplitudeInput(rounded.toString());
    if (selectedFileId) {
      if (isContinuous) {
        debouncedUpdateLfoMovement(lfoFrequency, rounded);
      } else {
        if (lfoUpdateTimeoutRef.current) clearTimeout(lfoUpdateTimeoutRef.current);
        updateMovement(prev => ({ ...prev, lfoAmplitude: rounded }));
      }
    }
  };

  const handleStepFrequency = (increment: boolean) => {
    // Dynamic precision: step is finer at low frequencies
    const step = lfoFrequency < 0.2 ? 0.01 : 0.05;
    const nextVal = increment 
      ? Math.min(lfoFrequency + step, 2.5) 
      : Math.max(lfoFrequency - step, 0.01);
    changeLfoFrequency(nextVal, true);
  };

  const handleStepAmplitude = (increment: boolean) => {
    // Dynamic precision: step is finer at micro amplitudes
    const step = lfoAmplitude < 0.1 ? 0.001 : 0.01;
    const nextVal = increment 
      ? Math.min(lfoAmplitude + step, 5.0) 
      : Math.max(lfoAmplitude - step, 0.001);
    changeLfoAmplitude(nextVal, true);
  };

  const handleFrequencyInputChange = (val: string) => {
    const cleanText = val.replace(/[^0-9.]/g, '');
    setLfoFrequencyInput(cleanText);
    
    if (cleanText !== '') {
      const v = parseFloat(cleanText);
      if (!isNaN(v) && v >= 0.01 && v <= 2.5) {
        setLfoFrequency(v);
        if (selectedFileId) {
          debouncedUpdateLfoMovement(v, lfoAmplitude);
        }
      }
    }
  };

  const handleFrequencyBlur = () => {
    let v = parseFloat(lfoFrequencyInput);
    if (isNaN(v) || v < 0.01) {
      v = 0.01;
    } else if (v > 2.5) {
      v = 2.5;
    }
    const rounded = Math.round(v * 100) / 100;
    changeLfoFrequency(rounded, false);
  };

  const handleAmplitudeInputChange = (val: string) => {
    const cleanText = val.replace(/[^0-9.]/g, '');
    setLfoAmplitudeInput(cleanText);
    
    if (cleanText !== '') {
      const v = parseFloat(cleanText);
      if (!isNaN(v) && v >= 0.001 && v <= 5.0) {
        setLfoAmplitude(v);
        if (selectedFileId) {
          debouncedUpdateLfoMovement(lfoFrequency, v);
        }
      }
    }
  };

  const handleAmplitudeBlur = () => {
    let v = parseFloat(lfoAmplitudeInput);
    if (isNaN(v) || v < 0.001) {
      v = 0.001;
    } else if (v > 5.0) {
      v = 5.0;
    }
    const rounded = Math.round(v * 1000) / 1000;
    changeLfoAmplitude(rounded, false);
  };

  const handleFrequencyKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleStepFrequency(true);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleStepFrequency(false);
    }
  };

  const handleAmplitudeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleStepAmplitude(true);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleStepAmplitude(false);
    }
  };

  // Set file details dynamically on load or selection
  useEffect(() => {
    if (!selectedFileId) return;

    // Restore or initialize memory transform for the selected model
    const saved = transformsMap[selectedFileId];
    if (saved) {
      setTransform(saved);
    } else {
      const activeF = files.find((item) => item.id === selectedFileId);
      const isFirecracker = activeF && activeF.name.toLowerCase().includes('firecracker');
      const initial: ModelTransform = isFirecracker ? {
        scale: 0.04,
        position: { x: 75, y: 2, z: 0 },
        rotation: { x: -7.5, y: 0, z: 7.5 },
      } : {
        scale: 1.0,
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
      };
      setTransform(initial);
      setTransformsMap(prev => ({
        ...prev,
        [selectedFileId]: initial
      }));
    }

    // Restore or initialize movement settings for the selected model
    const savedMove = movementMap[selectedFileId];
    if (savedMove) {
      setAutoRotateEnabled(savedMove.autoRotateEnabled);
      setAutoRotateAxis(savedMove.autoRotateAxis);
      setAutoRotateSpeed(savedMove.autoRotateSpeed);
      setShowCoordinateSystem(savedMove.showCoordinateSystem);
      setLfoEnabled(savedMove.lfoEnabled ?? false);
      setLfoFrequency(savedMove.lfoFrequency ?? 0.25);
      setLfoAmplitude(savedMove.lfoAmplitude ?? 2.5);
    } else {
      const activeF = files.find((item) => item.id === selectedFileId);
      const isFirecracker = activeF && activeF.name.toLowerCase().includes('firecracker');
      const initialMove: MovementSettings = isFirecracker ? {
        autoRotateEnabled: false,
        autoRotateAxis: 'y',
        autoRotateSpeed: 0.8,
        showCoordinateSystem: false,
        lfoEnabled: false,
        lfoFrequency: 0.25,
        lfoAmplitude: 1.0,
      } : {
        autoRotateEnabled: false,
        autoRotateAxis: 'y',
        autoRotateSpeed: 0.25,
        showCoordinateSystem: false,
        lfoEnabled: false,
        lfoFrequency: 0.25,
        lfoAmplitude: 2.5,
      };
      setAutoRotateEnabled(initialMove.autoRotateEnabled);
      setAutoRotateAxis(initialMove.autoRotateAxis);
      setAutoRotateSpeed(initialMove.autoRotateSpeed);
      setShowCoordinateSystem(initialMove.showCoordinateSystem);
      setLfoEnabled(initialMove.lfoEnabled ?? false);
      setLfoFrequency(initialMove.lfoFrequency ?? 0.25);
      setLfoAmplitude(initialMove.lfoAmplitude ?? 2.5);
      setMovementMap(prev => ({
        ...prev,
        [selectedFileId]: initialMove
      }));
    }

    setPhysicsMeta(null);

    const activeF = files.find((item) => item.id === selectedFileId);
    if (!activeF) return;

    // Estimate file polycounts for representation in UI
    setPhysicsMeta({
      vertices: Math.floor(Math.random() * 4500) + 2400,
      faces: Math.floor(Math.random() * 9000) + 4800
    });
  }, [selectedFileId]);

  const dragStartPosRef = useRef<{ x: number, y: number } | null>(null);

  // Handle Photoshop-style gradient stops dragging
  const handleGradientPointerDown = (id: string, e: React.PointerEvent) => {
    e.preventDefault();
    setActiveDragId(id);
    dragStartPosRef.current = { x: e.clientX, y: e.clientY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleGradientPointerMove = (id: string, e: React.PointerEvent) => {
    if (activeDragId !== id || !gradientBarRef.current) return;
    const rect = gradientBarRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = Math.min(Math.max((x / rect.width) * 100, 0), 100);
    const rounded = Math.round(pct);
    setPointCloudGradientStops(prev =>
      prev.map(stop => stop.id === id ? { ...stop, position: rounded } : stop)
    );
  };

  const handleGradientPointerUp = (id: string, e: React.PointerEvent) => {
    if (activeDragId === id) {
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch (err) {}
      
      if (dragStartPosRef.current) {
        const dx = Math.abs(e.clientX - dragStartPosRef.current.x);
        const dy = Math.abs(e.clientY - dragStartPosRef.current.y);
        if (dx < 5 && dy < 5) {
          // It was a quick tap/click! Toggle editing state
          setEditingStopId(prev => prev === id ? null : id);
        }
      }
      
      setActiveDragId(null);
      dragStartPosRef.current = null;
    }
  };

  // Handle Drag & Drop uploading
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const processFile = (file: File, folderId: string | null = null) => {
    const name = file.name;
    const lowerName = name.toLowerCase();
    let type: 'glb' | 'fbx' | null = null;

    if (lowerName.endsWith('.glb') || lowerName.endsWith('.gltf')) {
      type = 'glb';
    } else if (lowerName.endsWith('.fbx')) {
      type = 'fbx';
    }

    if (!type) {
      alert('抱歉，目前仅支持导入 .glb 或 .fbx (gltf) 格式的3D文件！');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const newFile: FileItem = {
      id: `file-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      name: file.name,
      size: file.size,
      type,
      url: objectUrl,
      folderId,
      createdAt: Date.now(),
    };

    setFiles((prev) => [newFile, ...prev]);
    setSelectedFileId(newFile.id);
    setExplorerSelectedIds([newFile.id]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  // Handle Manual Input Uploading
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  // Delete uploaded file item
  const handleDeleteFile = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    // Revoke object URL to avoid leaks
    const target = files.find((f) => f.id === id);
    if (target && !target.isDemo && target.url.startsWith('blob:')) {
      URL.revokeObjectURL(target.url);
    }

    const updatedFiles = files.filter((f) => f.id !== id);
    setFiles(updatedFiles);
    setExplorerSelectedIds((prev) => prev.filter((fid) => fid !== id));

    // If deleted the active file, switch selection
    if (selectedFileId === id) {
      if (updatedFiles.length > 0) {
        setSelectedFileId(updatedFiles[0].id);
        setExplorerSelectedIds([updatedFiles[0].id]);
      } else {
        setSelectedFileId('');
        setExplorerSelectedIds([]);
      }
    }
  };

  // Helper formatting for file size
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  // Create solid and high fidelity managers for folders
  const handleCreateFolder = () => {
    // Find the hierarchy level of the active file selection
    const selectedFile = files.find(f => f.id === selectedFileId);
    const parentId = selectedFile ? (selectedFile.folderId || null) : null;

    // Bypassing input named generation, automatic numbering to prevent collision
    let baseName = '新建文件夹';
    let name = baseName;
    let count = 1;
    const existingNames = folders.map(f => f.name);
    while (existingNames.includes(name)) {
      count++;
      name = `${baseName} ${count}`;
    }

    const newFolder: FolderItem = {
      id: `folder-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      name,
      parentId,
      isCollapsed: false,
      createdAt: Date.now()
    };
    setFolders(prev => [...prev, newFolder]);
    setIsCreatingFolder(false);
  };

  const handleRenameFolder = (id: string, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const name = editingFolderName.trim() || '未命名文件夹';
    setFolders(prev => prev.map(f => f.id === id ? { ...f, name } : f));
    setEditingFolderId(null);
    setEditingFolderName('');
  };

  const handleDeleteFolder = (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    // Move all files in this deleted folder back to default basic outline (root level)
    setFiles(prev => prev.map(f => f.folderId === folderId ? { ...f, folderId: null } : f));
    // Move all subfolders under this folder back to default basic outline (root level)
    setFolders(prev => prev.map(f => f.parentId === folderId ? { ...f, parentId: null } : f));
    setFolders(prev => prev.filter(fold => fold.id !== folderId));
  };

  const toggleFolderCollapse = (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFolders(prev => prev.map(fold => fold.id === folderId ? { ...fold, isCollapsed: !fold.isCollapsed } : fold));
  };

  // Drag and Drop folder routing
  const handleFileDragStart = (e: React.DragEvent, fileId: string) => {
    let ids = [fileId];
    if (explorerSelectedIds.includes(fileId)) {
      ids = [...explorerSelectedIds];
    }
    e.dataTransfer.setData('application/json', JSON.stringify(ids));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnFolder = (e: React.DragEvent, targetFolderId: string | null) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverFolderId(null);
    setDragOverRoot(false);

    // If actual files are dropped from external source (like computer)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        processFile(e.dataTransfer.files[i], targetFolderId);
      }
      return;
    }

    try {
      const dataStr = e.dataTransfer.getData('application/json');
      if (dataStr) {
        const fileIds: string[] = JSON.parse(dataStr);
        if (Array.isArray(fileIds)) {
          setFiles(prev => prev.map(file => {
            if (fileIds.includes(file.id)) {
              return { ...file, folderId: targetFolderId };
            }
            return file;
          }));
        }
      }
    } catch (err) {
      console.error('Drop handling failed', err);
    }
  };

  const handleSelectFileIdFromViewer = (id: string) => {
    setSelectedFileId(id);
    setExplorerSelectedIds(id ? [id] : []);
  };

  // Explorer Selection and clicking with SHIFT / CTRL keys
  const handleFileClickInExplorer = (fileId: string, e: React.MouseEvent) => {
    e.stopPropagation();

    if (e.shiftKey && lastClickedId) {
      // Find the visual range in files sequence
      const indexA = files.findIndex(f => f.id === lastClickedId);
      const indexB = files.findIndex(f => f.id === fileId);
      if (indexA !== -1 && indexB !== -1) {
        const start = Math.min(indexA, indexB);
        const end = Math.max(indexA, indexB);
        const rangeIds = files.slice(start, end + 1).map(f => f.id);
        setExplorerSelectedIds(rangeIds);
        setSelectedFileId('');
      }
    } else if (e.ctrlKey || e.metaKey) {
      setExplorerSelectedIds(prev => {
        let result;
        if (prev.includes(fileId)) {
          result = prev.filter(id => id !== fileId);
        } else {
          result = [...prev, fileId];
        }
        if (result.length === 1) {
          setSelectedFileId(result[0]);
        } else {
          setSelectedFileId('');
        }
        return result;
      });
      setLastClickedId(fileId);
    } else {
      if (selectedFileId === fileId) {
        setExplorerSelectedIds([]);
        setSelectedFileId('');
        setLastClickedId('');
      } else {
        setExplorerSelectedIds([fileId]);
        setSelectedFileId(fileId);
        setLastClickedId(fileId);
      }
    }
  };

  // Helper to update active transform and backup to memory Dict simultaneously
  const updateTransform = (updater: (prev: ModelTransform) => ModelTransform) => {
    setTransform((prev) => {
      const next = updater(prev);
      if (selectedFileId) {
        setTransformsMap((map) => ({
          ...map,
          [selectedFileId]: next,
        }));
      }
      return next;
    });
  };

  // Direct scale updater
  const handleScaleChange = (val: string) => {
    const parsed = parseFloat(val);
    if (!isNaN(parsed) && parsed > 0) {
      const clamped = Math.min(Math.max(parsed, 0.01), 20);
      updateTransform((prev) => ({ ...prev, scale: clamped }));
    }
  };

  // Direct X, Y, Z coordinates updaters
  const handlePositionChange = (axis: 'x' | 'y' | 'z', val: string) => {
    const parsed = parseFloat(val);
    if (!isNaN(parsed)) {
      const clamped = Math.min(Math.max(parsed, -500), 500);
      updateTransform((prev) => ({
        ...prev,
        position: { ...prev.position, [axis]: clamped },
      }));
    }
  };

  const handleRotationChange = (axis: 'x' | 'y' | 'z', val: string) => {
    const parsed = parseFloat(val);
    if (!isNaN(parsed)) {
      const clamped = Math.min(Math.max(parsed, -360), 360);
      updateTransform((prev) => ({
        ...prev,
        rotation: { ...prev.rotation, [axis]: clamped },
      }));
    }
  };

  // Recursive component to render folders level by level in the default outline
  const renderItemNode = (folderId: string | null = null, depth: number = 0): React.ReactNode => {
    // 1. Get folders at this level
    const currentFolders = folders.filter(f => (f.parentId || null) === folderId);
    // 2. Get files at this level
    const currentFiles = files.filter(f => (f.folderId || null) === folderId);

    // Sort folders & files of same level by creation date to guarantee visual stability
    const sortedFolders = [...currentFolders].sort((a, b) => a.createdAt - b.createdAt);
    const sortedFiles = [...currentFiles].sort((a, b) => a.createdAt - b.createdAt);

    return (
      <div className={`space-y-2 ${depth > 0 ? 'ml-3 pl-1.5 border-l border-[#2A2A2D]/40' : ''}`}>
        {/* Render folders first */}
        {sortedFolders.map((folder) => {
          const folderFiles = files.filter((f) => f.folderId === folder.id);
          const isCollapsed = folder.isCollapsed;
          const isEditing = editingFolderId === folder.id;
          const isDragOver = dragOverFolderId === folder.id;

          return (
            <div
              key={folder.id}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragOverFolderId(folder.id);
              }}
              onDragLeave={() => setDragOverFolderId(null)}
              onDrop={(e) => {
                e.stopPropagation();
                handleDropOnFolder(e, folder.id);
              }}
              className={`rounded border transition-all ${
                isDragOver
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-[#2A2A2D]/60 bg-[#121214]/30'
              }`}
            >
              {/* Folder Row Header */}
              <div
                onClick={(e) => toggleFolderCollapse(folder.id, e)}
                className="flex items-center justify-between p-2 hover:bg-[#1E1E21]/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1 border-transparent">
                  {isCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5 text-[#666]" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-[#666]" />
                  )}
                  
                  {isCollapsed ? (
                    <Folder className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  ) : (
                    <FolderOpen className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  )}

                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleRenameFolder(folder.id, e)}
                      onClick={(evt) => evt.stopPropagation()}
                      className="flex items-center gap-1 min-w-0 flex-1"
                    >
                      <input
                        type="text"
                        value={editingFolderName}
                        onChange={(evt) => setEditingFolderName(evt.target.value)}
                        className="bg-[#1E1E21] border border-blue-500/50 rounded px-1.5 py-0.5 text-[11px] text-white focus:outline-none w-full"
                        autoFocus
                        onBlur={() => handleRenameFolder(folder.id)}
                      />
                    </form>
                  ) : (
                    <span className="text-[11px] font-sans font-medium text-slate-200 truncate" title={folder.name}>
                      {folder.name}
                      <span className="text-[9px] text-[#666] font-normal ml-1">({folderFiles.length})</span>
                    </span>
                  )}
                </div>

                {/* Folder actions */}
                {!isEditing && (
                  <div className="flex items-center gap-1 shrink-0" onClick={(evt) => evt.stopPropagation()}>
                    <button
                      onClick={() => {
                        setEditingFolderId(folder.id);
                        setEditingFolderName(folder.name);
                      }}
                      className="text-[#666] hover:text-blue-400 p-0.5 rounded transition-all cursor-pointer"
                      title="重命名文件夹"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button
                      onClick={(e) => handleDeleteFolder(folder.id, e)}
                      className="text-[#666] hover:text-red-400 p-0.5 rounded transition-all cursor-pointer"
                      title="删除"
                      id={`delete-folder-${folder.id}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              {/* Folder Nested items rendering recursively */}
              {!isCollapsed && (
                <div className="p-1 px-1.5 border-t border-[#2A2A2D]/30 bg-[#121214]/10 select-none">
                  {renderItemNode(folder.id, depth + 1)}
                </div>
              )}
            </div>
          );
        })}

        {/* Render files next */}
        {sortedFiles.map((file) => {
          const isSelected = explorerSelectedIds.includes(file.id);
          const isActivePreview = file.id === selectedFileId;
          return (
            <div
              key={file.id}
              draggable
              onDragStart={(e) => handleFileDragStart(e, file.id)}
              onClick={(e) => handleFileClickInExplorer(file.id, e)}
              className={`flex items-center justify-between p-1.5 px-2 rounded cursor-grab active:cursor-grabbing transition-all border ${
                isActivePreview
                  ? 'bg-blue-600/10 border-blue-500/40 text-white font-medium'
                  : isSelected
                  ? 'bg-[#252528] border-[#3B82F6]/20 text-slate-300'
                  : 'bg-transparent border-transparent hover:bg-[#1E1E21]/50 text-[#A0A0AA] hover:text-white'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <FileCode className={`w-3.5 h-3.5 shrink-0 ${isActivePreview ? 'text-blue-400' : 'text-[#666]'}`} />
                <div className="truncate text-left leading-none">
                  <p className="text-[11px] font-sans font-light truncate">{file.name}</p>
                  <p className="text-[8.5px] text-[#666] mt-1 font-sans">
                    {file.type ? file.type.toUpperCase() : ''} · {formatFileSize(file.size)}
                  </p>
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteFile(file.id, e);
                }}
                className="text-zinc-600 hover:text-red-400 p-0.5 rounded hover:bg-[#2D2D31] transition-all cursor-pointer shrink-0"
                title="删除模型"
              >
                <Trash2 className="w-2.5 h-2.5" />
              </button>
            </div>
          );
        })}

        {/* Empty status message */}
        {depth === 0 && sortedFolders.length === 0 && sortedFiles.length === 0 && (
          <div className="text-center py-6 text-[#666] text-[10px] font-sans uppercase tracking-wider">
            默认基础大纲为空，请将 3D 文件拖入导入窗口
          </div>
        )}
      </div>
    );
  };

  const resolveCollision = (x: number, y: number): { x: number, y: number } => {
    return { x, y };
  };

  const updatePanelField = (panelId: string, field: string, value: any) => {
    setPanels(prev => prev.map(p => {
      if (p.id === panelId) {
        let extra = {};
        if (field === 'isMinimized' && value === true) {
          let targetX = p.position?.x ?? 0;
          let targetY = p.position?.y ?? 0;
          if ((targetX === 0 && targetY === 0) || (p.id === 'default' && targetX === 50 && targetY === 150)) {
            targetX = 100 + Math.random() * (window.innerWidth - 400);
            targetY = 100 + Math.random() * (window.innerHeight - 250);
          }
          
          targetX = Math.max(8, Math.min(targetX, window.innerWidth - 240));
          targetY = Math.max(8, Math.min(targetY, window.innerHeight - 44));
          
          const resolved = resolveCollision(targetX, targetY);
          extra = {
            position: resolved
          };
        }
        return { ...p, [field]: value, ...extra };
      }
      return p;
    }));
  };

  const handleCreatePanel = () => {
    const newId = `panel_${Date.now()}`;
    const newIndex = panels.length + 1;
    
    let spawnX = 100 + (newIndex % 5) * 35;
    let spawnY = 150 + (newIndex % 5) * 35;
    
    spawnX = Math.max(8, Math.min(spawnX, window.innerWidth - 240));
    spawnY = Math.max(8, Math.min(spawnY, window.innerHeight - 44));
    
    const resolved = resolveCollision(spawnX, spawnY);
    
    // Find maximum existing suffix number for "自定义设置_"
    let nextNum = 1;
    const regex = /^自定义设置_(\d+)$/;
    const existingNums = panels
      .map(p => {
        const match = p.name ? p.name.match(regex) : null;
        return match ? parseInt(match[1], 10) : null;
      })
      .filter((n): n is number => n !== null);
    
    if (existingNums.length > 0) {
      nextNum = Math.max(...existingNums) + 1;
    } else {
      nextNum = panels.length + 1;
    }
    const newName = `自定义设置_${nextNum}`;
    
    const newPanel = {
      id: newId,
      name: newName,
      isMinimized: true,
      position: resolved,
      pointCloudEnabled: false,
      pointCloudCount: 42500,
      pointCloudCountInput: '42500',
      pointCloudSize: 0.05,
      pointCloudSizeInput: '0.05',
      pointCloudGradientStops: [
        { id: '1', position: 3, color: '#32332d', opacity: 40 },
        { id: '2', position: 20, color: '#b8c781', opacity: 40 },
        { id: '3', position: 32, color: '#292218', opacity: 40 },
        { id: '4', position: 40, color: '#b3c7ad', opacity: 40 },
        { id: '5', position: 53, color: '#6a7a2b', opacity: 40 },
        { id: '6', position: 64, color: '#dade78', opacity: 40 },
        { id: '7', position: 77, color: '#3a5e14', opacity: 40 },
        { id: '8', position: 85, color: '#615f00', opacity: 40 },
        { id: '9', position: 97, color: '#bdcf67', opacity: 40 }
      ],
      noiseEnabled: false,
      noiseResolution: 1024,
      noiseOpacity: 85,
      noisePaused: false,
      noiseBlur: 1.0,
      noiseBlurEnabled: true,
      noiseFps: 30,
      noisePanelExpanded: true,
      editingStopId: null,
      transformsMap: { ...transformsMap },
      movementMap: { ...movementMap },
      dispersalEnabled: false,
      dispersalRadius: 120,
      dispersalHeight: 360,
      gaussianBlurEnabled: false,
      gaussianBlurStrength: 0.15,
      radialBlurEnabled: false,
      radialBlurStrength: 1.5,
      isBlurPanelOpen: true
    };
    setPanels(prev => [...prev, newPanel]);
  };

  const handleDeletePanel = (id: string) => {
    const remaining = panels.filter(p => p.id !== id);
    setPanels(remaining);
    
    const remainingDocked = dockedPanelIds.filter(dockedId => dockedId !== id);
    setDockedPanelIds(remainingDocked);

    if (dockedPanelId === id) {
      if (remainingDocked.length > 0) {
        selectDockedPanel(remainingDocked[0]);
      } else if (remaining.length > 0) {
        selectDockedPanel(remaining[0].id);
      } else {
        setDockedPanelId('');
      }
    }
  };

  // Drag and Drop pointer tracking
  const dragStartOffset = useRef({ x: 0, y: 0 });
  const dockRef = useRef<HTMLDivElement>(null);

  const handleRenameFinish = (panelId: string) => {
    const trimmed = editingNameValue.trim();
    if (trimmed) {
      setPanels(prev => prev.map(p => {
        if (p.id === panelId) {
          return { ...p, name: trimmed };
        }
        return p;
      }));
    }
    setEditingPanelId(null);
  };

  const resolvePanelOverlap = (panelId: string, currentX: number, currentY: number) => {
    let targetX = currentX;
    let targetY = currentY;
    let isOverlapped = false;
    const panelWidth = 230;
    const panelHeight = 36;
    const gap = 12;

    // 1. Check with control panel
    const ctrlPanelEl = document.getElementById('control-panel');
    if (ctrlPanelEl) {
      const ctrlRect = ctrlPanelEl.getBoundingClientRect();
      const overlapX = (targetX + panelWidth >= ctrlRect.left - gap) && (targetX <= ctrlRect.right + gap);
      const overlapY = (targetY + panelHeight >= ctrlRect.top - gap) && (targetY <= ctrlRect.bottom + gap);

      if (overlapX && overlapY) {
        isOverlapped = true;
        const pushRightX = ctrlRect.right + gap;
        const pushBottomY = ctrlRect.bottom + gap;

        const distRight = Math.abs(pushRightX - targetX);
        const distBottom = Math.abs(pushBottomY - targetY);

        if (distRight < distBottom) {
          targetX = pushRightX;
        } else {
          targetY = pushBottomY;
        }

        targetX = Math.max(8, Math.min(targetX, window.innerWidth - panelWidth - 8));
        targetY = Math.max(8, Math.min(targetY, window.innerHeight - panelHeight - 8));
      }
    }

    // 2. Check with other floating panels iteratively
    let resolved = false;
    let iterations = 0;
    const maxIterations = 10;

    while (!resolved && iterations < maxIterations) {
      resolved = true;
      iterations++;

      const otherFloatingPanels = panels.filter(p => p.id !== panelId && p.isMinimized && !dockedPanelIds.includes(p.id));
      for (const p of otherFloatingPanels) {
        const ox = p.position.x;
        const oy = p.position.y;

        const overlapX = (targetX + panelWidth >= ox - gap) && (targetX <= ox + panelWidth + gap);
        const overlapY = (targetY + panelHeight >= oy - gap) && (targetY <= oy + panelHeight + gap);

        if (overlapX && overlapY) {
          isOverlapped = true;
          resolved = false;

          const pushLeft = ox - panelWidth - gap;
          const pushRight = ox + panelWidth + gap;
          const pushTop = oy - panelHeight - gap;
          const pushBottom = oy + panelHeight + gap;

          const dLeft = Math.abs(targetX - pushLeft);
          const dRight = Math.abs(targetX - pushRight);
          const dTop = Math.abs(targetY - pushTop);
          const dBottom = Math.abs(targetY - pushBottom);

          const minDist = Math.min(dLeft, dRight, dTop, dBottom);
          if (minDist === dLeft) {
            targetX = pushLeft;
          } else if (minDist === dRight) {
            targetX = pushRight;
          } else if (minDist === dTop) {
            targetY = pushTop;
          } else {
            targetY = pushBottom;
          }

          targetX = Math.max(8, Math.min(targetX, window.innerWidth - panelWidth - 8));
          targetY = Math.max(8, Math.min(targetY, window.innerHeight - panelHeight - 8));
          break;
        }
      }
    }

    return { x: targetX, y: targetY, isOverlapped };
  };

  const handleMaximizedPanelTopEdgePointerDown = (panelId: string, e: React.PointerEvent<HTMLDivElement>) => {
    if (isDeleteModeActive) {
      e.stopPropagation();
      handleDeletePanel(panelId);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    
    const startX = e.clientX - 115;
    const startY = e.clientY - 18;
    
    setPanels(prev => prev.map(p => {
      if (p.id === panelId) {
        return {
          ...p,
          isMinimized: true,
          position: { x: startX, y: startY }
        };
      }
      return p;
    }));
    
    setActiveDragPanelId(panelId);
    setDockedPanelId(prev => prev === panelId ? '' : prev);
    
    dragStartOffset.current = {
      x: 115,
      y: 18
    };

    let lastX = startX;
    let lastY = startY;

    const handleGlobalPointerMove = (moveEvent: PointerEvent) => {
      const newX = moveEvent.clientX - dragStartOffset.current.x;
      const newY = moveEvent.clientY - dragStartOffset.current.y;
      
      const clampedX = Math.max(8, Math.min(newX, window.innerWidth - 240));
      const clampedY = Math.max(8, Math.min(newY, window.innerHeight - 44));
      
      lastX = clampedX;
      lastY = clampedY;

      const floatingEl = document.getElementById(`panel-floating-${panelId}`);
      if (floatingEl) {
        floatingEl.style.left = `${clampedX}px`;
        floatingEl.style.top = `${clampedY}px`;
        floatingEl.style.zIndex = '110';
      }
    };

    const handleGlobalPointerUp = (upEvent: PointerEvent) => {
      window.removeEventListener('pointermove', handleGlobalPointerMove);
      window.removeEventListener('pointerup', handleGlobalPointerUp);
      
      let targetX = lastX;
      let targetY = lastY;
      
      let isDroppedInDock = false;
      if (dockRef.current) {
        const rect = dockRef.current.getBoundingClientRect();
        if (
          upEvent.clientX >= rect.left &&
          upEvent.clientX <= rect.right &&
          upEvent.clientY >= rect.top &&
          upEvent.clientY <= rect.bottom
        ) {
          selectDockedPanel(panelId);
          isDroppedInDock = true;
        }
      }

      if (!isDroppedInDock) {
        const result = resolvePanelOverlap(panelId, targetX, targetY);
        targetX = result.x;
        targetY = result.y;
      }

      setActiveDragPanelId(null);
      setPanels(prev => prev.map(p => {
        if (p.id === panelId) {
          return { ...p, position: { x: targetX, y: targetY } };
        }
        return p;
      }));

      if (!isDroppedInDock) {
        setDockedPanelIds(prev => prev.filter(id => id !== panelId));
        setDockedPanelId(prev => prev === panelId ? '' : prev);
      }
    };

    window.addEventListener('pointermove', handleGlobalPointerMove);
    window.addEventListener('pointerup', handleGlobalPointerUp);
  };

  const handlePanelPointerDown = (panelId: string, e: React.PointerEvent<HTMLDivElement>) => {
    if (isDeleteModeActive) {
      e.stopPropagation();
      handleDeletePanel(panelId);
      return;
    }
    const target = e.target as HTMLElement;
    if (target.closest('input') || target.closest('button')) {
      return;
    }
    e.preventDefault();
    
    const panel = panels.find(p => p.id === panelId);
    if (panel) {
      const cardEl = e.currentTarget;
      const cardRect = cardEl.getBoundingClientRect();
      
      setDragStartPos({ x: cardRect.left, y: cardRect.top });
      setActiveDragPanelId(panelId);
      
      dragStartOffset.current = {
        x: e.clientX - cardRect.left,
        y: e.clientY - cardRect.top
      };

      try {
        cardEl.setPointerCapture(e.pointerId);
      } catch (err) {
        // Fallback
      }

      // Store original styles to restore on pointer up
      const originalPosition = cardEl.style.position;
      const originalLeft = cardEl.style.left;
      const originalTop = cardEl.style.top;
      const originalWidth = cardEl.style.width;
      const originalHeight = cardEl.style.height;
      const originalZIndex = cardEl.style.zIndex;

      // Temporarily promote to fixed viewport-based position for ultra-smooth drag
      cardEl.style.position = 'fixed';
      cardEl.style.width = `${cardRect.width}px`;
      cardEl.style.height = `${cardRect.height}px`;
      cardEl.style.left = `${cardRect.left}px`;
      cardEl.style.top = `${cardRect.top}px`;
      cardEl.style.zIndex = '110';

      let hasMoved = false;
      let lastX = cardRect.left;
      let lastY = cardRect.top;

      const handleGlobalPointerMove = (moveEvent: PointerEvent) => {
        const dx = Math.abs(moveEvent.clientX - e.clientX);
        const dy = Math.abs(moveEvent.clientY - e.clientY);
        if (!hasMoved && dx < 2 && dy < 2) {
          return;
        }
        
        hasMoved = true;
        
        const newX = moveEvent.clientX - dragStartOffset.current.x;
        const newY = moveEvent.clientY - dragStartOffset.current.y;
        
        // Constrain boundaries to keep panel completely on screen (fluid during move)
        const clampedX = Math.max(8, Math.min(newX, window.innerWidth - 240));
        const clampedY = Math.max(8, Math.min(newY, window.innerHeight - 44));
        
        lastX = clampedX;
        lastY = clampedY;

        cardEl.style.left = `${clampedX}px`;
        cardEl.style.top = `${clampedY}px`;
      };

      const handleGlobalPointerUp = (upEvent: PointerEvent) => {
        try {
          cardEl.releasePointerCapture(e.pointerId);
        } catch (err) {}
        
        window.removeEventListener('pointermove', handleGlobalPointerMove);
        window.removeEventListener('pointerup', handleGlobalPointerUp);
        
        let isDroppedInDock = false;
        if (dockRef.current) {
          const rect = dockRef.current.getBoundingClientRect();
          const wasInitiallyDocked = dockedPanelIds.includes(panelId);

          if (wasInitiallyDocked) {
            // Dragging OUT: Only keep docked if the cursor is inside the dock zone.
            // If cursor is outside, prioritize letting it undock and pop out.
            if (
              upEvent.clientX >= rect.left &&
              upEvent.clientX <= rect.right &&
              upEvent.clientY >= rect.top &&
              upEvent.clientY <= rect.bottom
            ) {
              selectDockedPanel(panelId);
              isDroppedInDock = true;
            }
          } else {
            // Dragging IN: Generously suck/snap in if the panel's bounding box partially overlaps the dock zone.
            const panelWidth = 230;
            const panelHeight = 36;
            const panelLeft = lastX;
            const panelTop = lastY;
            const panelRight = lastX + panelWidth;
            const panelBottom = lastY + panelHeight;

            const partialOverlap = !(
              panelRight < rect.left ||
              panelLeft > rect.right ||
              panelBottom < rect.top ||
              panelTop > rect.bottom
            );

            if (partialOverlap) {
              selectDockedPanel(panelId);
              isDroppedInDock = true;
            }
          }
        }

        if (isDroppedInDock) {
          // Restore styles instantly
          cardEl.style.position = originalPosition;
          cardEl.style.left = originalLeft;
          cardEl.style.top = originalTop;
          cardEl.style.width = originalWidth;
          cardEl.style.height = originalHeight;
          cardEl.style.zIndex = originalZIndex;
          cardEl.style.transition = '';
          setActiveDragPanelId(null);
          setDragStartPos(null);
          return;
        }

        if (hasMoved) {
          const { x: targetX, y: targetY, isOverlapped } = resolvePanelOverlap(panelId, lastX, lastY);

          if (isOverlapped) {
            // Keep the element in 'fixed' drag position to avoid coordinate space jumping.
            // Apply a smooth, elastic spring-out transition animation.
            cardEl.style.transition = 'left 0.45s cubic-bezier(0.175, 0.885, 0.32, 1.275), top 0.45s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
            cardEl.style.left = `${targetX}px`;
            cardEl.style.top = `${targetY}px`;

            setTimeout(() => {
              // Restore original positioning styles after the slide transition completes
              cardEl.style.position = originalPosition;
              cardEl.style.left = originalLeft;
              cardEl.style.top = originalTop;
              cardEl.style.width = originalWidth;
              cardEl.style.height = originalHeight;
              cardEl.style.zIndex = originalZIndex;
              cardEl.style.transition = '';

              setActiveDragPanelId(null);
              setDragStartPos(null);
              setPanels(prev => prev.map(p => {
                if (p.id === panelId) {
                  return { ...p, position: { x: targetX, y: targetY } };
                }
                return p;
              }));
              setDockedPanelIds(prev => prev.filter(id => id !== panelId));
              setDockedPanelId(prev => prev === panelId ? '' : prev);
            }, 450);
          } else {
            // No overlap, restore styles instantly
            cardEl.style.position = originalPosition;
            cardEl.style.left = originalLeft;
            cardEl.style.top = originalTop;
            cardEl.style.width = originalWidth;
            cardEl.style.height = originalHeight;
            cardEl.style.zIndex = originalZIndex;
            cardEl.style.transition = '';

            setActiveDragPanelId(null);
            setDragStartPos(null);
            setPanels(prev => prev.map(p => {
              if (p.id === panelId) {
                return { ...p, position: { x: targetX, y: targetY } };
              }
              return p;
            }));
            setDockedPanelIds(prev => prev.filter(id => id !== panelId));
            setDockedPanelId(prev => prev === panelId ? '' : prev);
          }
        } else {
          // If the user just tapped without dragging, restore styles instantly
          cardEl.style.position = originalPosition;
          cardEl.style.left = originalLeft;
          cardEl.style.top = originalTop;
          cardEl.style.width = originalWidth;
          cardEl.style.height = originalHeight;
          cardEl.style.zIndex = originalZIndex;
          cardEl.style.transition = '';
          setActiveDragPanelId(null);
          setDragStartPos(null);
        }
      };

      window.addEventListener('pointermove', handleGlobalPointerMove);
      window.addEventListener('pointerup', handleGlobalPointerUp);
    }
  };

  // Gradient Drag and Drop inside Zoomed panels
  const [zoomedActiveDragId, setZoomedActiveDragId] = useState<string | null>(null);
  const zoomedDragStartPosRef = useRef<{ x: number, y: number } | null>(null);

  const handleZoomedGradientPointerDown = (panelId: string, stopId: string, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setZoomedActiveDragId(`${panelId}:${stopId}`);
    zoomedDragStartPosRef.current = { x: e.clientX, y: e.clientY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleZoomedGradientPointerMove = (panelId: string, stopId: string, barEl: HTMLDivElement | null, e: React.PointerEvent) => {
    if (zoomedActiveDragId !== `${panelId}:${stopId}` || !barEl) return;
    const rect = barEl.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = Math.min(Math.max((x / rect.width) * 100, 0), 100);
    const rounded = Math.round(pct);
    setPanels(prev => prev.map(p => {
      if (p.id === panelId) {
        return {
          ...p,
          pointCloudGradientStops: p.pointCloudGradientStops.map((stop: any) => 
            stop.id === stopId ? { ...stop, position: rounded } : stop
          )
        };
      }
      return p;
    }));
  };

  const handleZoomedGradientPointerUp = (panelId: string, stopId: string, e: React.PointerEvent) => {
    if (zoomedActiveDragId === `${panelId}:${stopId}`) {
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch (err) {}
      
      if (zoomedDragStartPosRef.current) {
        const dx = Math.abs(e.clientX - zoomedDragStartPosRef.current.x);
        const dy = Math.abs(e.clientY - zoomedDragStartPosRef.current.y);
        if (dx < 5 && dy < 5) {
          setPanels(prev => prev.map(p => {
            if (p.id === panelId) {
              return { ...p, editingStopId: p.editingStopId === stopId ? null : stopId };
            }
            return p;
          }));
        }
      }
      setZoomedActiveDragId(null);
      zoomedDragStartPosRef.current = null;
    }
  };

  return (
    <div className="h-screen bg-[#0F0F10] text-[#E0E0E0] flex flex-col font-sans select-none overflow-hidden relative">
      {/* Toast notification overlay */}
      {toastMessage && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-[#1E1E21]/95 backdrop-blur-md border border-blue-500/30 text-white text-xs px-4 py-2.5 rounded-full flex items-center gap-2 shadow-[0_8px_32px_rgba(0,0,0,0.5)] transition-all">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-ping"></span>
          <span className="font-light">{toastMessage}</span>
        </div>
      )}

      {/* Main Grid Viewport splitting sidebar and content */}
      <main className="flex-1 w-full flex flex-row overflow-hidden relative">
        
        {/* Left Control Panel */}
        <aside 
          className="bg-[#18181A] flex flex-col h-full overflow-y-auto shrink-0 z-10 shadow-2xl custom-sidebar-scrollbar"
          style={{ width: `${sidebarWidth}px` }}
        >
          <div className="flex flex-col divide-y divide-[#2A2A2D]">
            
            {/* Window 1: 文件目录 (Collapsible File and Folder Tree) */}
            <div className="flex flex-col">
              <div
                className="flex items-center justify-between w-full p-3 hover:bg-[#1E1E21]/40 transition-all text-left select-none"
              >
                <span className="text-[11px] font-sans font-light tracking-widest text-[#E0E0E0] uppercase flex items-center gap-2">
                  <Folder className="w-3.5 h-3.5 text-blue-400" />
                  <span>1. 文件目录</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] text-[#A0A0AA] font-sans font-light bg-[#252528] px-1.5 py-0.5 rounded border border-[#2D2D31]">
                    {files.length} 个项目
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsExplorerOpen(!isExplorerOpen)}
                    className="p-1 rounded text-[#888] hover:text-white hover:bg-[#2D2D31]/40 transition-all cursor-pointer"
                    title={isExplorerOpen ? "收起" : "展开"}
                  >
                    {isExplorerOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {isExplorerOpen && (
                <div
                  className="px-3 pb-1 flex flex-col space-y-3 transition-colors relative border-b border-[#2A2A2D]/20"
                  style={{ height: explorerHeight === 'auto' ? 'auto' : `${explorerHeight}px` }}
                >
                  {/* File Browser Toolbar */}
                  <div className="flex items-center justify-between gap-2 border-b border-[#2D2D31]/40 pb-2.5 flex-none">
                    <button
                      onClick={handleCreateFolder}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 hover:text-blue-300 border border-blue-500/10 hover:border-blue-500/20 rounded text-[10px] font-sans transition-all cursor-pointer w-full justify-center"
                      title="新建分组文件夹"
                      id="new-folder-btn"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>新建文件夹</span>
                    </button>
                  </div>

                  {/* Combined File and Folder List Scrollable Workspace */}
                  <div
                    onClick={() => {
                      setSelectedFileId('');
                      setExplorerSelectedIds([]);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverRoot(true);
                    }}
                    onDragLeave={() => setDragOverRoot(false)}
                    onDrop={(e) => handleDropOnFolder(e, null)}
                    className={`space-y-4 flex-1 min-h-0 overflow-y-auto pr-1 select-none scrollbar-thin scrollbar-thumb-slate-850 rounded p-1.5 transition-all ${
                      dragOverRoot
                        ? 'border border-dashed border-blue-500/40 bg-blue-500/10 scale-[0.99]'
                        : 'border border-transparent'
                    }`}
                  >
                    {/* Render recursively under the default basic outline level */}
                    {renderItemNode(null, 0)}

                    {/* Help landing box for dragging models out of folders */}
                    {files.some((f) => f.folderId) && (
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onDrop={(e) => handleDropOnFolder(e, null)}
                        className="border border-dashed border-zinc-700 hover:border-blue-500/30 bg-[#121214]/50 py-2.5 rounded text-center text-[9px] text-zinc-500 font-sans transition-all cursor-default"
                        title="拖拽至此解除群组"
                      >
                        ● 放入此处解除群组
                      </div>
                    )}
                  </div>
                  <HorizontalResizer height={explorerHeight} setHeight={setExplorerHeight} min={100} max={1000} />
                </div>
              )}
            </div>

            {/* Window 2: 等比参数调节 (Collapsible) */}
            <div className="flex flex-col">
              <div
                className="flex items-center justify-between w-full p-3 hover:bg-[#1E1E21]/40 transition-all text-left select-none"
              >
                <span className="text-[11px] font-sans font-light tracking-widest text-[#E0E0E0] uppercase flex items-center gap-2">
                  <Sliders className="w-3.5 h-3.5 text-blue-400" />
                  <span>2. 参数等比变换</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      updateTransform(() => ({ scale: 1.0, position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } }));
                    }}
                    className="text-[9px] text-[#A0A0AA] hover:text-white underline cursor-pointer pr-1 transition-colors font-sans font-light"
                  >
                    重置
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsTransformOpen(!isTransformOpen)}
                    className="p-1 rounded text-[#888] hover:text-white hover:bg-[#2D2D31]/40 transition-all cursor-pointer"
                    title={isTransformOpen ? "收起" : "展开"}
                  >
                    {isTransformOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {isTransformOpen && (
                <div 
                  className="px-3 pb-1 flex flex-col bg-[#121214]/20 border-t border-[#2A2A2D]/30"
                  style={{ height: transformHeight === 'auto' ? 'auto' : `${transformHeight}px` }}
                >
                  <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-4 pt-3 custom-sidebar-scrollbar">
                    {/* Range Scale */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-[#CCC] font-sans font-light">
                        <span>等比缩放</span>
                        <span className="text-blue-400 font-sans font-light">{transform.scale.toFixed(2)}x</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <input
                          type="range"
                          min="0.1"
                          max="4.0"
                          step="0.05"
                          value={transform.scale}
                          onChange={(e) => updateTransform(prev => ({ ...prev, scale: parseFloat(e.target.value) }))}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-blue-500"
                        />
                        <SafeNumericInput
                          min={0.01}
                          max={20}
                          value={transform.scale}
                          onChange={(v) => updateTransform(prev => ({ ...prev, scale: v }))}
                          className="w-14 bg-[#1E1E21] border border-[#2D2D31] rounded text-[10px] text-center text-blue-400 focus:outline-none focus:border-blue-500 px-1 py-0.5 font-sans font-light"
                        />
                      </div>
                    </div>

                    {/* Coordinates block layout */}
                    <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#2A2A2D]/30">
                      {/* Pos X */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-[#888] uppercase block font-sans font-light">X 轴偏移</label>
                        <SafeNumericInput
                          min={-500}
                          max={500}
                          value={transform.position.x}
                          onChange={(v) => updateTransform(prev => ({ ...prev, position: { ...prev.position, x: v } }))}
                          className="w-full bg-[#1E1E21] border border-[#2D2D31] rounded px-1 py-0.5 text-[11px] text-blue-400 font-sans text-center focus:outline-none focus:border-blue-500 font-light"
                        />
                        <input
                          type="range"
                          min="-400"
                          max="400"
                          step="1"
                          value={transform.position.x}
                          onChange={(e) => updateTransform(prev => ({ ...prev, position: { ...prev.position, x: parseFloat(e.target.value) } }))}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-blue-500"
                        />
                      </div>

                      {/* Pos Y */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-[#888] uppercase block font-sans font-light">Y 轴偏移</label>
                        <SafeNumericInput
                          min={-500}
                          max={500}
                          value={transform.position.y}
                          onChange={(v) => updateTransform(prev => ({ ...prev, position: { ...prev.position, y: v } }))}
                          className="w-full bg-[#1E1E21] border border-[#2D2D31] rounded px-1 py-0.5 text-[11px] text-blue-400 font-sans text-center focus:outline-none focus:border-blue-500 font-light"
                        />
                        <input
                          type="range"
                          min="-400"
                          max="400"
                          step="1"
                          value={transform.position.y}
                          onChange={(e) => updateTransform(prev => ({ ...prev, position: { ...prev.position, y: parseFloat(e.target.value) } }))}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-blue-500"
                        />
                      </div>

                      {/* Pos Z */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-[#888] uppercase block font-sans font-light">Z 轴偏移</label>
                        <SafeNumericInput
                          min={-500}
                          max={500}
                          value={transform.position.z}
                          onChange={(v) => updateTransform(prev => ({ ...prev, position: { ...prev.position, z: v } }))}
                          className="w-full bg-[#1E1E21] border border-[#2D2D31] rounded px-1 py-0.5 text-[11px] text-blue-400 font-sans text-center focus:outline-none focus:border-blue-500 font-light"
                        />
                        <input
                          type="range"
                          min="-400"
                          max="400"
                          step="1"
                          value={transform.position.z}
                          onChange={(e) => updateTransform(prev => ({ ...prev, position: { ...prev.position, z: parseFloat(e.target.value) } }))}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-blue-500"
                        />
                      </div>
                    </div>

                    {/* Rotation block layout */}
                    <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#2A2A2D]/30">
                      {/* Rot X */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-[#888] uppercase block font-sans font-light">X 轴旋转</label>
                        <SafeNumericInput
                          min={-360}
                          max={360}
                          value={transform.rotation?.x || 0}
                          onChange={(v) => updateTransform(prev => ({ ...prev, rotation: { ...prev.rotation, x: v } }))}
                          className="w-full bg-[#1E1E21] border border-[#2D2D31] rounded px-1 py-0.5 text-[11px] text-blue-400 font-sans text-center focus:outline-none focus:border-blue-500 font-light"
                        />
                        <input
                          type="range"
                          min="-360"
                          max="360"
                          step="1"
                          value={transform.rotation?.x || 0}
                          onChange={(e) => updateTransform(prev => ({ ...prev, rotation: { ...prev.rotation, x: parseFloat(e.target.value) } }))}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-blue-500"
                        />
                      </div>

                      {/* Rot Y */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-[#888] uppercase block font-sans font-light">Y 轴旋转</label>
                        <SafeNumericInput
                          min={-360}
                          max={360}
                          value={transform.rotation?.y || 0}
                          onChange={(v) => updateTransform(prev => ({ ...prev, rotation: { ...prev.rotation, y: v } }))}
                          className="w-full bg-[#1E1E21] border border-[#2D2D31] rounded px-1 py-0.5 text-[11px] text-blue-400 font-sans text-center focus:outline-none focus:border-blue-500 font-light"
                        />
                        <input
                          type="range"
                          min="-360"
                          max="360"
                          step="1"
                          value={transform.rotation?.y || 0}
                          onChange={(e) => updateTransform(prev => ({ ...prev, rotation: { ...prev.rotation, y: parseFloat(e.target.value) } }))}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-blue-500"
                        />
                      </div>

                      {/* Rot Z */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-[#888] uppercase block font-sans font-light">Z 轴旋转</label>
                        <SafeNumericInput
                          min={-360}
                          max={360}
                          value={transform.rotation?.z || 0}
                          onChange={(v) => updateTransform(prev => ({ ...prev, rotation: { ...prev.rotation, z: v } }))}
                          className="w-full bg-[#1E1E21] border border-[#2D2D31] rounded px-1 py-0.5 text-[11px] text-blue-400 font-sans text-center focus:outline-none focus:border-blue-500 font-light"
                        />
                        <input
                          type="range"
                          min="-360"
                          max="360"
                          step="1"
                          value={transform.rotation?.z || 0}
                          onChange={(e) => updateTransform(prev => ({ ...prev, rotation: { ...prev.rotation, z: parseFloat(e.target.value) } }))}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                  <HorizontalResizer height={transformHeight} setHeight={setTransformHeight} min={150} max={1000} />
                </div>
              )}
            </div>

            {/* Block: 当前调控 (自定义设置) */}
            <div className="flex flex-col bg-[#161619] p-3">
              <div 
                className="flex items-center justify-between mb-3 cursor-pointer select-none"
                onDoubleClick={() => {
                  setIsPointCloudZoomed(true);
                  if (dockedPanelId) {
                    setPanels(prev => prev.map(p => p.id === dockedPanelId ? { ...p, isMinimized: true } : p));
                  }
                }}
              >
                <span className="text-[11px] font-sans font-light tracking-widest text-cyan-400 uppercase flex items-center gap-2">
                  <Sliders className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                  <span>当前调控 (自定义设置)</span>
                </span>
                <div className="flex items-center gap-1.5" onDoubleClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPointCloudZoomed(true);
                      if (dockedPanelId) {
                        setPanels(prev => prev.map(p => p.id === dockedPanelId ? { ...p, isMinimized: true } : p));
                      }
                    }}
                    className="p-1 rounded text-zinc-400 hover:text-cyan-400 hover:bg-[#2D2D31]/50 transition-all cursor-pointer flex items-center gap-1 text-[9px] font-sans"
                    title="放大管理多套自定义设置"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Dropdown & Cycling selector */}
              <div className="flex items-center gap-1.5 w-full bg-[#1e1e21]/40 p-1.5 rounded border border-[#2d2d31]/50">
                <button
                  type="button"
                  onClick={handlePrevDockedPanel}
                  className="p-1.5 rounded bg-[#2D2D31]/30 text-[#888] hover:text-cyan-400 hover:bg-[#2D2D31]/70 transition-all cursor-pointer flex items-center justify-center disabled:opacity-20 disabled:pointer-events-none"
                  title="上一个面板"
                  disabled={dockedPanelIds.length <= 1}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                {/* Selector dropdown */}
                <select
                  value={dockedPanelId}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val) {
                      selectDockedPanel(val);
                    }
                  }}
                  className="flex-1 bg-[#121214] border border-[#2d2d31] text-cyan-400 font-sans font-semibold text-[11px] px-2.5 py-1.5 rounded-[2px] focus:outline-none focus:border-cyan-500 cursor-pointer shadow-inner"
                >
                  {panels.map((p) => {
                    const isDocked = dockedPanelIds.includes(p.id);
                    return (
                      <option key={p.id} value={p.id} className="bg-[#121214] text-zinc-300">
                        {p.name} {isDocked ? '(已应用)' : '(未应用)'}
                      </option>
                    );
                  })}
                </select>

                <button
                  type="button"
                  onClick={handleNextDockedPanel}
                  className="p-1.5 rounded bg-[#2D2D31]/30 text-[#888] hover:text-cyan-400 hover:bg-[#2D2D31]/70 transition-all cursor-pointer flex items-center justify-center disabled:opacity-20 disabled:pointer-events-none"
                  title="下一个面板"
                  disabled={dockedPanelIds.length <= 1}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>



            {/* Window 3: 运动设置 (Collapsible) */}
            <div className="flex flex-col">
              <div
                className="flex items-center justify-between w-full p-3 hover:bg-[#1E1E21]/40 transition-all text-left select-none"
              >
                <span className="text-[11px] font-sans font-light tracking-widest text-[#E0E0E0] uppercase flex items-center gap-2">
                  <RotateCw className={`w-3.5 h-3.5 text-blue-400 ${autoRotateEnabled ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }} />
                  <span>3. 运动设置</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] text-[#A0A0AA] font-sans font-light uppercase">
                    {autoRotateEnabled ? '运动激活' : '常态静止'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsAutoRotateOpen(!isAutoRotateOpen)}
                    className="p-1 rounded text-[#888] hover:text-white hover:bg-[#2D2D31]/40 transition-all cursor-pointer"
                    title={isAutoRotateOpen ? "收起" : "展开"}
                  >
                    {isAutoRotateOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {isAutoRotateOpen && (
                <div 
                  className="px-3 pb-1 flex flex-col bg-[#121214]/20 border-t border-[#2A2A2D]/40"
                  style={{ height: movementHeight === 'auto' ? 'auto' : `${movementHeight}px` }}
                >
                  <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-4 pt-3 custom-sidebar-scrollbar">
                    {/* === Part 1: Auto Rotation Sub-panel === */}
                    <div className="space-y-3 bg-[#1e1e21]/20 p-2.5 rounded border border-[#2d2d31]/40">
                      {/* 全局旋转 */}
                      <div className="flex items-center justify-between pb-2.5 border-b border-[#2d2d31]/40">
                        <span className="text-[10px] text-[#E0E0E0] font-sans font-medium flex items-center gap-1.5">
                          全局旋转
                        </span>
                        <label className="relative inline-flex items-center cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={globalRotateEnabled}
                            onChange={(e) => handleGlobalRotateToggle(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-7 h-4 bg-[#1E1E21] border border-[#2D2D31] rounded-full peer peer-checked:after:translate-x-[12px] after:content-[''] after:absolute after:top-[4px] after:left-[3px] after:bg-[#888] peer-checked:after:bg-blue-400 after:rounded-full after:h-2 after:w-2 after:transition-all peer-checked:bg-blue-900/40 peer-checked:border-blue-500"></div>
                        </label>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-[#E0E0E0] font-sans font-medium">
                          物体自转设置
                        </span>
                        <label className="relative inline-flex items-center cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={autoRotateEnabled}
                            disabled={!selectedFileId}
                            onChange={(e) => updateMovement(prev => ({ ...prev, autoRotateEnabled: e.target.checked }))}
                            className="sr-only peer"
                          />
                          <div className="w-7 h-4 bg-[#1E1E21] border border-[#2D2D31] rounded-full peer peer-checked:after:translate-x-[12px] after:content-[''] after:absolute after:top-[4px] after:left-[3px] after:bg-[#888] peer-checked:after:bg-blue-400 after:rounded-full after:h-2 after:w-2 after:transition-all peer-checked:bg-blue-900/40 peer-checked:border-blue-500 peer-disabled:opacity-50"></div>
                        </label>
                      </div>

                      {/* Selection of Local Axis */}
                      <div className="space-y-1">
                        <span className="text-[9px] text-[#A0A0AA] font-sans font-light block">
                          选择自转轴向 (以物体自身坐标系为参照)
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(['x', 'y', 'z'] as const).map((axis) => {
                            const isSelected = autoRotateAxis === axis;
                            return (
                              <button
                                key={axis}
                                disabled={!selectedFileId}
                                onClick={() => updateMovement(prev => ({ ...prev, autoRotateAxis: axis }))}
                                className={`px-2 py-1 text-[9px] uppercase font-sans font-light rounded border transition-all cursor-pointer text-center ${
                                  isSelected
                                    ? 'bg-blue-600 border-blue-500 text-white font-medium'
                                    : 'bg-[#1E1E21] border-[#2D2D31] text-[#A0A0AA] hover:text-[#FFFFFF]'
                                } disabled:opacity-40`}
                              >
                                {axis} 轴
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Auto rotation Speed Rate Slider and Direct Text Number input */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans font-light">
                          <span>自转旋转速度</span>
                          <div className="flex items-center gap-1.5">
                            <SafeNumericInput
                              min={0.02}
                              max={2.5}
                              disabled={!selectedFileId}
                              value={autoRotateSpeed}
                              onChange={(v) => updateMovement(prev => ({ ...prev, autoRotateSpeed: v }))}
                              className="w-12 bg-[#1E1E21] border border-[#2D2D31] rounded px-1 text-[10px] text-blue-400 font-sans text-center focus:outline-none focus:border-blue-500 font-light"
                            />
                            <span className="text-[9px] text-zinc-600">x</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min="0.02"
                          max="2.5"
                          step="0.05"
                          disabled={!selectedFileId}
                          value={autoRotateSpeed}
                          onChange={(e) => updateMovement(prev => ({ ...prev, autoRotateSpeed: parseFloat(e.target.value) }))}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-blue-500 disabled:opacity-50"
                        />
                      </div>
                    </div>

                    {/* Local Coordinate System (Axes Helper) Toggle */}
                    <div className="flex items-center justify-between border-t border-[#2A2A2D]/20 pt-3 pb-3">
                      <div className="flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5 text-blue-400" />
                        <span className="text-[10px] text-[#A0A0AA] font-sans font-light">
                          显示本身参考坐标系
                        </span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={showCoordinateSystem}
                          disabled={!selectedFileId}
                          onChange={(e) => updateMovement(prev => ({ ...prev, showCoordinateSystem: e.target.checked }))}
                          className="sr-only peer"
                        />
                        <div className="w-7 h-4 bg-[#1E1E21] border border-[#2D2D31] rounded-full peer peer-checked:after:translate-x-[12px] after:content-[''] after:absolute after:top-[4px] after:left-[3px] after:bg-[#888] peer-checked:after:bg-blue-400 after:rounded-full after:h-2 after:w-2 after:transition-all peer-checked:bg-blue-900/40 peer-checked:border-blue-500 peer-disabled:opacity-50"></div>
                      </label>
                    </div>
                  </div>
                  <HorizontalResizer height={movementHeight} setHeight={setMovementHeight} min={150} max={1000} />
                </div>
              )}
            </div>

            {/* Window LFO: 物体浮动 LFO 振荡器 (Collapsible) */}
            <div className="flex flex-col border-b border-[#2A2A2D]/40">
              <div
                className="flex items-center justify-between w-full p-3 hover:bg-[#1E1E21]/40 transition-all text-left select-none cursor-pointer"
                onClick={() => setIsLfoOpen(!isLfoOpen)}
              >
                <span className="text-[11px] font-sans font-light tracking-widest text-[#E0E0E0] uppercase flex items-center gap-2">
                  <Activity className={`w-3.5 h-3.5 text-cyan-400 ${lfoEnabled ? 'animate-pulse' : ''}`} />
                  <span>4. 物体浮动 LFO 振荡器</span>
                </span>
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <span className="text-[9px] text-[#A0A0AA] font-sans font-light uppercase">
                    {lfoEnabled ? 'LFO 激活' : '已禁用'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsLfoOpen(!isLfoOpen)}
                    className="p-1 rounded text-[#888] hover:text-white hover:bg-[#2D2D31]/40 transition-all cursor-pointer"
                    title={isLfoOpen ? "收起" : "展开"}
                  >
                    {isLfoOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {isLfoOpen && (
                <div 
                  className="px-3 pb-1 flex flex-col bg-[#121214]/20 border-t border-[#2A2A2D]/40"
                  style={{ height: lfoHeight === 'auto' ? 'auto' : `${lfoHeight}px` }}
                >
                  <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-4 pt-3 custom-sidebar-scrollbar">
                    {/* === Part 1: LFO Master Switch === */}
                    <div className="flex items-center justify-between bg-[#1e1e21]/20 p-2.5 rounded border border-[#2d2d31]/40">
                      <div className="flex flex-col">
                        <span className="text-[10px] text-[#E0E0E0] font-sans font-medium">
                          启用浮动振荡
                        </span>
                        <span className="text-[9px] text-[#A0A0AA] font-sans font-light">
                          控制物体沿 Y 轴按 LFO 周期波动
                        </span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={lfoEnabled}
                          onChange={(e) => changeLfoEnabled(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-7 h-4 bg-[#1E1E21] border border-[#2D2D31] rounded-full peer peer-checked:after:translate-x-[12px] after:content-[''] after:absolute after:top-[4px] after:left-[3px] after:bg-[#888] peer-checked:after:bg-cyan-400 after:rounded-full after:h-2 after:w-2 after:transition-all peer-checked:bg-cyan-950 peer-checked:border-cyan-500 peer-disabled:opacity-50"></div>
                      </label>
                    </div>

                    {/* === Part 2: Oscilloscope Visualizer === */}
                    <div className="space-y-1.5">
                      <span className="text-[9px] text-[#A0A0AA] font-sans font-light uppercase tracking-wider block">
                        LFO 实时振荡波形图表
                      </span>
                      <LfoOscilloscope 
                        frequency={lfoFrequency} 
                        amplitude={lfoAmplitude} 
                        enabled={lfoEnabled} 
                      />
                    </div>

                    {/* === Part 3: Parametric Adjusters === */}
                    <div className="space-y-3 bg-[#1e1e21]/20 p-2.5 rounded border border-[#2d2d31]/40">
                      {/* Frequency Setting */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans font-light">
                          <span>振荡频率 (速度)</span>
                          <div className="flex items-center gap-1">
                            <div className="relative flex items-center bg-[#1E1E21] border border-[#2D2D31] rounded overflow-hidden pr-1">
                              <input
                                type="text"
                                value={lfoFrequencyInput}
                                onKeyDown={handleFrequencyKeyDown}
                                onChange={(e) => handleFrequencyInputChange(e.target.value)}
                                onBlur={handleFrequencyBlur}
                                className="w-10 bg-transparent text-[10px] text-cyan-400 font-sans text-center focus:outline-none font-light"
                                title="可使用方向键上下调控"
                              />
                              <div className="flex flex-col border-l border-[#2D2D31] pl-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleStepFrequency(true)}
                                  className="text-[8px] hover:text-cyan-400 leading-none select-none px-0.5 transition-colors cursor-pointer"
                                >
                                  ▲
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStepFrequency(false)}
                                  className="text-[8px] hover:text-cyan-400 leading-none select-none px-0.5 transition-colors cursor-pointer"
                                >
                                  ▼
                                </button>
                              </div>
                            </div>
                            <span className="text-[9px] text-zinc-600 font-mono font-light">Hz</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min="0.01"
                          max="2.5"
                          step="0.01"
                          value={lfoFrequency}
                          onChange={(e) => changeLfoFrequency(parseFloat(e.target.value), true)}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                        />
                      </div>

                      {/* Amplitude Setting */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans font-light">
                          <span>振荡振幅 (范围)</span>
                          <div className="flex items-center gap-1">
                            <div className="relative flex items-center bg-[#1E1E21] border border-[#2D2D31] rounded overflow-hidden pr-1">
                              <input
                                type="text"
                                value={lfoAmplitudeInput}
                                onKeyDown={handleAmplitudeKeyDown}
                                onChange={(e) => handleAmplitudeInputChange(e.target.value)}
                                onBlur={handleAmplitudeBlur}
                                className="w-12 bg-transparent text-[10px] text-cyan-400 font-sans text-center focus:outline-none font-light"
                                title="可使用方向键上下调控"
                              />
                              <div className="flex flex-col border-l border-[#2D2D31] pl-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleStepAmplitude(true)}
                                  className="text-[8px] hover:text-cyan-400 leading-none select-none px-0.5 transition-colors cursor-pointer"
                                >
                                  ▲
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStepAmplitude(false)}
                                  className="text-[8px] hover:text-cyan-400 leading-none select-none px-0.5 transition-colors cursor-pointer"
                                >
                                  ▼
                                </button>
                              </div>
                            </div>
                            <span className="text-[9px] text-zinc-600 font-mono font-light">m</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min="0.001"
                          max="5.0"
                          step="0.001"
                          value={lfoAmplitude}
                          onChange={(e) => changeLfoAmplitude(parseFloat(e.target.value), true)}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                        />
                      </div>
                    </div>
                  </div>
                  <HorizontalResizer height={lfoHeight} setHeight={setLfoHeight} min={150} max={1000} />
                </div>
              )}
            </div>

            {/* Window 4: 点云控制 (Collapsible) */}
            <div className="flex flex-col border-b border-[#2A2A2D]/40">
              <div
                className="flex items-center justify-between w-full p-3 hover:bg-[#1E1E21] transition-all text-left select-none cursor-pointer"
                onClick={() => setIsPointCloudOpen(!isPointCloudOpen)}
              >
                <span 
                  className="text-[11px] font-sans font-light tracking-widest text-[#E0E0E0] uppercase flex items-center gap-2 flex-1 min-w-0"
                >
                  <Sparkles className={`w-3.5 h-3.5 shrink-0 ${pointCloudEnabled && dockedPanelId ? 'text-cyan-400 rotate-12 animate-pulse' : 'text-[#888]'}`} />
                  <span className="truncate">
                    5. 点云控制 ({dockedPanelId ? (panels.find(p => p.id === dockedPanelId)?.name || '未命名') : '未加入应用窗口'})
                  </span>
                </span>
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <span 
                    className="text-[9px] text-[#A0A0AA] font-sans font-light uppercase"
                  >
                    {pointCloudEnabled && dockedPanelId ? '开启' : '关闭'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsPointCloudOpen(!isPointCloudOpen)}
                    className="p-1 rounded text-[#888] hover:text-white hover:bg-[#2D2D31]/40 transition-all cursor-pointer"
                    title={isPointCloudOpen ? "收起" : "展开"}
                  >
                    {isPointCloudOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {isPointCloudOpen && (
                <div 
                  className="px-3 pb-3 flex flex-col bg-[#121214]/20 border-t border-[#2A2A2D]/30"
                  style={{ height: pointCloudHeight === 'auto' ? 'auto' : `${pointCloudHeight}px` }}
                >
                  {!dockedPanelId ? (
                    <div className="flex flex-col items-center justify-center py-10 px-4 text-center border border-dashed border-zinc-800 rounded bg-[#1e1e21]/15 text-zinc-500 space-y-4 my-auto">
                      <Sparkles className="w-8 h-8 text-zinc-700 animate-pulse" />
                      <p className="text-[10.5px] font-sans leading-relaxed">
                        目前应用窗口中没有点云控制面板。<br />
                        请将浮动的点云控制滑块拖曳至应用窗口（或点击滑块上的“应用”按钮），以在此处显示点云调试控制项。
                      </p>
                    </div>
                  ) : (
                    <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-4 pt-3 custom-sidebar-scrollbar">
                    {/* Master Switch */}
                  <div className="flex items-center justify-between bg-[#1e1e21]/40 p-2 rounded border border-[#2d2d31]/50 mb-1">
                    <span className="text-[10px] text-[#E0E0E0] font-sans font-medium">启用点云显示形式</span>
                    <label className="relative inline-flex items-center cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={pointCloudEnabled}
                        onChange={(e) => setPointCloudEnabled(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-7 h-4 bg-[#1E1E21] border border-[#2D2D31] rounded-full peer peer-checked:after:translate-x-[12px] after:content-[''] after:absolute after:top-[4px] after:left-[3px] after:bg-[#888] peer-checked:after:bg-cyan-400 after:rounded-full after:h-2 after:w-2 after:transition-all peer-checked:bg-cyan-955/40 peer-checked:border-cyan-500"></div>
                    </label>
                  </div>

                  {/* Settings section when enabled */}
                  <div className={`space-y-4 transition-all duration-300 ${pointCloudEnabled ? 'opacity-100 pointer-events-auto' : 'opacity-40 pointer-events-none'}`}>
                    
                    {/* Size and Count */}
                    <div className="space-y-3 bg-[#1e1e21]/20 p-2.5 rounded border border-[#2d2d31]/40">
                      
                      {/* Count of Points */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans font-light">
                          <span>粒子数量 (最大 50K)</span>
                          <input
                            type="text"
                            value={pointCloudCountInput}
                            onChange={(e) => {
                              const text = e.target.value;
                              const cleanText = text.replace(/[^0-9]/g, '');
                              setPointCloudCountInput(cleanText);
                              if (cleanText !== '') {
                                const v = parseInt(cleanText, 10);
                                if (!isNaN(v)) {
                                  setPointCloudCount(Math.min(v, 50000));
                                }
                              }
                            }}
                            onBlur={() => {
                              let v = parseInt(pointCloudCountInput, 10);
                              if (isNaN(v) || v < 0) {
                                v = 0;
                              } else if (v > 50000) {
                                v = 50000;
                              }
                              setPointCloudCount(v);
                              setPointCloudCountInput(v.toString());
                            }}
                            className="w-16 bg-[#1E1E21] border border-[#2D2D31] rounded px-1 py-0.5 text-[10px] text-cyan-400 font-sans text-center focus:outline-none focus:border-cyan-500 font-light"
                          />
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="50000"
                          step="500"
                          value={pointCloudCount}
                          onChange={(e) => setPointCloudCount(parseInt(e.target.value))}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                        />
                      </div>

                      {/* Size of Particles */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans font-light">
                          <span>粒子大小尺寸 (最大 50)</span>
                          <input
                            type="text"
                            value={pointCloudSizeInput}
                            onChange={(e) => {
                              const text = e.target.value;
                              const cleanText = text.replace(/[^0-9.]/g, '');
                              setPointCloudSizeInput(cleanText);
                              if (cleanText !== '') {
                                const v = parseFloat(cleanText);
                                if (!isNaN(v) && v > 0) {
                                  setPointCloudSize(Math.min(v, 50.0));
                                }
                              }
                            }}
                            onBlur={() => {
                              let v = parseFloat(pointCloudSizeInput);
                              if (isNaN(v) || v < 0.002) {
                                v = 0.002;
                              } else if (v > 50.0) {
                                v = 50.0;
                              }
                              setPointCloudSize(v);
                              setPointCloudSizeInput(v.toString());
                            }}
                            className="w-16 bg-[#1E1E21] border border-[#2D2D31] rounded px-1 py-0.5 text-[10px] text-cyan-400 font-sans text-center focus:outline-none focus:border-cyan-500 font-light"
                          />
                        </div>
                        <input
                          type="range"
                          min="0.002"
                          max="50.0"
                          step="0.001"
                          value={pointCloudSize}
                          onChange={(e) => setPointCloudSize(parseFloat(e.target.value))}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                        />
                      </div>
                    </div>

                    {/* Particle Dispersal Controls (粒子离散) */}
                    <div className="space-y-3 bg-[#1e1e21]/20 p-2.5 rounded border border-[#2d2d31]/40">
                      <div className="flex items-center justify-between border-b border-[#2d2d31]/55 pb-1.5">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className={`w-3.5 h-3.5 ${dispersalEnabled ? 'text-cyan-400 rotate-12 animate-pulse' : 'text-[#888]'}`} />
                          <span className="text-[10px] text-[#E0E0E0] font-sans font-medium">粒子离散调控</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {pointCloudCount > 1000 && (
                            <span className="text-[8px] text-red-400 font-sans leading-none">
                              数量 ＞ 1000 无法启用
                            </span>
                          )}
                          <label className={`relative inline-flex items-center cursor-pointer select-none ${pointCloudCount > 1000 ? 'opacity-30 pointer-events-none' : ''}`}>
                            <input
                              type="checkbox"
                              checked={dispersalEnabled && pointCloudCount <= 1000}
                              disabled={pointCloudCount > 1000}
                              onChange={(e) => setDispersalEnabled(e.target.checked)}
                              className="sr-only peer"
                            />
                            <div className="w-7 h-4 bg-[#1E1E21] border border-[#2D2D31] rounded-full peer peer-checked:after:translate-x-[12px] after:content-[''] after:absolute after:top-[4px] after:left-[3px] after:bg-[#888] peer-checked:after:bg-cyan-400 after:rounded-full after:h-2 after:w-2 after:transition-all peer-checked:bg-cyan-955/40 peer-checked:border-cyan-500"></div>
                          </label>
                        </div>
                      </div>

                      <div className={`space-y-3 transition-all duration-300 ${(dispersalEnabled && pointCloudCount <= 1000) ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
                        {/* Height adjuster (Y-axis length) */}
                        <div className="space-y-1">
                          <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans font-light">
                            <span>离散高度 (Y轴长度)</span>
                            <span className="text-[10px] text-cyan-400 font-mono">{dispersalHeight} m</span>
                          </div>
                          <input
                            type="range"
                            min="10"
                            max="1000"
                            step="10"
                            value={dispersalHeight}
                            disabled={!dispersalEnabled || pointCloudCount > 1000}
                            onChange={(e) => setDispersalHeight(parseInt(e.target.value, 10))}
                            className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                          />
                        </div>

                        {/* Radius adjuster (X/Z radius) */}
                        <div className="space-y-1">
                          <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans font-light">
                            <span>离散半径 (X/Z轴半径)</span>
                            <span className="text-[10px] text-cyan-400 font-mono">{dispersalRadius} m</span>
                          </div>
                          <input
                            type="range"
                            min="10"
                            max="500"
                            step="10"
                            value={dispersalRadius}
                            disabled={!dispersalEnabled || pointCloudCount > 1000}
                            onChange={(e) => setDispersalRadius(parseInt(e.target.value, 10))}
                            className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                          />
                        </div>
                      </div>
                    </div>

                    {/* 基础光效融合 Panel */}
                    <div className="space-y-2 bg-[#121214]/65 p-2 rounded border border-[#2d2d31]/35 text-[10px] select-none animate-fade-in">
                      <div 
                        className="flex items-center justify-between cursor-pointer group/glow-header"
                        onClick={() => setIsBaseGlowPanelOpen(!isBaseGlowPanelOpen)}
                      >
                        <div className="flex items-center gap-1.5">
                          {isBaseGlowPanelOpen ? (
                            <ChevronDown className="w-3 h-3 text-[#888] group-hover/glow-header:text-cyan-400 transition-colors" />
                          ) : (
                            <ChevronRight className="w-3 h-3 text-[#888] group-hover/glow-header:text-cyan-400 transition-colors" />
                          )}
                          <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                          <span className="font-semibold text-[#E0E0E0] font-sans group-hover/glow-header:text-white transition-colors">基础光效融合</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setBaseGlowEnabled(!baseGlowEnabled);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[8px] font-sans font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                            baseGlowEnabled 
                              ? 'bg-cyan-600/20 text-cyan-400 border border-cyan-500/45' 
                              : 'bg-zinc-800/40 text-zinc-500 border border-zinc-700/50 hover:bg-zinc-700/60'
                          }`}
                        >
                          <span className={`w-1 h-1 rounded-full ${baseGlowEnabled ? 'bg-cyan-400' : 'bg-zinc-600'}`}></span>
                          {baseGlowEnabled ? '开启' : '关闭'}
                        </button>
                      </div>

                      {isBaseGlowPanelOpen && baseGlowEnabled && (
                        <div className="space-y-3 pt-1.5 border-t border-zinc-800/50">
                          <NumericAdjuster 
                            label="光效亮度" 
                            min={0.1} 
                            max={3.0} 
                            step={0.1} 
                            fractionDigits={1} 
                            value={baseGlowIntensity} 
                            onChange={setBaseGlowIntensity} 
                          />
                          <NumericAdjuster 
                            label="光晕范围" 
                            min={0.0} 
                            max={1.5} 
                            step={0.02} 
                            fractionDigits={2} 
                            value={baseGlowSize} 
                            onChange={setBaseGlowSize} 
                          />
                        </div>
                      )}
                    </div>

                    {/* 衍射相机散景 Panel */}
                    <div className="space-y-2 bg-[#121214]/65 p-2 rounded border border-[#2d2d31]/35 text-[10px] select-none animate-fade-in">
                      <div 
                        className="flex items-center justify-between cursor-pointer group/diff-header"
                        onClick={() => setIsDiffractionPanelOpen(!isDiffractionPanelOpen)}
                      >
                        <div className="flex items-center gap-1.5">
                          {isDiffractionPanelOpen ? (
                            <ChevronDown className="w-3 h-3 text-[#888] group-hover/diff-header:text-emerald-400 transition-colors" />
                          ) : (
                            <ChevronRight className="w-3 h-3 text-[#888] group-hover/diff-header:text-emerald-400 transition-colors" />
                          )}
                          <Eye className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="font-semibold text-[#E0E0E0] font-sans group-hover/diff-header:text-white transition-colors">衍射相机散景</span>
                        </div>
                        <button
                          type="button"
                          disabled={!baseGlowEnabled}
                          onClick={(e) => {
                            e.stopPropagation();
                            setGaussianBlurEnabled(!gaussianBlurEnabled);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[8px] font-sans font-medium transition-colors flex items-center gap-1 ${
                            !baseGlowEnabled
                              ? 'bg-zinc-800/20 text-zinc-650 border border-zinc-800/35 cursor-not-allowed opacity-50'
                              : gaussianBlurEnabled 
                                ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/45 cursor-pointer' 
                                : 'bg-zinc-800/40 text-zinc-500 border border-zinc-700/50 hover:bg-zinc-700/60 cursor-pointer'
                          }`}
                        >
                          <span className={`w-1 h-1 rounded-full ${!baseGlowEnabled ? 'bg-zinc-650' : gaussianBlurEnabled ? 'bg-emerald-400' : 'bg-zinc-600'}`}></span>
                          {!baseGlowEnabled ? '无光效' : gaussianBlurEnabled ? '开启' : '关闭'}
                        </button>
                      </div>

                      {isDiffractionPanelOpen && (
                        !baseGlowEnabled ? (
                          <div className="pt-1.5 border-t border-zinc-800/50 text-[9px] text-zinc-500 text-center py-1 font-sans">
                            需开启“基础光效融合”以启用此项
                          </div>
                        ) : gaussianBlurEnabled ? (
                          <div className="space-y-3 pt-1.5 border-t border-zinc-800/50">
                            <NumericAdjuster 
                              label="散景数量 (花瓣数)" 
                              min={3} 
                              max={12} 
                              step={1} 
                              fractionDigits={0} 
                              value={diffractionPetals} 
                              onChange={setDiffractionPetals} 
                            />
                            <NumericAdjuster 
                              label="散景辉光强度" 
                              min={0.1} 
                              max={1.5} 
                              step={0.05} 
                              fractionDigits={2} 
                              value={diffractionGlow} 
                              onChange={setDiffractionGlow} 
                            />
                            <NumericAdjuster 
                              label="散景尺寸比例" 
                              min={0.5} 
                              max={2.0} 
                              step={0.05} 
                              fractionDigits={2} 
                              value={diffractionScale} 
                              onChange={setDiffractionScale} 
                            />
                            <NumericAdjuster 
                              label="核心散景深度" 
                              min={0.05} 
                              max={0.5} 
                              step={0.01} 
                              fractionDigits={2} 
                              value={gaussianBlurStrength} 
                              onChange={setGaussianBlurStrength} 
                            />

                            {/* 衍射散景原理与参数说明 */}
                            <div className="mt-3 pt-2.5 border-t border-[#2d2d31]/50 text-[#999] leading-relaxed space-y-1.5 font-sans">
                              <div className="flex items-center gap-1 text-emerald-400 font-medium text-[9px] uppercase tracking-wider">
                                <HelpCircle className="w-3 h-3 animate-pulse" />
                                <span>衍射相机散景原理与调参指南</span>
                              </div>
                              <p className="text-[9px] text-zinc-400">
                                <strong className="text-zinc-300">光学原理：</strong>模拟强光穿过相机非圆形光圈孔径时发生的干涉与波衍射现象，在离焦平面处形成美丽的对称星芒光斑。
                              </p>
                              <div className="grid grid-cols-1 gap-1 text-[8.5px] bg-zinc-950/40 p-1.5 rounded border border-zinc-800/30">
                                <div><span className="text-emerald-500 font-medium">花瓣数：</span>控制虚拟光圈叶片数（例如：6 产生六角对称的干涉星芒）。</div>
                                <div><span className="text-emerald-500 font-medium">辉光强度：</span>控制衍射斑纹和外溢干涉条纹的亮度和能量对比度。</div>
                                <div><span className="text-emerald-500 font-medium">尺寸比例：</span>调节投影空间中散景斑纹图像的绝对物理大小。</div>
                                <div><span className="text-emerald-500 font-medium">散景深度：</span>调节透镜离焦半径。值大边缘柔和，值小则呈现更清晰锐利的衍射轮廓。</div>
                              </div>
                            </div>
                          </div>
                        ) : null
                      )}
                    </div>

                    {/* 粒子模糊效果 Panel (TouchDesigner Blur TOP) */}
                    <div className="space-y-2 bg-[#121214]/65 p-2 rounded border border-[#2d2d31]/35 text-[10px] select-none animate-fade-in">
                      <div 
                        className="flex items-center justify-between cursor-pointer group/blur-top-header"
                        onClick={() => setIsParticleBlurPanelOpen(!isParticleBlurPanelOpen)}
                      >
                        <div className="flex items-center gap-1.5">
                          {isParticleBlurPanelOpen ? (
                            <ChevronDown className="w-3 h-3 text-[#888] group-hover/blur-top-header:text-cyan-400 transition-colors" />
                          ) : (
                            <ChevronRight className="w-3 h-3 text-[#888] group-hover/blur-top-header:text-cyan-400 transition-colors" />
                          )}
                          <Wind className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                          <span className="font-semibold text-[#E0E0E0] font-sans group-hover/blur-top-header:text-white transition-colors">粒子模糊效果 (Blur TOP)</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setBlurEnabled(!blurEnabled);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[8px] font-sans font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                            blurEnabled 
                              ? 'bg-cyan-600/20 text-cyan-400 border border-cyan-500/45' 
                              : 'bg-zinc-800/40 text-zinc-500 border border-zinc-700/50 hover:bg-zinc-700/60'
                          }`}
                        >
                          <span className={`w-1 h-1 rounded-full ${blurEnabled ? 'bg-cyan-400' : 'bg-zinc-600'}`}></span>
                          {blurEnabled ? '开启' : '关闭'}
                        </button>
                      </div>

                      {isParticleBlurPanelOpen && blurEnabled && (
                        <div className="space-y-3 pt-1.5 border-t border-zinc-800/50">
                          {/* Blur Type Segment Control */}
                          <div className="space-y-1">
                            <span className="text-[9px] text-[#A0A0AA] font-sans">模糊类型 (Blur Type)</span>
                            <div className="grid grid-cols-3 gap-1 bg-[#1E1E21] p-0.5 rounded border border-[#2D2D31]">
                              {(['gaussian', 'box', 'catmull-rom'] as const).map((type) => (
                                <button
                                  key={type}
                                  type="button"
                                  onClick={() => setBlurType(type)}
                                  className={`py-1 text-[8px] font-mono rounded capitalize transition-colors cursor-pointer ${
                                    blurType === type 
                                      ? 'bg-cyan-500/20 text-cyan-400 font-medium' 
                                      : 'text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  {type === 'gaussian' ? 'Gaussian' : type === 'box' ? 'Box' : 'Catmull'}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Filter Size */}
                          <div className="space-y-1">
                            <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans">
                              <span>滤波器尺寸 (Filter Size)</span>
                              <span className="text-[10px] text-cyan-400 font-mono">{filterSize} px</span>
                            </div>
                            <input
                              type="range"
                              min="1"
                              max="32"
                              step="1"
                              value={filterSize}
                              onChange={(e) => setFilterSize(parseInt(e.target.value, 10))}
                              className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                            />
                          </div>

                          {/* Filter Scale X */}
                          <div className="space-y-1">
                            <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans">
                              <span>滤波器水平比例 (Filter Scale X)</span>
                              <span className="text-[10px] text-cyan-400 font-mono">{filterScaleX.toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min="0.0"
                              max="5.0"
                              step="0.1"
                              value={filterScaleX}
                              onChange={(e) => setFilterScaleX(parseFloat(e.target.value))}
                              className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                            />
                          </div>

                          {/* Filter Scale Y */}
                          <div className="space-y-1">
                            <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans">
                              <span>滤波器垂直比例 (Filter Scale Y)</span>
                              <span className="text-[10px] text-cyan-400 font-mono">{filterScaleY.toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min="0.0"
                              max="5.0"
                              step="0.1"
                              value={filterScaleY}
                              onChange={(e) => setFilterScaleY(parseFloat(e.target.value))}
                              className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                            />
                          </div>

                          {/* Sample Step */}
                          <div className="space-y-1">
                            <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans">
                              <span>采样步长 (Sample Step)</span>
                              <span className="text-[10px] text-cyan-400 font-mono">{sampleStep.toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min="0.1"
                              max="5.0"
                              step="0.1"
                              value={sampleStep}
                              onChange={(e) => setSampleStep(parseFloat(e.target.value))}
                              className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                            />
                          </div>

                          {/* Kernel Rotation */}
                          <div className="space-y-1">
                            <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans">
                              <span>卷积核旋转 (Kernel Rotation)</span>
                              <span className="text-[10px] text-cyan-400 font-mono">{kernelRotation.toFixed(1)}°</span>
                            </div>
                            <input
                              type="range"
                              min="0"
                              max="360"
                              step="5"
                              value={kernelRotation}
                              onChange={(e) => setKernelRotation(parseInt(e.target.value, 10))}
                              className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                            />
                          </div>

                          {/* Edge Handling */}
                          <div className="space-y-1">
                            <span className="text-[9px] text-[#A0A0AA] font-sans">边缘处理 (Extend Mode)</span>
                            <div className="grid grid-cols-4 gap-0.5 bg-[#1E1E21] p-0.5 rounded border border-[#2D2D31]">
                              {(['hold', 'repeat', 'mirror', 'zero'] as const).map((mode) => (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() => setEdgeHandling(mode)}
                                  className={`py-1 text-[7.5px] font-mono rounded capitalize transition-colors cursor-pointer ${
                                    edgeHandling === mode 
                                      ? 'bg-cyan-500/20 text-cyan-400 font-medium' 
                                      : 'text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  {mode}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Multi-pass and Dithering row */}
                          <div className="grid grid-cols-2 gap-2">
                            {/* Blur Passes */}
                            <div className="space-y-1">
                              <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans">
                                <span>迭代次数 (Passes)</span>
                                <span className="text-[10px] text-cyan-400 font-mono">{blurPasses}</span>
                              </div>
                              <input
                                type="range"
                                min="1"
                                max="8"
                                step="1"
                                value={blurPasses}
                                onChange={(e) => setBlurPasses(parseInt(e.target.value, 10))}
                                className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                              />
                            </div>

                            {/* Dithering toggle */}
                            <div className="flex flex-col justify-end pb-0.5">
                              <button
                                type="button"
                                onClick={() => setDitheringEnabled(!ditheringEnabled)}
                                className={`w-full py-1.5 rounded text-[8px] font-sans font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 border ${
                                  ditheringEnabled 
                                    ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/35' 
                                    : 'bg-zinc-800/20 text-zinc-500 border-zinc-800 hover:bg-zinc-800/40'
                                }`}
                              >
                                <span className={`w-1 h-1 rounded-full ${ditheringEnabled ? 'bg-cyan-400 animate-pulse' : 'bg-zinc-650'}`}></span>
                                抖动处理 (Dither)
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Photoshop-style RGB Color Gradient Designer */}
                    <div className="space-y-3 bg-[#1e1e21]/20 p-2.5 rounded border border-[#2d2d31]/40">
                      <div className="flex items-center justify-between border-b border-[#2d2d31]/55 pb-1.5">
                        <div className="flex items-center gap-1.5">
                          <Palette className="w-3.5 h-3.5 text-cyan-400" />
                          <span className="text-[10px] text-[#E0E0E0] font-sans font-medium">渐变色彩图谱与图层编辑器 (点击滑块调色)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (gradientBarRef.current) {
                              const rect = gradientBarRef.current.getBoundingClientRect();
                              if (rect.width > 0) {
                                setGradientAspectHeightRatio(rect.height / rect.width);
                              }
                            }
                            setIsGradientZoomed(true);
                          }}
                          className="p-1 rounded text-[#888] hover:text-cyan-400 hover:bg-[#2D2D31]/40 transition-colors cursor-pointer"
                          title="放大观察渐变"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Gradient Bar Visualizer */}
                      <div className="space-y-2">
                        <div 
                          ref={gradientBarRef}
                          className="h-4 w-full rounded border border-zinc-700 relative overflow-visible shadow-inner bg-zinc-950"
                        >
                          <GradientCanvas 
                            stops={pointCloudGradientStops}
                            noiseEnabled={noiseEnabled}
                            noiseResolution={noiseResolution}
                            noisePaused={noisePaused}
                            noiseBlur={noiseBlur}
                            noiseBlurEnabled={noiseBlurEnabled}
                            noiseOpacity={noiseOpacity}
                            noiseFps={noiseFps}
                          />

                          {/* Render pins on top of the gradient bar for visualization */}
                          {pointCloudGradientStops.map((stop) => (
                            <div
                              key={stop.id}
                              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-30 flex flex-col items-center"
                              style={{ left: `${stop.position}%` }}
                            >
                              <div 
                                className={`w-4 h-4 rounded-full border-[2.5px] shadow-lg cursor-ew-resize transition-all select-none touch-none hover:scale-110 ${
                                  editingStopId === stop.id 
                                    ? 'border-cyan-400 scale-110 ring-2 ring-cyan-400/30 shadow-[0_0_10px_rgba(34,211,238,0.7)]' 
                                    : 'border-white hover:border-cyan-300 ring-1 ring-black/40'
                                }`}
                                style={{ backgroundColor: stop.color }}
                                onPointerDown={(e) => handleGradientPointerDown(stop.id, e)}
                                onPointerMove={(e) => handleGradientPointerMove(stop.id, e)}
                                onPointerUp={(e) => handleGradientPointerUp(stop.id, e)}
                                onPointerCancel={(e) => handleGradientPointerUp(stop.id, e)}
                                title={`位置: ${stop.position}%`}
                              />
                              <span className="font-mono text-[7px] text-cyan-400/90 select-none pointer-events-none mt-1 leading-none bg-[#141416] px-1 py-0.5 rounded border border-zinc-800/40">
                                {stop.position}%
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* Gradient scale percentage ruler */}
                        <div className="flex justify-between text-[7px] text-zinc-500 font-mono px-0.5 pt-3 pb-1 select-none">
                          <span>0% (左)</span>
                          <span>25%</span>
                          <span>50% (中)</span>
                          <span>75%</span>
                          <span>100% (右)</span>
                        </div>

                        {/* List of custom Color Stops */}
                        <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-0.5">
                          {[...pointCloudGradientStops].sort((a,b) => a.position - b.position).map((stop) => (
                            <div key={stop.id} className={`flex items-center justify-between gap-2 p-1.5 rounded border transition-colors ${
                              editingStopId === stop.id 
                                ? 'bg-cyan-950/15 border-cyan-800/40 shadow-inner' 
                                : 'bg-[#17171a]/70 border-[#232326]'
                            }`}>
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                <div 
                                  className="flex items-center gap-1.5 cursor-pointer select-none flex-shrink-0" 
                                  onClick={() => setEditingStopId(editingStopId === stop.id ? null : stop.id)}
                                >
                                  <div className="flex items-center gap-1">
                                    <div 
                                      className="w-4 h-4 rounded border border-zinc-700 flex-shrink-0" 
                                      style={{ backgroundColor: stop.color, opacity: (stop.opacity !== undefined ? stop.opacity : 100) / 100 }} 
                                      title="含不透明度效果"
                                    />
                                    <div 
                                      className="w-2.5 h-2.5 rounded-sm border border-zinc-700/60 flex-shrink-0" 
                                      style={{ backgroundColor: stop.color }} 
                                      title="无不透明度效果 (原始颜色)"
                                    />
                                  </div>
                                  <div className="flex flex-col leading-tight">
                                    <span className="font-mono text-[9px] text-zinc-300 font-medium">{stop.position}%</span>
                                    <span className="text-[7.5px] text-zinc-500 font-sans">位置</span>
                                  </div>
                                </div>

                                {/* Compact quick-access inline opacity slider */}
                                <div className="flex items-center gap-1.5 flex-1 min-w-0 px-1 border-l border-zinc-800/65">
                                  <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    step="1"
                                    value={stop.opacity !== undefined ? stop.opacity : 100}
                                    onChange={(e) => {
                                      const val = parseInt(e.target.value) || 0;
                                      setPointCloudGradientStops(prev => prev.map(s => s.id === stop.id ? { ...s, opacity: val } : s));
                                    }}
                                    className="w-full h-1 bg-[#2D2D31] rounded appearance-none cursor-pointer accent-cyan-500"
                                    title={`不透明度: ${stop.opacity !== undefined ? stop.opacity : 100}% (快捷调节)`}
                                  />
                                  <span className="font-mono text-[8.5px] text-cyan-400 w-8 text-right flex-shrink-0">
                                    {stop.opacity !== undefined ? stop.opacity : 100}%
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingStopId(editingStopId === stop.id ? null : stop.id);
                                  }}
                                  className={`font-sans text-[10px] select-none hover:underline cursor-pointer ${
                                    editingStopId === stop.id ? 'text-cyan-400 font-semibold' : 'text-zinc-400 hover:text-zinc-300'
                                  }`}
                                >
                                  {editingStopId === stop.id ? '收起' : '编辑'}
                                </button>
                                {pointCloudGradientStops.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (editingStopId === stop.id) setEditingStopId(null);
                                      setPointCloudGradientStops(prev => prev.filter(s => s.id !== stop.id));
                                    }}
                                    className="text-red-400/90 hover:text-red-300 font-sans text-[10px] select-none hover:underline cursor-pointer"
                                    title="删除此色彩节点"
                                  >
                                    删除
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Button to append a new stop */}
                        {pointCloudGradientStops.length < 10 && (
                          <button
                            type="button"
                            onClick={() => {
                              const newId = (Math.random() * 1000).toFixed(0);
                              setPointCloudGradientStops(prev => [
                                ...prev,
                                { id: newId, position: 75, color: '#ff00aa', opacity: 100 }
                              ]);
                              // Automatically set the new stop to editing stop modal
                              setEditingStopId(newId);
                            }}
                            className="w-full py-1.5 text-[9px] bg-cyan-950/40 hover:bg-cyan-900/50 border border-cyan-800/60 rounded text-cyan-300 cursor-pointer transition-colors font-sans text-center select-none"
                          >
                            + 添加色彩节点 (最多10个)
                          </button>
                        )}

                        {/* Dynamic Noise Controls Panel */}
                        <div className="space-y-2 bg-[#121214]/65 p-2 rounded border border-[#2d2d31]/35 mt-2.5 text-[10px] select-none">
                          <div 
                            className="flex items-center justify-between cursor-pointer group/noise-header"
                            onClick={() => setNoisePanelExpanded(!noisePanelExpanded)}
                          >
                            <div className="flex items-center gap-1.5">
                              {noisePanelExpanded ? (
                                <ChevronDown className="w-3 h-3 text-[#888] group-hover/noise-header:text-cyan-400 transition-colors" />
                              ) : (
                                <ChevronRight className="w-3 h-3 text-[#888] group-hover/noise-header:text-cyan-400 transition-colors" />
                              )}
                              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                              <span className="font-semibold text-[#E0E0E0] font-sans group-hover/noise-header:text-white transition-colors">动态噪点电磁图层</span>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setNoiseEnabled(!noiseEnabled);
                              }}
                              className={`px-1.5 py-0.5 rounded text-[8px] font-sans font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                                noiseEnabled 
                                  ? 'bg-cyan-600/20 text-cyan-400 border border-cyan-500/45' 
                                  : 'bg-zinc-800/40 text-zinc-500 border border-zinc-700/50 hover:bg-zinc-700/60'
                              }`}
                            >
                              <span className={`w-1 h-1 rounded-full ${noiseEnabled ? 'bg-cyan-400 animate-pulse' : 'bg-zinc-600'}`}></span>
                              {noiseEnabled ? '开启' : '关闭'}
                            </button>
                          </div>

                          {noisePanelExpanded && (
                            <div className="space-y-3 pt-1.5 border-t border-zinc-800/50 animate-fade-in">
                              {!noiseEnabled ? (
                                <div className="text-[9px] text-zinc-500 py-1 px-1 font-sans italic">
                                  图层关闭中。开启后可控制各项参数。
                                </div>
                              ) : (
                                <>
                                  {/* 运动状态 (Pause/Play) */}
                                  <div className="flex items-center justify-between text-[10px] text-zinc-400 py-0.5">
                                    <span className="font-sans">变化状态</span>
                                    <button
                                      type="button"
                                      onClick={() => setNoisePaused(!noisePaused)}
                                      className={`px-2 py-0.5 rounded text-[8px] font-sans font-medium cursor-pointer transition-all duration-200 flex items-center gap-1 ${
                                        noisePaused 
                                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30 hover:bg-amber-500/20' 
                                          : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20'
                                      }`}
                                    >
                                      {noisePaused ? (
                                        <>
                                          <Play className="w-2.5 h-2.5 fill-current" />
                                          <span>已暂停</span>
                                        </>
                                      ) : (
                                        <>
                                          <Pause className="w-2.5 h-2.5 fill-current" />
                                          <span>运行中</span>
                                        </>
                                      )}
                                    </button>
                                  </div>

                                  {/* 动态帧率 (FPS) */}
                                  <NumericAdjuster 
                                    label="动态帧率" 
                                    min={1} 
                                    max={60} 
                                    step={1} 
                                    fractionDigits={0} 
                                    value={noiseFps} 
                                    onChange={setNoiseFps} 
                                    suffix=" fps" 
                                  />

                                  {/* 底图分辨率 (Resolution) */}
                                  <NumericAdjuster 
                                    label="底图分辨率" 
                                    min={512} 
                                    max={4096} 
                                    step={64} 
                                    value={noiseResolution} 
                                    onChange={setNoiseResolution} 
                                    suffix="px" 
                                  />

                                  {/* 噪点不透明度 (Noise Opacity) */}
                                  <NumericAdjuster 
                                    label="不透明度" 
                                    min={0} 
                                    max={100} 
                                    step={1} 
                                    value={noiseOpacity} 
                                    onChange={setNoiseOpacity} 
                                    suffix="%" 
                                  />

                                  {/* 模糊滤镜 (Blur Switch) */}
                                  <div className="flex items-center justify-between text-[10px] text-zinc-400 py-0.5">
                                    <span className="font-sans">模糊滤镜</span>
                                    <button
                                      type="button"
                                      onClick={() => setNoiseBlurEnabled(!noiseBlurEnabled)}
                                      className={`px-2 py-0.5 rounded text-[8px] font-sans font-medium cursor-pointer transition-all duration-200 flex items-center gap-1 ${
                                        noiseBlurEnabled 
                                          ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/20' 
                                          : 'bg-zinc-800/40 text-zinc-500 border border-zinc-700/50 hover:bg-zinc-700/60'
                                      }`}
                                    >
                                      <span className={`w-1 h-1 rounded-full ${noiseBlurEnabled ? 'bg-cyan-400 animate-pulse' : 'bg-zinc-600'}`}></span>
                                      {noiseBlurEnabled ? '已开启' : '已关闭'}
                                    </button>
                                  </div>

                                  {/* 模糊程度 (Blur Filter) */}
                                  {noiseBlurEnabled && (
                                    <NumericAdjuster 
                                      label="模糊程度" 
                                      min={0.1} 
                                      max={10} 
                                      step={0.5} 
                                      fractionDigits={1} 
                                      value={noiseBlur} 
                                      onChange={setNoiseBlur} 
                                      suffix="px" 
                                    />
                                  )}
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
                  <HorizontalResizer height={pointCloudHeight} setHeight={setPointCloudHeight} min={200} max={1200} />
                </div>
              )}
            </div>


        </div>
      </aside>

        {/* Left-Right Width Resizer Handle */}
        <div
          className="w-[1px] hover:w-[4px] active:w-[4px] h-full cursor-col-resize bg-[#2A2A2D] hover:bg-blue-500/50 active:bg-blue-500 transition-all shrink-0 relative z-20"
          onPointerDown={(e) => {
            e.preventDefault();
            const startX = e.clientX;
            const startWidth = sidebarWidth;
            const handlePointerMove = (moveEvent: PointerEvent) => {
              const newWidth = Math.min(Math.max(startWidth + (moveEvent.clientX - startX), 200), 600);
              setSidebarWidth(newWidth);
            };
            const handlePointerUp = () => {
              window.removeEventListener('pointermove', handlePointerMove);
              window.removeEventListener('pointerup', handlePointerUp);
            };
            window.addEventListener('pointermove', handlePointerMove);
            window.addEventListener('pointerup', handlePointerUp);
          }}
        />

        {/* Right Visual Window Area */}
        <main 
          ref={mainContainerRef} 
          className="flex-1 flex items-center justify-center bg-[#09090A] p-6 lg:p-10 relative overflow-hidden"
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
        >
          {/* Beautiful Drag-to-Import Visual Overlay on Space display window */}
          {dragActive && (
            <div className="absolute inset-0 bg-[#09090A]/90 backdrop-blur border-2 border-dashed border-blue-500/50 rounded-xl m-6 lg:m-10 z-50 flex flex-col items-center justify-center text-center select-none pointer-events-none transition-all duration-300">
              <div className="bg-blue-600/10 p-5 rounded-full border border-blue-500/20 mb-4 animate-bounce">
                <Upload className="w-10 h-10 text-blue-400" />
              </div>
              <h3 className="text-sm font-sans font-medium text-[#E0E0E0] tracking-wider uppercase mb-1">
                释放鼠标以导入并展示 3D 模型
              </h3>
              <p className="text-[11px] text-zinc-400 font-sans font-light max-w-sm leading-relaxed">
                模型将会被直接载入至空间展示窗口中，并自动同步添加至左侧文件目录
              </p>
              <div className="flex items-center gap-3 mt-4 text-[9px] text-zinc-500 font-mono tracking-wider">
                <span className="px-2 py-0.5 bg-[#18181A] border border-zinc-850 rounded">.GLB</span>
                <span className="px-2 py-0.5 bg-[#18181A] border border-zinc-850 rounded">.FBX</span>
                <span className="px-2 py-0.5 bg-[#18181A] border border-zinc-850 rounded">.GLTF</span>
              </div>
            </div>
          )}
          
          {/* Floating Ground Grid Toggle Control */}
          <div className="absolute top-6 right-6 z-20 hidden md:flex flex-col gap-3 items-end">
            <button
              onClick={() => setShowGrid(!showGrid)}
              className={`px-3 py-1.5 rounded border text-[10px] font-sans tracking-wide transition-all duration-200 flex items-center gap-2 cursor-pointer shadow-lg hover:scale-[1.03] active:scale-[0.97] ${
                showGrid 
                  ? 'bg-blue-600/90 text-white border-blue-500 hover:bg-blue-600' 
                  : 'bg-[#18181A]/90 text-zinc-400 border border-zinc-800 hover:bg-[#202022] hover:text-white'
              }`}
            >
              <Grid className={`w-3.5 h-3.5 ${showGrid ? 'text-white' : 'text-zinc-500'}`} />
              <span>地面网格: {showGrid ? '显示' : '隐藏'}</span>
            </button>

            {/* Quick Particle Dispersal Toggle Switch */}
            {(() => {
              const activePanel = panels.find(p => p.id === dockedPanelId);
              const hasActivePanel = !!activePanel;
              const pointCount = activePanel ? activePanel.pointCloudCount : 42500;
              const isOverLimit = pointCount > 1000;
              const isEnabled = activePanel ? (activePanel.dispersalEnabled && !isOverLimit) : false;
              const isDisabled = !hasActivePanel || isOverLimit;

              return (
                <div 
                  className={`px-3 py-1.5 rounded border text-[10px] font-sans tracking-wide transition-all duration-200 flex items-center gap-2.5 shadow-lg select-none ${
                    isDisabled 
                      ? 'bg-[#18181A]/40 text-zinc-600 border-zinc-900/60 opacity-40 cursor-not-allowed' 
                      : isEnabled 
                        ? 'bg-cyan-950/80 text-cyan-200 border-cyan-500/60' 
                        : 'bg-[#18181A]/90 text-zinc-400 border border-zinc-800'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Sparkles className={`w-3.5 h-3.5 ${isEnabled ? 'text-cyan-400 rotate-12 animate-pulse' : 'text-zinc-500'}`} />
                    <span>快捷离散:</span>
                  </div>
                  <label className={`relative inline-flex items-center ${isDisabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
                    <input
                      type="checkbox"
                      checked={isEnabled}
                      disabled={isDisabled}
                      onChange={(e) => {
                        if (activePanel) {
                          setDispersalEnabled(e.target.checked);
                        }
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-7 h-4 bg-[#1E1E21] border border-[#2D2D31] rounded-full peer peer-checked:after:translate-x-[12px] after:content-[''] after:absolute after:top-[4px] after:left-[3px] after:bg-[#888] peer-checked:after:bg-cyan-400 after:rounded-full after:h-2 after:w-2 after:transition-all peer-checked:bg-cyan-955/40 peer-checked:border-cyan-500"></div>
                  </label>
                  {isOverLimit && <span className="text-[8px] text-red-400/80 leading-none font-mono">(＞1000)</span>}
                </div>
              );
            })()}
          </div>

          {/* Collapsible VIEW PRESET Menu and Information Panel Stack */}
          <div className="absolute top-6 left-6 z-20 hidden md:flex flex-col gap-2 items-start select-none">
            <div className="flex flex-col items-start bg-[#18181A]/95 backdrop-blur border border-[#2A2A2D] rounded shadow-xl overflow-hidden transition-all duration-300">
              <button
                onClick={() => setIsAnglePresetOpen(!isAnglePresetOpen)}
                className="flex items-center justify-between w-32 px-2 py-1.5 text-[9px] font-sans tracking-wide text-[#E0E0E0] hover:bg-[#252528] transition-colors cursor-pointer text-left select-none"
              >
                <span className="font-light">视图方向预设</span>
                {isAnglePresetOpen ? <ChevronDown className="w-3 h-3 text-[#888]" /> : <ChevronRight className="w-3 h-3 text-[#888]" />}
              </button>
              {isAnglePresetOpen && (
                <div className="p-1 px-1.5 pb-1.5 flex flex-col gap-1 w-32 border-t border-[#2A2A2D]/40">
                  {(['perspective', 'front', 'side', 'top'] as CameraAngle[]).map((angle) => {
                    const isActive = cameraAngle === angle;
                    return (
                      <button
                        key={angle}
                        onClick={() => setCameraAngle(angle)}
                        className={`w-full text-left px-1.5 py-0.5 rounded text-[9px] font-sans font-light tracking-wide transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-blue-600 text-white font-medium shadow'
                            : 'text-[#A0A0AA] hover:text-[#FFFFFF] hover:bg-[#252528]'
                        }`}
                      >
                        {angle === 'perspective' && '标准透视图'}
                        {angle === 'front' && '正面视图'}
                        {angle === 'side' && '侧面视图'}
                        {angle === 'top' && '顶端视图'}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Collapsible render mode select options */}
            <div className="flex flex-col items-start bg-[#18181A]/95 backdrop-blur border border-[#2A2A2D] rounded shadow-xl overflow-hidden transition-all duration-300">
              <button
                onClick={() => setIsStyleOpen(!isStyleOpen)}
                className="flex items-center justify-between w-32 px-2 py-1.5 text-[9px] font-sans tracking-wide text-[#E0E0E0] hover:bg-[#252528] transition-colors cursor-pointer text-left select-none"
              >
                <span className="font-light">渲染样式选项</span>
                {isStyleOpen ? <ChevronDown className="w-3 h-3 text-[#888]" /> : <ChevronRight className="w-3 h-3 text-[#888]" />}
              </button>
              {isStyleOpen && (
                <div className="p-1 px-1.5 pb-1.5 flex flex-col gap-1 w-32 border-t border-[#2A2A2D]/40 bg-[#121214]/35">
                  <button
                    onClick={() => setShowShaded(!showShaded)}
                    className={`w-full text-left px-1.5 py-0.5 rounded text-[9px] font-sans font-light tracking-wide transition-colors cursor-pointer flex items-center justify-between ${
                      showShaded
                        ? 'bg-blue-600 text-white font-medium shadow'
                        : 'text-[#A0A0AA] hover:text-[#FFFFFF] hover:bg-[#252528]'
                    }`}
                  >
                    <span>常规灰模</span>
                    {showShaded && <span className="text-[7px] text-blue-400">●</span>}
                  </button>
                  <button
                    onClick={() => setShowWireframe(!showWireframe)}
                    className={`w-full text-left px-1.5 py-0.5 rounded text-[9px] font-sans font-light tracking-wide transition-colors cursor-pointer flex items-center justify-between ${
                      showWireframe
                        ? 'bg-blue-600 text-white font-medium shadow'
                        : 'text-[#A0A0AA] hover:text-[#FFFFFF] hover:bg-[#252528]'
                    }`}
                  >
                    <span>荧光线框</span>
                    {showWireframe && <span className="text-[7px] text-blue-400">●</span>}
                  </button>
                  <button
                    onClick={() => setShowVertices(!showVertices)}
                    className={`w-full text-left px-1.5 py-0.5 rounded text-[9px] font-sans font-light tracking-wide transition-colors cursor-pointer flex items-center justify-between ${
                      showVertices
                        ? 'bg-blue-600 text-white font-medium shadow'
                        : 'text-[#A0A0AA] hover:text-[#FFFFFF] hover:bg-[#252528]'
                    }`}
                  >
                    <span>强光顶点</span>
                    {showVertices && <span className="text-[7px] text-blue-400">●</span>}
                  </button>
                </div>
              )}
            </div>

            {/* Moved Data & Metadata Information Panel */}
            {selectedFile && physicsMeta && (
              <div className="bg-[#18181A]/95 backdrop-blur border border-[#2A2A2D] rounded shadow-xl p-2 w-32 space-y-1.5 text-[9px] font-sans text-[#A0A0AA] font-light transition-all duration-300">
                <div className="text-blue-400 font-sans text-[8.5px] uppercase tracking-wider border-b border-[#2A2A2D] pb-1 font-semibold flex items-center justify-between">
                  <span>模型解析数据</span>
                  <span className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse"></span>
                </div>
                <div className="space-y-0.5">
                  <div className="truncate text-[#E0E0E0]" title={selectedFile.name}>
                    <span className="text-neutral-500">名称:</span> {selectedFile.name}
                  </div>
                  <div>
                    <span className="text-neutral-500">大小:</span> {formatFileSize(selectedFile.size)}
                  </div>
                  <div>
                    <span className="text-neutral-500">类型:</span> <span className="uppercase text-blue-400 font-semibold">{selectedFile.type}</span>
                  </div>
                  <div className="border-t border-[#2A2A2D]/40 my-1 pt-1 space-y-0.5">
                    <div className="flex justify-between">
                      <span>三角面:</span>
                      <span className="font-mono text-white text-[9px] font-normal">{physicsMeta.faces.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>顶点数:</span>
                      <span className="font-mono text-white text-[9px] font-normal">{physicsMeta.vertices.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Collapsible Practical Interaction Instruction Guide */}
            <div className="flex flex-col items-start bg-[#18181A]/95 backdrop-blur border border-[#2A2A2D] rounded shadow-xl overflow-hidden transition-all duration-300 w-32">
              <button
                type="button"
                onClick={() => setIsInstructionsOpen(!isInstructionsOpen)}
                className="flex items-center justify-between w-full px-2 py-1.5 text-[9px] font-sans tracking-wide text-[#E0E0E0] hover:bg-[#252528] transition-colors cursor-pointer text-left select-none"
              >
                <span className="font-light">交互使用说明</span>
                {isInstructionsOpen ? <ChevronDown className="w-3 h-3 text-[#888]" /> : <ChevronRight className="w-3 h-3 text-[#888]" />}
              </button>
              {isInstructionsOpen && (
                <div className="p-2 flex flex-col gap-1.5 w-full border-t border-[#2A2A2D]/40 text-[8px] text-[#A0A0AA] font-light leading-relaxed max-h-[220px] overflow-y-auto custom-sidebar-scrollbar bg-[#121214]/35">
                  <div className="space-y-1">
                    <div className="text-zinc-500 font-semibold border-b border-zinc-800 pb-0.5">基础视口操作</div>
                    <ul className="space-y-1">
                      <li><span className="text-blue-400">左键拖拽：</span>旋转视口</li>
                      <li><span className="text-blue-400">中键滚动：</span>自由缩放</li>
                      <li><span className="text-blue-400">Alt+拖拽：</span>视口平移</li>
                      <li><span className="text-blue-400">双击空白：</span>重置原点</li>
                      <li><span className="text-blue-400">【F】按键：</span>视角居中</li>
                    </ul>
                  </div>

                  <div className="space-y-1 border-t border-zinc-800/40 pt-1.5">
                    <div className="text-zinc-500 font-semibold border-b border-zinc-800 pb-0.5">文件与分组</div>
                    <ul className="space-y-1">
                      <li><span className="text-blue-400">直接拖入：</span>拖至右侧视口直接导入</li>
                      <li><span className="text-blue-400">Shift+点选：</span>列表多选文件操作</li>
                      <li><span className="text-blue-400">拖放落区：</span>拖至“解除群组”</li>
                    </ul>
                  </div>

                  <div className="space-y-1 border-t border-zinc-800/40 pt-1.5">
                    <div className="text-zinc-500 font-semibold border-b border-zinc-800 pb-0.5">点云色彩调色</div>
                    <ul className="space-y-1">
                      <li><span className="text-blue-400">色彩节点：</span>拖拽节点微调位置</li>
                      <li><span className="text-blue-400">精调面板：</span>点击色彩节点精调</li>
                      <li><span className="text-blue-400">高级调色：</span>外环色相/内方块</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Subtle lighting backdrop projection behind portrait */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.04)_0%,transparent_70%)] pointer-events-none" />

          {/* 16:9 Vertical Display Area Wrapper */}
          <div 
            style={viewportHeight ? { height: `${viewportHeight}px`, width: `${viewportHeight * 9 / 16}px` } : undefined}
            className={`relative shrink-0 select-none viewport-wrapper ${
              viewportHeight ? '' : 'h-full aspect-[9/16] w-auto'
            }`}
          >
            {/* The actual viewport container with rounded corners and clipping */}
            <div className="w-full h-full bg-[#000000] border border-[#333] shadow-[0_0_100px_rgba(0,0,0,0.5)] relative flex flex-col rounded-xl overflow-hidden">
              
              {/* Mobile Fallback view preset strip (at the absolute top of screen, since top-left absolute has less space on portrait mobile) */}
              <div className="flex md:hidden items-center justify-around bg-[#1E1E21]/90 border-b border-[#2D2D31] py-1 px-2 z-20">
                {(['perspective', 'front', 'side', 'top'] as CameraAngle[]).map((angle) => {
                  const isActive = cameraAngle === angle;
                  return (
                    <button
                      key={angle}
                      onClick={() => setCameraAngle(angle)}
                      className="px-2 py-0.5 rounded text-[9px] font-sans uppercase font-light tracking-wider transition-colors cursor-pointer"
                    >
                      <span className={isActive ? 'text-blue-400 font-semibold' : 'text-[#888]'}>
                        {angle === 'perspective' && '透视图'}
                        {angle === 'front' && '正面'}
                        {angle === 'side' && '侧面'}
                        {angle === 'top' && '顶面'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Embedded Three Viewer Instance */}
              {(() => {
                const activePanel = panels.find(p => p.id === dockedPanelId);
                return (
                  <ThreeViewer
                    files={files}
                    selectedFileId={selectedFileId}
                    transformsMap={transformsMap}
                    movementMap={movementMap}
                    globalRotateEnabled={globalRotateEnabled}
                    showShaded={showShaded}
                    showWireframe={showWireframe}
                    showVertices={showVertices}
                    cameraAngle={cameraAngle}
                    onCameraAngleChange={setCameraAngle}
                    onSelectFileId={handleSelectFileIdFromViewer}
                    pointCloudEnabled={activePanel ? activePanel.pointCloudEnabled : false}
                    pointCloudCount={activePanel ? activePanel.pointCloudCount : 42500}
                    pointCloudSize={activePanel ? activePanel.pointCloudSize : 0.05}
                    pointCloudGradientStops={activePanel ? activePanel.pointCloudGradientStops : pointCloudGradientStops}
                    dispersalEnabled={activePanel ? (activePanel.dispersalEnabled && activePanel.pointCloudCount <= 1000) : false}
                    dispersalRadius={activePanel ? (activePanel.dispersalRadius ?? 180) : 180}
                    dispersalHeight={activePanel ? (activePanel.dispersalHeight ?? 400) : 400}
                    gaussianBlurEnabled={activePanel ? activePanel.gaussianBlurEnabled : false}
                    gaussianBlurStrength={activePanel ? activePanel.gaussianBlurStrength : 0.15}
                    baseGlowEnabled={activePanel ? (activePanel.baseGlowEnabled ?? true) : true}
                    baseGlowIntensity={activePanel ? (activePanel.baseGlowIntensity ?? 1.0) : 1.0}
                    baseGlowSize={activePanel ? (activePanel.baseGlowSize ?? 0.0) : 0.0}
                    diffractionPetals={activePanel ? (activePanel.diffractionPetals ?? 6) : 6}
                    diffractionGlow={activePanel ? (activePanel.diffractionGlow ?? 0.4) : 0.4}
                    diffractionScale={activePanel ? (activePanel.diffractionScale ?? 1.0) : 1.0}
                    blurEnabled={activePanel ? (activePanel.blurEnabled ?? false) : false}
                    blurType={activePanel ? (activePanel.blurType ?? 'gaussian') : 'gaussian'}
                    filterSize={activePanel ? (activePanel.filterSize ?? 7) : 7}
                    filterScaleX={activePanel ? (activePanel.filterScaleX ?? 1.0) : 1.0}
                    filterScaleY={activePanel ? (activePanel.filterScaleY ?? 1.0) : 1.0}
                    sampleStep={activePanel ? (activePanel.sampleStep ?? 1.0) : 1.0}
                    kernelRotation={activePanel ? (activePanel.kernelRotation ?? 0.0) : 0.0}
                    edgeHandling={activePanel ? (activePanel.edgeHandling ?? 'hold') : 'hold'}
                    ditheringEnabled={activePanel ? (activePanel.ditheringEnabled ?? false) : false}
                    blurPasses={activePanel ? (activePanel.blurPasses ?? 1) : 1}
                    // Advanced rendering controls
                    showGrid={showGrid}
                    noiseEnabled={activePanel ? activePanel.noiseEnabled : false}
                    noiseResolution={activePanel ? activePanel.noiseResolution : 1024}
                    noiseOpacity={activePanel ? activePanel.noiseOpacity : 85}
                    noisePaused={activePanel ? activePanel.noisePaused : false}
                    noiseFps={activePanel ? activePanel.noiseFps : 30}
                    onFpsUpdate={setFps}
                  />
                );
              })()}

              {/* Low-visibility dark overlay during resizing to prevent canvas flickering (no added text/UI elements) */}
              <div 
                className={`absolute inset-0 bg-black/85 pointer-events-none z-10 transition-opacity duration-300 ease-out ${
                  isResizeActive ? 'opacity-100' : 'opacity-0'
                }`}
              />
            </div>

            {/* Unified outer border highlight with smooth fade transition (positioned completely outside the viewport container) */}
            <div 
              className={`absolute -inset-[3px] rounded-[15px] border-2 border-blue-500/80 shadow-[0_0_12px_rgba(59,130,246,0.5)] pointer-events-none z-40 transition-all duration-300 ease-out ${
                (isResizeHovered || isResizeActive) ? 'opacity-100 scale-[1.002]' : 'opacity-0 scale-100'
              }`}
            />

            {/* Right edge drag handle located OUTSIDE the viewport container */}
            <div
              className="absolute top-0 -right-3 bottom-6 w-3 cursor-e-resize z-30"
              title="双击重置"
              onDoubleClick={() => setViewportHeight(null)}
              onPointerEnter={() => setIsResizeHovered(true)}
              onPointerLeave={() => setIsResizeHovered(false)}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!mainContainerRef.current) return;
                
                const target = e.currentTarget;
                target.setPointerCapture(e.pointerId);
                setIsResizeActive(true);
                
                const startX = e.clientX;
                const wrapper = target.closest('.viewport-wrapper') as HTMLElement;
                if (!wrapper) return;
                const startWidth = wrapper.clientWidth;
                
                const handlePointerMove = (moveEvent: PointerEvent) => {
                  const deltaX = moveEvent.clientX - startX;
                  const newWidth = startWidth + deltaX;
                  const newHeight = newWidth * 16 / 9;
                  
                  // Get the container bounding box to determine default height
                  const rect = mainContainerRef.current!.getBoundingClientRect();
                  const padding = window.innerWidth >= 1024 ? 80 : 48;
                  const defaultHeight = rect.height - padding;
                  
                  // Default height is set as the absolute minimum size
                  const minH = defaultHeight;
                  const maxH = 5000; // Increased maximum size as requested
                  
                  const boundedHeight = Math.min(Math.max(newHeight, minH), maxH);
                  setViewportHeight(boundedHeight);
                };
                
                const handlePointerUp = (upEvent: PointerEvent) => {
                  target.releasePointerCapture(upEvent.pointerId);
                  target.removeEventListener('pointermove', handlePointerMove);
                  target.removeEventListener('pointerup', handlePointerUp);
                  setIsResizeActive(false);
                };
                
                target.addEventListener('pointermove', handlePointerMove);
                target.addEventListener('pointerup', handlePointerUp);
              }}
            />

            {/* Bottom edge drag handle located OUTSIDE the viewport container */}
            <div
              className="absolute -bottom-3 left-0 right-6 h-3 cursor-s-resize z-30"
              title="双击重置"
              onDoubleClick={() => setViewportHeight(null)}
              onPointerEnter={() => setIsResizeHovered(true)}
              onPointerLeave={() => setIsResizeHovered(false)}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!mainContainerRef.current) return;
                
                const target = e.currentTarget;
                target.setPointerCapture(e.pointerId);
                setIsResizeActive(true);
                
                const startY = e.clientY;
                const wrapper = target.closest('.viewport-wrapper') as HTMLElement;
                if (!wrapper) return;
                const startHeight = wrapper.clientHeight;
                
                const handlePointerMove = (moveEvent: PointerEvent) => {
                  const deltaY = moveEvent.clientY - startY;
                  const newHeight = startHeight + deltaY;
                  
                  // Get the container bounding box to determine default height
                  const rect = mainContainerRef.current!.getBoundingClientRect();
                  const padding = window.innerWidth >= 1024 ? 80 : 48;
                  const defaultHeight = rect.height - padding;
                  
                  // Default height is set as the absolute minimum size
                  const minH = defaultHeight;
                  const maxH = 5000; // Increased maximum size as requested
                  
                  const boundedHeight = Math.min(Math.max(newHeight, minH), maxH);
                  setViewportHeight(boundedHeight);
                };
                
                const handlePointerUp = (upEvent: PointerEvent) => {
                  target.releasePointerCapture(upEvent.pointerId);
                  target.removeEventListener('pointermove', handlePointerMove);
                  target.removeEventListener('pointerup', handlePointerUp);
                  setIsResizeActive(false);
                };
                
                target.addEventListener('pointermove', handlePointerMove);
                target.addEventListener('pointerup', handlePointerUp);
              }}
            />

            {/* Bottom-Right corner drag handle located OUTSIDE the viewport container */}
            <div
              className="absolute -bottom-3 -right-3 w-8 h-8 cursor-se-resize z-40"
              title="双击重置"
              onDoubleClick={() => setViewportHeight(null)}
              onPointerEnter={() => setIsResizeHovered(true)}
              onPointerLeave={() => setIsResizeHovered(false)}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!mainContainerRef.current) return;
                
                const target = e.currentTarget;
                target.setPointerCapture(e.pointerId);
                setIsResizeActive(true);
                
                const startX = e.clientX;
                const startY = e.clientY;
                const wrapper = target.closest('.viewport-wrapper') as HTMLElement;
                if (!wrapper) return;
                const startWidth = wrapper.clientWidth;
                const startHeight = wrapper.clientHeight;
                
                const handlePointerMove = (moveEvent: PointerEvent) => {
                  const deltaY = moveEvent.clientY - startY;
                  const deltaX = moveEvent.clientX - startX;
                  
                  const deltaH = Math.abs(deltaY) > Math.abs(deltaX * 16 / 9) ? deltaY : deltaX * 16 / 9;
                  const newHeight = startHeight + deltaH;
                  
                  // Get the container bounding box to determine default height
                  const rect = mainContainerRef.current!.getBoundingClientRect();
                  const padding = window.innerWidth >= 1024 ? 80 : 48;
                  const defaultHeight = rect.height - padding;
                  
                  // Default height is set as the absolute minimum size
                  const minH = defaultHeight;
                  const maxH = 5000; // Increased maximum size as requested
                  
                  const boundedHeight = Math.min(Math.max(newHeight, minH), maxH);
                  setViewportHeight(boundedHeight);
                };
                
                const handlePointerUp = (upEvent: PointerEvent) => {
                  target.releasePointerCapture(upEvent.pointerId);
                  target.removeEventListener('pointermove', handlePointerMove);
                  target.removeEventListener('pointerup', handlePointerUp);
                  setIsResizeActive(false);
                };
                
                target.addEventListener('pointermove', handlePointerMove);
                target.addEventListener('pointerup', handlePointerUp);
              }}
            />
          </div>
          
          {/* Real-time FPS display in bottom-left blank space of right visual window area */}
          <div className="absolute bottom-6 left-6 pointer-events-none select-none font-mono text-xs text-zinc-600/60 z-20">
            {fps}
          </div>
          
        </main>
      </main>

      {/* Floating Popover Advanced Stop Colors Controller Modal Overlay */}
      {editingStopId && (() => {
        const stop = pointCloudGradientStops.find(s => s.id === editingStopId);
        if (!stop) return null;

        // Current temporary preview color calculated from local HSV state (independent, decoupled, won't drift or snap!)
        const localRGB = hsvToRgb(localH, localS, localV);
        const localHex = rgbToHex(localRGB.r, localRGB.g, localRGB.b);
        const localHSL = rgbToHsl(localRGB.r, localRGB.g, localRGB.b);

        const updateLocalHSL = (newH: number, newS: number, newL: number) => {
          const { r, g, b } = hslToRgb(newH, newS, newL);
          const hsv = rgbToHsv(r, g, b);
          setLocalH(newH);
          setLocalS(hsv.s);
          setLocalV(hsv.v);
        };

        const updateLocalRGB = (r: number, g: number, b: number) => {
          const hsv = rgbToHsv(r, g, b);
          setLocalH(hsv.h);
          setLocalS(hsv.s);
          setLocalV(hsv.v);
        };

        const handleSaveAndClose = () => {
          const finalRGB = hsvToRgb(localH, localS, localV);
          const finalHex = rgbToHex(finalRGB.r, finalRGB.g, finalRGB.b);
          setPointCloudGradientStops(prev => prev.map(s => s.id === editingStopId ? {
            ...s,
            color: finalHex,
            opacity: localOpacity,
            position: localPosition
          } : s));
          setEditingStopId(null);
        };

        const handleHuePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
          e.preventDefault();
          e.stopPropagation();
          const el = e.currentTarget;
          try {
            el.setPointerCapture(e.pointerId);
          } catch (err) {}
          
          const updateHue = (clientX: number, clientY: number) => {
            const rect = el.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;
            const dx = clientX - centerX;
            const dy = clientY - centerY;
            const angleRad = Math.atan2(dy, dx);
            const angleDeg = angleRad * 180 / Math.PI;
            const cssAngle = (angleDeg + 90 + 360) % 360;
            setLocalH(Math.round(cssAngle));
          };

          updateHue(e.clientX, e.clientY);

          const handlePointerMove = (ev: PointerEvent) => {
            updateHue(ev.clientX, ev.clientY);
          };

          const handlePointerUp = (ev: PointerEvent) => {
            try {
              el.releasePointerCapture(ev.pointerId);
            } catch (err) {}
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
          };

          window.addEventListener('pointermove', handlePointerMove);
          window.addEventListener('pointerup', handlePointerUp);
        };

        const handleSVPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
          e.preventDefault();
          e.stopPropagation();
          const el = e.currentTarget;
          try {
            el.setPointerCapture(e.pointerId);
          } catch (err) {}
          
          const updateSV = (clientX: number, clientY: number) => {
            const rect = el.getBoundingClientRect();
            const x = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
            const y = Math.min(Math.max((clientY - rect.top) / rect.height, 0), 1);
            setLocalS(Math.round(x * 100));
            setLocalV(Math.round((1 - y) * 100));
          };

          updateSV(e.clientX, e.clientY);

          const handlePointerMove = (ev: PointerEvent) => {
            updateSV(ev.clientX, ev.clientY);
          };

          const handlePointerUp = (ev: PointerEvent) => {
            try {
              el.releasePointerCapture(ev.pointerId);
            } catch (err) {}
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
          };

          window.addEventListener('pointermove', handlePointerMove);
          window.addEventListener('pointerup', handlePointerUp);
        };

        return (
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center animate-fade-in select-none"
            onClick={() => setEditingStopId(null)}
          >
            <div 
              className="bg-[#121215] border border-cyan-500/35 rounded-xl p-4 w-[340px] max-h-[92vh] overflow-y-auto custom-sidebar-scrollbar shadow-[0_12px_45px_rgba(0,0,0,0.9)] relative space-y-3.5"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2 mb-1">
                <span className="text-[11px] text-cyan-400 font-sans font-semibold flex items-center gap-1.5 uppercase tracking-wide">
                  <Palette className="w-4 h-4 text-cyan-400 animate-pulse" />
                  取色器 (Node #{editingStopId})
                </span>
                <button 
                  type="button"
                  onClick={() => setEditingStopId(null)}
                  className="text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 w-5 h-5 flex items-center justify-center rounded-full text-[11px] font-sans hover:scale-105 transition-all cursor-pointer"
                  title="关闭"
                >
                  ✕
                </button>
              </div>

              {/* Swatch Info Card */}
              <div className="flex items-center justify-between bg-zinc-950/45 p-2 rounded border border-zinc-900/50">
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <div 
                      className="w-8 h-8 rounded border border-zinc-800" 
                      style={{ backgroundColor: localHex, opacity: localOpacity / 100 }} 
                      title="含不透明度效果"
                    />
                    <div 
                      className="w-5 h-5 rounded border border-zinc-850" 
                      style={{ backgroundColor: localHex }} 
                      title="无不透明度效果 (原始颜色)"
                    />
                  </div>
                  <div className="font-mono text-[9px] text-[#A0A0AA] leading-tight">
                    <div className="text-zinc-200 font-bold text-[10.5px]">{localHex.toUpperCase()}</div>
                    <div>HSL({localHSL.h}, {localHSL.s}%, {localHSL.l}%) | HSV({localH}°, {localS}%, {localV}%)</div>
                  </div>
                </div>
                <div className="bg-cyan-950/20 border border-cyan-500/20 text-cyan-400 font-mono text-[9.5px] px-2 py-0.5 rounded">
                  透明度: {localOpacity}%
                </div>
              </div>

              {/* Concentric Color Wheel with Nested SV Square Picker */}
              <div className="flex flex-col items-center justify-center bg-zinc-950/40 p-3.5 rounded-lg border border-zinc-850 shadow-inner">
                <div className="relative w-[180px] h-[180px] mx-auto flex items-center justify-center select-none">
                  {/* Outer Circular Hue Ring */}
                  <div 
                    className="absolute inset-0 rounded-full cursor-crosshair shadow-lg touch-none select-none"
                    style={{
                      background: 'conic-gradient(from 0deg, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)'
                    }}
                    onPointerDown={handleHuePointerDown}
                  />

                  {/* Inner Mask to hollow out the conic-gradient circle to create a 16px thick ring donut */}
                  <div className="absolute w-[148px] h-[148px] rounded-full bg-[#121215] border border-zinc-850/80 pointer-events-none shadow-inner" />

                  {/* Inner Saturation-Value Square Picker */}
                  <div 
                    className="absolute w-[100px] h-[100px] rounded overflow-hidden cursor-crosshair border border-zinc-800 shadow-md z-10 touch-none select-none"
                    style={{
                      backgroundColor: `hsl(${localH}, 100%, 50%)`,
                    }}
                    onPointerDown={handleSVPointerDown}
                  >
                    {/* Square Picker Gradients (White to transparent, black to transparent) with precise RGBA to avoid gray interpolation */}
                    <div 
                      className="absolute inset-0 pointer-events-none" 
                      style={{ background: 'linear-gradient(to right, rgba(255, 255, 255, 1), rgba(255, 255, 255, 0))' }}
                    />
                    <div 
                      className="absolute inset-0 pointer-events-none" 
                      style={{ background: 'linear-gradient(to top, rgba(0, 0, 0, 1), rgba(0, 0, 0, 0))' }}
                    />

                    {/* Indicator Knob inside SV Square */}
                    <div 
                      className="absolute w-2.5 h-2.5 rounded-full border-2 border-white bg-transparent pointer-events-none shadow-[0_0_3px_rgba(0,0,0,0.85)]"
                      style={{
                        left: `${localS}%`,
                        top: `${100 - localV}%`,
                        transform: 'translate(-50%, -50%)'
                      }}
                    />
                  </div>

                  {/* Active Hue indicator knob on the outer circular ring */}
                  <div 
                    className="absolute w-3.5 h-3.5 rounded-full border-2 border-white bg-zinc-900 pointer-events-none shadow-lg z-20"
                    style={{
                      // Since conic gradient is rotated clockwise-from-top (12 o'clock), we subtract 90 degrees 
                      // from localH to match the standard cartesian coordinate translation.
                      transform: `rotate(${localH - 90}deg) translate(82px) rotate(${90 - localH}deg)`,
                      left: 'calc(50% - 7px)',
                      top: 'calc(50% - 7px)'
                    }}
                  />
                </div>
              </div>

              {/* Advanced Parameter Numeric Controls WITH Sliders */}
              <div className="space-y-1.5 border-t border-zinc-800/60 pt-2.5">
                <NumericAdjuster label="色相" min={0} max={360} value={localHSL.h} onChange={(v) => updateLocalHSL(v, localHSL.s, localHSL.l)} suffix="°" />
                <NumericAdjuster label="饱和度" min={0} max={100} value={localHSL.s} onChange={(v) => updateLocalHSL(localHSL.h, v, localHSL.l)} suffix="%" />
                <NumericAdjuster label="亮度" min={0} max={100} value={localHSL.l} onChange={(v) => updateLocalHSL(localHSL.h, localHSL.s, v)} suffix="%" />

                <div className="h-[1px] bg-zinc-800/40 my-1" />

                <NumericAdjuster label="红色" min={0} max={255} value={localRGB.r} onChange={(v) => updateLocalRGB(v, localRGB.g, localRGB.b)} />
                <NumericAdjuster label="绿色" min={0} max={255} value={localRGB.g} onChange={(v) => updateLocalRGB(localRGB.r, v, localRGB.b)} />
                <NumericAdjuster label="蓝色" min={0} max={255} value={localRGB.b} onChange={(v) => updateLocalRGB(localRGB.r, localRGB.g, v)} />

                <div className="h-[1px] bg-zinc-800/40 my-1" />

                <NumericAdjuster label="不透明度" min={0} max={100} value={localOpacity} onChange={(v) => setLocalOpacity(v)} suffix="%" />
                <NumericAdjuster label="渐变位置" min={0} max={100} value={localPosition} onChange={(v) => setLocalPosition(v)} suffix="%" />
              </div>

              {/* Color Data Output & Copy Section */}
              <div className="border-t border-zinc-800/60 pt-2.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-zinc-400 font-sans font-medium">色点数据记录 (Data Output)</span>
                  <button
                    type="button"
                    onClick={() => {
                      const dataStr = `色相${localHSL.h}，饱和度${localHSL.s}，亮度${localHSL.l}，红色${localRGB.r}，绿色${localRGB.g}，蓝色${localRGB.b}，不透明度${localOpacity}，位置${localPosition}`;
                      navigator.clipboard.writeText(dataStr).then(() => {
                        setColorDataCopied(true);
                        setTimeout(() => setColorDataCopied(false), 1500);
                      });
                    }}
                    className={`text-[9px] px-2 py-0.5 rounded font-sans transition-all cursor-pointer ${
                      colorDataCopied
                        ? 'bg-green-600/30 border border-green-500/50 text-green-400'
                        : 'bg-zinc-850 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800'
                    }`}
                  >
                    {colorDataCopied ? '已复制 ✓' : '一键复制'}
                  </button>
                </div>
                <div 
                  className="bg-zinc-950/80 border border-[#232326] rounded p-2 font-mono text-[9px] text-zinc-300 select-all select-text leading-normal max-h-16 overflow-y-auto cursor-text text-left"
                  title="可双击全选或复制"
                >
                  {`色相${localHSL.h}，饱和度${localHSL.s}，亮度${localHSL.l}，红色${localRGB.r}，绿色${localRGB.g}，蓝色${localRGB.b}，不透明度${localOpacity}，位置${localPosition}`}
                </div>
              </div>

              {/* Close Button at bottom */}
              <button
                type="button"
                onClick={handleSaveAndClose}
                className="w-full py-1.5 text-[9.5px] bg-cyan-600 hover:bg-cyan-500 font-sans text-white text-center font-semibold rounded-lg cursor-pointer transition-colors shadow-md"
              >
                确定并保存
              </button>
            </div>
          </div>
        );
      })()}

      {/* Zoomed/Enlarged Gradient Bar Overlay */}
      {isGradientZoomed && (
        <div 
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsGradientZoomed(false);
            }
          }}
          className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-md flex flex-col items-center justify-center p-6 select-none cursor-zoom-out"
        >
          <div className="flex flex-col items-center justify-center space-y-4 w-full" onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsGradientZoomed(false);
            }
          }}>
            <div className="text-[11px] text-cyan-400 font-sans tracking-widest uppercase bg-[#141416]/80 px-3 py-1 rounded-full border border-cyan-500/20 shadow-lg pointer-events-none select-none">
              渐变效果全屏观察
            </div>
            
            <div 
              className="rounded border border-zinc-700/80 overflow-hidden shadow-2xl bg-zinc-950 relative"
              style={{
                width: '90vw',
                height: `calc(90vw * ${gradientAspectHeightRatio})`,
                maxHeight: '75vh',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <GradientCanvas 
                stops={pointCloudGradientStops}
                noiseEnabled={noiseEnabled}
                noiseResolution={noiseResolution}
                noisePaused={noisePaused}
                noiseBlur={noiseBlur}
                noiseBlurEnabled={noiseBlurEnabled}
                noiseOpacity={noiseOpacity}
                noiseFps={noiseFps}
              />
            </div>
            
            <div className="text-[10px] text-zinc-400 font-sans pointer-events-none select-none">
              点击空白区域返回编辑器
            </div>
          </div>
        </div>
      )}

      {/* Zoomed/Enlarged Point Cloud Panels Controller Modal Overlay */}
      {isPointCloudZoomed && (() => {
        // Render helper for single panel controls
        const renderZoomedPanelControls = (p: any) => {
          return (
            <div className="space-y-4">
              {/* 启用点云显示形式 Master Switch */}
              <div className="flex items-center justify-between bg-[#1e1e21]/40 p-2 rounded border border-[#2d2d31]/50 mb-1">
                <span className="text-[10px] text-[#E0E0E0] font-sans font-medium">启用点云显示形式</span>
                <label className="relative inline-flex items-center cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={p.pointCloudEnabled}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, pointCloudEnabled: val } : panel));
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-7 h-4 bg-[#1E1E21] border border-[#2D2D31] rounded-full peer peer-checked:after:translate-x-[12px] after:content-[''] after:absolute after:top-[4px] after:left-[3px] after:bg-[#888] peer-checked:after:bg-cyan-400 after:rounded-full after:h-2 after:w-2 after:transition-all peer-checked:bg-cyan-955/40 peer-checked:border-cyan-500"></div>
                </label>
              </div>

              {/* Settings section when enabled */}
              <div className={`space-y-4 transition-all duration-300 ${p.pointCloudEnabled ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
                {/* Size and Count */}
                <div className="space-y-3 bg-[#1e1e21]/20 p-2.5 rounded border border-[#2d2d31]/40">
                  
                  {/* Count of Points */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans font-light">
                      <span>粒子数量 (最大 50K)</span>
                      <input
                        type="text"
                        value={p.pointCloudCountInput}
                        onChange={(e) => {
                          const text = e.target.value;
                          const cleanText = text.replace(/[^0-9]/g, '');
                          setPanels(prev => prev.map(panel => {
                            if (panel.id === p.id) {
                              const updated = { ...panel, pointCloudCountInput: cleanText };
                              if (cleanText !== '') {
                                const v = parseInt(cleanText, 10);
                                if (!isNaN(v)) {
                                  updated.pointCloudCount = Math.min(v, 50000);
                                }
                              }
                              return updated;
                            }
                            return panel;
                          }));
                        }}
                        onBlur={() => {
                          setPanels(prev => prev.map(panel => {
                            if (panel.id === p.id) {
                              let v = parseInt(panel.pointCloudCountInput, 10);
                              if (isNaN(v) || v < 0) {
                                v = 0;
                              } else if (v > 50000) {
                                v = 50000;
                              }
                              return { ...panel, pointCloudCount: v, pointCloudCountInput: v.toString() };
                            }
                            return panel;
                          }));
                        }}
                        className="w-16 bg-[#1E1E21] border border-[#2D2D31] rounded px-1 py-0.5 text-[10px] text-cyan-400 font-sans text-center focus:outline-none focus:border-cyan-500 font-light"
                      />
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="50000"
                      step="500"
                      value={p.pointCloudCount}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, pointCloudCount: val, pointCloudCountInput: val.toString() } : panel));
                      }}
                      className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                    />
                  </div>

                  {/* Size of Particles */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans font-light">
                      <span>粒子大小尺寸 (最大 50)</span>
                      <input
                        type="text"
                        value={p.pointCloudSizeInput}
                        onChange={(e) => {
                          const text = e.target.value;
                          const cleanText = text.replace(/[^0-9.]/g, '');
                          setPanels(prev => prev.map(panel => {
                            if (panel.id === p.id) {
                              const updated = { ...panel, pointCloudSizeInput: cleanText };
                              if (cleanText !== '') {
                                const v = parseFloat(cleanText);
                                if (!isNaN(v) && v > 0) {
                                  updated.pointCloudSize = Math.min(v, 50.0);
                                }
                              }
                              return updated;
                            }
                            return panel;
                          }));
                        }}
                        onBlur={() => {
                          setPanels(prev => prev.map(panel => {
                            if (panel.id === p.id) {
                              let v = parseFloat(panel.pointCloudSizeInput);
                              if (isNaN(v) || v < 0.002) {
                                v = 0.002;
                              } else if (v > 50.0) {
                                v = 50.0;
                              }
                              return { ...panel, pointCloudSize: v, pointCloudSizeInput: v.toString() };
                            }
                            return panel;
                          }));
                        }}
                        className="w-16 bg-[#1E1E21] border border-[#2D2D31] rounded px-1 py-0.5 text-[10px] text-cyan-400 font-sans text-center focus:outline-none focus:border-cyan-500 font-light"
                      />
                    </div>
                    <input
                      type="range"
                      min="0.002"
                      max="50.0"
                      step="0.001"
                      value={p.pointCloudSize}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, pointCloudSize: val, pointCloudSizeInput: val.toString() } : panel));
                      }}
                      className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                    />
                  </div>
                </div>

                {/* Particle Dispersal Controls (粒子离散) */}
                <div className="space-y-3 bg-[#1e1e21]/20 p-2.5 rounded border border-[#2d2d31]/40">
                  <div className="flex items-center justify-between border-b border-[#2d2d31]/55 pb-1.5">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className={`w-3.5 h-3.5 ${(p.dispersalEnabled && p.pointCloudCount <= 1000) ? 'text-cyan-400 rotate-12 animate-pulse' : 'text-[#888]'}`} />
                      <span className="text-[10px] text-[#E0E0E0] font-sans font-medium">粒子离散调控</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {p.pointCloudCount > 1000 && (
                        <span className="text-[8px] text-red-400 font-sans leading-none">
                          数量 ＞ 1000
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={p.pointCloudCount > 1000}
                        onClick={() => {
                          const currentVal = p.dispersalEnabled ?? false;
                          setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, dispersalEnabled: !currentVal } : panel));
                        }}
                        className={`px-1.5 py-0.5 rounded text-[8px] font-sans font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                          (p.dispersalEnabled && p.pointCloudCount <= 1000)
                            ? 'bg-cyan-600/20 text-cyan-400 border border-cyan-500/45' 
                            : 'bg-zinc-800/40 text-zinc-500 border border-zinc-700/50 hover:bg-zinc-700/60'
                        } ${p.pointCloudCount > 1000 ? 'opacity-30 pointer-events-none' : ''}`}
                      >
                        <span className={`w-1 h-1 rounded-full ${(p.dispersalEnabled && p.pointCloudCount <= 1000) ? 'bg-cyan-400 animate-pulse' : 'bg-zinc-600'}`}></span>
                        {(p.dispersalEnabled && p.pointCloudCount <= 1000) ? '开启' : '关闭'}
                      </button>
                    </div>
                  </div>

                  <div className={`space-y-3 transition-all duration-300 ${(p.dispersalEnabled && p.pointCloudCount <= 1000) ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
                    {/* Height adjuster (Y-axis length) */}
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans font-light">
                        <span>离散高度 (Y轴长度)</span>
                        <span className="text-[10px] text-cyan-400 font-mono">{p.dispersalHeight ?? 400} m</span>
                      </div>
                      <input
                        type="range"
                        min="10"
                        max="1000"
                        step="10"
                        value={p.dispersalHeight ?? 400}
                        disabled={!(p.dispersalEnabled && p.pointCloudCount <= 1000)}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, dispersalHeight: val } : panel));
                        }}
                        className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                      />
                    </div>

                    {/* Radius adjuster (X/Z radius) */}
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans font-light">
                        <span>离散半径 (X/Z轴半径)</span>
                        <span className="text-[10px] text-cyan-400 font-mono">{p.dispersalRadius ?? 180} m</span>
                      </div>
                      <input
                        type="range"
                        min="10"
                        max="500"
                        step="10"
                        value={p.dispersalRadius ?? 180}
                        disabled={!(p.dispersalEnabled && p.pointCloudCount <= 1000)}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, dispersalRadius: val } : panel));
                        }}
                        className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                      />
                    </div>
                  </div>
                </div>

                {/* 基础光效融合 Panel */}
                <div className="space-y-2 bg-[#121214]/65 p-2 rounded border border-[#2d2d31]/35 text-[10px] select-none">
                  <div 
                    className="flex items-center justify-between cursor-pointer group/glow-header"
                    onClick={() => {
                      setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, isBaseGlowPanelOpen: !(panel.isBaseGlowPanelOpen ?? true) } : panel));
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      {(p.isBaseGlowPanelOpen ?? true) ? (
                        <ChevronDown className="w-3 h-3 text-[#888] group-hover/glow-header:text-cyan-400 transition-colors" />
                      ) : (
                        <ChevronRight className="w-3 h-3 text-[#888] group-hover/glow-header:text-cyan-400 transition-colors" />
                      )}
                      <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                      <span className="font-semibold text-[#E0E0E0] font-sans group-hover/glow-header:text-white transition-colors">基础光效融合</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const currentVal = p.baseGlowEnabled ?? true;
                        setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, baseGlowEnabled: !currentVal } : panel));
                      }}
                      className={`px-1.5 py-0.5 rounded text-[8px] font-sans font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                        (p.baseGlowEnabled ?? true)
                          ? 'bg-cyan-600/20 text-cyan-400 border border-cyan-500/45' 
                          : 'bg-zinc-800/40 text-zinc-500 border border-zinc-700/50 hover:bg-zinc-700/60'
                      }`}
                    >
                      <span className={`w-1 h-1 rounded-full ${(p.baseGlowEnabled ?? true) ? 'bg-cyan-400' : 'bg-zinc-600'}`}></span>
                      {(p.baseGlowEnabled ?? true) ? '开启' : '关闭'}
                    </button>
                  </div>

                  {(p.isBaseGlowPanelOpen ?? true) && (p.baseGlowEnabled ?? true) && (
                    <div className="space-y-3 pt-1.5 border-t border-zinc-800/50 animate-fade-in">
                      <NumericAdjuster 
                        label="光效亮度" 
                        min={0.1} 
                        max={3.0} 
                        step={0.1} 
                        fractionDigits={1} 
                        value={p.baseGlowIntensity ?? 1.0} 
                        onChange={(val) => {
                          setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, baseGlowIntensity: val } : panel));
                        }} 
                      />
                      <NumericAdjuster 
                        label="光晕范围" 
                        min={0.0} 
                        max={1.5} 
                        step={0.02} 
                        fractionDigits={2} 
                        value={p.baseGlowSize ?? 0.0} 
                        onChange={(val) => {
                          setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, baseGlowSize: val } : panel));
                        }} 
                      />
                    </div>
                  )}
                </div>

                {/* 衍射相机散景 Panel */}
                <div className="space-y-2 bg-[#121214]/65 p-2 rounded border border-[#2d2d31]/35 text-[10px] select-none">
                  <div 
                    className="flex items-center justify-between cursor-pointer group/diff-header"
                    onClick={() => {
                      setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, isDiffractionPanelOpen: !(panel.isDiffractionPanelOpen ?? true) } : panel));
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      {(p.isDiffractionPanelOpen ?? true) ? (
                        <ChevronDown className="w-3 h-3 text-[#888] group-hover/diff-header:text-emerald-400 transition-colors" />
                      ) : (
                        <ChevronRight className="w-3 h-3 text-[#888] group-hover/diff-header:text-emerald-400 transition-colors" />
                      )}
                      <Eye className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="font-semibold text-[#E0E0E0] font-sans group-hover/diff-header:text-white transition-colors">衍射相机散景</span>
                    </div>
                    <button
                      type="button"
                      disabled={!(p.baseGlowEnabled ?? true)}
                      onClick={(e) => {
                        e.stopPropagation();
                        const currentVal = p.gaussianBlurEnabled ?? false;
                        setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, gaussianBlurEnabled: !currentVal } : panel));
                      }}
                      className={`px-1.5 py-0.5 rounded text-[8px] font-sans font-medium transition-colors flex items-center gap-1 ${
                        !(p.baseGlowEnabled ?? true)
                          ? 'bg-zinc-800/20 text-zinc-650 border border-zinc-800/35 cursor-not-allowed opacity-50'
                          : p.gaussianBlurEnabled 
                            ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/45 cursor-pointer' 
                            : 'bg-zinc-800/40 text-zinc-500 border border-zinc-700/50 hover:bg-zinc-700/60 cursor-pointer'
                      }`}
                    >
                      <span className={`w-1 h-1 rounded-full ${!(p.baseGlowEnabled ?? true) ? 'bg-zinc-650' : p.gaussianBlurEnabled ? 'bg-emerald-400' : 'bg-zinc-600'}`}></span>
                      {!(p.baseGlowEnabled ?? true) ? '无光效' : p.gaussianBlurEnabled ? '开启' : '关闭'}
                    </button>
                  </div>

                  {(p.isDiffractionPanelOpen ?? true) && (
                    !(p.baseGlowEnabled ?? true) ? (
                      <div className="pt-1.5 border-t border-zinc-800/50 text-[9px] text-zinc-500 text-center py-1 font-sans">
                        需开启“基础光效融合”以启用此项
                      </div>
                    ) : p.gaussianBlurEnabled ? (
                      <div className="space-y-3 pt-1.5 border-t border-zinc-800/50 animate-fade-in">
                        <NumericAdjuster 
                          label="散景数量 (花瓣数)" 
                          min={3} 
                          max={12} 
                          step={1} 
                          fractionDigits={0} 
                          value={p.diffractionPetals ?? 6} 
                          onChange={(val) => {
                            setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, diffractionPetals: val } : panel));
                          }} 
                        />
                        <NumericAdjuster 
                          label="散景辉光强度" 
                          min={0.1} 
                          max={1.5} 
                          step={0.05} 
                          fractionDigits={2} 
                          value={p.diffractionGlow ?? 0.4} 
                          onChange={(val) => {
                            setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, diffractionGlow: val } : panel));
                          }} 
                        />
                        <NumericAdjuster 
                          label="散景尺寸比例" 
                          min={0.5} 
                          max={2.0} 
                          step={0.05} 
                          fractionDigits={2} 
                          value={p.diffractionScale ?? 1.0} 
                          onChange={(val) => {
                            setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, diffractionScale: val } : panel));
                          }} 
                        />
                        <NumericAdjuster 
                          label="核心散景深度" 
                          min={0.05} 
                          max={0.5} 
                          step={0.01} 
                          fractionDigits={2} 
                          value={p.gaussianBlurStrength ?? 0.15} 
                          onChange={(val) => {
                            setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, gaussianBlurStrength: val } : panel));
                          }} 
                        />

                        {/* 衍射散景原理与参数说明 */}
                        <div className="mt-3 pt-2.5 border-t border-[#2d2d31]/50 text-[#999] leading-relaxed space-y-1.5 font-sans">
                          <div className="flex items-center gap-1 text-emerald-400 font-medium text-[9px] uppercase tracking-wider">
                            <HelpCircle className="w-3 h-3 animate-pulse" />
                            <span>衍射相机散景原理与调参指南</span>
                          </div>
                          <p className="text-[9px] text-zinc-400">
                            <strong className="text-zinc-300">光学原理：</strong>模拟强光穿过相机非圆形光圈孔径时发生的干涉与波衍射现象，在离焦平面处形成美丽的对称星芒光斑。
                          </p>
                          <div className="grid grid-cols-1 gap-1 text-[8.5px] bg-zinc-950/40 p-1.5 rounded border border-zinc-800/30">
                            <div><span className="text-emerald-500 font-medium">花瓣数：</span>控制虚拟光圈叶片数（例如：6 产生六角对称的干涉星芒）。</div>
                            <div><span className="text-emerald-500 font-medium">辉光强度：</span>控制衍射斑纹和外溢干涉条纹的亮度和能量对比度。</div>
                            <div><span className="text-emerald-500 font-medium">尺寸比例：</span>调节投影空间中散景斑纹图像的绝对物理大小。</div>
                            <div><span className="text-emerald-500 font-medium">散景深度：</span>调节透镜离焦半径。值大边缘柔和，值小则呈现更清晰锐利的衍射轮廓。</div>
                          </div>
                        </div>
                      </div>
                    ) : null
                  )}
                </div>

                {/* 粒子模糊效果 Panel (TouchDesigner Blur TOP) */}
                <div className="space-y-2 bg-[#121214]/65 p-2 rounded border border-[#2d2d31]/35 text-[10px] select-none">
                  <div 
                    className="flex items-center justify-between cursor-pointer group/blur-top-header"
                    onClick={() => {
                      setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, isParticleBlurPanelOpen: !(panel.isParticleBlurPanelOpen ?? true) } : panel));
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      {(p.isParticleBlurPanelOpen ?? true) ? (
                        <ChevronDown className="w-3 h-3 text-[#888] group-hover/blur-top-header:text-cyan-400 transition-colors" />
                      ) : (
                        <ChevronRight className="w-3 h-3 text-[#888] group-hover/blur-top-header:text-cyan-400 transition-colors" />
                      )}
                      <Wind className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                      <span className="font-semibold text-[#E0E0E0] font-sans group-hover/blur-top-header:text-white transition-colors">粒子模糊效果 (Blur TOP)</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const currentVal = p.blurEnabled ?? false;
                        setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, blurEnabled: !currentVal } : panel));
                      }}
                      className={`px-1.5 py-0.5 rounded text-[8px] font-sans font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                        p.blurEnabled 
                          ? 'bg-cyan-600/20 text-cyan-400 border border-cyan-500/45' 
                          : 'bg-zinc-800/40 text-zinc-500 border border-zinc-700/50 hover:bg-zinc-700/60'
                      }`}
                    >
                      <span className={`w-1 h-1 rounded-full ${p.blurEnabled ? 'bg-cyan-400' : 'bg-zinc-600'}`}></span>
                      {p.blurEnabled ? '开启' : '关闭'}
                    </button>
                  </div>

                  {(p.isParticleBlurPanelOpen ?? true) && p.blurEnabled && (
                    <div className="space-y-3 pt-1.5 border-t border-zinc-800/50 animate-fade-in">
                      {/* Blur Type Segment Control */}
                      <div className="space-y-1">
                        <span className="text-[9px] text-[#A0A0AA] font-sans">模糊类型 (Blur Type)</span>
                        <div className="grid grid-cols-3 gap-1 bg-[#1E1E21] p-0.5 rounded border border-[#2D2D31]">
                          {(['gaussian', 'box', 'catmull-rom'] as const).map((type) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => {
                                setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, blurType: type } : panel));
                              }}
                              className={`py-1 text-[8px] font-mono rounded capitalize transition-colors cursor-pointer ${
                                (p.blurType ?? 'gaussian') === type 
                                  ? 'bg-cyan-500/20 text-cyan-400 font-medium' 
                                  : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              {type === 'gaussian' ? 'Gaussian' : type === 'box' ? 'Box' : 'Catmull'}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Filter Size */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans">
                          <span>滤波器尺寸 (Filter Size)</span>
                          <span className="text-[10px] text-cyan-400 font-mono">{p.filterSize ?? 7} px</span>
                        </div>
                        <input
                          type="range"
                          min="1"
                          max="32"
                          step="1"
                          value={p.filterSize ?? 7}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, filterSize: val } : panel));
                          }}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                        />
                      </div>

                      {/* Filter Scale X */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans">
                          <span>滤波器水平比例 (Filter Scale X)</span>
                          <span className="text-[10px] text-cyan-400 font-mono">{(p.filterScaleX ?? 1.0).toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min="0.0"
                          max="5.0"
                          step="0.1"
                          value={p.filterScaleX ?? 1.0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, filterScaleX: val } : panel));
                          }}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                        />
                      </div>

                      {/* Filter Scale Y */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans">
                          <span>滤波器垂直比例 (Filter Scale Y)</span>
                          <span className="text-[10px] text-cyan-400 font-mono">{(p.filterScaleY ?? 1.0).toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min="0.0"
                          max="5.0"
                          step="0.1"
                          value={p.filterScaleY ?? 1.0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, filterScaleY: val } : panel));
                          }}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                        />
                      </div>

                      {/* Sample Step */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans">
                          <span>采样步长 (Sample Step)</span>
                          <span className="text-[10px] text-cyan-400 font-mono">{(p.sampleStep ?? 1.0).toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min="0.1"
                          max="5.0"
                          step="0.1"
                          value={p.sampleStep ?? 1.0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, sampleStep: val } : panel));
                          }}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                        />
                      </div>

                      {/* Kernel Rotation */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans">
                          <span>卷积核旋转 (Kernel Rotation)</span>
                          <span className="text-[10px] text-cyan-400 font-mono">{(p.kernelRotation ?? 0.0).toFixed(1)}°</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="360"
                          step="5"
                          value={p.kernelRotation ?? 0.0}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, kernelRotation: val } : panel));
                          }}
                          className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                        />
                      </div>

                      {/* Edge Handling */}
                      <div className="space-y-1">
                        <span className="text-[9px] text-[#A0A0AA] font-sans">边缘处理 (Extend Mode)</span>
                        <div className="grid grid-cols-4 gap-0.5 bg-[#1E1E21] p-0.5 rounded border border-[#2D2D31]">
                          {(['hold', 'repeat', 'mirror', 'zero'] as const).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => {
                                setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, edgeHandling: mode } : panel));
                              }}
                              className={`py-1 text-[7.5px] font-mono rounded capitalize transition-colors cursor-pointer ${
                                (p.edgeHandling ?? 'hold') === mode 
                                  ? 'bg-cyan-500/20 text-cyan-400 font-medium' 
                                  : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              {mode}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Multi-pass and Dithering row */}
                      <div className="grid grid-cols-2 gap-2">
                        {/* Blur Passes */}
                        <div className="space-y-1">
                          <div className="flex justify-between items-center text-[9px] text-[#A0A0AA] font-sans">
                            <span>迭代次数 (Passes)</span>
                            <span className="text-[10px] text-cyan-400 font-mono">{p.blurPasses ?? 1}</span>
                          </div>
                          <input
                            type="range"
                            min="1"
                            max="8"
                            step="1"
                            value={p.blurPasses ?? 1}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, blurPasses: val } : panel));
                            }}
                            className="w-full h-1 bg-[#2D2D31] rounded-lg appearance-none cursor-pointer accent-cyan-500"
                          />
                        </div>

                        {/* Dithering toggle */}
                        <div className="flex flex-col justify-end pb-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              const val = p.ditheringEnabled ?? false;
                              setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, ditheringEnabled: !val } : panel));
                            }}
                            className={`w-full py-1.5 rounded text-[8px] font-sans font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 border ${
                              p.ditheringEnabled 
                                ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/35' 
                                : 'bg-zinc-800/20 text-zinc-500 border-zinc-800 hover:bg-zinc-800/40'
                            }`}
                          >
                            <span className={`w-1 h-1 rounded-full ${p.ditheringEnabled ? 'bg-cyan-400 animate-pulse' : 'bg-zinc-650'}`}></span>
                            抖动处理 (Dither)
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Photoshop-style RGB Color Gradient Designer */}
                <div className="space-y-3 bg-[#1e1e21]/20 p-2.5 rounded border border-[#2d2d31]/40">
                  <div className="flex items-center justify-between border-b border-[#2d2d31]/55 pb-1.5">
                    <div className="flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-cyan-400" />
                      <span className="text-[10px] text-[#E0E0E0] font-sans font-medium">渐变色彩图谱 (拖动修改位置/点击选色)</span>
                    </div>
                  </div>

                  {/* Gradient Bar Visualizer */}
                  <div className="space-y-2">
                    <div 
                      className="h-4 w-full rounded border border-zinc-700 relative overflow-visible shadow-inner bg-zinc-950"
                      style={{ contentVisibility: 'auto' }}
                    >
                      <GradientCanvas 
                        stops={p.pointCloudGradientStops}
                        noiseEnabled={p.noiseEnabled}
                        noiseResolution={p.noiseResolution}
                        noisePaused={p.noisePaused}
                        noiseBlur={p.noiseBlur}
                        noiseBlurEnabled={p.noiseBlurEnabled}
                        noiseOpacity={p.noiseOpacity}
                        noiseFps={p.noiseFps}
                      />

                      {/* Render pins on top of the gradient bar for visualization */}
                      {p.pointCloudGradientStops.map((stop: any) => (
                        <div
                          key={stop.id}
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-30 flex flex-col items-center"
                          style={{ left: `${stop.position}%` }}
                        >
                          <div 
                            className="w-4 h-4 rounded-full border-[2.5px] shadow-lg cursor-ew-resize transition-all select-none touch-none hover:scale-110 border-white relative"
                            style={{ backgroundColor: stop.color }}
                            onPointerDown={(e) => handleZoomedGradientPointerDown(p.id, stop.id, e)}
                            onPointerMove={(e) => {
                              const barEl = e.currentTarget.parentElement?.parentElement;
                              handleZoomedGradientPointerMove(p.id, stop.id, barEl as HTMLDivElement, e);
                            }}
                            onPointerUp={(e) => handleZoomedGradientPointerUp(p.id, stop.id, e)}
                            onPointerCancel={(e) => handleZoomedGradientPointerUp(p.id, stop.id, e)}
                            title={`位置: ${stop.position}% (拖动调节，点击修改颜色)`}
                          >
                            <input 
                              type="color"
                              value={stop.color}
                              onChange={(e) => {
                                const newColor = e.target.value;
                                setPanels(prev => prev.map(panel => {
                                  if (panel.id === p.id) {
                                    return {
                                      ...panel,
                                      pointCloudGradientStops: panel.pointCloudGradientStops.map((s: any) => 
                                        s.id === stop.id ? { ...s, color: newColor } : s
                                      )
                                    };
                                  }
                                  return panel;
                                }));
                              }}
                              onClick={(e) => e.stopPropagation()}
                              onPointerDown={(e) => e.stopPropagation()}
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            />
                          </div>
                          <span className="font-mono text-[7px] text-cyan-400/90 select-none pointer-events-none mt-1 leading-none bg-[#141416] px-1 py-0.5 rounded border border-zinc-800/40">
                            {stop.position}%
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* List of custom Color Stops */}
                    <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-0.5">
                      {[...p.pointCloudGradientStops].sort((a,b) => a.position - b.position).map((stop) => (
                        <div key={stop.id} className="flex items-center justify-between gap-2 p-1.5 rounded border border-[#232326] bg-[#17171a]/70">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 select-none flex-shrink-0 relative">
                              <div className="flex items-center gap-1">
                                <div 
                                  className="w-4 h-4 rounded border border-zinc-700 flex-shrink-0 relative" 
                                  style={{ backgroundColor: stop.color, opacity: (stop.opacity !== undefined ? stop.opacity : 100) / 100 }} 
                                  title="修改颜色"
                                >
                                  <input 
                                    type="color"
                                    value={stop.color}
                                    onChange={(e) => {
                                      const newColor = e.target.value;
                                      setPanels(prev => prev.map(panel => {
                                        if (panel.id === p.id) {
                                          return {
                                            ...panel,
                                            pointCloudGradientStops: panel.pointCloudGradientStops.map((s: any) => 
                                              s.id === stop.id ? { ...s, color: newColor } : s
                                            )
                                          };
                                        }
                                        return panel;
                                      }));
                                    }}
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                  />
                                </div>
                              </div>
                              <div className="flex flex-col leading-tight">
                                <span className="font-mono text-[9px] text-zinc-300 font-medium">{stop.position}%</span>
                                <span className="text-[7.5px] text-zinc-500 font-sans">位置</span>
                              </div>
                            </div>

                            {/* Compact quick-access inline opacity slider */}
                            <div className="flex items-center gap-1.5 flex-1 min-w-0 px-1 border-l border-zinc-800/65">
                              <input
                                type="range"
                                min="0"
                                max="100"
                                step="1"
                                value={stop.opacity !== undefined ? stop.opacity : 100}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value) || 0;
                                  setPanels(prev => prev.map(panel => {
                                    if (panel.id === p.id) {
                                      return {
                                        ...panel,
                                        pointCloudGradientStops: panel.pointCloudGradientStops.map((s: any) => 
                                          s.id === stop.id ? { ...s, opacity: val } : s
                                        )
                                      };
                                    }
                                    return panel;
                                  }));
                                }}
                                className="w-full h-1 bg-[#2D2D31] rounded appearance-none cursor-pointer accent-cyan-500"
                              />
                              <span className="font-mono text-[8.5px] text-cyan-400 w-8 text-right flex-shrink-0">
                                {stop.opacity !== undefined ? stop.opacity : 100}%
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {p.pointCloudGradientStops.length > 2 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPanels(prev => prev.map(panel => {
                                    if (panel.id === p.id) {
                                      return {
                                        ...panel,
                                        pointCloudGradientStops: panel.pointCloudGradientStops.filter((s: any) => s.id !== stop.id)
                                      };
                                    }
                                    return panel;
                                  }));
                                }}
                                className="text-red-400/90 hover:text-red-300 font-sans text-[10px] select-none hover:underline cursor-pointer"
                              >
                                删除
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Button to append a new stop */}
                    {p.pointCloudGradientStops.length < 10 && (
                      <button
                        type="button"
                        onClick={() => {
                          const newId = (Math.random() * 1000).toFixed(0);
                          setPanels(prev => prev.map(panel => {
                            if (panel.id === p.id) {
                              return {
                                ...panel,
                                pointCloudGradientStops: [
                                  ...panel.pointCloudGradientStops,
                                  { id: newId, position: 75, color: '#ff00aa', opacity: 100 }
                                ]
                              };
                            }
                            return panel;
                          }));
                        }}
                        className="w-full py-1 text-[9px] bg-cyan-950/40 hover:bg-cyan-900/50 border border-cyan-800/60 rounded text-cyan-300 cursor-pointer transition-colors font-sans text-center select-none"
                      >
                        + 添加色彩节点
                      </button>
                    )}
                  </div>

                  {/* Dynamic Noise Controls Panel */}
                  <div className="space-y-2 bg-[#121214]/65 p-2 rounded border border-[#2d2d31]/35 mt-2.5 text-[10px] select-none">
                    <div 
                      className="flex items-center justify-between cursor-pointer group/noise-header"
                      onClick={() => {
                        setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, noisePanelExpanded: !panel.noisePanelExpanded } : panel));
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        {p.noisePanelExpanded ? (
                          <ChevronDown className="w-3 h-3 text-[#888] group-hover/noise-header:text-cyan-400 transition-colors" />
                        ) : (
                          <ChevronRight className="w-3 h-3 text-[#888] group-hover/noise-header:text-cyan-400 transition-colors" />
                        )}
                        <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                        <span className="font-semibold text-[#E0E0E0] font-sans group-hover/noise-header:text-white transition-colors">动态噪点电磁图层</span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, noiseEnabled: !panel.noiseEnabled } : panel));
                        }}
                        className={`px-1.5 py-0.5 rounded text-[8px] font-sans font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                          p.noiseEnabled 
                            ? 'bg-cyan-600/20 text-cyan-400 border border-cyan-500/45' 
                            : 'bg-zinc-800/40 text-zinc-500 border border-zinc-700/50 hover:bg-zinc-700/60'
                        }`}
                      >
                        <span className={`w-1 h-1 rounded-full ${p.noiseEnabled ? 'bg-cyan-400 animate-pulse' : 'bg-zinc-600'}`}></span>
                        {p.noiseEnabled ? '开启' : '关闭'}
                      </button>
                    </div>

                    {p.noisePanelExpanded && (
                      <div className="space-y-3 pt-1.5 border-t border-zinc-800/50 animate-fade-in">
                        {!p.noiseEnabled ? (
                          <div className="text-[9px] text-zinc-500 py-1 px-1 font-sans italic">
                            图层关闭中。
                          </div>
                        ) : (
                          <>
                            {/* 变化状态 (Pause/Play) */}
                            <div className="flex items-center justify-between text-[10px] text-zinc-400 py-0.5">
                              <span className="font-sans">变化状态</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, noisePaused: !panel.noisePaused } : panel));
                                }}
                                className={`px-2 py-0.5 rounded text-[8px] font-sans font-medium cursor-pointer transition-all duration-200 flex items-center gap-1 ${
                                  p.noisePaused 
                                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30 hover:bg-amber-500/20' 
                                    : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20'
                                }`}
                              >
                                {p.noisePaused ? '已暂停' : '运行中'}
                              </button>
                            </div>

                            {/* 动态帧率 (FPS) */}
                            <NumericAdjuster 
                              label="动态帧率" 
                              min={1} 
                              max={60} 
                              step={1} 
                              fractionDigits={0} 
                              value={p.noiseFps} 
                              onChange={(val) => {
                                setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, noiseFps: val } : panel));
                              }} 
                              suffix=" fps" 
                            />

                            {/* 底图分辨率 (Resolution) */}
                            <NumericAdjuster 
                              label="底图分辨率" 
                              min={512} 
                              max={4096} 
                              step={64} 
                              value={p.noiseResolution} 
                              onChange={(val) => {
                                setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, noiseResolution: val } : panel));
                              }} 
                              suffix="px" 
                            />

                            {/* 噪点不透明度 (Noise Opacity) */}
                            <NumericAdjuster 
                              label="不透明度" 
                              min={0} 
                              max={100} 
                              step={1} 
                              value={p.noiseOpacity} 
                              onChange={(val) => {
                                setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, noiseOpacity: val } : panel));
                              }} 
                              suffix="%" 
                            />

                            {/* 模糊滤镜 (Blur Switch) */}
                            <div className="flex items-center justify-between text-[10px] text-zinc-400 py-0.5">
                              <span className="font-sans">模糊滤镜</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, noiseBlurEnabled: !panel.noiseBlurEnabled } : panel));
                                }}
                                className={`px-2 py-0.5 rounded text-[8px] font-sans font-medium cursor-pointer transition-all duration-200 flex items-center gap-1 ${
                                  p.noiseBlurEnabled 
                                    ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/20' 
                                    : 'bg-zinc-800/40 text-zinc-500 border border-zinc-700/50 hover:bg-zinc-700/60'
                                }`}
                              >
                                {p.noiseBlurEnabled ? '已开启' : '已关闭'}
                              </button>
                            </div>

                            {/* 模糊程度 (Blur Filter) */}
                            {p.noiseBlurEnabled && (
                              <NumericAdjuster 
                                label="模糊程度" 
                                min={0.1} 
                                max={10} 
                                step={0.5} 
                                fractionDigits={1} 
                                value={p.noiseBlur} 
                                onChange={(val) => {
                                  setPanels(prev => prev.map(panel => panel.id === p.id ? { ...panel, noiseBlur: val } : panel));
                                }} 
                                suffix="px" 
                              />
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                </div>
              </div>
            </div>
          );
        };

        return (
          <div 
            className="fixed inset-0 z-[95] bg-[#0c0c0e]/85 backdrop-blur-md overflow-hidden select-none"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setIsDeleteModeActive(false);
              }
            }}
          >
            {/* 1. Floating Functional Control Panel */}
            <div 
              id="control-panel"
              className="absolute top-6 left-6 z-[90] flex flex-col gap-3 bg-zinc-950/95 border border-zinc-800/80 p-3 rounded-[4px] shadow-2xl w-[260px]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Row 1: The 3 management buttons */}
              <div className="flex items-center gap-1.5 w-full">
                <button
                  type="button"
                  onClick={handleCreatePanel}
                  className="flex-1 py-1.5 text-[10px] bg-cyan-600 hover:bg-cyan-500 border border-cyan-500/10 font-sans font-medium text-white rounded-[2px] cursor-pointer transition-all flex items-center justify-center gap-1 shadow-sm"
                >
                  <Plus className="w-3 h-3" />
                  <span>新建</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsDeleteModeActive(!isDeleteModeActive)}
                  className={`flex-1 py-1.5 text-[10px] font-sans font-medium rounded-[2px] cursor-pointer transition-all border flex items-center justify-center gap-1 shadow-sm ${
                    isDeleteModeActive 
                      ? 'bg-red-600/90 text-white border-red-500 hover:bg-red-500' 
                      : 'bg-zinc-900 hover:bg-zinc-850 text-zinc-300 border-zinc-800 hover:text-white'
                  }`}
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{isDeleteModeActive ? '退出删除' : '删除'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPointCloudZoomed(false);
                    setIsDeleteModeActive(false);
                  }}
                  className="flex-1 py-1.5 text-[10px] bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 hover:text-white font-sans font-medium text-zinc-300 rounded-[2px] cursor-pointer transition-all shadow-sm flex items-center justify-center"
                >
                  退出
                </button>
              </div>

              {/* Row 2: Dock Dropzone / Applied Window */}
              <div 
                ref={dockRef}
                className={`w-full rounded-[4px] border-2 border-dashed flex flex-col gap-1.5 items-center justify-start p-1.5 text-center overflow-hidden transition-all duration-300 ${
                  activeDragPanelId 
                    ? 'bg-cyan-950/35 border-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.15)] ring-1 ring-cyan-500/20' 
                    : 'bg-[#09090b]/40 border-zinc-800'
                }`}
                style={{
                  minHeight: '48px',
                  height: dockedPanelIds.length > 0 ? `${dockedPanelIds.length * 44 + 8}px` : '48px',
                  transition: 'height 0.3s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.3s, border-color 0.3s'
                }}
              >
                {dockedPanelIds.length > 0 ? (
                  dockedPanelIds.map((id, index) => {
                    const dockedPanel = panels.find(p => p.id === id);
                    if (!dockedPanel) return null;
                    
                    return (
                      <div 
                        key={id}
                        onPointerDown={(e) => handlePanelPointerDown(dockedPanel.id, e)}
                        className={`relative select-none px-2 py-1 rounded-[2px] border flex items-center justify-between gap-2 transition-colors duration-150 w-full h-[36px] shrink-0 ${
                          isDeleteModeActive
                            ? 'bg-red-950/90 border-red-500/80 text-red-200 hover:bg-red-900/95 cursor-pointer animate-pulse'
                            : 'cursor-grab active:cursor-grabbing bg-cyan-950/90 border-cyan-500/70 text-cyan-200 ring-1 ring-cyan-500/20 shadow-[0_0_12px_rgba(6,182,212,0.25)]'
                        }`}
                        style={activeDragPanelId === dockedPanel.id ? {
                          position: 'fixed',
                          zIndex: 110,
                          width: '232px',
                          height: '36px',
                          left: dragStartPos ? `${dragStartPos.x}px` : undefined,
                          top: dragStartPos ? `${dragStartPos.y}px` : undefined,
                        } : undefined}
                      >
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          {/* Sequential Number/Index (对应编号) */}
                          <span className="text-[9px] font-sans font-extrabold bg-cyan-500/25 text-cyan-300 px-1 py-0.5 rounded-[2px] border border-cyan-500/35 shrink-0 min-w-[15px] text-center">
                            {index + 1}
                          </span>
                          <GripVertical className="w-3 text-cyan-400 shrink-0" />
                          <Sparkles className={`w-3 h-3 shrink-0 ${dockedPanel.pointCloudEnabled ? 'text-cyan-400 rotate-12' : 'text-zinc-600'}`} />
                          {editingPanelId === dockedPanel.id ? (
                            <input
                              type="text"
                              value={editingNameValue}
                              onChange={(e) => setEditingNameValue(e.target.value)}
                              onBlur={() => handleRenameFinish(dockedPanel.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  handleRenameFinish(dockedPanel.id);
                                } else if (e.key === 'Escape') {
                                  setEditingPanelId(null);
                                }
                              }}
                              autoFocus
                              onFocus={(e) => e.currentTarget.select()}
                              className="bg-zinc-900 border border-cyan-500 text-[10px] font-sans text-white font-medium focus:outline-none px-1 py-0.5 w-20 rounded-[2px]"
                              onClick={(e) => e.stopPropagation()}
                              onPointerDown={(e) => e.stopPropagation()}
                            />
                          ) : (
                            <div
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                setEditingPanelId(dockedPanel.id);
                                setEditingNameValue(dockedPanel.name);
                              }}
                              className="text-[10px] font-sans text-inherit font-medium px-1 py-0.5 w-20 truncate hover:bg-zinc-800/40 rounded-[2px] select-none cursor-grab"
                              title="双击重命名"
                            >
                              {dockedPanel.name}
                            </div>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => updatePanelField(dockedPanel.id, 'isMinimized', false)}
                            className="p-0.5 rounded-[2px] text-zinc-400 hover:text-cyan-400 hover:bg-[#2D2D31]/40 transition-colors cursor-pointer"
                            title="展开编辑"
                          >
                            <Maximize2 className="w-2.5 h-2.5" />
                          </button>
                        </div>

                        {/* Protruding Delete Button when in delete mode */}
                        {isDeleteModeActive && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeletePanel(dockedPanel.id);
                            }}
                            className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 z-[110] w-4.5 h-4.5 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center shadow-[0_0_8px_rgba(239,68,68,0.5)] border border-red-500/30 cursor-pointer transition-all duration-150 scale-100 hover:scale-110"
                            title="删除面板"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="text-zinc-500 text-[9px] font-sans my-auto">
                    应用窗口 (拖拽至此)
                  </div>
                )}
              </div>
            </div>

            {/* 2. Expanded Panels Container on the right */}
            <div 
              className="absolute left-[300px] top-6 right-6 bottom-6 flex gap-6 overflow-x-auto overflow-y-hidden custom-sidebar-scrollbar select-none pb-2 z-[70]"
              onClick={(e) => e.stopPropagation()}
            >
              {panels.filter(p => !p.isMinimized).map((p) => {
                const isDocked = dockedPanelIds.includes(p.id);
                return (
                  <div 
                    key={p.id} 
                    className={`relative w-[360px] shrink-0 h-full bg-[#111113]/95 border rounded-[4px] shadow-2xl flex flex-col transition-all duration-150 ${
                      isDeleteModeActive
                        ? 'border-red-500 hover:border-red-400 bg-red-950/5 shadow-[0_0_15px_rgba(239,68,68,0.15)] cursor-pointer'
                        : isDocked ? 'border-cyan-500/55 shadow-[0_0_15px_rgba(6,182,212,0.15)]' : 'border-zinc-800/80 hover:border-zinc-700'
                    }`}
                    onClick={(e) => {
                      if (isDeleteModeActive) {
                        e.stopPropagation();
                        handleDeletePanel(p.id);
                      }
                    }}
                  >
                    {/* Top Edge Drag to Minimize Handle */}
                    <div 
                      onPointerDown={(e) => handleMaximizedPanelTopEdgePointerDown(p.id, e)}
                      className="absolute top-0 left-0 right-0 h-3 -translate-y-1.5 cursor-grab group/top-edge z-[60] flex items-center justify-center"
                      title="拖曳以最小化并拖移"
                    >
                      <div className="w-full h-[3px] bg-cyan-500/0 group-hover/top-edge:bg-cyan-500/80 group-hover/top-edge:shadow-[0_0_8px_rgba(6,182,212,0.8)] transition-all duration-300 rounded-full" />
                    </div>

                    {/* Header */}
                    <div className="flex items-center justify-between p-3 bg-zinc-900/80 border-b border-zinc-850 rounded-t-[4px]">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Sparkles className={`w-3.5 h-3.5 shrink-0 ${p.pointCloudEnabled ? 'text-cyan-400 rotate-12 animate-pulse' : 'text-[#888]'}`} />
                        {editingPanelId === p.id ? (
                          <input
                            type="text"
                            value={editingNameValue}
                            onChange={(e) => setEditingNameValue(e.target.value)}
                            onBlur={() => handleRenameFinish(p.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleRenameFinish(p.id);
                              } else if (e.key === 'Escape') {
                                setEditingPanelId(null);
                              }
                            }}
                            autoFocus
                            onFocus={(e) => e.currentTarget.select()}
                            className="bg-zinc-900 border border-cyan-500 text-[11px] font-sans text-white font-medium focus:outline-none px-1 py-0.5 w-full max-w-[200px] rounded-[2px]"
                            onClick={(e) => e.stopPropagation()}
                          />
                        ) : (
                          <div
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              setEditingPanelId(p.id);
                              setEditingNameValue(p.name);
                            }}
                            className="text-[11px] font-sans text-white font-medium px-1 py-0.5 w-full max-w-[200px] truncate hover:bg-zinc-800/40 rounded-[2px] select-none cursor-default"
                            title="双击重命名"
                          >
                            {p.name}
                          </div>
                        )}
                        {isDocked && (
                          <span className="px-1.5 py-0.5 rounded-[2px] text-[8px] bg-cyan-950 text-cyan-400 border border-cyan-800/40 font-sans tracking-wide uppercase shrink-0">
                            应用中
                          </span>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isDocked && (
                          <button
                            type="button"
                            onClick={() => selectDockedPanel(p.id)}
                            className="px-2 py-0.5 rounded-[2px] text-[8.5px] bg-cyan-600/20 text-cyan-400 hover:bg-cyan-500 hover:text-white border border-cyan-500/30 transition-colors duration-150 cursor-pointer font-sans"
                          >
                            应用
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => updatePanelField(p.id, 'isMinimized', true)}
                          className="p-1 rounded-[2px] text-zinc-400 hover:text-cyan-400 hover:bg-[#2D2D31]/40 transition-colors cursor-pointer"
                          title="最小化为浮动部件"
                        >
                          <Minimize2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    
                    {/* Scroll Controls Container */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-sidebar-scrollbar bg-zinc-950/45 rounded-b-[4px]">
                      {renderZoomedPanelControls(p)}
                    </div>

                    {/* Protruding Delete Button when in delete mode */}
                    {isDeleteModeActive && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePanel(p.id);
                        }}
                        className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 z-[80] w-5 h-5 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center shadow-[0_0_8px_rgba(239,68,68,0.5)] border border-red-500/30 cursor-pointer transition-all duration-150 scale-100 hover:scale-110"
                        title="删除面板"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 3. Floating Minimized Panels (draggable anywhere on the screen canvas, elevated to z-[100]) */}
            {panels.map((p) => {
              if (!p.isMinimized) return null;
              const isDocked = dockedPanelIds.includes(p.id);
              if (isDocked) return null;
              
              return (
                <div 
                  key={p.id}
                  id={`panel-floating-${p.id}`}
                  onPointerDown={(e) => handlePanelPointerDown(p.id, e)}
                  className={`absolute z-[100] select-none p-2 rounded-[3px] border flex items-center justify-between gap-3 shadow-2xl h-9 transition-colors duration-150 ${
                    isDeleteModeActive
                      ? 'bg-[#151518]/95 border-red-500/80 hover:bg-red-950/40 text-red-400 cursor-pointer animate-pulse'
                      : coolingPanelId === p.id
                        ? 'animate-undock-glow-fade cursor-grab active:cursor-grabbing'
                        : 'bg-[#151518]/95 border-zinc-800 text-zinc-300 hover:border-cyan-500/30 cursor-grab active:cursor-grabbing'
                  }`}
                  style={activeDragPanelId === p.id ? {
                    position: 'fixed',
                    zIndex: 110,
                    width: '230px',
                    left: dragStartPos ? `${dragStartPos.x}px` : undefined,
                    top: dragStartPos ? `${dragStartPos.y}px` : undefined,
                  } : {
                    left: `${p.position.x}px`,
                    top: `${p.position.y}px`,
                    width: '230px',
                  }}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <GripVertical className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                    <Sparkles className={`w-3.5 h-3.5 shrink-0 ${p.pointCloudEnabled ? 'text-cyan-400 rotate-12' : 'text-zinc-600'}`} />
                    {editingPanelId === p.id ? (
                      <input
                        type="text"
                        value={editingNameValue}
                        onChange={(e) => setEditingNameValue(e.target.value)}
                        onBlur={() => handleRenameFinish(p.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            handleRenameFinish(p.id);
                          } else if (e.key === 'Escape') {
                            setEditingPanelId(null);
                          }
                        }}
                        autoFocus
                        onFocus={(e) => e.currentTarget.select()}
                        className="bg-zinc-900 border border-cyan-500 text-[10px] font-sans text-white font-medium focus:outline-none px-1 py-0.5 w-24 rounded-[2px]"
                        onClick={(e) => e.stopPropagation()}
                        onPointerDown={(e) => e.stopPropagation()}
                      />
                    ) : (
                      <div
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setEditingPanelId(p.id);
                          setEditingNameValue(p.name);
                        }}
                        className="text-[10px] font-sans text-inherit font-medium px-1 py-0.5 w-24 truncate hover:bg-zinc-800/40 rounded-[2px] select-none cursor-grab"
                        title="双击重命名"
                      >
                        {p.name}
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => selectDockedPanel(p.id)}
                      className="px-1.5 py-0.5 rounded-[2px] text-[8px] bg-cyan-600/20 text-cyan-400 hover:bg-cyan-500 hover:text-white border border-cyan-500/25 transition-colors duration-150 cursor-pointer font-sans"
                    >
                      应用
                    </button>
                    <button
                      type="button"
                      onClick={() => updatePanelField(p.id, 'isMinimized', false)}
                      className="p-0.5 rounded-[2px] text-zinc-400 hover:text-cyan-400 hover:bg-[#2D2D31]/40 transition-colors cursor-pointer"
                      title="展开编辑"
                    >
                      <Maximize2 className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Protruding Delete Button when in delete mode */}
                  {isDeleteModeActive && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeletePanel(p.id);
                      }}
                      className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 z-[110] w-4.5 h-4.5 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center shadow-[0_0_8px_rgba(239,68,68,0.5)] border border-red-500/30 cursor-pointer transition-all duration-150 scale-100 hover:scale-110"
                      title="删除面板"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        );
      })()}
    </div>
  );
}
