import React from 'react';

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  borderRadius?: string | number;
  className?: string;
  style?: React.CSSProperties;
}

export const SkeletonLoader: React.FC<SkeletonProps> = ({
  width = '100%',
  height = 20,
  borderRadius = 8,
  className = '',
  style,
}) => {
  return (
    <div
      className={`ent-skeleton ${className}`}
      style={{
        width,
        height,
        borderRadius,
        background: 'linear-gradient(90deg, #f1f3f9 0%, #e2e8f0 50%, #f1f3f9 100%)',
        backgroundSize: '600px 100%',
        animation: 'shimmer 1.4s infinite linear',
        ...style,
      }}
    />
  );
};

export const TableSkeleton: React.FC<{ rows?: number; columns?: number }> = ({ rows = 5, columns = 5 }) => {
  return (
    <div style={{ background: 'var(--bg-card)', borderRadius: 16, border: '1px solid #eef0f6', padding: 20 }}>
      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <SkeletonLoader height={36} width={240} borderRadius={20} />
        <SkeletonLoader height={36} width={120} borderRadius={20} style={{ marginLeft: 'auto' }} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} style={{ display: 'flex', gap: 16, padding: '12px 0', borderBottom: '1px solid #f1f3f9' }}>
            {Array.from({ length: columns }).map((_, c) => (
              <SkeletonLoader key={c} height={18} width={c === 0 ? '30%' : '15%'} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

export const CardSkeleton: React.FC = () => {
  return (
    <div style={{ background: 'var(--bg-card)', borderRadius: 16, border: '1px solid #eef0f6', padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <SkeletonLoader height={16} width="40%" />
        <SkeletonLoader height={32} width={32} borderRadius={10} />
      </div>
      <SkeletonLoader height={32} width="60%" />
      <SkeletonLoader height={14} width="80%" />
    </div>
  );
};
