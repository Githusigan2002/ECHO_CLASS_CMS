import React from 'react';

export interface TabItem {
  id: string;
  label: string;
  badge?: number | string;
  icon?: React.ReactNode;
}

interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (tabId: string) => void;
  variant?: 'line' | 'pill';
  style?: React.CSSProperties;
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  activeTab,
  onChange,
  variant = 'line',
  style,
}) => {
  const isLine = variant === 'line';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: isLine ? 24 : 6,
        borderBottom: isLine ? '1px solid #eef0f6' : 'none',
        background: isLine ? 'transparent' : '#f1f3f9',
        padding: isLine ? '0 4px' : '4px',
        borderRadius: isLine ? 0 : 12,
        overflowX: 'auto',
        scrollbarWidth: 'none',
        ...style,
      }}
    >
      {tabs.map(tab => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: isLine ? '12px 2px' : '8px 16px',
              border: 'none',
              background: 'transparent',
              color: active ? '#1E3A5F' : '#64748b',
              fontWeight: active ? 700 : 500,
              fontSize: '0.875rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              fontFamily: 'inherit',
              position: 'relative',
              borderRadius: isLine ? 0 : 8,
              backgroundColor: !isLine && active ? '#ffffff' : 'transparent',
              boxShadow: !isLine && active ? '0 2px 8px rgba(100,110,140,0.06)' : 'none',
              transition: 'all 0.15s ease',
            }}
          >
            {tab.icon && <span style={{ display: 'flex', color: active ? '#1E3A5F' : '#8e95a5' }}>{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                style={{
                  padding: '2px 7px',
                  borderRadius: 10,
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  background: active ? '#1E3A5F' : '#e2e8f0',
                  color: active ? '#ffffff' : '#475569',
                }}
              >
                {tab.badge}
              </span>
            )}
            {isLine && active && (
              <div
                style={{
                  position: 'absolute',
                  bottom: -1,
                  left: 0,
                  right: 0,
                  height: 3,
                  background: '#1E3A5F',
                  borderRadius: '3px 3px 0 0',
                }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
};
