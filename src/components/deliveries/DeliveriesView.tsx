import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PhotoshootOrder, DeliveredShotPhoto } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { LightboxModal } from '../common/LightboxModal';
import { BeforeAfterSlider } from '../common/BeforeAfterSlider';
import { Button, PageHeader, SegmentedControl } from '../ui';
import {
  Camera,
  Download,
  CheckCircle2,
  ChevronDown,
  FileCheck,
  ShieldCheck,
  Share2,
  Loader2,
} from 'lucide-react';

const ORDER_STAGES: Array<{ key: PhotoshootOrder['status']; label: string; hint: string }> = [
  { key: 'pending_processing', label: '已接单', hint: '工坊已受理，等待排期' },
  { key: 'refining', label: '定妆', hint: '人像精修与骨相锁定' },
  { key: 'shooting', label: '拍摄', hint: '三机位出片与色彩分级' },
  { key: 'delivered', label: '交付', hint: '成片与证书已签发' },
];

const getOrderStageIndex = (status: PhotoshootOrder['status']) => {
  const index = ORDER_STAGES.findIndex((stage) => stage.key === status);
  return index >= 0 ? index : 0;
};

const inferImageExtension = (url: string) => {
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'png';
  if (clean.endsWith('.webp')) return 'webp';
  return 'jpg';
};

const sanitizeFileName = (value: string) =>
  value.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_').slice(0, 60);

const OrderProgress: React.FC<{ order: PhotoshootOrder }> = ({ order }) => {
  const currentStageIndex = getOrderStageIndex(order.status);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 font-mono text-[11px]">
        <span className="font-semibold uppercase tracking-wider text-brand-strong">制作进度</span>
        <span className="truncate text-muted-foreground">
          {order.studio_notes || ORDER_STAGES[currentStageIndex].hint}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-3">
        {ORDER_STAGES.map((stage, index) => {
          const isDone = index < currentStageIndex || order.status === 'delivered';
          const isCurrent = index === currentStageIndex && order.status !== 'delivered';
          return (
            <div
              key={stage.key}
              className="space-y-1.5"
              aria-current={isCurrent ? 'step' : undefined}
            >
              <div
                className={`h-[2px] transition-colors ${
                  isDone ? 'bg-success' : isCurrent ? 'bg-foreground' : 'bg-border'
                }`}
              />
              <div className="flex items-baseline gap-1.5 font-mono text-[11px]">
                <span className="tabular-nums text-muted-foreground">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span
                  className={
                    isDone
                      ? 'text-success'
                      : isCurrent
                      ? 'font-semibold text-foreground'
                      : 'text-muted-foreground'
                  }
                >
                  {stage.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

type DeliveryStatusFilter = 'all' | 'pending' | 'delivered';

export const DeliveriesView: React.FC = () => {
  const { photoshootDeliveries, currentUser, openStudioWithAssets, setCurrentView, showToast } =
    useApp();
  const [selectedAlbumLightbox, setSelectedAlbumLightbox] = useState<{
    order: PhotoshootOrder;
    shots: DeliveredShotPhoto[];
    initialIndex: number;
  } | null>(null);
  const [downloadingOrderId, setDownloadingOrderId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<DeliveryStatusFilter>('all');

  const visibleOrders =
    currentUser.role === 'admin'
      ? photoshootDeliveries
      : photoshootDeliveries.filter((order) => order.user_id === currentUser.id);

  const deliveredOrders = visibleOrders.filter((o) => o.status === 'delivered');
  const pendingOrders = visibleOrders.filter((o) => o.status !== 'delivered');

  const handleDownloadPhoto = (order: PhotoshootOrder, photo: DeliveredShotPhoto) => {
    const link = document.createElement('a');
    link.href = photo.image_url;
    link.download = `${order.order_number}_${sanitizeFileName(photo.shot_name)}.${inferImageExtension(
      photo.image_url
    )}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('正在下载单张成片', 'info');
  };

  const handleDownloadAll = async (order: PhotoshootOrder) => {
    const photos = order.delivered_photos || [];
    if (photos.length === 0) {
      showToast('暂无可下载成片', 'info');
      return;
    }

    setDownloadingOrderId(order.id);
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      let added = 0;

      await Promise.all(
        photos.map(async (photo, index) => {
          try {
            const response = await fetch(photo.image_url);
            if (!response.ok) return;
            const blob = await response.blob();
            const extension = inferImageExtension(photo.image_url);
            const name = `${String(index + 1).padStart(2, '0')}_${sanitizeFileName(
              photo.shot_name
            )}.${extension}`;
            zip.file(name, blob);
            added += 1;
          } catch {
            // Skip individual failures; report partial success below.
          }
        })
      );

      if (added === 0) {
        showToast('成片下载失败，请尝试单张下载', 'error');
        return;
      }

      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${order.order_number}_full_album.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      showToast(
        added === photos.length
          ? `已打包 ${added} 张成片`
          : `已打包 ${added}/${photos.length} 张，部分图片下载失败`,
        added === photos.length ? 'success' : 'info'
      );
    } catch {
      showToast('打包下载失败，请稍后重试', 'error');
    } finally {
      setDownloadingOrderId(null);
    }
  };

  const handleShareOrder = async (order: PhotoshootOrder) => {
    const shareText = `我在 Visuna 拍了一套「${order.series_title}」：${order.order_number}，共 ${
      order.delivered_photos?.length || 0
    } 张成片。`;

    try {
      if (navigator.share) {
        await navigator.share({ title: order.series_title, text: shareText });
        return;
      }
      await navigator.clipboard.writeText(shareText);
      showToast('分享文案已复制到剪贴板', 'success');
    } catch {
      showToast('分享已取消，或浏览器不支持剪贴板', 'info');
    }
  };

  const showPending = statusFilter !== 'delivered';
  const showDelivered = statusFilter !== 'pending';

  return (
    <div className="mx-auto max-w-[1400px] space-y-12 px-6 py-10 sm:px-10 lg:space-y-16 lg:px-14 lg:py-16">
      <PageHeader
        kicker="Photo Proofs & Orders"
        title="我的成片与工单"
        description="查看工单制作进度，查收三机位成片与光学参数，支持放大审阅、分享与打包下载。"
        actions={
          <Button
            variant="secondary"
            onClick={() => {
              openStudioWithAssets({});
              setCurrentView('studio');
            }}
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>预约新写真拍摄</span>
          </Button>
        }
      />

      {visibleOrders.length === 0 ? (
        <div className="space-y-4 border border-dashed border-border px-6 py-16 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-[2px] border border-border bg-secondary text-muted-foreground">
            <Camera className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h3 className="font-display text-xl text-foreground">暂无写真成片</h3>
            <p className="mx-auto max-w-sm text-xs leading-relaxed text-muted-foreground">
              挑选喜欢的主题样册并指定角色，工坊出片后将在此全套呈现。
            </p>
          </div>
          <Button
            onClick={() => {
              openStudioWithAssets({});
              setCurrentView('studio');
            }}
          >
            <span>立即预约拍摄</span>
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 max-w-full">
              <SegmentedControl
                ariaLabel="按工单状态筛选"
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { id: 'all', label: `全部 (${visibleOrders.length})` },
                  { id: 'pending', label: `制作中 (${pendingOrders.length})` },
                  { id: 'delivered', label: `已交付 (${deliveredOrders.length})` },
                ]}
              />
            </div>
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              共 {visibleOrders.length} 个工单
            </span>
          </div>

          {/* Pending Orders */}
          {showPending && pendingOrders.length > 0 && (
            <section className="space-y-4">
              <div className="flex flex-col gap-1 border-b border-border pb-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] text-muted-foreground">01</span>
                  <h2 className="font-display text-xl text-foreground">
                    工坊制作中{' '}
                    <span className="font-mono text-sm tabular-nums text-muted-foreground">
                      ({pendingOrders.length})
                    </span>
                  </h2>
                </div>
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  接单 → 定妆 → 拍摄 → 交付
                </span>
              </div>

              <div className="space-y-4">
                {pendingOrders.map((order) => (
                  <article
                    key={order.id}
                    data-reveal
                    className="divide-y divide-border border border-border bg-card"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-xs sm:px-6">
                      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono">
                        <span className="font-semibold text-brand-strong">{order.order_number}</span>
                        <span className="truncate text-muted-foreground">({order.client_name})</span>
                      </div>
                      <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-foreground">
                        工坊制作中
                      </span>
                    </div>

                    <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-start sm:px-6">
                      <div className="relative aspect-[3/4] w-20 shrink-0 overflow-hidden bg-muted">
                        <SafeImage
                          src={order.series_cover}
                          alt={order.series_title}
                          fallbackTitle={order.series_title}
                          aspectRatioClass="aspect-[3/4]"
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-2 text-xs">
                        <h3 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                          {order.series_title}
                        </h3>
                        <div className="flex flex-wrap gap-x-5 gap-y-1 text-muted-foreground">
                          <span>
                            出镜{' '}
                            <span className="font-medium text-foreground">
                              {order.character_name}
                            </span>
                          </span>
                          <span>
                            画幅{' '}
                            <span className="font-mono font-medium tabular-nums text-foreground">
                              {order.aspect_ratio}
                            </span>
                          </span>
                          {order.lighting_preference && (
                            <span className="truncate">
                              布光{' '}
                              <span className="font-medium text-foreground">
                                {order.lighting_preference}
                              </span>
                            </span>
                          )}
                        </div>
                        {order.client_notes && (
                          <p className="line-clamp-2 border-t border-border pt-2.5 leading-relaxed text-muted-foreground">
                            定制要求：{order.client_notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-5 py-4 sm:px-6">
                      <OrderProgress order={order} />
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Delivered Albums */}
          {showDelivered && deliveredOrders.length > 0 && (
            <section className="space-y-5">
              <div className="flex flex-col gap-1 border-b border-border pb-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] text-muted-foreground">02</span>
                  <h2 className="font-display text-xl text-foreground">
                    已交付相册{' '}
                    <span className="font-mono text-sm tabular-nums text-muted-foreground">
                      ({deliveredOrders.length})
                    </span>
                  </h2>
                </div>
                <span className="text-xs text-muted-foreground">点击成片可放大审阅</span>
              </div>

              <div className="space-y-10">
                {deliveredOrders.map((order) => (
                  <article
                    key={order.id}
                    data-reveal="rise"
                    className="overflow-hidden border border-border bg-card"
                  >
                    {/* Album Header */}
                    <div className="flex flex-col gap-5 border-b border-border p-6 sm:flex-row sm:items-start sm:justify-between sm:p-8">
                      <div className="min-w-0 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-mono text-sm font-semibold tabular-nums text-brand-strong">
                            {order.order_number}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-success">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            已交付
                          </span>
                        </div>
                        <h3 className="font-serif-editorial text-2xl leading-tight text-foreground sm:text-[1.9rem]">
                          {order.series_title}
                        </h3>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          出镜{' '}
                          <span className="font-medium text-foreground">
                            {order.character_name}
                          </span>{' '}
                          · 客户 {order.client_name} · 交付{' '}
                          {order.delivered_at || order.created_at}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleShareOrder(order)}
                        >
                          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>分享成片</span>
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleDownloadAll(order)}
                          disabled={downloadingOrderId === order.id}
                        >
                          {downloadingOrderId === order.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {downloadingOrderId === order.id ? '正在打包...' : '下载全套高清成片'}
                          </span>
                        </Button>
                      </div>
                    </div>

                    {/* Photo Grid */}
                    <div className="space-y-5 p-6 sm:p-8">
                      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                        <span>三机位交付画册</span>
                        <span className="font-mono tabular-nums">
                          {order.delivered_photos?.length || 3} 个机位
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 sm:gap-x-7">
                        {(() => {
                          const albumShots: DeliveredShotPhoto[] =
                            order.delivered_photos && order.delivered_photos.length > 0
                              ? order.delivered_photos
                              : [
                                  {
                                    id: 'p1',
                                    shot_name: '远景全身构图 · 环境与空间张力',
                                    camera_angle: '35mm 广角定焦',
                                    lens: '35mm f/1.4',
                                    image_url: order.series_cover,
                                    lighting_atmosphere:
                                      order.optical_specs?.lighting_system || '专业影棚布光',
                                    is_placeholder: true,
                                  },
                                  {
                                    id: 'p2',
                                    shot_name: '中景半身侧颜 · 雕塑感高光',
                                    camera_angle: '50mm 黄金视角',
                                    lens: '50mm f/1.4 ASPH',
                                    image_url: order.series_cover,
                                    lighting_atmosphere: '侧方主光 3:1 反差比',
                                    is_placeholder: true,
                                  },
                                  {
                                    id: 'p3',
                                    shot_name: '局部特写 · 质感微孔肌理',
                                    camera_angle: '90mm Macro',
                                    lens: '90mm Macro f/2.0',
                                    image_url: order.refined_character_url || order.series_cover,
                                    lighting_atmosphere: '轮廓光勾勒发丝与面部细节',
                                    is_placeholder: true,
                                  },
                                ];
                          return albumShots.map((shot, shotIdx) => (
                            <div key={shot.id} className="group flex flex-col">
                              <div className="relative aspect-[3/4] overflow-hidden bg-muted">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedAlbumLightbox({
                                      order,
                                      shots: albumShots,
                                      initialIndex: shotIdx,
                                    })
                                  }
                                  className="absolute inset-0 block h-full w-full text-left"
                                  aria-label={`放大审阅成片 ${shot.shot_name}`}
                                >
                                  <SafeImage
                                    src={shot.image_url}
                                    alt={shot.shot_name}
                                    fallbackTitle={shot.shot_name}
                                    aspectRatioClass="aspect-[3/4]"
                                    loading="lazy"
                                    className="h-full w-full object-cover anim-lens-zoom"
                                  />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDownloadPhoto(order, shot)}
                                  className="glass-badge absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-[2px] opacity-85 transition-opacity hover:bg-black/70 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                                  title="下载此张"
                                  aria-label="下载此张成片"
                                >
                                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>

                              <div className="mt-3 space-y-1 border-t border-border pt-2.5">
                                <p className="line-clamp-1 text-xs font-semibold text-foreground">
                                  {shot.shot_name}
                                </p>
                                <p className="truncate font-mono text-[11px] text-muted-foreground">
                                  {shot.lens} · {shot.camera_angle}
                                  {shot.is_placeholder ? ' · 占位示意' : ''}
                                </p>
                              </div>
                            </div>
                          ));
                        })()}
                      </div>
                    </div>

                    {/* Progressive Disclosure: Refinement Record + Optical Certificate */}
                    <details className="group border-t border-border">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-xs sm:px-6">
                        <span className="inline-flex items-center gap-2 font-medium text-foreground">
                          <FileCheck className="h-4 w-4 text-brand-strong" aria-hidden="true" />
                          <span>定妆记录与光学参数</span>
                        </span>
                        <span className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                          <span className="[details[open]_&]:hidden">展开查看</span>
                          <span className="hidden [details[open]_&]:inline">收起</span>
                          <ChevronDown
                            className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 [details[open]_&]:rotate-180"
                            aria-hidden="true"
                          />
                        </span>
                      </summary>

                      <div className="grid grid-cols-1 gap-6 border-t border-border px-5 py-5 text-xs sm:px-6 md:grid-cols-2">
                        {order.raw_upload_url && (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-3">
                              <span className="flex items-center gap-1.5 font-medium text-foreground">
                                <ShieldCheck
                                  className="h-4 w-4 text-brand-strong"
                                  aria-hidden="true"
                                />
                                出镜人像定妆质检记录
                              </span>
                              <span className="text-success">定妆合格</span>
                            </div>

                            <div className="flex flex-col items-start gap-4 sm:flex-row">
                              <BeforeAfterSlider
                                beforeUrl={order.raw_upload_url}
                                afterUrl={order.refined_character_url || order.raw_upload_url}
                                beforeLabel="上传原图"
                                afterLabel="灰底定妆"
                                className="w-44 shrink-0"
                              />

                              <div className="min-w-[160px] flex-1 space-y-2 pt-0.5 text-xs leading-relaxed text-muted-foreground">
                                <p>
                                  {order.refinement_notes ||
                                    '已消除生活杂乱背景与反光杂物，锁定骨相与眼神特征，成片质感通透。'}
                                </p>
                                <p className="font-mono text-[11px] text-muted-foreground/80">
                                  左右拖动对比线或点击底部刻度，可检视去杂物与骨相标定前后差异。
                                </p>
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-3">
                            <span className="flex items-center gap-1.5 font-medium text-foreground">
                              <FileCheck className="h-4 w-4 text-brand-strong" aria-hidden="true" />
                              光学拍摄参数与色彩
                            </span>
                            <span className="font-mono text-[11px] font-semibold text-brand-strong">
                              {order.optical_specs?.certificate_id || '证书编号生成中'}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 text-muted-foreground sm:grid-cols-2">
                            <div>
                              相机机身:{' '}
                              <span className="text-foreground">
                                {order.optical_specs?.camera || 'Leica M11-P'}
                              </span>
                            </div>
                            <div>
                              镜头规格:{' '}
                              <span className="text-foreground">
                                {order.optical_specs?.lens || '50mm f/1.4 ASPH'}
                              </span>
                            </div>
                            <div>
                              胶片颗粒:{' '}
                              <span className="text-foreground">
                                {order.optical_specs?.film_stock || 'Kodak 500T'}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              色彩基准:
                              <span className="ml-1 inline-flex items-center gap-1">
                                {(
                                  order.optical_specs?.color_palette || [
                                    '#0B0D17',
                                    '#E63973',
                                    '#39E5D4',
                                  ]
                                ).map((c, i) => (
                                  <span
                                    key={i}
                                    className="inline-block h-3.5 w-3.5 border border-black/10"
                                    style={{ backgroundColor: c }}
                                  />
                                ))}
                              </span>
                            </div>
                          </div>

                          <p className="border-t border-border pt-2 font-mono text-[11px] leading-relaxed text-muted-foreground">
                            工坊评语:{' '}
                            {order.studio_notes ||
                              '拍摄参数与色彩分级已记录，证书与授权文件将在交付时附上。'}
                          </p>
                        </div>
                      </div>
                    </details>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Filtered Empty State */}
          {((statusFilter === 'pending' && pendingOrders.length === 0) ||
            (statusFilter === 'delivered' && deliveredOrders.length === 0)) && (
            <div className="border border-dashed border-border px-6 py-12 text-center text-xs text-muted-foreground">
              当前状态下暂无工单，可切换查看其他状态。
            </div>
          )}
        </>
      )}

      {/* Multi-Plate Album Proofing Lightbox */}
      {selectedAlbumLightbox && (
        <LightboxModal
          isOpen={Boolean(selectedAlbumLightbox)}
          onClose={() => setSelectedAlbumLightbox(null)}
          imageUrl={
            selectedAlbumLightbox.shots[selectedAlbumLightbox.initialIndex]?.image_url ||
            selectedAlbumLightbox.order.series_cover
          }
          plates={selectedAlbumLightbox.shots.map((s, idx) => ({
            id: s.id,
            shot_scale: idx === 0 ? 'wide' : idx === 1 ? 'medium' : 'closeup',
            sort_order: idx + 1,
            title: s.shot_name,
            caption: `${s.lens} · ${s.camera_angle}`,
            image_url: s.image_url,
            camera_spec: `${s.lens} · ${s.camera_angle}`,
            lighting_note: s.lighting_atmosphere,
          }))}
          initialPlateIndex={selectedAlbumLightbox.initialIndex}
          title={selectedAlbumLightbox.order.series_title}
          subtitle={`${selectedAlbumLightbox.order.character_name} · ${selectedAlbumLightbox.order.order_number}`}
          category={selectedAlbumLightbox.order.series_category}
          opticalDetails={{
            camera: selectedAlbumLightbox.order.optical_specs?.camera,
            lighting: selectedAlbumLightbox.order.optical_specs?.lighting_system,
            colorPalette: selectedAlbumLightbox.order.optical_specs?.color_palette,
          }}
          metaLine={`交付 ${
            selectedAlbumLightbox.order.delivered_at || selectedAlbumLightbox.order.created_at
          }`}
        />
      )}
    </div>
  );
};
