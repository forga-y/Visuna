import React, { useCallback, useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';
import { SafeImage } from './SafeImage';

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
  beforeAlt?: string;
  afterAlt?: string;
  initialPercent?: number;
  className?: string;
}

/**
 * RAW 原图 / 定妆精修 clip-path 对比滑块（参考 UIReverse dermato-yingmu-raw-grade-bento）：
 * - 支持指针拖拽、点击定位与原生 range 键盘无障碍微调；
 * - 图像框内零文字胶囊，标签收束至底边 1px 发丝线读数条。
 */
export const BeforeAfterSlider: React.FC<BeforeAfterSliderProps> = ({
  beforeUrl,
  afterUrl,
  beforeLabel = '上传原图',
  afterLabel = '灰底定妆',
  beforeAlt = '上传原图对比',
  afterAlt = '定妆成片对比',
  initialPercent = 50,
  className = '',
}) => {
  const [percent, setPercent] = useState<number>(initialPercent);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const updateFromClientX = useCallback((clientX: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.min(96, Math.max(4, Math.round(raw)));
    setPercent(clamped);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div className={`space-y-2 ${className}`}>
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative aspect-[3/4] w-full cursor-ew-resize touch-none select-none overflow-hidden border border-border bg-muted"
      >
        {/* After layer (bottom) */}
        <SafeImage
          src={afterUrl}
          alt={afterAlt}
          fallbackTitle={afterLabel}
          aspectRatioClass="aspect-[3/4]"
          draggable={false}
          className="pointer-events-none h-full w-full object-cover object-top"
        />

        {/* Before layer (clipped on the right via CSS clip-path) */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
        >
          <SafeImage
            src={beforeUrl}
            alt={beforeAlt}
            fallbackTitle={beforeLabel}
            aspectRatioClass="aspect-[3/4]"
            draggable={false}
            className="h-full w-full object-cover object-top"
          />
        </div>

        {/* Hairline split divider & tactile handle */}
        <div
          className="pointer-events-none absolute inset-y-0 z-10 w-px -translate-x-1/2 bg-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.28)]"
          style={{ left: `${percent}%` }}
          aria-hidden="true"
        >
          <span className="absolute left-1/2 top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[2px] border border-white/75 bg-[#0d0d0c]/80 text-white">
            <MoveHorizontal className="h-3.5 w-3.5" />
          </span>
        </div>

        {/* Accessible range input overlay for keyboard & screen-reader parity */}
        <input
          type="range"
          min={4}
          max={96}
          value={percent}
          onChange={(e) => setPercent(Number(e.target.value))}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={`对比${beforeLabel}与${afterLabel}分割比例`}
          className="sr-only focus:not-sr-only focus:absolute focus:bottom-2 focus:left-2 focus:z-20 focus:w-[calc(100%-16px)] focus:accent-brand-strong"
        />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border pt-1.5 font-mono text-[11px] tabular-nums text-muted-foreground">
        <button
          type="button"
          onClick={() => setPercent(85)}
          className={`transition-colors hover:text-foreground ${
            percent >= 65 ? 'font-semibold text-foreground' : ''
          }`}
        >
          {beforeLabel}
        </button>
        <button
          type="button"
          onClick={() => setPercent(50)}
          title="复位 50/50 对比中线"
          className="text-brand-strong transition-opacity hover:opacity-80"
        >
          {percent}% / {100 - percent}%
        </button>
        <button
          type="button"
          onClick={() => setPercent(15)}
          className={`transition-colors hover:text-foreground ${
            percent <= 35 ? 'font-semibold text-success' : ''
          }`}
        >
          {afterLabel}
        </button>
      </div>
    </div>
  );
};
