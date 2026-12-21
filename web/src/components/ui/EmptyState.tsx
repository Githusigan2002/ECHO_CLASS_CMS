import React from 'react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: React.CSSProperties;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  style,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 24px',
        textAlign: 'center',
        background: 'var(--bg-card)',
        borderRadius: 16,
        border: '1px solid #eef0f6',
        ...style,
      }}
    >
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: '50%',
          background: '#eeedfe',
          color: '#334155',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 28,
          marginBottom: 16,
          boxShadow: '0 4px 14px rgba(91,78,245,0.15)',
        }}
      >
        {icon || null}
      </div>
      <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.1rem', color: '#334155', marginBottom: 6 }}>
        {title}
      </div>
      <div style={{ fontSize: '0.85rem', color: '#334155', maxWidth: 360, lineHeight: 1.5, marginBottom: actionLabel ? 20 : 0 }}>
        {description}
      </div>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          style={{
            padding: '9px 20px',
            background: '#1E3A5F',
            color: '#334155',
            border: 'none',
            borderRadius: 24,
            fontSize: '0.83rem',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(91,78,245,0.35)',
            fontFamily: 'inherit',
            transition: 'transform 0.15s ease, opacity 0.15s ease',
          }}
          onMouseEnter={e => (e.currentTarget.style.opacity = '0.92')}
          onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
