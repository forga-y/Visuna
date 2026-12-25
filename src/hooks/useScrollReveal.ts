import { useEffect } from 'react';

/**
 * 为当前文档中的 [data-reveal] 元素注册滚动揭示。
 * - 支持 rise（默认光学去模糊浮升）、curtain（暗房显影揭幕）、line（发丝线绘制）。
 * - 使用低阈值 threshold: 0.01，确保大尺寸竖幅摄影画幅在任何视口高度下都能可靠显现。
 * - 辅以 rAF 节流的 scroll 兜底扫查，防止快速滚动或程序化跳转后出现元素卡在隐藏态。
 */
export function useScrollReveal(): void {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) return;

    const root = document.documentElement;
    root.classList.add('reveal-ready');

    const observed = new WeakSet<Element>();

    const revealIfInView = (el: Element) => {
      if (el.classList.contains('is-revealed')) return true;
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.98 && rect.bottom > 0) {
        el.classList.add('is-revealed');
        return true;
      }
      return false;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -2% 0px', threshold: 0.01 }
    );

    const register = (scope: ParentNode = document) => {
      const candidates: Element[] = [];
      if (scope instanceof Element && scope.matches('[data-reveal]')) {
        candidates.push(scope);
      }
      scope.querySelectorAll('[data-reveal]').forEach((el) => candidates.push(el));

      candidates.forEach((el) => {
        if (el.classList.contains('is-revealed')) return;
        if (revealIfInView(el)) {
          observer.unobserve(el);
          return;
        }
        if (observed.has(el)) return;
        observed.add(el);
        observer.observe(el);
      });
    };

    register();

    let scrollTick = 0;
    const handleScrollSweep = () => {
      if (scrollTick) return;
      scrollTick = window.requestAnimationFrame(() => {
        scrollTick = 0;
        document.querySelectorAll('[data-reveal]:not(.is-revealed)').forEach((el) => {
          if (revealIfInView(el)) {
            observer.unobserve(el);
          }
        });
      });
    };

    window.addEventListener('scroll', handleScrollSweep, { passive: true });
    window.addEventListener('resize', handleScrollSweep, { passive: true });

    const mutation = new MutationObserver(() => register());
    mutation.observe(document.body, { childList: true, subtree: true });

    const raf = window.requestAnimationFrame(() => register());

    return () => {
      window.cancelAnimationFrame(raf);
      if (scrollTick) window.cancelAnimationFrame(scrollTick);
      window.removeEventListener('scroll', handleScrollSweep);
      window.removeEventListener('resize', handleScrollSweep);
      mutation.disconnect();
      observer.disconnect();
      root.classList.remove('reveal-ready');
    };
  }, []);
}
