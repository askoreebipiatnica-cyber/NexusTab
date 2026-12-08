import React, { useId } from 'react';
import { WeatherVisualCategory } from '../state/domain';

interface WeatherSceneIconProps {
  category?: WeatherVisualCategory;
  scene?: WeatherVisualCategory;
  size?: number;
  animationsEnabled?: boolean;
  className?: string;
}

/**
 * Renders a crisp, six-pointed crystalline snowflake SVG group at (cx, cy) with radius `r`.
 */
const SixPointSnowflake: React.FC<{
  cx: number;
  cy: number;
  r: number;
  className?: string;
}> = ({ cx, cy, r, className = '' }) => {
  const arms = [0, 60, 120];
  const branchDist = r * 0.56;
  const branchLen = r * 0.34;

  return (
    <g className={`aws-origin-center ${className}`}>
      <g transform={`translate(${cx}, ${cy})`}>
        {arms.map((angle) => (
          <g key={angle} transform={`rotate(${angle})`}>
            {/* Main crystal axis */}
            <line
              x1={0}
              y1={-r}
              x2={0}
              y2={r}
              stroke="#F8FAFC"
              strokeWidth={1.35}
              strokeLinecap="round"
            />
            {/* Top chevron branches */}
            <path
              d={`M ${-branchLen} ${-branchDist - branchLen * 0.55} L 0 ${-branchDist} L ${branchLen} ${-branchDist - branchLen * 0.55}`}
              fill="none"
              stroke="#E0F2FE"
              strokeWidth={1.15}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Bottom chevron branches */}
            <path
              d={`M ${-branchLen} ${branchDist + branchLen * 0.55} L 0 ${branchDist} L ${branchLen} ${branchDist + branchLen * 0.55}`}
              fill="none"
              stroke="#E0F2FE"
              strokeWidth={1.15}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        ))}
        <circle cx={0} cy={0} r={r * 0.22} fill="#FFFFFF" />
      </g>
    </g>
  );
};

/**
 * Pure, detailed Apple Weather style SVG scene icon with sculptural Bezier clouds,
 * volumetric gradients, rotating sun rays, crescent moon & stars, 6-pointed crystalline
 * snowflakes, cascading rain streams, and double-impulse zigzag lightning.
 */
export const WeatherSceneIcon: React.FC<WeatherSceneIconProps> = ({
  category,
  scene: sceneProp,
  size = 84,
  className = '',
}) => {
  const scene: WeatherVisualCategory = category || sceneProp || 'clear-day';
  const uid = useId().replace(/:/g, '');

  // True Bezier Cumulus Cloud Silhouette (flat rounded base, 3 sculptural domes on top)
  const MAIN_CLOUD_PATH =
    'M 27 64 H 69 C 76.2 64 82 58.2 82 51 C 82 44.6 77.3 39.3 71.1 38.2 C 69.5 29.5 61.9 23 52.8 23 C 44.6 23 37.6 28.3 35.1 35.7 C 33.4 35.1 31.5 34.8 29.6 34.8 C 21.5 34.8 15 41.3 15 49.4 C 15 57.5 20.4 64 27 64 Z';

  // Secondary Back Cloud Silhouette (slightly offset up/right for depth)
  const BACK_CLOUD_PATH =
    'M 36 54 H 74 C 80.1 54 85 49.1 85 43 C 85 37.5 81 33 75.7 32.1 C 74.3 24.6 67.8 19 60 19 C 53 19 47 23.5 44.9 29.8 C 38.2 29.8 32.8 35.2 32.8 41.9 C 32.8 48.6 34.2 54 36 54 Z';

  // 10 Sculpted Sun Rays around center (cx, cy)
  const renderSunWithRays = (cx: number, cy: number, radius: number) => {
    const rayAngles = Array.from({ length: 10 }, (_, i) => i * 36);
    const innerR = radius + 3.5;
    const outerR = radius + 9.5;

    return (
      <g>
        {/* Soft Pulsing Outer Amber Halo */}
        <circle
          cx={cx}
          cy={cy}
          r={radius * 1.65}
          fill={`url(#${uid}-sun-halo)`}
          className="aws-origin-center aws-anim-halo"
        />

        {/* Rotating Sculpted Rays */}
        <g className="aws-origin-center aws-anim-sun-spin">
          {rayAngles.map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x1 = cx + Math.cos(rad) * innerR;
            const y1 = cy + Math.sin(rad) * innerR;
            const x2 = cx + Math.cos(rad) * outerR;
            const y2 = cy + Math.sin(rad) * outerR;
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={`url(#${uid}-sun-core)`}
                strokeWidth={2.8}
                strokeLinecap="round"
              />
            );
          })}
        </g>

        {/* Volumetric Golden-Amber Sun Disc */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill={`url(#${uid}-sun-core)`}
          filter={`url(#${uid}-drop-shadow)`}
        />
        {/* Specular highlight rim */}
        <circle
          cx={cx - radius * 0.22}
          cy={cy - radius * 0.22}
          r={radius * 0.55}
          fill="rgba(255, 255, 255, 0.25)"
        />
      </g>
    );
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        overflow: 'visible',
        filter: 'drop-shadow(0 4px 12px rgba(0, 0, 0, 0.35))',
      }}
      className={`select-none shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <filter
          id={`${uid}-drop-shadow`}
          x="-25%"
          y="-25%"
          width="150%"
          height="150%"
        >
          <feDropShadow
            dx="0"
            dy="4"
            stdDeviation="3.5"
            floodColor="#020617"
            floodOpacity="0.32"
          />
        </filter>

        <radialGradient id={`${uid}-sun-core`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="45%" stopColor="#FACC15" />
          <stop offset="85%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#EA580C" />
        </radialGradient>

        <radialGradient id={`${uid}-sun-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FDE047" stopOpacity="0.55" />
          <stop offset="60%" stopColor="#F59E0B" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={`${uid}-moon-grad`} x1="20%" y1="15%" x2="85%" y2="85%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#93C5FD" />
        </linearGradient>

        <radialGradient id={`${uid}-moon-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.45" />
          <stop offset="65%" stopColor="#38BDF8" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={`${uid}-cloud-bright`} x1="50%" y1="20%" x2="50%" y2="66%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="62%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>

        <linearGradient id={`${uid}-cloud-back`} x1="50%" y1="18%" x2="50%" y2="56%">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>

        <linearGradient id={`${uid}-cloud-rain`} x1="50%" y1="20%" x2="50%" y2="66%">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="55%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>

        <linearGradient id={`${uid}-cloud-storm`} x1="50%" y1="18%" x2="50%" y2="66%">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="50%" stopColor="#475569" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>

        <linearGradient id={`${uid}-cloud-underlight`} x1="50%" y1="35%" x2="50%" y2="66%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0" />
          <stop offset="70%" stopColor="#FDE047" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FEF9C3" stopOpacity="0.85" />
        </linearGradient>

        <linearGradient id={`${uid}-raindrop`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.2" />
          <stop offset="50%" stopColor="#7DD3FC" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="1" />
        </linearGradient>

        <linearGradient id={`${uid}-lightning`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>

        <linearGradient id={`${uid}-fog-band`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.15" />
          <stop offset="25%" stopColor="#F8FAFC" stopOpacity="0.88" />
          <stop offset="75%" stopColor="#F8FAFC" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#E2E8F0" stopOpacity="0.15" />
        </linearGradient>
      </defs>

      {/* 1. CLEAR DAY (SUN) */}
      {scene === 'clear-day' && renderSunWithRays(48, 48, 20)}

      {/* 2. CLEAR NIGHT (CRESCENT MOON + 4-POINTED TWINKLING STARS) */}
      {scene === 'clear-night' && (
        <g>
          <circle
            cx={48}
            cy={48}
            r={34}
            fill={`url(#${uid}-moon-halo)`}
            className="aws-origin-center aws-anim-halo"
          />
          <path
            d="M 55 21 C 41.5 22.8 31 34.4 31 48.5 C 31 63.7 43.3 76 58.5 76 C 65.8 76 72.4 73.1 77.3 68.4 C 74.1 69.4 70.6 70 67 70 C 51.5 70 39 57.5 39 42 C 39 33.6 42.7 26.1 48.6 21 C 50.7 20.8 52.8 20.8 55 21 Z"
            fill={`url(#${uid}-moon-grad)`}
            filter={`url(#${uid}-drop-shadow)`}
          />
          <path
            d="M 22 20 L 23.6 24.4 L 28 26 L 23.6 27.6 L 22 32 L 20.4 27.6 L 16 26 L 20.4 24.4 Z"
            fill="#FEF9C3"
            className="aws-origin-center aws-anim-star-1"
          />
          <path
            d="M 73 20 L 74.2 23.3 L 77.5 24.5 L 74.2 25.7 L 73 29 L 71.8 25.7 L 68.5 24.5 L 71.8 23.3 Z"
            fill="#E0F2FE"
            className="aws-origin-center aws-anim-star-2"
          />
          <path
            d="M 65 40 L 65.9 42.6 L 68.5 43.5 L 65.9 44.4 L 65 47 L 64.1 44.4 L 61.5 43.5 L 64.1 42.6 Z"
            fill="#FEF08A"
            className="aws-origin-center aws-anim-star-1"
          />
          <path
            d="M 20 56 L 20.8 58.2 L 23 59 L 20.8 59.8 L 20 62 L 19.2 59.8 L 17 59 L 19.2 58.2 Z"
            fill="#E0F2FE"
            className="aws-origin-center aws-anim-star-2"
          />
        </g>
      )}

      {/* 3. PARTLY CLOUDY (SUN WITH RAYS PEEKING BEHIND CUMULUS CLOUD) */}
      {scene === 'partly-cloudy' && (
        <g>
          {renderSunWithRays(33, 33, 14)}
          <g className="aws-anim-cloud-front" transform="translate(4, 6)">
            <path
              d={MAIN_CLOUD_PATH}
              fill={`url(#${uid}-cloud-bright)`}
              filter={`url(#${uid}-drop-shadow)`}
            />
          </g>
        </g>
      )}

      {/* 4. CLOUDY / OVERCAST (TWO MULTI-LEVEL PARALLAX BEZIER CLOUDS) */}
      {scene === 'cloudy' && (
        <g>
          <g className="aws-anim-cloud-back">
            <path
              d={BACK_CLOUD_PATH}
              fill={`url(#${uid}-cloud-back)`}
              opacity={0.88}
            />
          </g>
          <g className="aws-anim-cloud-front" transform="translate(-3, 6)">
            <path
              d={MAIN_CLOUD_PATH}
              fill={`url(#${uid}-cloud-bright)`}
              filter={`url(#${uid}-drop-shadow)`}
            />
          </g>
        </g>
      )}

      {/* 5. FOG (SCULPTED CLOUD + 3 OSCILLATING FOG RIBBONS) */}
      {scene === 'fog' && (
        <g>
          <g className="aws-anim-cloud-back" transform="translate(0, -6)">
            <path
              d={MAIN_CLOUD_PATH}
              fill={`url(#${uid}-cloud-bright)`}
              opacity={0.86}
              filter={`url(#${uid}-drop-shadow)`}
            />
          </g>
          <g className="aws-anim-fog-1">
            <rect
              x={18}
              y={63}
              width={60}
              height={4.2}
              rx={2.1}
              fill={`url(#${uid}-fog-band)`}
            />
            <rect
              x={24}
              y={79}
              width={48}
              height={4.2}
              rx={2.1}
              fill={`url(#${uid}-fog-band)`}
            />
          </g>
          <g className="aws-anim-fog-2">
            <rect
              x={14}
              y={71}
              width={66}
              height={4.2}
              rx={2.1}
              fill={`url(#${uid}-fog-band)`}
            />
          </g>
        </g>
      )}

      {/* 6. RAIN / DOWNPOUR (SLATE RAIN CLOUD + 3 PHASE-SHIFTED CASCADING STREAMS) */}
      {scene === 'rain' && (
        <g>
          <g className="aws-anim-rain-1">
            <line
              x1={31}
              y1={62}
              x2={27}
              y2={73}
              stroke={`url(#${uid}-raindrop)`}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
            <line
              x1={59}
              y1={62}
              x2={55}
              y2={73}
              stroke={`url(#${uid}-raindrop)`}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          </g>
          <g className="aws-anim-rain-2">
            <line
              x1={45}
              y1={63}
              x2={41}
              y2={75}
              stroke={`url(#${uid}-raindrop)`}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
            <line
              x1={70}
              y1={61}
              x2={66}
              y2={72}
              stroke={`url(#${uid}-raindrop)`}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          </g>
          <g className="aws-anim-rain-3">
            <line
              x1={37}
              y1={64}
              x2={33}
              y2={75}
              stroke={`url(#${uid}-raindrop)`}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
            <line
              x1={52}
              y1={63}
              x2={48}
              y2={74}
              stroke={`url(#${uid}-raindrop)`}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          </g>

          <g className="aws-anim-cloud-back" transform="translate(0, -4)">
            <path
              d={BACK_CLOUD_PATH}
              fill={`url(#${uid}-cloud-back)`}
              opacity={0.75}
            />
          </g>
          <g className="aws-anim-cloud-front" transform="translate(-2, -2)">
            <path
              d={MAIN_CLOUD_PATH}
              fill={`url(#${uid}-cloud-rain)`}
              filter={`url(#${uid}-drop-shadow)`}
            />
          </g>
        </g>
      )}

      {/* 7. SNOW (COOL CLOUD + TRUE SIX-POINTED CRYSTALLINE SNOWFLAKES) */}
      {scene === 'snow' && (
        <g>
          <SixPointSnowflake
            cx={31}
            cy={70}
            r={5.2}
            className="aws-anim-snow-1"
          />
          <SixPointSnowflake
            cx={49}
            cy={73}
            r={6.0}
            className="aws-anim-snow-2"
          />
          <SixPointSnowflake
            cx={66}
            cy={69}
            r={5.0}
            className="aws-anim-snow-3"
          />

          <g className="aws-anim-cloud-front" transform="translate(-1, -3)">
            <path
              d={MAIN_CLOUD_PATH}
              fill={`url(#${uid}-cloud-bright)`}
              filter={`url(#${uid}-drop-shadow)`}
            />
          </g>
        </g>
      )}

      {/* 8. THUNDERSTORM (DARK THUNDERCLOUD + RAIN + DOUBLE-PULSE ZIGZAG LIGHTNING) */}
      {scene === 'storm' && (
        <g>
          <g className="aws-anim-rain-1">
            <line
              x1={29}
              y1={61}
              x2={25}
              y2={73}
              stroke={`url(#${uid}-raindrop)`}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
            <line
              x1={67}
              y1={61}
              x2={63}
              y2={73}
              stroke={`url(#${uid}-raindrop)`}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          </g>
          <g className="aws-anim-rain-2">
            <line
              x1={38}
              y1={63}
              x2={34}
              y2={75}
              stroke={`url(#${uid}-raindrop)`}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          </g>

          <g className="aws-anim-cloud-back" transform="translate(1, -5)">
            <path
              d={BACK_CLOUD_PATH}
              fill={`url(#${uid}-cloud-storm)`}
              opacity={0.85}
            />
          </g>

          <g className="aws-anim-cloud-front" transform="translate(-2, -3)">
            <path
              d={MAIN_CLOUD_PATH}
              fill={`url(#${uid}-cloud-storm)`}
              filter={`url(#${uid}-drop-shadow)`}
            />
            <path
              d={MAIN_CLOUD_PATH}
              fill={`url(#${uid}-cloud-underlight)`}
              className="aws-anim-underlight"
            />
          </g>

          <g className="aws-origin-center aws-anim-lightning">
            <path
              d="M 52 54 L 41 70 H 49.5 L 44 87 L 61 67 H 51.5 L 57 54 Z"
              fill={`url(#${uid}-lightning)`}
              stroke="#FEF9C3"
              strokeWidth={0.6}
              strokeLinejoin="round"
            />
          </g>
        </g>
      )}
    </svg>
  );
};
