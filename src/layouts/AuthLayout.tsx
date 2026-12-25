import React from 'react';
import { ThemeSelector } from '../components/common/ThemeSelector';
import { ViewfinderCorners } from '../components/common/ViewfinderCorners';
import { ShieldCheck, Camera } from 'lucide-react';

interface AuthLayoutProps {
  children: React.ReactNode;
}

const AUTH_EDITORIAL_IMAGE = '/src/assets/images/lookbook_silver_moonlight_1798148751061.jpg';

/**
 * Aperture 登录页壳层：
 * - 通栏发丝线顶栏（无玻璃胶囊）、左侧黑白影像版面、右侧独立滚动登录区。
 * - 以排版、留白与黑白摄影建立高级感；不使用渐变背景、金色或大圆角卡片。
 */
export const AuthLayout: React.FC<AuthLayoutProps> = ({ children }) => {
  return (
    <div className="flex min-h-screen w-full flex-col bg-background font-sans-ui text-foreground">
      {/* 1. Flat Top Bar */}
      <header className="flex h-16 w-full shrink-0 items-center justify-between border-b border-border px-5 sm:px-8 lg:px-12">
        <div className="flex min-w-0 items-center gap-3">
          <span className="font-sans-ui text-[17px] font-bold leading-none tracking-[0.08em] text-foreground">
            VISUNA
          </span>
          <span className="hidden border-l border-border pl-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground sm:inline">
            Studio Access
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground md:inline">
            Est. 2026 · Shanghai
          </span>
          <ThemeSelector />
        </div>
      </header>

      {/* 2. Split: B&W Editorial Image / Access Panel */}
      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1.04fr_0.96fr]">
        {/* Left: monochrome editorial visual */}
        <section className="relative hidden min-h-[calc(100vh-4rem)] overflow-hidden bg-[#0a0a0a] text-white lg:block">
          <img
            src={AUTH_EDITORIAL_IMAGE}
            alt="VISUNA Studio Haute Couture"
            className="absolute inset-0 h-full w-full object-cover object-[center_24%] grayscale contrast-[1.06] brightness-[0.8]"
          />
          <div className="fx-hero-scrim absolute inset-0" aria-hidden="true" />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/30"
            aria-hidden="true"
          />
          <ViewfinderCorners tone="media" insetClassName="inset-5" />

          <div className="relative z-10 flex h-full flex-col justify-between gap-12 p-12 xl:p-16">
            {/* Top meta */}
            <div className="flex items-center justify-between gap-4 font-serif-editorial text-sm italic tracking-[0.04em] text-white/70">
              <span className="whitespace-nowrap">Issue 01 — Studio Access</span>
              <span className="hidden items-center gap-2 whitespace-nowrap font-mono text-[11px] not-italic tracking-[0.12em] xl:inline-flex">
                <Camera className="h-3.5 w-3.5 text-white/60" aria-hidden="true" />
                Hasselblad H6D-100C · 85mm f/1.4
              </span>
            </div>

            {/* Center statement */}
            <div className="max-w-[40rem] space-y-7">
              <p className="font-mono text-[11px] tracking-[0.16em] text-white/70">
                数字摄影工艺 · 骨相锚定工程
              </p>
              <h1 className="text-white">
                <span className="block font-display text-[2.45rem] xl:text-[3.1rem]">
                  以理性光学算法，
                </span>
                <span className="mt-1.5 block font-serif-editorial text-[2.65rem] font-normal text-white/90 xl:text-[3.35rem]">
                  重塑高定艺术人像摄影
                </span>
              </h1>
              <p className="max-w-md text-sm leading-[1.85] text-white/75">
                VISUNA 将工坊管理后台与客户高定展厅严格分离：一边研创样册与出片，一边定制专属形象与查收画册。
              </p>

              <div className="grid grid-cols-2 gap-8 border-t border-white/20 pt-5">
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-white/50">
                    工坊管理端
                  </span>
                  <span className="mt-1.5 block text-sm font-medium text-white">
                    接单精修 · 预研室 · 样册运维
                  </span>
                </div>
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-white/50">
                    客户高定端
                  </span>
                  <span className="mt-1.5 block text-sm font-medium text-white">
                    角色定制 · 样册挑选 · 成片查收
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom trust strip */}
            <div className="flex items-center justify-between gap-4 border-t border-white/20 pt-4 font-mono text-[11px] tracking-wide text-white/60">
              <span className="inline-flex items-center gap-2 text-white/80">
                <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                不可篡改工序审计与角色资产隔离
              </span>
              <span>&copy; 2026 VISUNA ATELIER</span>
            </div>
          </div>
        </section>

        {/* Right: access panel (independently scrollable) */}
        <section className="scrollbar-none relative flex min-h-0 w-full min-w-0 justify-center bg-background px-5 py-8 sm:px-10 lg:max-h-[calc(100vh-4rem)] lg:overflow-y-auto lg:px-12 xl:px-16">
          <div className="anim-page-enter my-auto w-full max-w-[520px]">
            {/* Mobile visual banner */}
            <div className="relative mb-8 h-40 overflow-hidden bg-[#0a0a0a] text-white lg:hidden">
              <img
                src={AUTH_EDITORIAL_IMAGE}
                alt=""
                className="h-full w-full object-cover object-[center_24%] grayscale contrast-[1.06] brightness-[0.8]"
              />
              <div className="fx-hero-scrim absolute inset-0" aria-hidden="true" />
              <div className="absolute inset-x-0 bottom-0 p-5">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/65">
                  Visuna Atelier
                </span>
                <p className="mt-1 font-display text-2xl text-white">重塑高级定制人像摄影</p>
              </div>
            </div>
            {children}
          </div>
        </section>
      </main>
    </div>
  );
};
