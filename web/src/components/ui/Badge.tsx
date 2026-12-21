import React from 'react';

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'purple';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  showDot?: boolean;
  size?: 'sm' | 'md';
  style?: React.CSSProperties;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  showDot = true,
  size = 'md',
  style,
  className = '',
}) => {
  const stylesMap: Record<BadgeVariant, { bg: string; color: string; dot: string; border: string }> = {
    success: { bg: '#DCFCE7', color: '#15803D', dot: '#15803D', border: 'rgba(21,128,61,0.2)' },
    warning: { bg: '#FEF3C7', color: '#B45309', dot: '#B45309', border: 'rgba(180,83,9,0.2)' },
    danger:  { bg: '#FEE2E2', color: '#B91C1C', dot: '#B91C1C', border: 'rgba(185,28,28,0.2)' },
    info:    { bg: '#DBEAFE', color: '#1E3A5F', dot: '#1E3A5F', border: 'rgba(30,58,95,0.2)' },
    purple:  { bg: '#EEF2FF', color: '#374151', dot: '#374151', border: '#E5E7EB' },
    neutral: { bg: '#F3F4F6', color: '#6B7280', dot: '#6B7280', border: '#E5E7EB' },
  };

  const current = stylesMap[variant];
  const isSm = size === 'sm';

  return (
    <span
      className={`ent-badge-component ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: isSm ? '2px 8px' : '4px 10px',
        borderRadius: 20,
        fontSize: isSm ? '0.7rem' : '0.75rem',
        fontWeight: 700,
        background: current.bg,
        color: current.color,
        border: `1px solid ${current.border}`,
        lineHeight: 1.2,
        letterSpacing: '0.01em',
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {showDot && (
        <span
          style={{
            width: isSm ? 5 : 6,
            height: isSm ? 5 : 6,
            borderRadius: '50%',
            background: current.dot,
            flexShrink: 0,
          }}
        />
      )}
      {children}
    </span>
  );
};
