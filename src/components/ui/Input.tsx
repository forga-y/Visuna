import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

/**
 * Aperture 输入框原语：2px 直角、1px 发丝线、纯白底；聚焦时墨黑描边 + 细墨环。
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = '', ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={`h-11 w-full rounded-[2px] border border-border bg-input px-3.5 text-sm text-foreground transition-colors duration-200 placeholder:text-muted-foreground hover:border-foreground/35 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 ${className}`}
        {...props}
      />
    );
  }
);

Input.displayName = 'Input';
