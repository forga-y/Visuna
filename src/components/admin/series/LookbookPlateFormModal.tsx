import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  LookbookPlate,
  LookbookShotScale,
  LOOKBOOK_SHOT_SCALE_LABELS,
  ImageAsset,
  ThemeRdSession,
} from '../../../types';
import {
  getVisibleRdTrials,
  projectRdSession,
  resolveImageAssetUrl,
} from '../../../data';
import { SafeImage } from '../../common/SafeImage';
import { SegmentedControl } from '../../ui';
import {
  X,
  Upload,
  Link2,
  FolderOpen,
  Check,
  Star,
  Camera,
} from 'lucide-react';

interface LookbookPlateFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialPlate?: LookbookPlate | null;
  defaultCameraSpec?: string;
  defaultLightingNote?: string;
  imageAssets: ImageAsset[];
  rdSessions: ThemeRdSession[];
  onClose: () => void;
  onSave: (plateData: {
    image_url: string;
    title: string;
    shot_scale: LookbookShotScale;
    camera_spec: string;
    lighting_note: string;
    caption: string;
    set_as_cover: boolean;
  }) => void;
}

type IntakeTab = 'library' | 'upload' | 'url';

const SHOT_SCALES: LookbookShotScale[] = ['wide', 'medium', 'closeup', 'candid'];

export const LookbookPlateFormModal: React.FC<LookbookPlateFormModalProps> = ({
  isOpen,
  mode,
  initialPlate,
  defaultCameraSpec = '50mm f/1.4 · 标准人像视角',
  defaultLightingNote = '影棚定向柔光 3:1 反差',
  imageAssets,
  rdSessions,
  onClose,
  onSave,
}) => {
  const [intakeTab, setIntakeTab] = useState<IntakeTab>('library');
  const [imageUrl, setImageUrl] = useState<string>(initialPlate?.image_url || '');
  const [title, setTitle] = useState<string>(initialPlate?.title || '');
  const [shotScale, setShotScale] = useState<LookbookShotScale>(
    initialPlate?.shot_scale || 'medium'
  );
  const [cameraSpec, setCameraSpec] = useState<string>(
    initialPlate?.camera_spec || defaultCameraSpec
  );
  const [lightingNote, setLightingNote] = useState<string>(
    initialPlate?.lighting_note || defaultLightingNote
  );
  const [caption, setCaption] = useState<string>(initialPlate?.caption || '');
  const [setAsCover, setSetAsCover] = useState<boolean>(Boolean(initialPlate?.is_cover));
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  // Build candidate gallery from Core Image Assets + Verified R&D Trial Shots
  const studioCandidates: Array<{
    id: string;
    url: string;
    label: string;
    sourceTag: string;
    cameraHint?: string;
    lightingHint?: string;
  }> = [
    ...rdSessions.flatMap((rawSession) => {
      const sess = projectRdSession(rawSession);
      return getVisibleRdTrials(sess)
        .filter(
          (trial) =>
            trial.hierarchy_check_passed &&
            trial.review_source !== 'structured_fallback' &&
            trial.review_source !== 'fallback_after_error'
        )
        .map((trial) => ({
          id: `trial_${trial.id}`,
          url: resolveImageAssetUrl(
            imageAssets,
            trial.output_asset_id,
            trial.output_image_url
          ),
          label: `${sess.title} · ${trial.shot_title}`,
          sourceTag: '预研试拍样片',
          cameraHint: trial.camera_summary,
          lightingHint: sess.visual_dna.optics_light_color.lighting_direction,
        }));
    }),
    ...imageAssets.map((asset) => ({
      id: `asset_${asset.id}`,
      url: asset.storage_url,
      label: asset.title,
      sourceTag: '核心图像资产',
      cameraHint: asset.reverse_analysis?.cameraSetup,
      lightingHint: asset.reverse_analysis?.lightingType,
    })),
  ];

  // Deduplicate by URL
  const uniqueCandidates = Array.from(
    new Map(studioCandidates.map((item) => [item.url, item])).values()
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        if (!title.trim()) {
          const cleanName = file.name.replace(/\.[^/.]+$/, '');
          setTitle(cleanName);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSelectCandidate = (item: (typeof uniqueCandidates)[number]) => {
    setImageUrl(item.url);
    if (!title.trim()) {
      setTitle(item.label);
    }
    if (item.cameraHint && cameraSpec === defaultCameraSpec) {
      setCameraSpec(item.cameraHint);
    }
    if (item.lightingHint && lightingNote === defaultLightingNote) {
      setLightingNote(item.lightingHint);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl.trim()) return;
    onSave({
      image_url: imageUrl.trim(),
      title:
        title.trim() ||
        `${LOOKBOOK_SHOT_SCALE_LABELS[shotScale]}正片`,
      shot_scale: shotScale,
      camera_spec: cameraSpec.trim() || defaultCameraSpec,
      lighting_note: lightingNote.trim() || defaultLightingNote,
      caption: caption.trim(),
      set_as_cover: setAsCover,
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6 glass-backdrop anim-backdrop-in">
      <button
        type="button"
        aria-label="关闭正片编辑弹窗"
        tabIndex={-1}
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'create' ? '新增样册正片内页' : '编辑正片内页分镜与图注'}
        className="surface-modal anim-modal-in relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden"
      >
        {/* Top Modal Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-border/60 px-6 py-4">
          <div>
            <span className="block font-mono text-[11px] tracking-[0.06em] text-muted-foreground">
              {mode === 'create' ? '正片编排 · 新增内页' : '正片编排 · 编辑分镜'}
            </span>
            <h3 className="mt-0.5 font-display text-xl text-foreground">
              {mode === 'create' ? '新增样册正片内页（客样成片）' : '编辑正片内页分镜与图注'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="w-8 h-8 rounded-[2px] hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Image Preview + Source Picker (5 cols) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="aspect-[3/4] w-full max-w-[260px] mx-auto lg:max-w-none rounded-[2px] overflow-hidden border border-border bg-muted relative">
                {imageUrl ? (
                  <SafeImage
                    src={imageUrl}
                    alt={title || '样册正片预览'}
                    fallbackTitle={title || '正片预览'}
                    aspectRatioClass="aspect-[3/4]"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-muted-foreground">
                    <Camera className="w-7 h-7 mb-2 opacity-60" />
                    <span className="text-xs font-medium text-foreground">尚未选定正片画面</span>
                    <span className="text-xs mt-1">
                      从右侧工坊资产池点选、本地上传或输入链接
                    </span>
                  </div>
                )}
              </div>

              {/* Cover toggle */}
              <label className="flex items-center gap-2.5 p-3 rounded-[2px] border border-border bg-secondary cursor-pointer hover:border-foreground/40 transition-colors">
                <input
                  type="checkbox"
                  checked={setAsCover}
                  onChange={(e) => setSetAsCover(e.target.checked)}
                  className="rounded-[2px] border-border text-brand-strong focus:ring-brand"
                />
                <div className="min-w-0">
                  <span className="text-xs font-medium text-foreground flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-brand-strong" />
                    <span>设为本套样册「封面主视觉」</span>
                  </span>
                  <span className="text-xs text-muted-foreground block">
                    勾选后将同步更新目录卡片与前台展厅首图
                  </span>
                </div>
              </label>
            </div>

            {/* Right Column: Source Selection + Optical Metadata (7 cols) */}
            <div className="lg:col-span-7 space-y-5">
              {/* Source Intake Tabs */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">1. 选择正片图源</span>
                  <SegmentedControl
                    ariaLabel="正片图源方式"
                    value={intakeTab}
                    onChange={setIntakeTab}
                    options={[
                      { id: 'library', label: '工坊资产池', icon: FolderOpen },
                      { id: 'upload', label: '本地上传', icon: Upload },
                      { id: 'url', label: '图片链接', icon: Link2 },
                    ]}
                  />
                </div>

                {intakeTab === 'library' && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-44 overflow-y-auto p-2 rounded-[2px] border border-border bg-background">
                    {uniqueCandidates.map((cand) => {
                      const active = imageUrl === cand.url;
                      return (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => handleSelectCandidate(cand)}
                          className={`group relative aspect-[3/4] rounded-[2px] overflow-hidden border text-left transition-all ${ active ? 'border-brand ring-2 ring-brand/30' : 'border-border hover:border-foreground/40' }`}
                          title={`${cand.label} (${cand.sourceTag})`}
                        >
                          <SafeImage
                            src={cand.url}
                            alt={cand.label}
                            fallbackTitle={cand.label}
                            aspectRatioClass="aspect-[3/4]"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 fx-scrim-editorial p-1.5">
                            <span className="text-xs text-on-media line-clamp-1 block">
                              {cand.label}
                            </span>
                          </div>
                          {active && (
                            <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-[2px] bg-primary text-primary-foreground flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {intakeTab === 'upload' && (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border border-dashed border-border hover:border-foreground/40 rounded-[2px] p-5 text-center cursor-pointer bg-background transition-colors"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <Upload className="w-5 h-5 text-brand-strong mx-auto mb-1.5" />
                    <p className="text-xs font-medium text-foreground">点击选择本地精修成片文件</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      支持 JPG / PNG / WEBP，建议竖构图 3:4 画幅
                    </p>
                  </div>
                )}

                {intakeTab === 'url' && (
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="粘贴高清正片图片地址 https://..."
                    className="h-9 w-full bg-input border border-border rounded-[2px] px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 font-mono"
                  />
                )}
              </div>

              {/* Shot Scale Selection */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-foreground block">
                  2. 分镜景别归类（决定样册叙事节奏）
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SHOT_SCALES.map((scale) => {
                    const isSelected = shotScale === scale;
                    return (
                      <button
                        key={scale}
                        type="button"
                        onClick={() => setShotScale(scale)}
                        className={`h-9 px-3 rounded-[2px] border text-xs font-medium transition-colors text-center ${
                          isSelected
                            ? 'border-foreground bg-primary text-primary-foreground'
                            : 'border-border bg-background text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {LOOKBOOK_SHOT_SCALE_LABELS[scale]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Metadata Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs text-muted-foreground block">
                    正片标题（画册内页图题）
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="如：冷光清冽凝眸 · 骨相中景"
                    className="h-9 w-full bg-input border border-border rounded-[2px] px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground block">
                    镜头焦段与机位
                  </label>
                  <input
                    type="text"
                    value={cameraSpec}
                    onChange={(e) => setCameraSpec(e.target.value)}
                    placeholder="如：85mm f/1.4 · 平视腰上"
                    className="h-9 w-full bg-input border border-border rounded-[2px] px-3 text-xs text-foreground font-mono placeholder:text-muted-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground block">
                    布光与影调说明
                  </label>
                  <input
                    type="text"
                    value={lightingNote}
                    onChange={(e) => setLightingNote(e.target.value)}
                    placeholder="如：2:1 侧柔光雕刻颧骨眼神光"
                    className="h-9 w-full bg-input border border-border rounded-[2px] px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs text-muted-foreground block">
                    画面看点与选片导语（选填，展示于客样详情）
                  </label>
                  <textarea
                    rows={2}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="简述该张内页负责展示的服装廓形、人物情绪或空间关系..."
                    className="w-full bg-input border border-border rounded-[2px] px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 resize-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="mt-6 pt-4 border-t border-border flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[2px] text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={!imageUrl.trim()}
              className="px-4 py-2 rounded-[2px] text-xs font-medium bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-40 transition-colors flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{mode === 'create' ? '加入样册内页' : '保存正片修改'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
