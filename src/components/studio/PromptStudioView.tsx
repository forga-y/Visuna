import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import {
  PhotoshootOrder,
  PhotoshootSeries,
  resolveSeriesPlates,
  LOOKBOOK_SHOT_SCALE_LABELS,
} from '../../types';
import { SafeImage } from '../common/SafeImage';
import { LightboxModal } from '../common/LightboxModal';
import { ViewfinderCorners } from '../common/ViewfinderCorners';
import { LookbookPickerModal } from './LookbookPickerModal';
import { Button, PageHeader } from '../ui';
import {
  Camera,
  Upload,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Clock,
  Search,
  Eye,
  RefreshCw,
  Check,
  ImagePlus,
} from 'lucide-react';

const DEFAULT_SAMPLE_UPLOAD = '/assets/images/visuna_user_portrait_1792313524222.jpg';

const ASPECT_RATIO_OPTIONS = [
  { ratio: '3:4', label: '3:4 经典竖幅', hint: '画册主流', boxClass: 'h-6 w-[18px]' },
  { ratio: '4:5', label: '4:5 杂志画报', hint: '社媒封面', boxClass: 'h-6 w-5' },
  { ratio: '16:9', label: '16:9 电影宽幅', hint: '横屏叙事', boxClass: 'h-4 w-7' },
  { ratio: '9:16', label: '9:16 全屏竖屏', hint: '移动海报', boxClass: 'h-7 w-4' },
];

export const PromptStudioView: React.FC = () => {
  const {
    characters,
    photoshootSeries,
    studioPreselectedCharacterId,
    studioPreselectedSeriesId,
    bookPhotoshootOrder,
    setCurrentView,
    showToast,
    currentUser,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Only published lookbooks should appear in the client storefront & booking configurator
  const publishedSeries = useMemo(() => {
    const pub = photoshootSeries.filter((s) => s.publication_status === 'published');
    return pub.length > 0 ? pub : photoshootSeries;
  }, [photoshootSeries]);

  // Visible characters for client selection
  const availableCharacters = useMemo(() => {
    return characters.filter(
      (c) =>
        c.visibility === 'published' &&
        (c.is_platform || c.owner_id === currentUser.id)
    );
  }, [characters, currentUser.id]);

  // Step 1: Selected Series & Picker / Lightbox Modals
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>(() => {
    if (
      studioPreselectedSeriesId &&
      publishedSeries.some((s) => s.id === studioPreselectedSeriesId)
    ) {
      return studioPreselectedSeriesId;
    }
    return publishedSeries[0]?.id || '';
  });
  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);
  const [lightboxState, setLightboxState] = useState<{
    series: PhotoshootSeries;
    initialIndex: number;
  } | null>(null);

  // Step 2: Subject / Character Configuration
  const [characterMode, setCharacterMode] = useState<'existing' | 'upload_new'>('existing');
  const [characterFilter, setCharacterFilter] = useState<'all' | 'platform' | 'custom'>('all');
  const [characterSearch, setCharacterSearch] = useState<string>('');
  const [selectedCharacterId, setSelectedCharacterId] = useState<string>(
    studioPreselectedCharacterId || availableCharacters[0]?.id || ''
  );

  // Step 2 (Mode B): Custom Portrait Upload
  const [newCharName, setNewCharName] = useState<string>('苏晴 · 个人肖像定制');
  const [newCharUploadUrl, setNewCharUploadUrl] = useState<string>(DEFAULT_SAMPLE_UPLOAD);
  const [uploadedFileName, setUploadedFileName] = useState<string>('示例客片原图.jpg');
  const [newCharNotes, setNewCharNotes] = useState<string>(
    '保留人物自然清冷内双与发际碎发，精修定妆时请剔除日常背景杂物。'
  );

  // Step 3: Aspect Ratio, Dynamic Lookbook Variables & Client Notes
  const [aspectRatio, setAspectRatio] = useState<string>('3:4');
  const [customVariables, setCustomVariables] = useState<Record<string, string>>({});
  const [clientNotes, setClientNotes] = useState<string>('');

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedOrder, setSubmittedOrder] = useState<PhotoshootOrder | null>(null);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // Sync external preselection from Explore / Characters pages
  useEffect(() => {
    if (
      studioPreselectedSeriesId &&
      publishedSeries.some((s) => s.id === studioPreselectedSeriesId)
    ) {
      setSelectedSeriesId(studioPreselectedSeriesId);
    }
  }, [studioPreselectedSeriesId, publishedSeries]);

  useEffect(() => {
    if (studioPreselectedCharacterId) {
      setSelectedCharacterId(studioPreselectedCharacterId);
      setCharacterMode('existing');
    }
  }, [studioPreselectedCharacterId]);

  const activeSeries = useMemo(() => {
    return (
      publishedSeries.find((s) => s.id === selectedSeriesId) || publishedSeries[0] || null
    );
  }, [publishedSeries, selectedSeriesId]);

  const activePlates = useMemo(() => {
    return activeSeries ? resolveSeriesPlates(activeSeries) : [];
  }, [activeSeries]);

  const activeCharacter = useMemo(() => {
    return (
      availableCharacters.find((c) => c.id === selectedCharacterId) ||
      availableCharacters[0] ||
      null
    );
  }, [availableCharacters, selectedCharacterId]);

  // Reset replaceable_variables defaults when activeSeries changes
  useEffect(() => {
    if (!activeSeries) return;
    const defaults: Record<string, string> = {};
    (activeSeries.replaceable_variables || []).forEach((v) => {
      defaults[v.key] = v.default_value || v.options?.[0] || '';
    });
    setCustomVariables(defaults);
  }, [activeSeries]);

  // Reset scroll to top so the new step is visible on mobile after tapping bottom actions
  useEffect(() => {
    if (submittedOrder) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [currentStep, submittedOrder]);

  // Filtered characters inside Step 2
  const filteredCharacters = useMemo(() => {
    const q = characterSearch.trim().toLowerCase();
    return availableCharacters.filter((c) => {
      const matchesType =
        characterFilter === 'all' ||
        (characterFilter === 'platform' && c.is_platform) ||
        (characterFilter === 'custom' && !c.is_platform);
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.tags?.some((t) => t.toLowerCase().includes(q));
      return matchesType && matchesQuery;
    });
  }, [availableCharacters, characterFilter, characterSearch]);

  const handleLocalPhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('请选择 JPG / PNG / WEBP 格式的人像照片', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewCharUploadUrl(reader.result);
        setUploadedFileName(file.name);
        showToast('客片原图已载入，提交工单后将进入灰底精修工序', 'info');
      }
    };
    reader.readAsDataURL(file);
  };

  const primaryVariableSummary = useMemo(() => {
    const entries = Object.entries(customVariables).filter(([, val]) => Boolean(val));
    if (entries.length === 0) {
      return activeSeries?.visual_specification?.lighting_design
        ? '标准样册原案布光'
        : '原案影棚高定布光';
    }
    return entries.map(([, val]) => val).join(' · ');
  }, [customVariables, activeSeries]);

  const handleSubmitOrder = () => {
    if (!activeSeries) {
      showToast('请先选定一套拍摄主题样册', 'error');
      return;
    }

    if (characterMode === 'existing' && !activeCharacter) {
      showToast('请选择一位出镜模特或定制人像档案', 'error');
      return;
    }

    if (characterMode === 'upload_new') {
      if (!newCharName.trim()) {
        showToast('请填写定制人物称呼', 'error');
        return;
      }
      if (!newCharUploadUrl.trim()) {
        showToast('请上传或指定一张客片生活原图', 'error');
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const mergedNotes = [
        characterMode === 'upload_new' && newCharNotes.trim()
          ? `【原图精修说明】${newCharNotes.trim()}`
          : '',
        clientNotes.trim() ? `【拍摄偏好】${clientNotes.trim()}` : '',
      ]
        .filter(Boolean)
        .join('；');

      const order = bookPhotoshootOrder({
        series_id: activeSeries.id,
        series_title: activeSeries.title,
        series_cover: activeSeries.cover_image_url,
        series_category: activeSeries.category,
        character_id: characterMode === 'existing' ? activeCharacter?.id : undefined,
        character_name:
          characterMode === 'existing' ? activeCharacter!.name : newCharName.trim(),
        character_type:
          characterMode === 'existing'
            ? activeCharacter?.is_platform
              ? 'preset_virtual'
              : 'custom_upload'
            : 'custom_upload',
        raw_upload_url:
          characterMode === 'upload_new'
            ? newCharUploadUrl
            : activeCharacter?.raw_upload_url || activeCharacter?.cover_image_url,
        aspect_ratio: aspectRatio,
        lighting_preference: primaryVariableSummary,
        custom_variables: customVariables,
        client_notes: mergedNotes || undefined,
      });

      setSubmittedOrder(order);
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    } catch {
      showToast('工单提交失败，请重试', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const shotPlan = activeSeries?.shot_plan || [];
  const subjectPreviewUrl =
    characterMode === 'upload_new'
      ? newCharUploadUrl
      : activeCharacter?.purified_image_url || activeCharacter?.cover_image_url || '';
  const subjectDisplayName =
    characterMode === 'upload_new'
      ? newCharName.trim() || '未命名客片人像'
      : activeCharacter?.name || '未选择';

  const bookingSteps: Array<{
    id: 1 | 2 | 3;
    label: string;
    hint: string;
  }> = [
    { id: 1, label: '选定样册', hint: '主题样册' },
    { id: 2, label: '出镜人像', hint: '模特或上传' },
    { id: 3, label: '拍摄偏好', hint: '画幅与备注' },
  ];

  const goNextStep = () =>
    setCurrentStep((step) => (step < 3 ? ((step + 1) as 1 | 2 | 3) : step));
  const goPrevStep = () =>
    setCurrentStep((step) => (step > 1 ? ((step - 1) as 1 | 2 | 3) : step));

  const stepActionControls = (
    <>
      {currentStep > 1 ? (
        <Button variant="secondary" onClick={goPrevStep}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>上一步</span>
        </Button>
      ) : (
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
          STEP 01 / 03
        </span>
      )}
      {currentStep < 3 ? (
        <Button onClick={goNextStep} className="ml-auto">
          <span>{currentStep === 1 ? '下一步：出镜人像' : '下一步：拍摄偏好'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      ) : (
        <Button onClick={handleSubmitOrder} disabled={isSubmitting} className="ml-auto">
          {isSubmitting ? (
            <span>正在提交预约工单...</span>
          ) : (
            <>
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>确认并提交拍摄工单</span>
            </>
          )}
        </Button>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-[1400px] space-y-12 px-6 py-10 sm:px-10 lg:space-y-16 lg:px-14 lg:py-16">
      <PageHeader
        kicker="Bespoke Booking Configurator"
        title="预约拍摄定制"
        description="选定主题样册、出镜人像与拍摄偏好，三步提交工单；工坊将按分镜完成定妆与三机位成片。"
        actions={
          <Button variant="secondary" onClick={() => setCurrentView('deliveries')}>
            <Clock className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
            <span>查看我的成片与工单</span>
          </Button>
        }
      />

      {/* Post-Submission Confirmation Receipt */}
      {submittedOrder ? (
        <div className="mx-auto max-w-3xl divide-y divide-border border border-border bg-card anim-modal-in">
          <div className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[2px] border border-border bg-secondary text-brand-strong">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  Order Confirmed · 预约工单已受理
                </div>
                <h2 className="font-display text-xl text-foreground sm:text-2xl">
                  拍摄工单已送达工坊制作线
                </h2>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <span className="block font-mono text-[11px] text-muted-foreground">工单编号</span>
              <span className="font-mono text-sm font-bold tabular-nums text-foreground">
                {submittedOrder.order_number}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 p-6 text-xs sm:grid-cols-3 sm:p-8">
            <div className="space-y-1.5">
              <span className="block font-mono text-[11px] uppercase text-muted-foreground">
                拍摄主题样册
              </span>
              <p className="text-sm font-semibold tracking-tight text-foreground">
                {submittedOrder.series_title}
              </p>
              <p className="text-muted-foreground">{submittedOrder.series_category}</p>
            </div>
            <div className="space-y-1.5">
              <span className="block font-mono text-[11px] uppercase text-muted-foreground">
                出镜人像档案
              </span>
              <p className="text-sm font-semibold tracking-tight text-foreground">
                {submittedOrder.character_name}
              </p>
              <p className="text-muted-foreground">
                {submittedOrder.character_type === 'preset_virtual'
                  ? '签约模特 · 免修直出'
                  : '客片原图 · 含灰底骨相定妆'}
              </p>
            </div>
            <div className="space-y-1.5">
              <span className="block font-mono text-[11px] uppercase text-muted-foreground">
                交付画幅与分镜
              </span>
              <p className="font-mono text-sm font-bold tabular-nums text-foreground">
                {submittedOrder.aspect_ratio} · {shotPlan.length || 3} 机位正片
              </p>
              <p className="truncate text-muted-foreground">
                {submittedOrder.lighting_preference || '标准样册布光'}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <button
              type="button"
              onClick={() => {
                setSubmittedOrder(null);
                setCurrentStep(1);
              }}
              className="whitespace-nowrap px-1 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              继续预约其他主题
            </button>
            <Button onClick={() => setCurrentView('deliveries')}>
              <span>前往查看制作进度与成片交付</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Architectural Underline Stepper */}
          <nav
            aria-label="预约步骤"
            className="grid grid-cols-3 border-b border-border"
          >
            {bookingSteps.map((step) => {
              const isActive = currentStep === step.id;
              const isDone = currentStep > step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setCurrentStep(step.id)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`relative flex min-w-0 items-baseline gap-2.5 border-b-2 px-2 pb-3.5 pt-1 text-left transition-colors sm:gap-3 sm:px-4 ${
                    isActive
                      ? 'border-foreground text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      isActive
                        ? 'font-semibold text-brand-strong'
                        : isDone
                        ? 'text-foreground'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {isDone ? '✓' : String(step.id).padStart(2, '0')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold sm:text-sm">
                      {step.label}
                    </span>
                    <span className="hidden truncate text-[11px] text-muted-foreground sm:block">
                      {step.hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 xl:gap-14">
            {/* Active Step Workspace — flat architectural rhythm without card-in-card borders */}
            <div className="min-w-0 lg:col-span-7">
              <div key={currentStep} className="anim-page-enter space-y-7">
                {/* STEP 01: Lookbook */}
                {currentStep === 1 && (
                  <>
                    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5 border-b border-border pb-4">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-semibold tabular-nums text-brand-strong">
                          01
                        </span>
                        <h2 className="font-display text-xl text-foreground sm:text-2xl">
                          选定拍摄主题样册
                        </h2>
                      </div>
                      <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-muted-foreground">
                        在售 {publishedSeries.length} 套标准化样册
                      </span>
                    </div>

                    {activeSeries ? (
                      <div className="space-y-6">
                        <div className="flex flex-col items-start gap-5 sm:flex-row sm:gap-6">
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxState({ series: activeSeries, initialIndex: 0 })
                            }
                            aria-label={`放大审阅样册 ${activeSeries.title}`}
                            className="group relative aspect-[3/4] w-32 shrink-0 overflow-hidden bg-muted sm:w-40"
                          >
                            <SafeImage
                              src={activeSeries.cover_image_url}
                              alt={activeSeries.title}
                              fallbackTitle={activeSeries.title}
                              aspectRatioClass="aspect-[3/4]"
                              className="h-full w-full object-cover anim-lens-zoom"
                            />
                            <ViewfinderCorners tone="media" insetClassName="inset-2" />
                            <span
                              className="absolute inset-0 flex items-center justify-center bg-scrim/35 text-xs font-medium text-on-media opacity-0 transition-opacity group-hover:opacity-100"
                              aria-hidden="true"
                            >
                              <Eye className="mr-1.5 h-3.5 w-3.5" />
                              放大审阅
                            </span>
                          </button>

                          <div className="min-w-0 flex-1 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
                              <span className="font-semibold uppercase tracking-[0.14em] text-brand-strong">
                                {activeSeries.category}
                              </span>
                              <span className="tabular-nums">
                                {activePlates.length} 张内页 · {shotPlan.length || 3} 机位
                              </span>
                            </div>
                            <h3 className="font-display text-2xl leading-tight text-foreground sm:text-[1.75rem]">
                              {activeSeries.title}
                            </h3>
                            <p className="truncate font-mono text-[11px] text-muted-foreground">
                              {activeSeries.subtitle}
                            </p>
                            <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                              {activeSeries.description}
                            </p>
                          </div>
                        </div>

                        {activePlates.length > 0 && (
                          <div className="space-y-3 border-t border-border pt-5">
                            <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                              <span className="font-mono text-[11px] uppercase tracking-wider">
                                样册正片分镜预览
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxState({ series: activeSeries, initialIndex: 0 })
                                }
                                className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:text-brand-strong hover:underline"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>查看全部 {activePlates.length} 张</span>
                              </button>
                            </div>
                            <div className="grid grid-cols-5 gap-2.5 sm:gap-3">
                              {activePlates.slice(0, 5).map((plate, idx) => (
                                <button
                                  key={plate.id}
                                  type="button"
                                  onClick={() =>
                                    setLightboxState({ series: activeSeries, initialIndex: idx })
                                  }
                                  aria-label={`预览内页 ${idx + 1}：${plate.title}`}
                                  title={`${plate.title} · ${LOOKBOOK_SHOT_SCALE_LABELS[plate.shot_scale]}`}
                                  className="group relative aspect-[3/4] overflow-hidden border border-border bg-muted transition-colors hover:border-foreground/50 anim-press"
                                >
                                  <SafeImage
                                    src={plate.image_url}
                                    alt={plate.title}
                                    fallbackTitle={plate.title}
                                    aspectRatioClass="aspect-[3/4]"
                                    loading="lazy"
                                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                  />
                                  <span className="absolute bottom-1.5 left-1.5 bg-[#0a0a0a]/75 px-1.5 py-0.5 font-mono text-[9px] tabular-nums text-white/90">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                          <span className="max-w-full truncate font-mono text-[11px] text-muted-foreground sm:max-w-[65%]">
                            镜头基准：
                            {activeSeries.visual_specification?.camera_setup ||
                              '50mm f/1.4 标准人像'}
                          </span>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setIsPickerOpen(true)}
                          >
                            <RefreshCw className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
                            <span>更换主题样册</span>
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">暂无可预约样册</p>
                    )}

                    <div className="flex items-center gap-3 border-t border-border pt-4 lg:hidden">
                      {stepActionControls}
                    </div>
                  </>
                )}

                {/* STEP 02: Subject */}
                {currentStep === 2 && (
                  <>
                    <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-semibold tabular-nums text-brand-strong">
                          02
                        </span>
                        <h2 className="font-display text-xl text-foreground sm:text-2xl">
                          设定出镜人像
                        </h2>
                      </div>

                      <div className="inline-flex w-fit items-center divide-x divide-border overflow-hidden rounded-[2px] border border-border bg-card">
                        <button
                          type="button"
                          onClick={() => setCharacterMode('existing')}
                          className={`whitespace-nowrap px-3.5 py-1.5 text-xs transition-colors duration-200 ${
                            characterMode === 'existing'
                              ? 'bg-primary font-semibold text-primary-foreground'
                              : 'font-medium text-muted-foreground hover:bg-secondary hover:text-foreground'
                          }`}
                        >
                          选用模特与人像库
                        </button>
                        <button
                          type="button"
                          onClick={() => setCharacterMode('upload_new')}
                          className={`flex items-center gap-1.5 whitespace-nowrap px-3.5 py-1.5 text-xs transition-colors duration-200 ${
                            characterMode === 'upload_new'
                              ? 'bg-primary font-semibold text-primary-foreground'
                              : 'font-medium text-muted-foreground hover:bg-secondary hover:text-foreground'
                          }`}
                        >
                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>随单上传客片原图</span>
                        </button>
                      </div>
                    </div>

                    {characterMode === 'existing' ? (
                      <div className="space-y-5">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                          <div className="inline-flex w-fit max-w-full items-center divide-x divide-border overflow-x-auto scrollbar-none rounded-[2px] border border-border bg-card text-xs">
                            {(
                              [
                                { id: 'all', label: '全部档案' },
                                { id: 'platform', label: '官方签约模特' },
                                { id: 'custom', label: '我的定制人像' },
                              ] as const
                            ).map((tab) => (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => setCharacterFilter(tab.id)}
                                aria-pressed={characterFilter === tab.id}
                                className={`whitespace-nowrap px-3 py-1.5 transition-colors ${
                                  characterFilter === tab.id
                                    ? 'bg-primary font-semibold text-primary-foreground'
                                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                                }`}
                              >
                                {tab.label}
                              </button>
                            ))}
                          </div>

                          <div className="relative w-full sm:w-56">
                            <Search
                              className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <input
                              type="text"
                              value={characterSearch}
                              onChange={(e) => setCharacterSearch(e.target.value)}
                              placeholder="搜索姓名或特征..."
                              className="w-full rounded-[2px] border border-border bg-input py-2 pl-9 pr-4 text-xs text-foreground transition-colors placeholder:text-muted-foreground hover:border-foreground/35 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                            />
                          </div>
                        </div>

                        {filteredCharacters.length === 0 ? (
                          <div className="border border-dashed border-border py-12 text-center text-xs text-muted-foreground">
                            当前筛选条件下暂无匹配人像，可切换分类或随单上传客片原图。
                          </div>
                        ) : (
                          <div className="grid max-h-[380px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                            {filteredCharacters.map((char) => {
                              const isSelected = activeCharacter?.id === char.id;
                              return (
                                <button
                                  key={char.id}
                                  type="button"
                                  onClick={() => setSelectedCharacterId(char.id)}
                                  aria-pressed={isSelected}
                                  className={`flex items-center gap-3.5 rounded-[2px] border p-2.5 text-left transition-colors anim-press ${
                                    isSelected
                                      ? 'border-foreground bg-secondary'
                                      : 'border-border bg-card hover:border-foreground/35'
                                  }`}
                                >
                                  <div className="h-16 w-12 shrink-0 overflow-hidden bg-muted">
                                    <SafeImage
                                      src={char.purified_image_url || char.cover_image_url}
                                      alt={char.name}
                                      fallbackTitle={char.name}
                                      aspectRatioClass="aspect-[3/4]"
                                      loading="lazy"
                                      className="h-full w-full object-cover object-top"
                                    />
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                                        {char.name}
                                      </span>
                                      {isSelected && (
                                        <Check
                                          className="h-4 w-4 shrink-0 text-brand-strong"
                                          aria-hidden="true"
                                        />
                                      )}
                                    </div>
                                    <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                                      {char.is_platform
                                        ? '官方签约模特 · 免修直出'
                                        : char.refinement_stage === 'approved_ready'
                                        ? '定制档案 · 已完成灰底定妆'
                                        : '定制档案 · 待灰底精修'}
                                    </p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-5">
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          提交个人生活照或素颜原图，工坊将先完成去杂物与中性灰底定妆，再按分镜出片。
                        </p>

                        <div className="flex flex-col items-start gap-5 sm:flex-row">
                          <div className="w-28 shrink-0 space-y-2 sm:w-32">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="group relative block aspect-[3/4] w-full cursor-pointer overflow-hidden border border-dashed border-border bg-card transition-colors hover:border-foreground/50"
                            >
                              <SafeImage
                                src={newCharUploadUrl}
                                alt={newCharName}
                                fallbackTitle="点击上传原图"
                                aspectRatioClass="aspect-[3/4]"
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-scrim/55 text-xs text-on-media opacity-0 transition-opacity group-hover:opacity-100">
                                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                                <span>更换照片</span>
                              </span>
                            </button>
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept="image/*"
                              onChange={handleLocalPhotoSelect}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="w-full whitespace-nowrap rounded-[2px] border border-border bg-secondary px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-secondary-hover anim-press"
                            >
                              选择本地照片
                            </button>
                          </div>

                          <div className="w-full flex-1 space-y-4 text-xs">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              <div className="space-y-1.5">
                                <label className="block font-medium text-foreground">
                                  人物档案称呼 <span className="text-brand-strong">*</span>
                                </label>
                                <input
                                  type="text"
                                  value={newCharName}
                                  onChange={(e) => setNewCharName(e.target.value)}
                                  placeholder="如：苏晴 / 品牌主理人肖像"
                                  className="w-full rounded-[2px] border border-border bg-input px-3.5 py-2.5 text-foreground transition-colors placeholder:text-muted-foreground hover:border-foreground/35 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                                />
                              </div>

                              <div className="space-y-1.5">
                                <label className="block font-medium text-foreground">
                                  原图地址 / 本地文件
                                </label>
                                <input
                                  type="text"
                                  value={
                                    newCharUploadUrl.startsWith('data:')
                                      ? `本地上传：${uploadedFileName}`
                                      : newCharUploadUrl
                                  }
                                  onChange={(e) => {
                                    if (!e.target.value.startsWith('本地上传：')) {
                                      setNewCharUploadUrl(e.target.value);
                                    }
                                  }}
                                  placeholder="粘贴图片 URL 或左侧上传"
                                  className="w-full rounded-[2px] border border-border bg-input px-3.5 py-2.5 font-mono text-xs text-muted-foreground transition-colors hover:border-foreground/35 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                                />
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <label className="block font-medium text-foreground">
                                面部特征保留与去杂物要求
                              </label>
                              <textarea
                                rows={2}
                                value={newCharNotes}
                                onChange={(e) => setNewCharNotes(e.target.value)}
                                placeholder="例如：保留眼角泪痣与原生眉形，清除眼镜反光与杂乱背景..."
                                className="w-full resize-none rounded-[2px] border border-border bg-input p-3 leading-relaxed text-foreground transition-colors placeholder:text-muted-foreground hover:border-foreground/35 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-3 border-t border-border pt-4 lg:hidden">
                      {stepActionControls}
                    </div>
                  </>
                )}

                {/* STEP 03: Preferences */}
                {currentStep === 3 && (
                  <>
                    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5 border-b border-border pb-4">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-semibold tabular-nums text-brand-strong">
                          03
                        </span>
                        <h2 className="font-display text-xl text-foreground sm:text-2xl">
                          画幅规格与光影微调
                        </h2>
                      </div>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        默认采用样册标准参数
                      </span>
                    </div>

                    <div className="space-y-6">
                      <div className="space-y-2.5">
                        <label className="block text-xs font-medium text-foreground">
                          交付成片画幅比例
                        </label>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                          {ASPECT_RATIO_OPTIONS.map((item) => {
                            const active = aspectRatio === item.ratio;
                            return (
                              <button
                                key={item.ratio}
                                type="button"
                                onClick={() => setAspectRatio(item.ratio)}
                                aria-pressed={active}
                                className={`flex flex-col justify-between gap-3 rounded-[2px] border px-3.5 py-3 text-left transition-colors anim-press ${
                                  active
                                    ? 'border-foreground bg-secondary text-foreground'
                                    : 'border-border bg-card text-muted-foreground hover:border-foreground/35 hover:text-foreground'
                                }`}
                              >
                                <div className="flex h-7 items-center">
                                  <span
                                    className={`border ${item.boxClass} ${
                                      active ? 'border-foreground bg-foreground/10' : 'border-border'
                                    }`}
                                    aria-hidden="true"
                                  />
                                </div>
                                <div>
                                  <span className="block font-mono text-xs font-semibold tabular-nums">
                                    {item.label}
                                  </span>
                                  <span className="mt-0.5 block text-xs text-muted-foreground">
                                    {item.hint}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Live Aspect-Ratio Framing Well (UIReverse illustrious-celestia-live-studio) */}
                        {activeSeries && (
                          <div className="mt-4 flex flex-col gap-4 border border-border bg-secondary/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-h-[124px] flex-1 items-center justify-center bg-muted/60 p-3">
                              <div
                                className="relative overflow-hidden border border-foreground/30 bg-[#0d0d0c] transition-all duration-300"
                                style={{
                                  aspectRatio: aspectRatio.replace(':', ' / '),
                                  height: aspectRatio === '16:9' ? '88px' : '112px',
                                  maxWidth: '100%',
                                }}
                              >
                                <SafeImage
                                  src={activeSeries.cover_image_url}
                                  alt={`${activeSeries.title} ${aspectRatio} 构图示意`}
                                  fallbackTitle={activeSeries.title}
                                  aspectRatioClass="aspect-[3/4]"
                                  className="h-full w-full object-cover"
                                />
                                <ViewfinderCorners tone="media" insetClassName="inset-1.5" />
                              </div>
                            </div>
                            <div className="space-y-1.5 text-xs sm:w-52 sm:shrink-0">
                              <span className="block font-mono text-[11px] font-semibold tabular-nums text-brand-strong">
                                取景比例实时示意 · {aspectRatio}
                              </span>
                              <p className="font-medium text-foreground">{activeSeries.title}</p>
                              <p className="leading-relaxed text-muted-foreground">
                                当前设定：{primaryVariableSummary}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      {activeSeries?.replaceable_variables &&
                        activeSeries.replaceable_variables.length > 0 && (
                          <div className="space-y-5 border-t border-border pt-5">
                            {activeSeries.replaceable_variables.map((variable) => {
                              const currentVal =
                                customVariables[variable.key] || variable.default_value;
                              return (
                                <div key={variable.key} className="space-y-2">
                                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                                    <label className="text-xs font-medium text-foreground">
                                      {variable.label}
                                    </label>
                                    <span className="text-[11px] text-muted-foreground">
                                      {variable.description}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap gap-2">
                                    {variable.options.map((opt) => {
                                      const isChosen = currentVal === opt;
                                      return (
                                        <button
                                          key={opt}
                                          type="button"
                                          onClick={() =>
                                            setCustomVariables((prev) => ({
                                              ...prev,
                                              [variable.key]: opt,
                                            }))
                                          }
                                          aria-pressed={isChosen}
                                          className={`rounded-[2px] border px-3.5 py-1.5 text-xs transition-colors anim-press ${
                                            isChosen
                                              ? 'border-foreground bg-primary font-medium text-primary-foreground'
                                              : 'border-border bg-card text-muted-foreground hover:border-foreground/35 hover:text-foreground'
                                          }`}
                                        >
                                          {opt}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                      <div className="space-y-2 border-t border-border pt-5">
                        <label className="block text-xs font-medium text-foreground">
                          拍摄备注与妆造叮嘱（选填）
                        </label>
                        <textarea
                          rows={3}
                          value={clientNotes}
                          onChange={(e) => setClientNotes(e.target.value)}
                          placeholder="例如：用于秋冬成衣宣发，突出哑光真丝垂坠感，人物表情清冷克制..."
                          className="w-full resize-none rounded-[2px] border border-border bg-input p-3.5 text-xs leading-relaxed text-foreground transition-colors placeholder:text-muted-foreground hover:border-foreground/35 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3 border-t border-border pt-4 lg:hidden">
                      {stepActionControls}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Sticky Atelier Booking Dossier */}
            <aside className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="divide-y divide-border border border-border bg-card">
                <div className="flex items-start justify-between gap-3 p-6">
                  <div>
                    <span className="block font-serif-editorial text-sm italic text-muted-foreground">
                      Booking Dossier
                    </span>
                    <h3 className="mt-1 font-serif-editorial text-2xl text-foreground">
                      拍摄工单确认单
                    </h3>
                  </div>
                  <span className="whitespace-nowrap border border-border bg-secondary px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-foreground">
                    {shotPlan.length || 3} 机位成套
                  </span>
                </div>

                <div className="p-5">
                  <div className="flex items-center gap-3.5">
                    <div className="h-20 w-14 shrink-0 overflow-hidden bg-muted">
                      <SafeImage
                        src={activeSeries?.cover_image_url}
                        alt={activeSeries?.title}
                        fallbackTitle={activeSeries?.title}
                        aspectRatioClass="aspect-[3/4]"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <span className="select-none font-mono text-xs text-muted-foreground">
                      ×
                    </span>
                    <div className="h-20 w-14 shrink-0 overflow-hidden bg-muted">
                      <SafeImage
                        src={subjectPreviewUrl}
                        alt={subjectDisplayName}
                        fallbackTitle={subjectDisplayName}
                        aspectRatioClass="aspect-[3/4]"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0 flex-1 pl-1">
                      <span className="block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        选定样册
                      </span>
                      <p className="line-clamp-2 text-sm font-semibold leading-snug tracking-tight text-foreground">
                        {activeSeries?.title || '未选定'}
                      </p>
                      <span className="mt-1.5 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        出镜人像
                      </span>
                      <p className="truncate text-xs font-medium text-foreground">
                        {subjectDisplayName}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 p-5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono uppercase tracking-wider text-muted-foreground">
                      分镜规划
                    </span>
                    <span className="font-mono tabular-nums text-muted-foreground">
                      共 {shotPlan.length || 3} 组
                    </span>
                  </div>
                  {shotPlan.length > 0 ? (
                    <ol className="space-y-2 text-xs">
                      {shotPlan.map((shot, index) => (
                        <li key={shot.id} className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-start gap-2.5">
                            <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-brand-strong">
                              {String(shot.shot_number || index + 1).padStart(2, '0')}
                            </span>
                            <span className="truncate text-foreground">{shot.name}</span>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                            {shot.lens_choice}
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      含全景、中景与特写三组标准机位。
                    </p>
                  )}
                </div>

                <div className="space-y-2.5 p-5 text-xs">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground">出片画幅</span>
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block border border-foreground/60 bg-secondary/70"
                        style={{
                          width: aspectRatio === '16:9' ? 22 : aspectRatio === '9:16' ? 11 : 15,
                          height:
                            aspectRatio === '16:9'
                              ? 12
                              : aspectRatio === '9:16'
                              ? 20
                              : aspectRatio === '4:5'
                              ? 19
                              : 20,
                        }}
                        aria-hidden="true"
                      />
                      <span className="font-mono font-semibold tabular-nums text-foreground">
                        {aspectRatio}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="shrink-0 text-muted-foreground">场景与影调</span>
                    <span className="truncate text-right text-foreground">
                      {primaryVariableSummary}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="shrink-0 text-muted-foreground">人像工序</span>
                    <span className="text-right text-foreground">
                      {characterMode === 'upload_new'
                        ? '原图精修与灰底定妆'
                        : activeCharacter?.is_platform
                        ? '签约模特免修直出'
                        : '复用定制人像档案'}
                    </span>
                  </div>
                  <p className="pt-1 text-[11px] leading-relaxed text-muted-foreground">
                    提交后立即进入工坊流水线，可在「我的成片与工单」追踪进度。
                  </p>
                </div>

                <div className="hidden items-center gap-3 p-5 lg:flex">
                  {stepActionControls}
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* Scalable Lookbook Picker Modal */}
      <LookbookPickerModal
        isOpen={isPickerOpen}
        isSubModalOpen={Boolean(lightboxState)}
        onClose={() => setIsPickerOpen(false)}
        seriesList={publishedSeries}
        selectedSeriesId={activeSeries?.id || ''}
        onSelectSeries={(id) => setSelectedSeriesId(id)}
        onPreviewSeriesPlates={(series, plateIdx = 0) =>
          setLightboxState({ series, initialIndex: plateIdx })
        }
      />

      {/* Full Multi-Plate Lookbook Lightbox Preview */}
      {lightboxState && (
        <LightboxModal
          isOpen={Boolean(lightboxState)}
          onClose={() => setLightboxState(null)}
          title={lightboxState.series.title}
          subtitle={lightboxState.series.subtitle}
          imageUrl={lightboxState.series.cover_image_url}
          plates={resolveSeriesPlates(lightboxState.series)}
          initialPlateIndex={lightboxState.initialIndex}
          category={lightboxState.series.category}
          description={lightboxState.series.description}
          opticalDetails={{
            camera: lightboxState.series.visual_specification?.camera_setup,
            lighting: lightboxState.series.visual_specification?.lighting_design,
            location: lightboxState.series.visual_specification?.location,
            colorPalette: lightboxState.series.visual_specification?.color_palette,
          }}
        />
      )}
    </div>
  );
};
