import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PromptAsset } from '../../types';
import { PageHeader, SegmentedControl } from '../ui';
import {
  Search,
  Copy,
  Check,
  Star,
  History,
  Sparkles,
  ArrowUpRight,
  Trash2,
  CopyPlus,
  X,
} from 'lucide-react';

export const PromptLibraryView: React.FC = () => {
  const {
    promptAssets,
    toggleFavoritePrompt,
    deletePromptAsset,
    openStudioWithAssets,
    showToast,
    savePromptAsset,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModel, setSelectedModel] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  // Version History Inspection Modal
  const [viewingVersionsPrompt, setViewingVersionsPrompt] = useState<PromptAsset | null>(null);

  const models = ['all', 'Midjourney v6.1', 'Flux 1.1 Pro', 'Stable Diffusion 3.5'];

  const filteredPrompts = promptAssets.filter((p) => {
    const matchesModel = selectedModel === 'all' || p.target_model === selectedModel;
    const matchesQuery =
      searchQuery === '' ||
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.body.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesModel && matchesQuery;
  });

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast('提示词已复制到剪贴板', 'success');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDuplicate = (prompt: PromptAsset) => {
    savePromptAsset({
      title: `${prompt.title} (副本)`,
      body: prompt.body,
      negative_prompt: prompt.negative_prompt,
      target_model: prompt.target_model,
      tags: [...prompt.tags, '副本'],
      visibility: prompt.visibility,
      character_id: prompt.character_id,
      character_name: prompt.character_name,
      photoshoot_series_id: prompt.photoshoot_series_id,
      photoshoot_series_title: prompt.photoshoot_series_title,
      initialChangelog: `从「${prompt.title}」复制创建`,
    });
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-7 px-5 py-7 sm:px-8 sm:py-9 lg:px-10">
      <PageHeader
        kicker="Prompt Assets & Revision Registry"
        title="提示词资产库"
        description="沉淀高定摄影提示词资产，支持不可变版本追踪、角色与样册溯源。"
      />

      {/* Filter Controls */}
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 max-w-full">
          <SegmentedControl
            ariaLabel="按模型筛选提示词"
            value={selectedModel}
            onChange={setSelectedModel}
            options={models.map((m) => ({ id: m, label: m === 'all' ? '全部模型' : m }))}
          />
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索提示词内容与标签..."
            aria-label="搜索提示词资产"
            className="h-9 w-full rounded-[2px] border border-border bg-input pl-9 pr-3.5 text-xs text-foreground transition-colors placeholder:text-muted-foreground hover:border-foreground/35 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
          />
        </div>
      </div>

      {/* Prompts Grid */}
      {filteredPrompts.length === 0 ? (
        <div className="p-16 text-center border border-dashed border-border rounded-[2px] bg-card space-y-3">
          <p className="text-sm text-muted-foreground">未找到符合条件的提示词资产</p>
          <button
            onClick={() => openStudioWithAssets({})}
            className="px-4 py-2 text-xs font-medium text-primary-foreground bg-primary hover:bg-primary-hover rounded-[2px] transition-colors inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>进入提示词工坊生成</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
          {filteredPrompts.map((prompt) => (
            <div
              key={prompt.id}
              className="bg-card border border-border hover:border-foreground/40 rounded-[2px] p-5 transition-colors flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                
                {/* Top Row: Unboxed Meta & Actions */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                      <span className="text-brand-strong font-semibold">{prompt.target_model}</span>
                      <span aria-hidden="true">·</span>
                      <span>创建者: {prompt.owner_name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-muted-foreground font-mono">v{prompt.versions.length}</span>
                    </div>
                    <h3 className="truncate text-base font-semibold tracking-tight text-foreground">
                      {prompt.title}
                    </h3>
                  </div>

                  {/* Top Right Quick Buttons */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => toggleFavoritePrompt(prompt.id)}
                      className="p-1.5 text-muted-foreground hover:text-brand-strong transition-colors cursor-pointer"
                      title="标记为收藏"
                    >
                      <Star
                        className={`w-4 h-4 ${prompt.is_favorite ? 'fill-primary text-brand-strong' : ''}`}
                      />
                    </button>
                    <button
                      onClick={() => setViewingVersionsPrompt(prompt)}
                      className="p-1.5 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      title="查看版本历史"
                    >
                      <History className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDuplicate(prompt)}
                      className="p-1.5 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      title="复制一份副本"
                    >
                      <CopyPlus className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => deletePromptAsset(prompt.id)}
                      className="p-1.5 text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                      title="删除此提示词"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Prompt Text Box */}
                <div className="p-3.5 bg-muted rounded-[2px] border border-border text-xs font-mono text-foreground leading-relaxed max-h-32 overflow-y-auto">
                  {prompt.body}
                </div>

                {/* Linked Assets Badges (Clean Unboxed Typography) */}
                {(prompt.character_name || prompt.photoshoot_series_title) && (
                  <div className="flex items-center gap-3 text-xs text-muted-foreground font-sans-ui">
                    {prompt.character_name && (
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <span className="text-muted-foreground">关联角色:</span>
                        <span className="text-foreground">{prompt.character_name}</span>
                      </span>
                    )}
                    {prompt.character_name && prompt.photoshoot_series_title && (
                      <span aria-hidden="true">·</span>
                    )}
                    {prompt.photoshoot_series_title && (
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <span className="text-muted-foreground">所属影集:</span>
                        <span className="text-foreground">{prompt.photoshoot_series_title}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom Actions */}
              <div className="pt-3 border-t border-border flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-mono text-xs">
                  更新于 {prompt.updated_at}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(prompt.id, prompt.body)}
                    className="px-3 py-1.5 text-secondary-foreground hover:text-foreground bg-secondary hover:bg-secondary-hover rounded-[2px] transition-colors flex items-center gap-1.5 font-medium cursor-pointer"
                  >
                    {copiedId === prompt.id ? (
                      <Check className="w-3.5 h-3.5 text-success" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === prompt.id ? '已复制' : '复制'}</span>
                  </button>

                  <button
                    onClick={() => openStudioWithAssets({ promptId: prompt.id })}
                    className="px-3.5 py-1.5 text-primary-foreground font-medium bg-primary hover:bg-primary-hover rounded-[2px] transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>工坊修订</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Version History Modal */}
      {viewingVersionsPrompt && (
        <div className="glass-backdrop anim-backdrop-in fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="surface-modal anim-modal-in max-h-[90vh] w-full max-w-2xl space-y-6 overflow-y-auto p-6 sm:p-8">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="space-y-1">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  Immutable Revision History
                </div>
                <h2 className="font-display text-xl text-foreground">
                  {viewingVersionsPrompt.title} · 版本追踪
                </h2>
              </div>
              <button
                onClick={() => setViewingVersionsPrompt(null)}
                aria-label="关闭版本历史"
                className="flex h-8 w-8 items-center justify-center rounded-[2px] text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {viewingVersionsPrompt.versions.map((ver, idx) => (
                <div
                  key={ver.id}
                  className="p-4 bg-muted border border-border rounded-[2px] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between text-muted-foreground font-mono">
                    <span className="font-bold text-brand-strong">
                      Version {ver.version_number} {idx === 0 ? '(当前活跃版本)' : ''}
                    </span>
                    <span className="text-muted-foreground">{ver.created_at}</span>
                  </div>

                  <p className="text-foreground font-sans-ui">{ver.changelog}</p>

                  <div className="p-3 bg-muted rounded-[2px] border border-border font-mono text-xs text-muted-foreground leading-relaxed max-h-24 overflow-y-auto">
                    {ver.prompt_text}
                  </div>

                  <div className="flex items-center justify-end pt-1">
                    <button
                      onClick={() => handleCopy(ver.id, ver.prompt_text)}
                      className="text-brand-strong hover:text-foreground flex items-center gap-1 text-xs"
                    >
                      <Copy className="w-3 h-3" />
                      <span>复制此版本提示词</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setViewingVersionsPrompt(null)}
                className="px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
