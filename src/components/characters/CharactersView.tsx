import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { Character } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { LightboxModal } from '../common/LightboxModal';
import { Button, Input, PageHeader, SegmentedControl } from '../ui';
import {
  Upload,
  Camera,
  Clock,
  ArrowUpRight,
  Wand2,
  X,
} from 'lucide-react';

const CHARACTER_GRID_CLASS =
  'grid grid-cols-2 gap-x-5 gap-y-14 sm:gap-x-7 md:grid-cols-3 md:gap-x-8 md:gap-y-16 xl:grid-cols-4';

const DEFAULT_CHARACTER_UPLOAD_FALLBACK = '/assets/images/visuna_user_portrait_1792313524222.jpg';

export const CharactersView: React.FC = () => {
  const {
    characters,
    currentUser,
    addCharacter,
    openStudioWithAssets,
    refineUserUploadedCharacter,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'commercial' | 'my' | 'refinement'>('commercial');
  const [selectedCharacter, setSelectedCharacter] = useState<Character | null>(null);
  const [activeNormStep, setActiveNormStep] = useState(0);

  // Upload modal state
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadName, setUploadName] = useState('');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadedImageUrl, setUploadedImageUrl] = useState('');

  // Escape closes the upload dialog
  useEffect(() => {
    if (!isUploadModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsUploadModalOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isUploadModalOpen]);

  // Commercial Virtual Models (Platform official)
  const commercialModels = characters.filter((c) => c.is_commercial_licensed);

  // User Verified Studio Characters
  const myVerifiedCharacters = characters.filter(
    (c) =>
      !c.is_commercial_licensed &&
      c.refinement_stage === 'approved_ready' &&
      (currentUser.role === 'admin' || c.owner_id === currentUser.id)
  );

  // In-Progress Refinement / Normalization Queue
  const refinementQueue = characters.filter(
    (c) =>
      !c.is_commercial_licensed &&
      c.refinement_stage !== 'approved_ready' &&
      (currentUser.role === 'admin' || c.owner_id === currentUser.id)
  );

  const handleUploadNewCharacter = () => {
    if (!uploadName.trim()) {
      showToast('请输入您的角色形象称呼', 'error');
      return;
    }

    addCharacter({
      name: uploadName,
      description:
        uploadDescription ||
        '客户上传的日常肖像原图，等待后台专业化清洗杂物并构建中性影棚定妆。',
      cover_image_url: uploadedImageUrl || DEFAULT_CHARACTER_UPLOAD_FALLBACK,
      raw_upload_url: uploadedImageUrl || DEFAULT_CHARACTER_UPLOAD_FALLBACK,
      refinement_stage: 'raw_submitted',
      refinement_notes:
        '刚上传，已进入后台专业清洗通道：正在剔除生活杂物、重构中性影棚底与面部特征锁定',
      visibility: 'pending_review',
      review_status: 'under_review',
      publication_status: 'pending_review',
      is_platform: false,
      tags: ['待后台精修', '背景净化中', '审核中'],
      character_profile: {
        archetype: '新晋定制形象 / 待定妆',
        faceShape: '自然五官比例',
        hairStyle: '随性自然',
        skinTone: '自然真实肤质',
        signatureGaze: '自然温和',
        stylingPalette: ['黑白中性', '大地色'],
        compatibilityTags: ['日常风尚'],
      },
    });

    setIsUploadModalOpen(false);
    setUploadName('');
    setUploadDescription('');
    setUploadedImageUrl('');
    setActiveTab('refinement');
    showToast('原图已提交！Visuna 后台正在进行专业化杂物剥离与影棚定妆处理', 'success');
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-12 px-6 py-10 sm:px-10 lg:space-y-16 lg:px-14 lg:py-16">
      <PageHeader
        kicker="Digital Persona & Commercial Models"
        title="角色资产库"
        description="指派官方商用模特免修出镜，或上传个人肖像，建立可跨样册复用的专属角色档案。"
        actions={
          <div className="flex w-full min-w-0 max-w-full flex-col gap-3 sm:flex-row sm:items-center lg:w-auto">
            <div className="min-w-0 max-w-full">
              <SegmentedControl
                ariaLabel="角色资产分类"
                value={activeTab}
                onChange={setActiveTab}
                options={[
                  {
                    id: 'commercial',
                    label: (
                      <>
                        <span className="sm:hidden">商用模特 ({commercialModels.length})</span>
                        <span className="hidden sm:inline">电商商用模特 ({commercialModels.length})</span>
                      </>
                    ),
                  },
                  {
                    id: 'my',
                    label: (
                      <>
                        <span className="sm:hidden">我的形象 ({myVerifiedCharacters.length})</span>
                        <span className="hidden sm:inline">我的定妆形象 ({myVerifiedCharacters.length})</span>
                      </>
                    ),
                  },
                  {
                    id: 'refinement',
                    label: (
                      <>
                        <span className="sm:hidden">精修进度 ({refinementQueue.length})</span>
                        <span className="hidden sm:inline">精修审核进度 ({refinementQueue.length})</span>
                      </>
                    ),
                  },
                ]}
              />
            </div>
            <Button
              onClick={() => setIsUploadModalOpen(true)}
              className="w-full shrink-0 sm:w-auto"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>上传形象定妆</span>
            </Button>
          </div>
        }
      />

      {/* Tab 1: Commercial Virtual Models */}
      {activeTab === 'commercial' && (
        <div className="space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4 text-xs text-muted-foreground">
            <span>
              官方商用模特已完成骨相与光影标定，成片可直接商用于电商详情页、Lookbook 与社交媒体。
            </span>
            <span className="font-mono text-[11px] tabular-nums">
              {String(commercialModels.length).padStart(2, '0')} OFFICIAL MODELS
            </span>
          </div>

          {commercialModels.length === 0 ? (
            <div className="border border-dashed border-border px-6 py-16 text-center">
              <p className="text-sm text-muted-foreground">暂无官方商用模特</p>
            </div>
          ) : (
            <div className={CHARACTER_GRID_CLASS}>
              {commercialModels.map((model, idx) => (
                <article
                  key={model.id}
                  data-reveal="curtain"
                  style={{ '--reveal-delay': `${(idx % 4) * 90}ms` } as React.CSSProperties}
                  className="group flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCharacter(model)}
                    aria-label={`查看 ${model.name} 的商用模特档案`}
                    className="block w-full text-left"
                  >
                    <div className="relative aspect-[4/5] w-full overflow-hidden bg-muted">
                      <SafeImage
                        src={model.cover_image_url}
                        alt={model.name}
                        fallbackTitle={model.name}
                        aspectRatioClass="aspect-[4/5]"
                        loading="lazy"
                        className="h-full w-full object-cover object-top anim-lens-zoom"
                      />
                    </div>
                    <div className="mt-4 border-t border-border-subtle pt-3.5">
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
                        <span className="truncate">
                          Fig. {String(idx + 1).padStart(2, '0')} · 官方商用
                        </span>
                        <span className="shrink-0">
                          {model.commercial_scenarios?.[0] || '品牌画册'}
                        </span>
                      </div>
                      <h3 className="mt-1.5 truncate text-[16px] font-medium tracking-tight text-foreground underline-offset-4 decoration-1 group-hover:underline">
                        {model.name}
                      </h3>
                      <p className="mt-0.5 truncate font-serif-editorial text-sm text-muted-foreground">
                        {model.character_profile.archetype}
                      </p>
                    </div>
                  </button>

                  <div className="mt-2 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => openStudioWithAssets({ characterId: model.id })}
                      className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-foreground underline-offset-4 transition-colors hover:text-brand-strong hover:underline"
                    >
                      <span>指派拍摄</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: My Verified Studio Characters */}
      {activeTab === 'my' && (
        <div className="space-y-7">
          {myVerifiedCharacters.length === 0 ? (
            <div className="space-y-4 border border-dashed border-border px-6 py-16 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-[2px] border border-border bg-secondary text-muted-foreground">
                <Camera className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <h3 className="font-display text-xl text-foreground">暂无定妆角色</h3>
                <p className="mx-auto max-w-sm text-xs leading-relaxed text-muted-foreground">
                  上传个人肖像原图，工坊完成中性灰底与骨相锁定后即可在此选用拍摄。
                </p>
              </div>
              <Button variant="secondary" onClick={() => setIsUploadModalOpen(true)}>
                <span>立即预约上传新形象</span>
              </Button>
            </div>
          ) : (
            <div
              className={`grid grid-cols-2 gap-x-5 gap-y-14 sm:gap-x-7 md:gap-x-8 md:gap-y-16 ${
                myVerifiedCharacters.length === 1
                  ? 'max-w-sm grid-cols-1 sm:grid-cols-1'
                  : myVerifiedCharacters.length === 2
                  ? 'max-w-2xl sm:grid-cols-2'
                  : 'md:grid-cols-3 xl:grid-cols-4'
              }`}
            >
              {myVerifiedCharacters.map((char, idx) => (
                <article
                  key={char.id}
                  data-reveal="curtain"
                  style={{ '--reveal-delay': `${(idx % 4) * 90}ms` } as React.CSSProperties}
                  className="group flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCharacter(char)}
                    aria-label={`查看 ${char.name} 的角色档案`}
                    className="block w-full text-left"
                  >
                    <div className="relative aspect-[4/5] w-full overflow-hidden bg-muted">
                      <SafeImage
                        src={char.cover_image_url}
                        alt={char.name}
                        fallbackTitle={char.name}
                        aspectRatioClass="aspect-[4/5]"
                        loading="lazy"
                        className="h-full w-full object-cover object-top anim-lens-zoom"
                      />
                    </div>
                    <div className="mt-4 border-t border-border-subtle pt-3.5">
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
                        <span className="truncate">
                          Fig. {String(idx + 1).padStart(2, '0')} · 更新于 {char.updated_at.slice(0, 10)}
                        </span>
                        <span className="shrink-0 text-success">定妆完成</span>
                      </div>
                      <h3 className="mt-1.5 truncate text-[16px] font-medium tracking-tight text-foreground underline-offset-4 decoration-1 group-hover:underline">
                        {char.name}
                      </h3>
                      <p className="mt-0.5 truncate font-serif-editorial text-sm text-muted-foreground">
                        {char.character_profile.archetype}
                      </p>
                    </div>
                  </button>

                  <div className="mt-2 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => openStudioWithAssets({ characterId: char.id })}
                      className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-foreground underline-offset-4 transition-colors hover:text-brand-strong hover:underline"
                    >
                      <span>预约拍摄</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: In-Progress Refinement Pipeline */}
      {activeTab === 'refinement' && (
        <div className="space-y-8">
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
              上传的人像会先经过三步规范化，再用于样册出镜，保证跨样册的骨相与光影稳定。
            </p>
            {(() => {
              const normSteps = [
                {
                  index: '01',
                  title: '元素移除',
                  note: '清除背景杂物，重构中性灰底。',
                  detail: '自动剥离日常背景杂物、眼镜反光与环境杂色，建立 18% 中性影棚灰底基准。',
                },
                {
                  index: '02',
                  title: '骨相锁定',
                  note: '锚定眉眼比例与标志性神韵。',
                  detail: '提取五官结构、面部轮廓及个人标志神韵特征，确保切换跨主题画册不失真。',
                },
                {
                  index: '03',
                  title: '审核交付',
                  note: '生成定妆基准卡，即可跨样册拍摄。',
                  detail: '人工复核通过后生成专属定妆档案，支持在灯箱中滑动对比上传原图与定妆照。',
                },
              ];
              const currentNorm = normSteps[activeNormStep] || normSteps[0];
              return (
                <div className="space-y-3 border-y border-border py-4">
                  <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                    {normSteps.map((step, idx) => {
                      const active = idx === activeNormStep;
                      return (
                        <button
                          key={step.index}
                          type="button"
                          onClick={() => setActiveNormStep(idx)}
                          aria-pressed={active}
                          className={`flex items-start gap-3 py-3 text-left text-xs transition-colors sm:py-1 ${
                            idx === 0 ? 'sm:pr-6' : idx === 1 ? 'sm:px-6' : 'sm:pl-6'
                          }`}
                        >
                          <span
                            className={`mt-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                              active ? 'text-brand-strong' : 'text-muted-foreground'
                            }`}
                          >
                            {step.index}
                          </span>
                          <div className="space-y-1">
                            <span
                              className={`block font-semibold ${
                                active ? 'text-foreground' : 'text-muted-foreground'
                              }`}
                            >
                              {step.title}
                            </span>
                            <p className="leading-relaxed text-muted-foreground">{step.note}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="border-t border-border pt-3 text-xs text-muted-foreground">
                    <span className="mr-2 font-mono text-[11px] font-semibold text-brand-strong">
                      STAGE {currentNorm.index}
                    </span>
                    <span>{currentNorm.detail}</span>
                  </div>
                </div>
              );
            })()}
          </div>

          {refinementQueue.length === 0 ? (
            <div className="border border-dashed border-border px-6 py-14 text-center text-xs text-muted-foreground">
              当前暂无处理中的形象，所有上传人像均已完成定妆交付。
            </div>
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {refinementQueue.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col items-start justify-between gap-4 py-5 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <img
                      src={item.raw_upload_url || item.cover_image_url}
                      alt={item.name}
                      className="h-20 w-16 shrink-0 border border-border object-cover"
                    />
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h3 className="truncate text-[15px] font-semibold tracking-tight text-foreground">
                          {item.name}
                        </h3>
                        <span className="font-mono text-[11px] text-brand-strong">
                          {item.refinement_stage === 'raw_submitted' && '原图待清洗'}
                          {item.refinement_stage === 'element_purified' && '影棚底重构中'}
                          {item.refinement_stage === 'landmark_locked' && '骨相已锁定 · 待审核'}
                        </span>
                      </div>
                      <p className="line-clamp-2 max-w-2xl text-xs leading-relaxed text-muted-foreground">
                        {item.refinement_notes}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 self-stretch sm:self-auto">
                    {currentUser.role === 'admin' ? (
                      <Button size="sm" onClick={() => refineUserUploadedCharacter(item.id)}>
                        <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>一键执行精修规范化 (Admin Refine)</span>
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>后台正在精修处理中...</span>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Upload Modal */}
      {isUploadModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="glass-backdrop anim-backdrop-in fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6"
            onClick={() => setIsUploadModalOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="upload-character-title"
              className="surface-modal anim-modal-in w-full max-w-lg space-y-6 p-6 sm:p-8"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
                <div className="space-y-1.5">
                  <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    Studio Persona Registration
                  </div>
                  <h2
                    id="upload-character-title"
                    className="font-display text-2xl text-foreground"
                  >
                    新建定制角色
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    上传肖像原图，工坊将完成中性灰底与骨相锁定，沉淀为可复用的专属角色。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  aria-label="关闭上传弹窗"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="upload-character-name"
                    className="mb-1.5 block text-xs font-medium text-foreground"
                  >
                    形象称呼 *
                  </label>
                  <Input
                    id="upload-character-name"
                    type="text"
                    autoFocus
                    value={uploadName}
                    onChange={(e) => setUploadName(e.target.value)}
                    placeholder="例如: 柯拉 / 苏沫 / 我的职场形象"
                  />
                </div>

                <div>
                  <label
                    htmlFor="upload-character-url"
                    className="mb-1.5 block text-xs font-medium text-foreground"
                  >
                    照片直链 URL (可留空使用高清样片)
                  </label>
                  <Input
                    id="upload-character-url"
                    type="text"
                    value={uploadedImageUrl}
                    onChange={(e) => setUploadedImageUrl(e.target.value)}
                    placeholder="/assets/images/... 或留空"
                  />
                </div>

                <div>
                  <label
                    htmlFor="upload-character-description"
                    className="mb-1.5 block text-xs font-medium text-foreground"
                  >
                    外貌与造型特征备注 (可选)
                  </label>
                  <textarea
                    id="upload-character-description"
                    rows={3}
                    value={uploadDescription}
                    onChange={(e) => setUploadDescription(e.target.value)}
                    placeholder="可描述希望保留的发型特征、眼部细节或风格偏好..."
                    className="w-full rounded-[2px] border border-border bg-input p-3 text-sm leading-relaxed text-foreground transition-colors duration-200 placeholder:text-muted-foreground hover:border-foreground/35 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
                <Button variant="secondary" onClick={() => setIsUploadModalOpen(false)}>
                  取消
                </Button>
                <Button onClick={handleUploadNewCharacter}>提交原图并启动后台精修</Button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Lightbox Modal */}
      {selectedCharacter && (
        <LightboxModal
          isOpen={Boolean(selectedCharacter)}
          onClose={() => setSelectedCharacter(null)}
          title={selectedCharacter.name}
          subtitle={selectedCharacter.character_profile.archetype}
          imageUrl={selectedCharacter.cover_image_url}
          beforeImageUrl={selectedCharacter.raw_upload_url}
          category={
            selectedCharacter.is_commercial_licensed ? '电商商用认证模特' : '个人定妆角色'
          }
          description={selectedCharacter.description}
          tags={selectedCharacter.commercial_scenarios || selectedCharacter.tags}
          onUseInStudio={() => openStudioWithAssets({ characterId: selectedCharacter.id })}
          metaLine={
            selectedCharacter.is_commercial_licensed
              ? '可直接指定用于电商与商业拍摄'
              : '已完成影棚中性底规范化'
          }
        />
      )}
    </div>
  );
};
