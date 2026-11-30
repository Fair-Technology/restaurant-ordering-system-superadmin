import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { inputClass } from '../layout/pageStyles';

const LABEL = 'text-[13px] font-semibold text-ink';

function describedBy(hintId: string | undefined, existing: string | undefined) {
  return [existing, hintId].filter(Boolean).join(' ') || undefined;
}

interface MyInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: ReactNode;
}

export function MyInput({ label, hint, className = '', ...props }: MyInputProps) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label htmlFor={id} className={LABEL}>{label}</label>}
      <input className={`${inputClass} ${className}`} {...props} id={id} aria-describedby={describedBy(hintId, props['aria-describedby'])} />
      {hint && <span id={hintId} className="text-xs text-muted">{hint}</span>}
    </div>
  );
}

interface MyTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: ReactNode;
}

export function MyTextarea({ label, hint, className = '', ...props }: MyTextareaProps) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label htmlFor={id} className={LABEL}>{label}</label>}
      <textarea className={`${inputClass} resize-none ${className}`} {...props} id={id} aria-describedby={describedBy(hintId, props['aria-describedby'])} />
      {hint && <span id={hintId} className="text-xs text-muted">{hint}</span>}
    </div>
  );
}
