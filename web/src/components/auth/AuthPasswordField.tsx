import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface Props {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  minLength?: number;
}

export function AuthPasswordField({ id, label, value, onChange, autoComplete, minLength }: Props) {
  const [visible, setVisible] = useState(false);
  return <label className="access-field" htmlFor={id}>{label}<div className="access-password">
    <input id={id} type={visible ? 'text' : 'password'} required autoComplete={autoComplete} minLength={minLength} value={value} onChange={event => onChange(event.target.value)} />
    <button type="button" aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-pressed={visible} onClick={() => setVisible(value => !value)}>{visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
  </div></label>;
}
