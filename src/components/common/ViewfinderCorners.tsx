import React from 'react';

interface ViewfinderCornersProps {
  /** 'media' 用于深色摄影画面之上；'ink' 用于浅色/暗房纸面容器之上 */
  tone?: 'media' | 'ink';
  insetClassName?: string;
}

/**
 * 中画幅取景框 L 形角标（参考 UIReverse teepin-xianying-aperture-hero-nav）：
 * 仅作 1px 精密摄影边角刻度，不阻挡点击、不产生封闭盒子。
 */
export const ViewfinderCorners: React.FC<ViewfinderCornersProps> = ({
  tone = 'media',
  insetClassName = 'inset-3 sm:inset-4',
}) => {
  const borderColor =
    tone === 'media'
      ? 'border-white/45'
      : 'border-foreground/25';

  return (
    <div
      className={`pointer-events-none absolute z-10 ${insetClassName}`}
      aria-hidden="true"
    >
      <span className={`absolute left-0 top-0 h-3 w-3 border-l border-t ${borderColor}`} />
      <span className={`absolute right-0 top-0 h-3 w-3 border-r border-t ${borderColor}`} />
      <span className={`absolute bottom-0 left-0 h-3 w-3 border-b border-l ${borderColor}`} />
      <span className={`absolute bottom-0 right-0 h-3 w-3 border-b border-r ${borderColor}`} />
    </div>
  );
};
