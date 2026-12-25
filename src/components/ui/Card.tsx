import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'article' | 'section';
  interactive?: boolean;
  tone?: 'default' | 'flat' | 'outline';
}

const toneClasses = {
  default: 'bg-card border border-border',
  flat: 'bg-muted border border-border-subtle',
  outline: 'bg-transparent border border-border',
};

/**
 * Aperture 卡片原语：2px 直角、1px 发丝线、白纸面实底、无阴影；交互态仅描边加深。
 */
export const Card: React.FC<CardProps> = ({
  as = 'div',
  interactive = false,
  tone = 'default',
  className = '',
  ...rest
}) => {
  const Tag = as as React.ElementType;
  return (
    <Tag
      className={`${toneClasses[tone]} rounded-[2px] ${interactive ? 'fx-card-interactive' : ''} ${className}`}
      {...rest}
    />
  );
};
