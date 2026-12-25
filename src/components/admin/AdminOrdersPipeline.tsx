import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { DeliveredShotPhoto } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { LightboxModal } from '../common/LightboxModal';
import { ViewfinderCorners } from '../common/ViewfinderCorners';
import { BeforeAfterSlider } from '../common/BeforeAfterSlider';
import { AdminPageHeader } from './AdminPageHeader';
import { Button } from '../ui';
import {
  CheckCircle2,
  Wand2,
  Camera,
  FileText,
  ChevronDown,
  Images,
  SlidersHorizontal,
} from 'lucide-react';

type StatusFilter = 'all' | 'pending' | 'delivered';

export const AdminOrdersPipeline: React.FC = () => {
  const {
    photoshootDeliveries,
    refineOrderCharacter,
    fulfillOrderAndDeliver,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedPhoto, setSelectedPhoto] = useState<DeliveredShotPhoto | null>(null);
  const [processingOrderId, setProcessingOrderId] = useState<string | null>(null);
  const [expandedCompareId, setExpandedCompareId] = useState<string | null>(null);

  const pendingCount = photoshootDeliveries.filter((o) => o.status !== 'delivered').length;
  const refiningCount = photoshootDeliveries.filter(
    (o) =>
      o.status !== 'delivered' &&
      o.character_type === 'custom_upload' &&
      o.refinement_stage !== 'approved_ready'
  ).length;
  const readyToShootCount = Math.max(0, pendingCount - refiningCount);
  const deliveredCount = photoshootDeliveries.filter((o) => o.status === 'delivered').length;

  const filteredOrders = photoshootDeliveries.filter((order) => {
    if (statusFilter === 'pending') return order.status !== 'delivered';
    if (statusFilter === 'delivered') return order.status === 'delivered';
    return true;
  });

  const handleRefineCharacter = async (orderId: string) => {
    setProcessingOrderId(orderId);
    try {
      await refineOrderCharacter(orderId);
    } finally {
      setProcessingOrderId(null);
    }
  };

  const handleFulfillOrder = async (orderId: string) => {
    setProcessingOrderId(orderId);
    try {
      await fulfillOrderAndDeliver(orderId);
    } finally {
      setProcessingOrderId(null);
    }
  };

  const filterOptions: { id: StatusFilter; label: string; count: number }[] = [
    { id: 'all', label: '全部', count: photoshootDeliveries.length },
    { id: 'pending', label: '待处理', count: pendingCount },
    { id: 'delivered', label: '已交付', count: deliveredCount },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        kicker="01 · 履约台账"
        title="工单中心"
        description="审阅客户定制原图，完成灰底定妆与三机位成片签发交付。"
        helpSpec={{
          title: '工单中心 · 作业规范',
          boundary: '承接前台客户预约单的履约闭环；仅处理订单级人像精修与出片，不直接修改样册模板参数。',
          workflows: [
            {
              label: '人像定妆',
              detail: '剔除生活照杂乱背景与杂色光源，重构影棚中性灰底并锁定五官骨相。',
            },
            {
              label: '机位渲染',
              detail: '按订单所选写真样册的远景、中景、微距三机位光学规格生成成片。',
            },
            {
              label: '签发归档',
              detail: '成片画册实时交付至客户空间，精修定妆人像同步沉淀至核心资产库。',
            },
          ],
          flowChain: '客户预约下单 → 工单定妆出片 → 客户空间查收',
        }}
      />

      {/* Archival KPI Ledger Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[2px] border border-border bg-border sm:grid-cols-4">
        {[
          {
            label: '全部写真工单',
            value: photoshootDeliveries.length,
            note: '实时同步预约队列',
            accent: false,
          },
          {
            label: '待精修定妆',
            value: refiningCount,
            note: '客户上传原图待规范',
            accent: refiningCount > 0,
          },
          {
            label: '待执行出片',
            value: readyToShootCount,
            note: '已就绪三机位渲染',
            accent: false,
          },
          {
            label: '已签发交付',
            value: deliveredCount,
            note: '已同步客户空间',
            accent: false,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className={`relative min-w-0 space-y-1.5 bg-card p-4 ${
              stat.accent ? 'border-t-2 border-t-brand' : 'border-t-2 border-t-transparent'
            }`}
          >
            <span className="block truncate font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
              {stat.label}
            </span>
            <span className="block font-mono text-2xl font-semibold leading-none tabular-nums text-foreground">
              {String(stat.value).padStart(2, '0')}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {stat.note}
            </span>
          </div>
        ))}
      </div>

      {/* Ledger toolbar: underline tabs + quiet totals */}
      <div className="flex flex-col gap-4 border-b border-border sm:flex-row sm:items-end sm:justify-between">
        <div
          role="group"
          aria-label="按工单状态筛选"
          className="flex items-center gap-6 sm:gap-8"
        >
          {filterOptions.map((option) => {
            const isActive = statusFilter === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setStatusFilter(option.id)}
                className={`relative -mb-px inline-flex items-center gap-2 border-b-2 pb-3 text-[13px] transition-colors anim-press ${
                  isActive
                    ? 'border-brand font-semibold text-foreground'
                    : 'border-transparent font-medium text-muted-foreground hover:text-foreground'
                }`}
              >
                <span>{option.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isActive ? 'text-foreground' : 'text-muted-foreground'
                  }`}
                >
                  {String(option.count).padStart(2, '0')}
                </span>
              </button>
            );
          })}
        </div>

        <div className="hidden items-center gap-2 pb-3 font-mono text-[11px] tabular-nums text-muted-foreground sm:flex">
          <span>{pendingCount} 待处理</span>
          <span className="h-3 w-px bg-border" aria-hidden="true" />
          <span>{deliveredCount} 已交付</span>
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[2px] border border-border bg-card px-6 py-20 text-center shadow-[var(--shadow-card)]">
          <span className="flex h-11 w-11 items-center justify-center rounded-[2px] border border-border bg-muted/60 text-muted-foreground">
            <Camera className="h-5 w-5" aria-hidden="true" />
          </span>
          <h3 className="mt-4 font-display text-xl text-foreground">
            暂无符合条件的写真工单
          </h3>
          <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
            当客户在前台挑选写真系列并提交角色原图后，工单将即刻呈现在此流水线中。
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const isDelivered = order.status === 'delivered';
            const isCustomUpload = order.character_type === 'custom_upload';
            const needsRefinement = isCustomUpload && order.refinement_stage !== 'approved_ready';
            const isProcessing = processingOrderId === order.id;
            const hasNotes = Boolean(order.client_notes || order.refinement_notes);
            const statusLabel = isDelivered
              ? '已交付'
              : needsRefinement
              ? '待精修定妆'
              : '待执行出片';

            return (
              <article
                key={order.id}
                className="group overflow-hidden rounded-[2px] border border-border bg-card shadow-[var(--shadow-card)] transition-colors hover:border-foreground/15"
              >
                <div className="grid grid-cols-1 lg:grid-cols-[192px_minmax(0,1fr)]">
                  {/* Ledger rail: order identity, status and timestamps */}
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-4 border-b border-border-subtle bg-secondary/45 p-4 sm:p-5 lg:flex-col lg:items-stretch lg:justify-between lg:border-b-0 lg:border-r">
                    <div className="min-w-0 space-y-1.5">
                      <div className="font-mono text-[12px] font-medium tracking-[0.02em] text-foreground">
                        {order.order_number}
                      </div>
                      <div className="truncate text-[12px] text-muted-foreground">
                        {order.client_name}
                      </div>
                    </div>

                    <div className="space-y-2.5 lg:space-y-3">
                      <div
                        className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${
                          isDelivered ? 'text-success' : 'text-brand-strong'
                        }`}
                      >
                        {isDelivered && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{statusLabel}</span>
                      </div>
                      <div className="space-y-0.5 font-mono text-[11px] leading-relaxed tabular-nums text-muted-foreground">
                        <div>提交 {order.created_at}</div>
                        {order.delivered_at && <div>交付 {order.delivered_at}</div>}
                      </div>
                    </div>
                  </div>

                  {/* Main workspace */}
                  <div className="min-w-0 space-y-5 p-5 lg:p-6">
                    <div className="flex min-w-0 flex-col gap-5 min-[1360px]:flex-row min-[1360px]:items-start min-[1360px]:justify-between">
                      <div className="grid min-w-0 flex-1 grid-cols-1 gap-5 min-[1360px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] min-[1360px]:gap-6">
                        {/* Series reference */}
                        <div className="flex min-w-0 items-start gap-4">
                          <div className="relative aspect-[3/4] w-[94px] shrink-0 overflow-hidden rounded-[2px] border border-border bg-muted sm:w-[104px]">
                            <ViewfinderCorners tone="media" insetClassName="inset-1.5" />
                            <SafeImage
                              src={order.series_cover}
                              alt={order.series_title}
                              fallbackTitle={order.series_title}
                              aspectRatioClass="aspect-[3/4]"
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                              {order.series_category || '概念时尚'}
                            </div>
                            <h3 className="mt-1.5 line-clamp-2 font-editorial text-[21px] leading-[1.2] text-foreground">
                              {order.series_title}
                            </h3>
                            <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-muted-foreground">
                              <span>
                                画幅{' '}
                                <span className="text-foreground/80">{order.aspect_ratio}</span>
                              </span>
                              {order.lighting_preference && (
                                <>
                                  <span className="h-3 w-px bg-border" aria-hidden="true" />
                                  <span className="line-clamp-2">
                                    布光{' '}
                                    <span className="text-foreground/80">
                                      {order.lighting_preference}
                                    </span>
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Character in-frame */}
                        <div className="min-w-0">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex shrink-0 items-center gap-1.5">
                              <img
                                src={
                                  order.raw_upload_url ||
                                  order.refined_character_url ||
                                  order.series_cover
                                }
                                alt={order.character_name}
                                title={
                                  order.raw_upload_url && order.refined_character_url
                                    ? '客户提交原图'
                                    : order.character_name
                                }
                                className="h-[58px] w-[46px] shrink-0 rounded-[2px] border border-border object-cover"
                              />
                              {isCustomUpload &&
                                order.raw_upload_url &&
                                order.refined_character_url &&
                                order.refined_character_url !== order.raw_upload_url && (
                                  <img
                                    src={order.refined_character_url}
                                    alt={`${order.character_name} 定妆底片`}
                                    title="影棚灰底定妆成片"
                                    className="h-[58px] w-[46px] shrink-0 rounded-[2px] border border-border object-cover"
                                  />
                                )}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-[13px] font-semibold text-foreground">
                                {order.character_name}
                              </div>
                              <div className="mt-0.5 truncate text-[12px] text-muted-foreground">
                                {isCustomUpload ? '客户定制人物档案' : '官方签约免修模特'}
                              </div>
                              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                                <span
                                  className={`text-[11px] font-medium ${
                                    needsRefinement ? 'text-brand-strong' : 'text-success'
                                  }`}
                                >
                                  {needsRefinement
                                    ? '原图待定妆'
                                    : isDelivered
                                    ? '三机位成片已签发'
                                    : '骨相已定妆'}
                                </span>
                                {isCustomUpload &&
                                  order.raw_upload_url &&
                                  order.refined_character_url &&
                                  order.refined_character_url !== order.raw_upload_url && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedCompareId((prev) =>
                                          prev === order.id ? null : order.id
                                        )
                                      }
                                      className="inline-flex items-center gap-1 font-mono text-[11px] text-primary underline-offset-4 hover:underline"
                                    >
                                      <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                                      <span>
                                        {expandedCompareId === order.id ? '收起滑块对比' : '定妆前后对比'}
                                      </span>
                                    </button>
                                  )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Contextual actions */}
                      {(!isDelivered || needsRefinement) && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2 min-[1360px]:w-[172px] min-[1360px]:flex-col min-[1360px]:items-stretch">
                          {needsRefinement && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleRefineCharacter(order.id)}
                              disabled={isProcessing}
                              title="一键消除生活杂物并构建中性灰底 (定妆)"
                              aria-label="一键消除生活杂物并构建中性灰底 (定妆)"
                              className="w-full sm:w-auto min-[1360px]:w-full"
                            >
                              <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isProcessing ? '正在处理...' : '一键精修定妆'}</span>
                            </Button>
                          )}

                          {!isDelivered && (
                            <Button
                              size="sm"
                              onClick={() => handleFulfillOrder(order.id)}
                              disabled={isProcessing}
                              title="执行三机位写真拍摄并交付客户"
                              aria-label="执行三机位写真拍摄并交付客户"
                              className="w-full sm:w-auto min-[1360px]:w-full"
                            >
                              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isProcessing ? '正在处理...' : '拍摄出片并交付'}</span>
                            </Button>
                          )}
                        </div>
                      )}

                      {isDelivered && !needsRefinement && (
                        <div className="hidden w-[172px] shrink-0 flex-col items-start gap-2 min-[1360px]:flex">
                          <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-foreground">
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                            <span>已签发交付</span>
                          </div>
                          <p className="text-[12px] leading-relaxed text-muted-foreground">
                            成片画册与光学证书已同步至客户空间。
                          </p>
                        </div>
                      )}
                    </div>

                    {expandedCompareId === order.id &&
                      isCustomUpload &&
                      order.raw_upload_url &&
                      order.refined_character_url &&
                      order.refined_character_url !== order.raw_upload_url && (
                        <div className="border-t border-border-subtle pt-4">
                          <div className="grid grid-cols-1 gap-5 sm:grid-cols-[260px_minmax(0,1fr)] sm:items-center">
                            <BeforeAfterSlider
                              beforeUrl={order.raw_upload_url}
                              afterUrl={order.refined_character_url}
                              beforeLabel="客户原图"
                              afterLabel="灰底定妆"
                              initialPercent={50}
                            />
                            <div className="space-y-2 text-xs text-muted-foreground">
                              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-brand-strong">
                                Refinement Seam Inspection
                              </div>
                              <p className="text-[13px] font-medium text-foreground">
                                左右拖动中线核验骨相一致性与影棚灰底剥离边缘。
                              </p>
                              <p className="leading-relaxed">
                                确认五官轮廓、发际线与肤色过渡准确无漂移后，再执行三机位成片渲染签发。
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                    {hasNotes && (
                      <details className="group border-t border-border-subtle pt-4 text-xs">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
                          <span className="inline-flex items-center gap-2 text-[12px] font-medium">
                            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            客户备注与精修要求
                          </span>
                          <span className="flex items-center gap-1 font-mono text-[11px]">
                            <span className="[details[open]_&]:hidden">展开</span>
                            <span className="hidden [details[open]_&]:inline">收起</span>
                            <ChevronDown
                              className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 [details[open]_&]:rotate-180"
                              aria-hidden="true"
                            />
                          </span>
                        </summary>
                        <div className="grid grid-cols-1 gap-4 pt-3 sm:grid-cols-2">
                          {order.client_notes && (
                            <div>
                              <div className="text-[11px] font-medium text-muted-foreground">
                                客户定制备注
                              </div>
                              <p className="mt-1.5 text-[13px] leading-relaxed text-foreground">
                                {order.client_notes}
                              </p>
                            </div>
                          )}
                          <div>
                            <div className="text-[11px] font-medium text-muted-foreground">
                              工坊精修要求
                            </div>
                            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                              {order.refinement_notes ||
                                '清除环境杂质，重构影棚中性灰底，锁定骨相与眼神光'}
                            </p>
                          </div>
                        </div>
                      </details>
                    )}

                    {isDelivered && order.delivered_photos && order.delivered_photos.length > 0 && (
                      <div className="border-t border-border-subtle pt-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-[12px] font-medium text-foreground">
                            <Images className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                            <span>已交付成片</span>
                            <span className="font-mono text-[11px] font-normal tabular-nums text-muted-foreground">
                              {String(order.delivered_photos.length).padStart(2, '0')}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                            <CheckCircle2
                              className="h-3.5 w-3.5 shrink-0 text-success"
                              aria-hidden="true"
                            />
                            <span>已交付客户相册与光学证书</span>
                            <span className="hidden h-3 w-px bg-border sm:inline" aria-hidden="true" />
                            <span className="hidden sm:inline">点击缩略图放大审阅</span>
                          </div>
                        </div>
                        <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-none">
                          {order.delivered_photos.map((photo) => (
                            <button
                              key={photo.id}
                              type="button"
                              onClick={() => setSelectedPhoto(photo)}
                              className="group/photo relative aspect-[3/4] w-[96px] shrink-0 overflow-hidden rounded-[2px] border border-border bg-muted text-left transition-colors hover:border-foreground/45 sm:w-[112px]"
                              aria-label={`放大审阅成片 ${photo.shot_name}`}
                              title={`${photo.shot_name} · ${photo.lens}`}
                            >
                              <SafeImage
                                src={photo.image_url}
                                alt={photo.shot_name}
                                fallbackTitle={photo.shot_name}
                                aspectRatioClass="aspect-[3/4]"
                                loading="lazy"
                                className="h-full w-full object-cover anim-lens-zoom"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal */}
      {selectedPhoto && (
        <LightboxModal
          isOpen={!!selectedPhoto}
          onClose={() => setSelectedPhoto(null)}
          imageUrl={selectedPhoto.image_url}
          title={selectedPhoto.shot_name}
          subtitle={`${selectedPhoto.lens} · ${selectedPhoto.camera_angle}`}
          description={`布光氛围: ${selectedPhoto.lighting_atmosphere}`}
        />
      )}
    </div>
  );
};
