import React from 'react';

interface RegistrationDividerProps {
  label?: string;
  className?: string;
}

/**
 * 印刷级 SVG 十字套准分割线（参考 UIReverse oven-chuyin-ivory-bindery-ledger）：
 * 严格使用 1px 矢量 SVG 正交线段与微圆环，避免字符加号的字形基线漂移。
 */
export const RegistrationDivider: React.FC<RegistrationDividerProps> = ({
  label,
  className = '',
}) => {
  const mark = (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      className="shrink-0 text-muted-foreground/70"
      aria-hidden="true"
    >
      <path d="M6 0.5V11.5M0.5 6H11.5" stroke="currentColor" strokeWidth="1" />
      <circle cx="6" cy="6" r="2.25" stroke="currentColor" strokeWidth="0.9" />
    </svg>
  );

  return (
    <div className={`flex items-center gap-3 ${className}`} aria-hidden={!label}>
      {mark}
      <span className="h-px flex-1 bg-border" />
      {label && (
        <>
          <span className="shrink-0 font-mono text-[10px] tracking-[0.16em] text-muted-foreground">
            {label}
          </span>
          <span className="h-px flex-1 bg-border" />
        </>
      )}
      {mark}
    </div>
  );
};
