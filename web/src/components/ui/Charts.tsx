import React from 'react';

interface AreaChartDataPoint {
  label: string;
  value: number;
}

interface AreaChartProps {
  data: AreaChartDataPoint[];
  height?: number;
  color?: string;
  gradientId?: string;
}

export const AreaChart: React.FC<AreaChartProps> = ({
  data,
  height = 180,
  color = '#1E3A5F',
  gradientId = 'areaGrad',
}) => {
  if (!data || data.length === 0) return null;

  const maxVal = Math.max(...data.map(d => d.value), 10);
  const minVal = 0;
  const padding = 20;
  const chartWidth = 500;
  const chartHeight = height - padding * 2;

  const points = data.map((d, i) => {
    const x = (i / (data.length - 1)) * chartWidth;
    const y = chartHeight - ((d.value - minVal) / (maxVal - minVal)) * chartHeight + padding;
    return { x, y, ...d };
  });

  const pathD = points.reduce((acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`, '');
  const areaD = `${pathD} L ${points[points.length - 1].x} ${chartHeight + padding} L ${points[0].x} ${chartHeight + padding} Z`;

  return (
    <div style={{ width: '100%', height, position: 'relative' }}>
      <svg viewBox={`0 0 ${chartWidth} ${height}`} style={{ width: '100%', height: '100%', overflow: 'visible' }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.35} />
            <stop offset="100%" stopColor={color} stopOpacity={0.0} />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        <line x1="0" y1={padding} x2={chartWidth} y2={padding} stroke="#f1f3f9" strokeDasharray="4 4" />
        <line x1="0" y1={height / 2} x2={chartWidth} y2={height / 2} stroke="#f1f3f9" strokeDasharray="4 4" />
        <line x1="0" y1={height - padding} x2={chartWidth} y2={height - padding} stroke="#eef0f6" />

        {/* Area fill */}
        <path d={areaD} fill={`url(#${gradientId})`} />

        {/* Line stroke */}
        <path d={pathD} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

        {/* Data Points */}
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="5" fill="#ffffff" stroke={color} strokeWidth="3" />
            <text x={p.x} y={height - 2} textAnchor="middle" fontSize="10" fill="#94a3b8" fontWeight="600">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  size?: number;
  centerText?: string;
  centerSub?: string;
}

export const DonutChart: React.FC<DonutChartProps> = ({
  segments,
  size = 140,
  centerText,
  centerSub,
}) => {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;


  return (
    <div style={{ position: 'relative', width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#f1f3f9" strokeWidth={strokeWidth} />
        {segments.map((seg, i) => {
          const strokeDasharray = (seg.value / total) * circumference;
          const strokeDashoffset = -segments.slice(0, i).reduce((offset, prior) => offset + (prior.value / total) * circumference, 0);

          return (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${strokeDasharray} ${circumference}`}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              style={{ transition: 'stroke-dasharray 0.5s ease' }}
            />
          );
        })}
      </svg>
      {(centerText || centerSub) && (
        <div style={{ position: 'absolute', textAlign: 'center' }}>
          {centerText && <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.2rem', color: '#334155', lineHeight: 1 }}>{centerText}</div>}
          {centerSub && <div style={{ fontSize: '0.68rem', color: '#334155', marginTop: 2, fontWeight: 600 }}>{centerSub}</div>}
        </div>
      )}
    </div>
  );
};
