import React, { useEffect, useState } from 'react';
import {
  PhotoshootSeries,
  LookbookPlate,
  LookbookShotScale,
  LOOKBOOK_SHOT_SCALE_LABELS,
  ShotPlanItem,
  resolveSeriesPlates,
} from '../../../types';
import {
  PHOTOGRAPHY_CATEGORY_GROUPS,
  isCustomLegacyCategory,
  inferStorageKey,
  inferStorageProvider,
  resolveImageAssetUrl,
} from '../../../data';
import { useApp } from '../../../context/AppContext';
import { SafeImage } from '../../common/SafeImage';
import { HelpTooltip } from '../../common/HelpTooltip';
import { LightboxModal } from '../../common/LightboxModal';
import { ViewfinderCorners } from '../../common/ViewfinderCorners';
import { LookbookPlateFormModal } from './LookbookPlateFormModal';
import { SegmentedControl } from '../../ui';
import {
  ArrowLeft,
  Plus,
  Star,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Archive,
  Compass,
  ExternalLink,
  Maximize2,
  Camera,
  Sliders,
  Check,
} from 'lucide-react';

interface AdminSeriesDetailWorkbenchProps {
  series: PhotoshootSeries;
  onBack: () => void;
}

type DetailTab = 'plates' | 'specs';

export const AdminSeriesDetailWorkbench: React.FC<AdminSeriesDetailWorkbenchProps> = ({
  series,
  onBack,
}) => {
  const {
    updateSeries,
    publishSeries,
    unpublishSeries,
    photoshootDeliveries,
    imageAssets,
    addImageAsset,
    rdSessions,
    setCurrentView,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<DetailTab>('plates');
  const [scaleFilter, setScaleFilter] = useState<'all' | LookbookShotScale>('all');

  // 从样册列表进入编排台时回到顶部，确保返回条与页签首屏可见
  useEffect(() => {
    document.getElementById('admin-scroll')?.scrollTo({ top: 0 });
  }, []);

  // Plate Modal State
  const [plateModalState, setPlateModalState] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    plate?: LookbookPlate | null;
  }>({ isOpen: false, mode: 'create', plate: null });

  // Lightbox State (supports full lookbook plates strip)
  const [lightboxPlateIndex, setLightboxPlateIndex] = useState<number | null>(null);

  // Spec editing state
  const [isEditingSpecs, setIsEditingSpecs] = useState(false);
  const [draftTitle, setDraftTitle] = useState(series.title);
  const [draftSubtitle, setDraftSubtitle] = useState(series.subtitle);
  const [draftCategory, setDraftCategory] = useState(series.category);
  const [draftDescription, setDraftDescription] = useState(series.description);
  const [draftLocation, setDraftLocation] = useState(series.visual_specification.location);
  const [draftLighting, setDraftLighting] = useState(series.visual_specification.lighting_design);
  const [draftCamera, setDraftCamera] = useState(series.visual_specification.camera_setup);
  const [draftWardrobe, setDraftWardrobe] = useState(series.visual_specification.wardrobe_direction);
  const [draftTexture, setDraftTexture] = useState(series.visual_specification.texture_and_grain);

  // Add Shot Plan Form State
  const [isAddingShot, setIsAddingShot] = useState(false);
  const [newShotName, setNewShotName] = useState('');
  const [newShotLens, setNewShotLens] = useState('50mm f/1.4');
  const [newShotAngle, setNewShotAngle] = useState('平视标准视角');
  const [newShotFraming, setNewShotFraming] = useState('半身构图，突出面部骨相与服装廓形');
  const [newShotFocus, setNewShotFocus] = useState('眼神光与面料层次');

  const isPublished = series.publication_status === 'published';
  // 样册持有素材引用；URL 只在解析/缓存层出现，asset_id 是规范引用。
  const plates = resolveSeriesPlates(series).map((plate) => ({
    ...plate,
    image_url: resolveImageAssetUrl(
      imageAssets,
      plate.image_asset_id,
      plate.image_url
    ),
  }));
  const coverImageUrl = resolveImageAssetUrl(
    imageAssets,
    series.cover_asset_id,
    series.cover_image_url
  );
  const relatedOrders = photoshootDeliveries.filter((d) => d.series_id === series.id);

  const filteredPlates =
    scaleFilter === 'all'
      ? plates
      : plates.filter((p) => p.shot_scale === scaleFilter);

  const scaleCounts: Record<'all' | LookbookShotScale, number> = {
    all: plates.length,
    wide: plates.filter((p) => p.shot_scale === 'wide').length,
    medium: plates.filter((p) => p.shot_scale === 'medium').length,
    closeup: plates.filter((p) => p.shot_scale === 'closeup').length,
    candid: plates.filter((p) => p.shot_scale === 'candid').length,
  };

  const ensureSeriesPlateAsset = (url: string, title: string) => {
    const existing = imageAssets.find((asset) => asset.storage_url === url);
    if (existing) return existing;
    return addImageAsset(
      {
        storage_url: url,
        title,
        source_type: 'series_plate',
        asset_type: 'image',
        storage_provider: inferStorageProvider(url),
        storage_key: inferStorageKey(url),
        tags: ['主题样册', '内页'],
        visibility: 'published',
      },
      { silent: true }
    );
  };

  // Persist updated plates array cleanly
  const commitPlates = (nextPlatesRaw: LookbookPlate[]) => {
    const normalized = nextPlatesRaw.map((p, idx) => ({
      ...p,
      sort_order: idx + 1,
    }));
    // Ensure exactly one cover exists
    if (!normalized.some((p) => p.is_cover) && normalized.length > 0) {
      normalized[0].is_cover = true;
    }
    const coverPlate = normalized.find((p) => p.is_cover) || normalized[0];
    const sampleAssetIds = normalized
      .map((p) => p.image_asset_id)
      .filter((id): id is string => Boolean(id));
    updateSeries(series.id, {
      plates: normalized,
      cover_asset_id: coverPlate?.image_asset_id,
      cover_image_url: coverPlate ? coverPlate.image_url : coverImageUrl,
      sample_asset_ids: Array.from(new Set(sampleAssetIds)),
      sample_image_urls: normalized.map((p) => p.image_url),
    });
  };

  const handleSetAsCover = (plateId: string) => {
    const next = plates.map((p) => ({
      ...p,
      is_cover: p.id === plateId,
    }));
    commitPlates(next);
  };

  const handleMovePlate = (plateId: string, direction: -1 | 1) => {
    const idx = plates.findIndex((p) => p.id === plateId);
    if (idx < 0) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= plates.length) return;
    const copy = [...plates];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    commitPlates(copy);
  };

  const handleDeletePlate = (plateId: string) => {
    if (plates.length <= 1) {
      showToast('每套样册至少需保留 1 张主视觉正片', 'error');
      return;
    }
    const next = plates.filter((p) => p.id !== plateId);
    commitPlates(next);
  };

  const handleSavePlateModal = (data: {
    image_url: string;
    title: string;
    shot_scale: LookbookShotScale;
    camera_spec: string;
    lighting_note: string;
    caption: string;
    set_as_cover: boolean;
  }) => {
    if (plateModalState.mode === 'create') {
      const imageAsset = ensureSeriesPlateAsset(data.image_url, data.title);
      const newPlate: LookbookPlate = {
        id: `plt_${Date.now()}`,
        image_asset_id: imageAsset.id,
        image_url: data.image_url,
        title: data.title,
        shot_scale: data.shot_scale,
        camera_spec: data.camera_spec,
        lighting_note: data.lighting_note,
        caption: data.caption,
        is_cover: data.set_as_cover,
        sort_order: plates.length + 1,
      };
      const baseList = data.set_as_cover
        ? plates.map((p) => ({ ...p, is_cover: false }))
        : plates;
      commitPlates([...baseList, newPlate]);
    } else if (plateModalState.plate) {
      const targetId = plateModalState.plate.id;
      const imageAsset =
        data.image_url !== plateModalState.plate.image_url
          ? ensureSeriesPlateAsset(data.image_url, data.title)
          : undefined;
      const updatedList = plates.map((p) => {
        if (p.id === targetId) {
          return {
            ...p,
            image_asset_id: imageAsset?.id ?? p.image_asset_id,
            image_url: data.image_url,
            title: data.title,
            shot_scale: data.shot_scale,
            camera_spec: data.camera_spec,
            lighting_note: data.lighting_note,
            caption: data.caption,
            is_cover: data.set_as_cover ? true : p.is_cover,
          };
        }
        return data.set_as_cover ? { ...p, is_cover: false } : p;
      });
      commitPlates(updatedList);
    }

    setPlateModalState({ isOpen: false, mode: 'create', plate: null });
  };

  const handleSaveSpecs = () => {
    updateSeries(series.id, {
      title: draftTitle.trim() || series.title,
      subtitle: draftSubtitle.trim() || series.subtitle,
      category: draftCategory.trim() || series.category,
      description: draftDescription.trim() || series.description,
      visual_specification: {
        ...series.visual_specification,
        location: draftLocation.trim(),
        lighting_design: draftLighting.trim(),
        camera_setup: draftCamera.trim(),
        wardrobe_direction: draftWardrobe.trim(),
        texture_and_grain: draftTexture.trim(),
      },
    });
    setIsEditingSpecs(false);
  };

  const handleAddShotPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShotName.trim()) return;
    const nextShots: ShotPlanItem[] = [
      ...series.shot_plan,
      {
        id: `sp_${Date.now()}`,
        shot_number: series.shot_plan.length + 1,
        name: newShotName.trim(),
        lens_choice: newShotLens.trim() || '50mm',
        camera_angle: newShotAngle.trim() || '平视',
        framing: newShotFraming.trim() || '标准人像构图',
        focus_keypoint: newShotFocus.trim() || '人物神态与服装质感',
        lighting_atmosphere: series.visual_specification.lighting_design,
      },
    ];
    updateSeries(series.id, { shot_plan: nextShots });
    setNewShotName('');
    setIsAddingShot(false);
  };

  const handleDeleteShotPlan = (shotId: string) => {
    if (series.shot_plan.length <= 1) {
      showToast('套系至少需保留 1 个标准拍摄机位', 'error');
      return;
    }
    const nextShots = series.shot_plan
      .filter((s) => s.id !== shotId)
      .map((s, idx) => ({ ...s, shot_number: idx + 1 }));
    updateSeries(series.id, { shot_plan: nextShots });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200 min-w-0">
      {/* 1. In-Admin Workbench Top Header */}
      <div className="pb-5 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground font-sans-ui flex-wrap">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 text-foreground hover:text-brand-strong font-medium transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>返回样册总库</span>
            </button>
            <span aria-hidden="true">/</span>
            <span>{series.category}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-medium ${isPublished ? 'text-success' : 'text-warning'}`}
            >
              {isPublished ? '展厅在售中' : '内部草稿 · 未上架'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {plates.length} 张套系正片 / {relatedOrders.length} 笔关联工单
            </span>
          </div>

          <h1 className="truncate font-editorial text-[26px] leading-[1.15] text-foreground sm:text-[32px]">
            {series.title}
          </h1>
          <p className="text-xs font-mono text-muted-foreground truncate">
            {series.subtitle}
          </p>
        </div>

        {/* Right Actions — Explicitly Admin-Scoped */}
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setCurrentView('admin-rd-lab');
              showToast(`已前往主题预研室，可针对「${series.title}」迭代分镜与提示词`, 'info');
            }}
            className="px-3 py-2 rounded-[2px] border border-border bg-card hover:bg-secondary text-xs font-medium text-foreground transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5 text-brand-strong" />
            <span>去主题预研迭代</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isPublished) {
                unpublishSeries(series.id);
              } else {
                publishSeries(series.id);
              }
            }}
            className={`px-3.5 py-2 rounded-[2px] text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap ${ isPublished ? 'border border-border bg-secondary hover:bg-warning/15 text-foreground hover:text-warning' : 'bg-success hover:bg-success/90 text-success-foreground' }`}
          >
            {isPublished ? (
              <>
                <Archive className="w-3.5 h-3.5" />
                <span>下架转草稿</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>上架至前台展厅</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setCurrentView('explore');
              showToast(`正在以管理员预览模式查看客户展厅中的「${series.title}」`, 'info');
            }}
            className="px-2.5 py-2 rounded-[2px] text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 whitespace-nowrap"
            title="切换至客户前台视角预览样册展示效果"
          >
            <span>前台预览</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 2. Focused 2-Tab Switcher */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <SegmentedControl
            ariaLabel="切换样册编排与规格"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              {
                id: 'plates',
                label: `正片编排 (${plates.length})`,
                icon: Camera,
              },
              {
                id: 'specs',
                label: `规格与分镜 (${series.shot_plan.length} 机位)`,
                icon: Sliders,
              },
            ]}
          />
          <HelpTooltip
            glossaryKey={
              activeTab === 'plates'
                ? 'contact_sheet_plates'
                : 'three_camera_coverage'
            }
            preferredPlacement="bottom"
          />
        </div>

        {activeTab === 'plates' && (
          <button
            type="button"
            onClick={() =>
              setPlateModalState({ isOpen: true, mode: 'create', plate: null })
            }
            className="inline-flex h-9 items-center gap-1.5 self-start rounded-[2px] bg-primary px-3.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover sm:self-auto anim-press"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>新增正片内页</span>
          </button>
        )}
      </div>

      {/* 3A. TAB 1: Contact Sheet / Inner Plates Workbench */}
      {activeTab === 'plates' && (
        <div className="space-y-5">
          {/* Shot Scale Filter Bar */}
          <div className="flex flex-col justify-between gap-3 border-b border-border pb-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-1 overflow-x-auto text-xs scrollbar-none">
              {(
                [
                  { key: 'all', label: '全部内页正片' },
                  { key: 'wide', label: '全景造像' },
                  { key: 'medium', label: '中景半身' },
                  { key: 'closeup', label: '情绪特写' },
                  { key: 'candid', label: '氛围抓拍' },
                ] as const
              ).map((item) => {
                const active = scaleFilter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setScaleFilter(item.key)}
                    className={`shrink-0 whitespace-nowrap rounded-[2px] px-2.5 py-1.5 transition-colors ${
                      active
                        ? 'bg-secondary font-medium text-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="ml-1 font-mono text-xs tabular-nums opacity-75">
                      {scaleCounts[item.key]}
                    </span>
                  </button>
                );
              })}
            </div>

            <span className="hidden text-xs text-muted-foreground lg:inline">
              建议配置「全景廓形 + 半身主片 + 特写质感 + 动态留白」4 类分镜
            </span>
          </div>

          {/* Contact Sheet Light-Table Grid */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
            {filteredPlates.map((plate) => {
              const masterIdx = plates.findIndex((p) => p.id === plate.id);
              const plateCode = `PLATE #${String(masterIdx + 1).padStart(2, '0')}`;
              const isCover =
                Boolean(plate.is_cover) || plate.image_url === coverImageUrl;

              return (
                <div
                  key={plate.id}
                  className={`bg-card rounded-[2px] overflow-hidden border transition-colors flex flex-col justify-between group ${ isCover ? 'border-brand/60' : 'border-border hover:border-border' }`}
                >
                  <div>
                    {/* Optical Frame Top Strip */}
                    <div className="px-3 py-2 border-b border-border flex items-center justify-between text-xs font-mono">
                      <div className="flex items-center gap-2">
                        <span className="text-foreground font-semibold tabular-nums">
                          {plateCode}
                        </span>
                        <span className="text-muted-foreground">·</span>
                        <span className="text-muted-foreground font-sans-ui">
                          {LOOKBOOK_SHOT_SCALE_LABELS[plate.shot_scale]}
                        </span>
                      </div>

                      {isCover ? (
                        <span
                          className="flex items-center gap-1 font-sans-ui font-medium text-brand-strong"
                          title="封面主片"
                        >
                          <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                          <span className="hidden sm:inline">封面主片</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetAsCover(plate.id)}
                          className="font-sans-ui text-muted-foreground transition-colors hover:text-brand-strong"
                          title="将该张内页设为样册封面主视觉"
                          aria-label="将该张内页设为样册封面主视觉"
                        >
                          <Star className="h-3 w-3 sm:hidden" aria-hidden="true" />
                          <span className="hidden sm:inline">设为封面</span>
                        </button>
                      )}
                    </div>

                    {/* 3:4 Portrait Plate Image */}
                    <div
                      onClick={() => setLightboxPlateIndex(masterIdx >= 0 ? masterIdx : 0)}
                      className="relative aspect-[3/4] bg-muted overflow-hidden cursor-pointer"
                    >
                      {isCover && <ViewfinderCorners tone="media" insetClassName="inset-2" />}
                      <SafeImage
                        src={plate.image_url}
                        alt={plate.title}
                        fallbackTitle={plate.title}
                        aspectRatioClass="aspect-[3/4]"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                      <div className="absolute top-2.5 right-2.5 p-1.5 rounded-[2px] bg-scrim/65 text-on-media backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity">
                        <Maximize2 className="w-3.5 h-3.5" />
                      </div>
                    </div>

                    {/* Plate Editorial Caption */}
                    <div className="p-3.5 space-y-1.5">
                      <h3 className="text-xs font-semibold text-foreground truncate">
                        {plate.title}
                      </h3>
                      <p className="text-xs font-mono text-brand-strong truncate" title={plate.camera_spec}>
                        {plate.camera_spec}
                      </p>
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {plate.caption || plate.lighting_note}
                      </p>
                    </div>
                  </div>

                  {/* Plate Operations Footer */}
                  <div className="px-3.5 py-2.5 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={masterIdx <= 0}
                        onClick={() => handleMovePlate(plate.id, -1)}
                        className="p-1 rounded-[2px] hover:bg-secondary hover:text-foreground disabled:opacity-30 transition-colors"
                        title="前移页序"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-mono tabular-nums px-1">
                        {masterIdx + 1}/{plates.length}
                      </span>
                      <button
                        type="button"
                        disabled={masterIdx >= plates.length - 1}
                        onClick={() => handleMovePlate(plate.id, 1)}
                        className="p-1 rounded-[2px] hover:bg-secondary hover:text-foreground disabled:opacity-30 transition-colors"
                        title="后移页序"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPlateModalState({
                            isOpen: true,
                            mode: 'edit',
                            plate,
                          })
                        }
                        className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>编辑</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePlate(plate.id)}
                        className="inline-flex items-center gap-1 hover:text-destructive transition-colors"
                        title="从本样册移除该内页"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Add New Plate Quick Card */}
            <button
              type="button"
              onClick={() =>
                setPlateModalState({ isOpen: true, mode: 'create', plate: null })
              }
              className="min-h-[200px] rounded-[2px] border border-dashed border-border hover:border-foreground/40 bg-card hover:bg-card transition-colors flex flex-col items-center justify-center p-4 text-center gap-2 group sm:min-h-[320px] sm:p-6"
            >
              <div className="w-10 h-10 rounded-[2px] bg-secondary flex items-center justify-center text-muted-foreground group-hover:text-brand-strong transition-colors">
                <Plus className="w-5 h-5" />
              </div>
              <span className="text-xs font-medium text-foreground">补充套系正片内页</span>
              <span className="text-xs text-muted-foreground max-w-[180px] leading-relaxed">
                支持从预研试拍样片、核心图像库导入或本地上传新客样
              </span>
            </button>
          </div>
        </div>
      )}

      {/* 3B. TAB 2: Package Specifications & Standard Shot Plan */}
      {activeTab === 'specs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Optical & Styling Specification (7 cols) */}
          <div className="lg:col-span-7 bg-card border border-border rounded-[2px] p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <h2 className="font-editorial text-[20px] leading-snug text-foreground">
                  套系光学与妆造规格卡
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  定义该样册在前台展厅披露的视觉导语、布光标准与色彩锚点
                </p>
              </div>
              {!isEditingSpecs ? (
                <button
                  type="button"
                  onClick={() => setIsEditingSpecs(true)}
                  className="px-3 py-1.5 rounded-[2px] border border-border hover:bg-secondary text-xs font-medium text-foreground flex items-center gap-1.5"
                >
                  <Pencil className="w-3 h-3" />
                  <span>编辑规格</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingSpecs(false)}
                    className="px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveSpecs}
                    className="px-3 py-1.5 rounded-[2px] bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-medium flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>保存规格</span>
                  </button>
                </div>
              )}
            </div>

            {!isEditingSpecs ? (
              <div className="space-y-4 text-xs">
                <div className="space-y-1">
                  <span className="text-muted-foreground block">套系商业导语</span>
                  <p className="text-foreground leading-relaxed">{series.description}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-border">
                  <div className="space-y-1">
                    <span className="text-muted-foreground block">取景空间 / 置景标准</span>
                    <p className="text-foreground leading-snug">
                      {series.visual_specification.location}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-muted-foreground block">影棚布光方案</span>
                    <p className="text-foreground leading-snug">
                      {series.visual_specification.lighting_design}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-muted-foreground block">标准镜头与画幅配置</span>
                    <p className="text-foreground font-mono leading-snug">
                      {series.visual_specification.camera_setup}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-muted-foreground block">服饰与造型方向</span>
                    <p className="text-foreground leading-snug">
                      {series.visual_specification.wardrobe_direction}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-muted-foreground block">胶片颗粒与肌理控制</span>
                    <p className="text-foreground leading-snug">
                      {series.visual_specification.texture_and_grain}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-muted-foreground block">标准色盘构成</span>
                    <div className="flex items-center gap-2 pt-0.5">
                      {series.visual_specification.color_palette.map((hex, i) => (
                        <div key={i} className="flex items-center gap-1">
                          <span
                            className="w-4 h-4 rounded-[2px] border border-border inline-block"
                            style={{ backgroundColor: hex }}
                          />
                          <span className="font-mono text-xs text-muted-foreground">
                            {hex}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {series.consistency_rules.length > 0 && (
                  <div className="pt-3 border-t border-border space-y-1.5">
                    <span className="text-muted-foreground block">品控一致性铁律</span>
                    <ul className="space-y-1 text-foreground">
                      {series.consistency_rules.map((rule, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-brand-strong font-mono tabular-nums">
                            0{idx + 1}.
                          </span>
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div className="space-y-1">
                  <label className="text-muted-foreground block">样册中文主标题</label>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-foreground"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-muted-foreground block">样册分类</label>
                  <select
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value)}
                    className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-foreground"
                  >
                    {isCustomLegacyCategory(draftCategory) && (
                      <option value={draftCategory}>{draftCategory}</option>
                    )}
                    {PHOTOGRAPHY_CATEGORY_GROUPS.map((group) => (
                      <optgroup key={group.groupKey} label={group.groupLabel}>
                        {group.items.map((cat) => (
                          <option key={cat.value} value={cat.value}>
                            {cat.value}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-muted-foreground block">英文副标题</label>
                  <input
                    type="text"
                    value={draftSubtitle}
                    onChange={(e) => setDraftSubtitle(e.target.value)}
                    className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-foreground font-mono"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-muted-foreground block">商业套系导语</label>
                  <textarea
                    rows={2}
                    value={draftDescription}
                    onChange={(e) => setDraftDescription(e.target.value)}
                    className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-foreground resize-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-muted-foreground block">取景空间 / 场地</label>
                  <input
                    type="text"
                    value={draftLocation}
                    onChange={(e) => setDraftLocation(e.target.value)}
                    className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-foreground"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-muted-foreground block">标准镜头配置</label>
                  <input
                    type="text"
                    value={draftCamera}
                    onChange={(e) => setDraftCamera(e.target.value)}
                    className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-foreground font-mono"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-muted-foreground block">影棚布光方案</label>
                  <input
                    type="text"
                    value={draftLighting}
                    onChange={(e) => setDraftLighting(e.target.value)}
                    className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-foreground"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-muted-foreground block">服饰与造型方向</label>
                  <input
                    type="text"
                    value={draftWardrobe}
                    onChange={(e) => setDraftWardrobe(e.target.value)}
                    className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-foreground"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-muted-foreground block">胶片颗粒与肌理</label>
                  <input
                    type="text"
                    value={draftTexture}
                    onChange={(e) => setDraftTexture(e.target.value)}
                    className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-foreground"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Right: Standard Shot Plan (5 cols) */}
          <div className="lg:col-span-5 bg-card border border-border rounded-[2px] p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <h2 className="font-editorial text-[20px] leading-snug text-foreground">
                  标准执行机位脚本
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  工单交付时按此机位清单逐张出片审核
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddingShot((prev) => !prev)}
                className="px-2.5 py-1.5 rounded-[2px] border border-border hover:bg-secondary text-xs font-medium text-foreground flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5 text-brand-strong" />
                <span>新增机位</span>
              </button>
            </div>

            {isAddingShot && (
              <form
                onSubmit={handleAddShotPlan}
                className="-mx-6 border-y border-border bg-muted/40 px-6 py-4 space-y-2.5 text-xs"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="机位名称（如：远景建筑立身）"
                    value={newShotName}
                    onChange={(e) => setNewShotName(e.target.value)}
                    className="col-span-2 h-9 bg-input border border-border rounded-[2px] px-2.5 text-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                  />
                  <input
                    type="text"
                    placeholder="镜头（如：35mm f/1.4）"
                    value={newShotLens}
                    onChange={(e) => setNewShotLens(e.target.value)}
                    className="h-9 bg-input border border-border rounded-[2px] px-2.5 text-foreground font-mono focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                  />
                  <input
                    type="text"
                    placeholder="机位角度（如：15° 微仰）"
                    value={newShotAngle}
                    onChange={(e) => setNewShotAngle(e.target.value)}
                    className="h-9 bg-input border border-border rounded-[2px] px-2.5 text-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                  />
                  <input
                    type="text"
                    placeholder="构图景别描述"
                    value={newShotFraming}
                    onChange={(e) => setNewShotFraming(e.target.value)}
                    className="col-span-2 h-9 bg-input border border-border rounded-[2px] px-2.5 text-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                  />
                  <input
                    type="text"
                    placeholder="视觉焦点锚点"
                    value={newShotFocus}
                    onChange={(e) => setNewShotFocus(e.target.value)}
                    className="col-span-2 h-9 bg-input border border-border rounded-[2px] px-2.5 text-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsAddingShot(false)}
                    className="h-8 px-2.5 text-muted-foreground hover:text-foreground"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="h-8 px-3 rounded-[2px] bg-primary text-primary-foreground font-medium hover:bg-primary-hover"
                  >
                    确认添加
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-border">
              {series.shot_plan.map((shot) => (
                <div key={shot.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono tabular-nums text-brand-strong font-semibold">
                        SHOT #{String(shot.shot_number).padStart(2, '0')}
                      </span>
                      <span className="font-semibold text-foreground truncate">
                        {shot.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs text-muted-foreground">
                        {shot.lens_choice}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteShotPlan(shot.id)}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                        title="移除该机位"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    {shot.camera_angle} · {shot.framing}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    焦点控制：{shot.focus_keypoint}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Plate Add/Edit Modal */}
      {plateModalState.isOpen && (
        <LookbookPlateFormModal
          isOpen={plateModalState.isOpen}
          mode={plateModalState.mode}
          initialPlate={plateModalState.plate}
          defaultCameraSpec={series.visual_specification.camera_setup}
          defaultLightingNote={series.visual_specification.lighting_design}
          imageAssets={imageAssets}
          rdSessions={rdSessions}
          onClose={() =>
            setPlateModalState({ isOpen: false, mode: 'create', plate: null })
          }
          onSave={handleSavePlateModal}
        />
      )}

      {/* Multi-Plate Lookbook Lightbox Viewer */}
      {lightboxPlateIndex !== null && plates[lightboxPlateIndex] && (
        <LightboxModal
          isOpen={true}
          onClose={() => setLightboxPlateIndex(null)}
          title={series.title}
          subtitle={series.subtitle}
          imageUrl={plates[lightboxPlateIndex].image_url}
          plates={plates}
          initialPlateIndex={lightboxPlateIndex}
          category={series.category}
          description={series.description}
          tags={series.character_compatibility}
          opticalDetails={{
            camera: plates[lightboxPlateIndex].camera_spec,
            lighting: plates[lightboxPlateIndex].lighting_note,
            location: series.visual_specification.location,
            colorPalette: series.visual_specification.color_palette,
          }}
          metaLine={`正片内页 ${lightboxPlateIndex + 1}/${plates.length} · ${
            LOOKBOOK_SHOT_SCALE_LABELS[plates[lightboxPlateIndex].shot_scale]
          }`}
        />
      )}
    </div>
  );
};
