import type { ButtonHTMLAttributes, Ref } from 'react';
import { FOCUS_RING } from '../layout/pageStyles';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface MyButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  ref?: Ref<HTMLButtonElement>;
}

// Pill buttons in rs-admin's shapes, coloured with superadmin's indigo accent.
const variantClasses: Record<Variant, string> = {
  primary: 'bg-accent text-white hover:bg-accent-strong border border-accent',
  secondary: 'bg-white text-ink border border-line hover:bg-cream',
  ghost: 'bg-transparent text-ink hover:bg-cream border border-transparent',
  danger: 'bg-white text-[#b42318] border border-[#f0c4c0] hover:bg-[#fdeceb]',
};

const sizeClasses: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs rounded-full',
  md: 'h-10 px-4 text-sm rounded-full',
  lg: 'h-11 px-5 text-sm rounded-full',
};

const BASE = `inline-flex items-center justify-center whitespace-nowrap font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`;

export function MyButton({ variant = 'primary', size = 'md', className = '', type = 'button', ...props }: MyButtonProps) {
  return <button type={type} className={`${BASE} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`} {...props} />;
}
