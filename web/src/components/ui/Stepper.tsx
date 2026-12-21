import React from 'react';

export interface StepItem {
  id: string;
  title: string;
  description?: string;
}

interface StepperProps {
  steps: StepItem[];
  currentStepIndex: number;
  onStepClick?: (stepIndex: number) => void;
  style?: React.CSSProperties;
}

export const Stepper: React.FC<StepperProps> = ({
  steps,
  currentStepIndex,
  onStepClick,
  style,
}) => {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', ...style }}>
      {steps.map((step, idx) => {
        const isCompleted = idx < currentStepIndex;
        const isActive = idx === currentStepIndex;
        const isLast = idx === steps.length - 1;

        return (
          <React.Fragment key={step.id}>
            <div
              onClick={() => onStepClick && isCompleted && onStepClick(idx)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                cursor: onStepClick && isCompleted ? 'pointer' : 'default',
              }}
            >
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  background: isCompleted ? '#15803D' : isActive ? '#1E3A5F' : '#F3F4F6',
                  color: isCompleted || isActive ? '#ffffff' : '#94a3b8',
                  border: isActive ? '3px solid #eeedfe' : 'none',
                  boxShadow: isActive ? '0 0 0 2px rgba(30,58,95,0.25)' : 'none',
                  transition: 'all 0.2s ease',
                  flexShrink: 0,
                }}
              >
                {isCompleted ? '' : idx + 1}
              </div>
              <div>
                <div style={{ fontSize: '0.83rem', fontWeight: isActive ? 700 : 600, color: isActive ? '#1e2035' : '#64748b', lineHeight: 1.1 }}>
                  {step.title}
                </div>
                {step.description && (
                  <div style={{ fontSize: '0.68rem', color: '#334155', marginTop: 2 }}>{step.description}</div>
                )}
              </div>
            </div>

            {!isLast && (
              <div
                style={{
                  flex: 1,
                  height: 2,
                  background: isCompleted ? '#10b981' : '#e2e8f0',
                  margin: '0 16px',
                  transition: 'background 0.3s ease',
                }}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
