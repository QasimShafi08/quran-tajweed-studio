'use client';
import React, { useState, useEffect } from 'react';
import { Navigation } from 'lucide-react';

// ----- Types ------------------------------------------------------------------
interface QiblaCompassProps {
  bearing: number; // degrees clockwise from North to Qibla
}

// ----- Cardinal helpers -------------------------------------------------------
const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

function bearingToCardinal(deg: number): string {
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return CARDINALS[idx];
}

// ----- Degree tick marks (every 10°) -----------------------------------------
function TickMarks() {
  const ticks: JSX.Element[] = [];
  for (let i = 0; i < 36; i++) {
    const angle = i * 10;
    const rad = (angle * Math.PI) / 180;
    const isMajor = angle % 90 === 0;
    const isMid   = angle % 45 === 0 && !isMajor;
    const r1 = 92;
    const r2 = isMajor ? 80 : isMid ? 83 : 86;
    const x1 = 100 + r1 * Math.sin(rad);
    const y1 = 100 - r1 * Math.cos(rad);
    const x2 = 100 + r2 * Math.sin(rad);
    const y2 = 100 - r2 * Math.cos(rad);
    ticks.push(
      <line
        key={angle}
        x1={x1} y1={y1} x2={x2} y2={y2}
        stroke={isMajor ? '#d97706' : '#6b7280'}
        strokeWidth={isMajor ? 2 : 1}
        strokeLinecap="round"
      />
    );
  }
  return <>{ticks}</>;
}

// ----- Cardinal labels (N NE E …) ------------------------------------------------
function CardinalLabels() {
  const labels = CARDINALS.map((label, i) => {
    const angle = i * 45;
    const rad = (angle * Math.PI) / 180;
    const r = 70;
    const x = 100 + r * Math.sin(rad);
    const y = 100 - r * Math.cos(rad);
    const isMain = angle % 90 === 0;
    return (
      <text
        key={label}
        x={x}
        y={y}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={isMain ? 11 : 8}
        fontWeight={isMain ? 700 : 500}
        fill={isMain ? '#d97706' : '#9ca3af'}
      >
        {label}
      </text>
    );
  });
  return <>{labels}</>;
}

// ----- Kaaba icon (simple square with door) ------------------------------------
function KaabaIcon({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x - 7}, ${y - 10})`}>
      {/* Body */}
      <rect x={0} y={0} width={14} height={12} rx={1} fill="#1c1917" stroke="#d97706" strokeWidth={0.8} />
      {/* Door */}
      <rect x={4} y={5} width={6} height={7} rx={0.5} fill="#d97706" />
      {/* Kiswa line */}
      <line x1={0} y1={4} x2={14} y2={4} stroke="#d97706" strokeWidth={0.5} />
      {/* Door handle */}
      <circle cx={7} cy={8} r={0.8} fill="#1c1917" />
    </g>
  );
}

// ----- Qibla needle -----------------------------------------------------------
function QiblaNeedle({ bearing }: { bearing: number }) {
  // The needle points upward in SVG (toward the top = North), then we rotate by bearing
  const tipR   = 48;  // tip of arrow (Kaaba)
  const baseR  = 36;  // bottom of arrow
  const halfW  = 5;   // half-width of arrow base

  // tip point in un-rotated space (pointing up = North direction)
  const tx = 100;
  const ty = 100 - tipR;

  // base centre
  const bx = 100;
  const by = 100 + baseR;

  // base left/right
  const lx = 100 - halfW;
  const rx = 100 + halfW;
  const ly = 100 + baseR - 6;
  const ry = 100 + baseR - 6;

  return (
    <g transform={`rotate(${bearing}, 100, 100)`}>
      {/* Needle body */}
      <polygon
        points={`${tx},${ty} ${lx},${ly} ${bx},${by} ${rx},${ry}`}
        fill="url(#goldGradient)"
        stroke="#b45309"
        strokeWidth={0.5}
        opacity={0.95}
      />
      {/* Kaaba at tip */}
      <KaabaIcon x={tx} y={ty - 2} />
      {/* Center dot */}
      <circle cx={100} cy={100} r={5} fill="#d97706" stroke="white" strokeWidth={1.5} />
    </g>
  );
}

// ----- Main Component ---------------------------------------------------------
export default function QiblaCompass({ bearing }: QiblaCompassProps) {
  const [deviceHeading, setDeviceHeading] = useState<number | null>(null);
  const [deviceSupported, setDeviceSupported] = useState<boolean | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  // Adjust bearing to account for device orientation
  const adjustedBearing =
    deviceHeading !== null
      ? ((bearing - deviceHeading) % 360 + 360) % 360
      : bearing;

  const cardinal = bearingToCardinal(bearing);

  // ----- Device orientation -------------------------------------------------
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!window.DeviceOrientationEvent) {
      setDeviceSupported(false);
      return;
    }

    setDeviceSupported(true);

    const handleOrientation = (event: DeviceOrientationEvent) => {
      // On iOS: event.webkitCompassHeading; on Android: 360 - event.alpha
      const heading =
        (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
          .webkitCompassHeading ??
        (event.alpha !== null ? (360 - event.alpha) % 360 : null);

      if (heading !== null) {
        setDeviceHeading(heading);
      }
    };

    // iOS 13+ requires permission
    if (
      typeof (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
        .requestPermission === 'function'
    ) {
      (
        DeviceOrientationEvent as unknown as { requestPermission: () => Promise<string> }
      )
        .requestPermission()
        .then((state) => {
          if (state === 'granted') {
            window.addEventListener('deviceorientation', handleOrientation, true);
          } else {
            setPermissionDenied(true);
          }
        })
        .catch(() => setPermissionDenied(true));
    } else {
      window.addEventListener('deviceorientation', handleOrientation, true);
    }

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-4 select-none">
      {/* ── SVG Compass ──────────────────────────────────────────────────────── */}
      <div className="relative">
        <svg
          viewBox="0 0 200 200"
          width="260"
          height="260"
          aria-label={`Qibla compass showing ${bearing.toFixed(1)} degrees`}
        >
          <defs>
            {/* Gold gradient for needle */}
            <linearGradient id="goldGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="50%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
            {/* Outer ring gradient */}
            <radialGradient id="outerRing" cx="50%" cy="50%" r="50%">
              <stop offset="85%" stopColor="#1f2937" />
              <stop offset="100%" stopColor="#111827" />
            </radialGradient>
            {/* Glass effect */}
            <radialGradient id="glassGrad" cx="40%" cy="30%" r="60%">
              <stop offset="0%" stopColor="white" stopOpacity="0.08" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* ── Outer decorative ring ─────────────────────────────── */}
          <circle cx="100" cy="100" r="97" fill="url(#outerRing)" stroke="#d97706" strokeWidth="1" />
          <circle cx="100" cy="100" r="93" fill="none" stroke="#374151" strokeWidth="0.5" strokeDasharray="2 4" />

          {/* ── Tick marks ──────────────────────────────────────────── */}
          <TickMarks />

          {/* ── Background disc ─────────────────────────────────────── */}
          <circle cx="100" cy="100" r="62" fill="#111827" stroke="#374151" strokeWidth="1" />

          {/* ── Cardinal labels (they DON'T rotate with the needle) ─── */}
          <CardinalLabels />

          {/* ── Qibla Needle (rotates to bearing) ───────────────────── */}
          <QiblaNeedle bearing={adjustedBearing} />

          {/* ── Glass overlay ───────────────────────────────────────── */}
          <circle cx="100" cy="100" r="97" fill="url(#glassGrad)" />
        </svg>

        {/* Device compass status badge */}
        {deviceHeading !== null && (
          <div className="absolute top-2 right-2 bg-emerald-600 text-white text-[10px] font-medium px-2 py-0.5 rounded-full shadow">
            Live
          </div>
        )}
      </div>

      {/* ── Bearing info ──────────────────────────────────────────────────── */}
      <div className="text-center space-y-1">
        <div className="flex items-center justify-center gap-2">
          <Navigation className="w-4 h-4 text-amber-500" />
          <span className="text-lg font-bold text-gray-900 dark:text-white">
            {bearing.toFixed(1)}°{' '}
            <span className="text-amber-500">{cardinal}</span>
          </span>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">toward Mecca</p>
      </div>

      {/* ── Device orientation status ─────────────────────────────────────── */}
      <div className="text-center">
        {deviceSupported === false && (
          <p className="text-xs text-gray-400 dark:text-gray-500">
            Device compass not supported — compass is showing fixed bearing from North.
          </p>
        )}
        {deviceSupported === true && deviceHeading === null && !permissionDenied && (
          <p className="text-xs text-amber-500">
            Waiting for device orientation…
          </p>
        )}
        {permissionDenied && (
          <p className="text-xs text-red-400">
            Compass permission denied. Enable in device settings for live tracking.
          </p>
        )}
        {deviceHeading !== null && (
          <p className="text-xs text-emerald-500">
            Device heading: {deviceHeading.toFixed(1)}° — compass auto-aligned
          </p>
        )}
      </div>
    </div>
  );
}
