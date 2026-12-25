import type { PointerEvent } from 'react';

interface PointerTrackOptions {
  /** 同时写入 -1 ~ 1 的视差坐标，供 .fx-parallax-media 消费 */
  parallax?: boolean;
}

/**
 * 将指针在元素内的归一化位置写入 CSS 变量：
 * --pointer-x / --pointer-y（百分比），可选 --parallax-x / --parallax-y（-1 ~ 1）。
 * 仅写 CSS 变量，不触发 React 重渲染。
 */
export function trackPointer(
  event: PointerEvent<HTMLElement>,
  options: PointerTrackOptions = {}
): void {
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));

  el.style.setProperty('--pointer-x', `${(x * 100).toFixed(2)}%`);
  el.style.setProperty('--pointer-y', `${(y * 100).toFixed(2)}%`);

  if (options.parallax) {
    el.style.setProperty('--parallax-x', ((x - 0.5) * 2).toFixed(3));
    el.style.setProperty('--parallax-y', ((y - 0.5) * 2).toFixed(3));
  }
}

/** 指针离开时把视差与聚光归位到柔和中心 */
export function resetPointer(event: PointerEvent<HTMLElement>): void {
  const el = event.currentTarget;
  el.style.setProperty('--pointer-x', '50%');
  el.style.setProperty('--pointer-y', '32%');
  el.style.setProperty('--parallax-x', '0');
  el.style.setProperty('--parallax-y', '0');
}
