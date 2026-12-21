import React from 'react';

interface PasswordStrengthMeterProps {
  password: string;
}

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({ password }) => {
  const hasMinLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  const criteriaMet = [hasMinLength, hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;

  let strengthLabel = 'Too weak';
  let strengthClass = 'weak';

  if (!password) {
    strengthLabel = '';
  } else if (criteriaMet <= 2) {
    strengthLabel = 'Weak';
    strengthClass = 'weak';
  } else if (criteriaMet === 3 || criteriaMet === 4) {
    strengthLabel = 'Medium';
    strengthClass = 'medium';
  } else if (criteriaMet === 5) {
    strengthLabel = 'Strong';
    strengthClass = 'strong';
  }

  if (!password) return null;

  return (
    <div className="password-meter-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '4px' }}>
        <span style={{ color: 'var(--text-muted)' }}>Password strength:</span>
        <span className={`strength-text ${strengthClass}`} style={{ fontWeight: 600 }}>
          {strengthLabel}
        </span>
      </div>

      <div className="meter-bar-track">
        <div className={`meter-bar-segment ${criteriaMet >= 1 ? strengthClass : ''}`} />
        <div className={`meter-bar-segment ${criteriaMet >= 3 ? strengthClass : ''}`} />
        <div className={`meter-bar-segment ${criteriaMet >= 4 ? strengthClass : ''}`} />
        <div className={`meter-bar-segment ${criteriaMet >= 5 ? strengthClass : ''}`} />
      </div>

      <div className="strength-checklist">
        <div className={`check-item ${hasMinLength ? 'valid' : ''}`}>
          <span>{hasMinLength ? '' : '○'}</span> At least 8 characters
        </div>
        <div className={`check-item ${hasUpper && hasLower ? 'valid' : ''}`}>
          <span>{hasUpper && hasLower ? '' : '○'}</span> Upper & lowercase letters
        </div>
        <div className={`check-item ${hasNumber ? 'valid' : ''}`}>
          <span>{hasNumber ? '' : '○'}</span> At least 1 number
        </div>
        <div className={`check-item ${hasSpecial ? 'valid' : ''}`}>
          <span>{hasSpecial ? '' : '○'}</span> Special character (!@#$)
        </div>
      </div>
    </div>
  );
};
