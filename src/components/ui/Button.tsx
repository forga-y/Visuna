import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'link' | 'inverse';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-primary-foreground hover:bg-primary-hover border border-transparent font-medium',
  secondary:
    'bg-card text-foreground border border-border hover:border-foreground/45 hover:bg-secondary font-medium',
  ghost:
    'bg-transparent text-foreground border border-transparent hover:bg-secondary font-medium',
  link:
    'bg-transparent text-foreground border border-transparent hover:text-brand-strong underline-offset-4 hover:underline px-0 h-auto font-medium',
  inverse:
    'bg-white text-[#0a0a0a] hover:bg-white/90 border border-transparent font-semibold',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-xs gap-1.5',
  md: 'h-10 px-6 text-sm gap-2',
  lg: 'h-12 px-7 text-sm gap-2.5',
};

/**
 * Aperture 共享按钮原语：
 * - 2px 直角矩形，扁平实色；主按钮为墨黑/白（反色模式下自动反转），不做胶囊与扫光。
 * - 影像上的主 CTA 使用 inverse（白底黑字）；焦点环由全局 :focus-visible 提供。
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', className = '', type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={`inline-flex items-center justify-center whitespace-nowrap rounded-[2px] anim-press transition-colors duration-200 disabled:opacity-50 disabled:pointer-events-none ${variantClasses[variant]} ${variant === 'link' ? '' : sizeClasses[size]} ${className}`}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
