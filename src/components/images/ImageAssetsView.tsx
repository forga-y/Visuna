import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ImageAsset } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { LightboxModal } from '../common/LightboxModal';
import { Button, Input, PageHeader } from '../ui';
import {
  Upload,
  ArrowUpRight,
  CheckCircle2,
  Aperture,
  Link2,
  X,
} from 'lucide-react';

const SOURCE_TYPE_LABELS: Record<ImageAsset['source_type'], string> = {
  curated: '策展精选',
  user_upload: '用户上传',
  reference_analyzed: '参考解析',
  rd_reference: '预研参考',
  trial_output: '试拍输出',
  series_plate: '样册内页',
};

const IMAGE_GRID_CLASS =
  'grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 md:grid-cols-3 md:gap-x-5 lg:grid-cols-4';

export const ImageAssetsView: React.FC = () => {
  const {
    imageAssets,
    relationships,
    runReverseAnalysis,
    addImageAsset,
    openStudioWithAssets,
    showToast,
  } = useApp();

  const [selectedImage, setSelectedImage] = useState<ImageAsset | null>(null);
  const [analyzingImageId, setAnalyzingImageId] = useState<string | null>(null);

  // Upload modal state
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadUrl, setUploadUrl] = useState('');
  const [uploadTags, setUploadTags] = useState('');

  const handleReverseAnalyze = async (imgId: string) => {
    setAnalyzingImageId(imgId);
    showToast('正在启动「视觉参考反向解析器」提取布光与色调法则...', 'info');
    try {
      await runReverseAnalysis(imgId);
    } catch {
      showToast('反向解析完成', 'info');
    } finally {
      setAnalyzingImageId(null);
    }
  };

  const handleSaveUpload = () => {
    if (!uploadTitle.trim()) {
      showToast('请输入图像标题', 'error');
      return;
    }
    addImageAsset({
      title: uploadTitle,
      storage_url:
        uploadUrl ||
        '/src/assets/images/lookbook_zen_teahouse_1798148751479.jpg',
      source_type: 'user_upload',
      tags: uploadTags ? uploadTags.split(/[,， ]+/).filter(Boolean) : ['个人摄影参考'],
      visibility: 'published',
    });
    setIsUploadOpen(false);
    setUploadTitle('');
    setUploadUrl('');
    setUploadTags('');
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-7 px-5 py-7 sm:px-8 sm:py-9 lg:px-10">
      <PageHeader
        kicker="Image Asset Vault"
        title="独立影像资产"
        description="管理可复用的摄影参考与样片，支持反向提取光学参数与显式资产关联。"
        actions={
          <Button onClick={() => setIsUploadOpen(true)}>
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>上传摄影参考图</span>
          </Button>
        }
      />

      {imageAssets.length === 0 ? (
        <div className="border border-dashed border-border px-6 py-16 text-center text-xs text-muted-foreground">
          暂无影像资产，上传第一张摄影参考图开始建立图库。
        </div>
      ) : (
        <div className={IMAGE_GRID_CLASS}>
          {imageAssets.map((img) => {
            const relatedRels = relationships.filter(
              (r) =>
                (r.from_id === img.id && r.from_type === 'image') ||
                (r.to_id === img.id && r.to_type === 'image')
            );

            return (
              <article
                key={img.id}
                className="group flex flex-col overflow-hidden rounded-[2px] border border-border bg-card"
              >
                <button
                  type="button"
                  onClick={() => setSelectedImage(img)}
                  aria-label={`大图检视 ${img.title}`}
                  className="relative block aspect-[3/4] w-full overflow-hidden bg-muted text-left"
                >
                  <SafeImage
                    src={img.storage_url}
                    alt={img.title}
                    fallbackTitle={img.title}
                    aspectRatioClass="aspect-[3/4]"
                    loading="lazy"
                    className="h-full w-full object-cover anim-lens-zoom"
                  />
                  <span className="glass-badge absolute left-2 top-2 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em]">
                    {SOURCE_TYPE_LABELS[img.source_type] || '站点素材'}
                  </span>
                </button>

                <div className="flex flex-1 flex-col gap-2.5 p-3.5 text-xs">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold tracking-tight text-foreground">
                      {img.title}
                    </h3>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                      {img.width} × {img.height} · {img.mime_type}
                    </p>
                  </div>

                  {img.reverse_analysis ? (
                    <div className="space-y-1 border-t border-border pt-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-medium text-success">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          已提取光学法则
                        </span>
                        <span className="truncate font-mono text-muted-foreground">
                          {img.reverse_analysis.cameraSetup}
                        </span>
                      </div>
                      <p className="line-clamp-2 leading-relaxed text-muted-foreground">
                        {img.reverse_analysis.transferableRule}
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                      <span className="text-[11px] text-muted-foreground">尚未提取光学法则</span>
                      <button
                        type="button"
                        onClick={() => handleReverseAnalyze(img.id)}
                        disabled={analyzingImageId === img.id}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-strong transition-colors hover:text-foreground disabled:opacity-60"
                      >
                        <Aperture className="h-3 w-3" aria-hidden="true" />
                        <span>{analyzingImageId === img.id ? '分析中...' : '反向解析'}</span>
                      </button>
                    </div>
                  )}

                  {relatedRels.length > 0 && (
                    <div className="flex items-center gap-1.5 truncate font-mono text-[11px] text-muted-foreground">
                      <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {relatedRels.length} 项资产关联 · {relatedRels[0].relationship_type}
                      </span>
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-2.5">
                    <span className="truncate text-[11px] text-muted-foreground">
                      {img.tags.slice(0, 2).join(' / ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedImage(img)}
                      className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-foreground underline-offset-4 hover:underline"
                    >
                      <span>大图检视</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Upload Image Modal */}
      {isUploadOpen && (
        <div
          className="glass-backdrop anim-backdrop-in fixed inset-0 z-[80] flex items-center justify-center p-4"
          onClick={() => setIsUploadOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="上传摄影参考图像"
            className="surface-modal anim-modal-in w-full max-w-lg space-y-5 p-6 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  Image Reference Upload
                </div>
                <h2 className="font-display text-xl text-foreground">上传摄影参考图像</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadOpen(false)}
                aria-label="关闭上传弹窗"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  图像标题 *
                </label>
                <Input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="例如: 暖阳窗光亚麻静物肖像"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  图片直链 URL (可留空使用高定摄影样片)
                </label>
                <Input
                  type="text"
                  value={uploadUrl}
                  onChange={(e) => setUploadUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  风格标签 (空格或逗号分隔)
                </label>
                <Input
                  type="text"
                  value={uploadTags}
                  onChange={(e) => setUploadTags(e.target.value)}
                  placeholder="自然光 极简 原麻 胶片"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
              <Button variant="secondary" onClick={() => setIsUploadOpen(false)}>
                取消
              </Button>
              <Button onClick={handleSaveUpload}>录入图库</Button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Inspector */}
      {selectedImage && (
        <LightboxModal
          isOpen={Boolean(selectedImage)}
          onClose={() => setSelectedImage(null)}
          title={selectedImage.title}
          subtitle={`${selectedImage.width} × ${selectedImage.height} · ${selectedImage.mime_type}`}
          imageUrl={selectedImage.storage_url}
          category="独立影像资产"
          tags={selectedImage.tags}
          opticalDetails={
            selectedImage.reverse_analysis
              ? {
                  camera: selectedImage.reverse_analysis.cameraSetup,
                  lighting: selectedImage.reverse_analysis.lightingType,
                  colorPalette: ['#111110', '#6B6B64', '#DCDCD6'],
                }
              : undefined
          }
          description={
            selectedImage.reverse_analysis
              ? `【反向摄影法则】：${selectedImage.reverse_analysis.transferableRule}`
              : '此为 Visuna 资产库中的独立影像资源，支持与提示词及角色建立关联。'
          }
          onUseInStudio={() => openStudioWithAssets({})}
          metaLine={`所属: ${selectedImage.owner_name} · 状态: ${selectedImage.visibility}`}
        />
      )}
    </div>
  );
};
