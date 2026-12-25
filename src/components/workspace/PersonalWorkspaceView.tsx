import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SafeImage } from '../common/SafeImage';
import {
  Star,
  Camera,
  History,
  ArrowUpRight,
  Copy,
  Check,
  RotateCcw,
} from 'lucide-react';

export const PersonalWorkspaceView: React.FC = () => {
  const {
    currentUser,
    characters,
    promptAssets,
    creativeSessions,
    photoshootDeliveries,
    openStudioWithAssets,
    setCurrentView,
    resetAllData,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'overview' | 'characters' | 'deliveries' | 'prompts' | 'sessions'>('overview');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const myCharacters = characters.filter((c) => !c.is_platform || c.owner_id === currentUser.id);
  const myPrompts = promptAssets.filter((p) => p.owner_id === currentUser.id || p.is_favorite);
  const favoritePrompts = promptAssets.filter((p) => p.is_favorite);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast('提示词已复制', 'success');
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-8 px-5 py-7 sm:px-8 sm:py-9 lg:px-10">
      
      {/* Profile Card Header */}
      <div className="bg-card border border-border rounded-[2px] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <img
            src={currentUser.avatarUrl}
            alt={currentUser.name}
            className="h-16 w-16 rounded-full border border-border object-cover"
          />
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-display text-foreground">{currentUser.name}</h1>
              <span className="text-xs font-mono text-brand-strong border border-border bg-accent px-2 py-0.5 rounded-[2px] font-medium">
                {currentUser.role === 'admin' ? '视觉总监 / Administrator' : '客户 / 创作者空间'}
              </span>
            </div>
            <p className="text-xs text-muted-foreground font-sans-ui">{currentUser.bio || currentUser.email}</p>
          </div>
        </div>

        {/* Workspace Quick Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              openStudioWithAssets({});
              setCurrentView('studio');
            }}
            className="px-4 py-2 text-xs font-medium text-primary-foreground bg-primary hover:bg-primary-hover rounded-[2px] transition-colors flex items-center gap-1.5 font-sans-ui"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>进入拍摄定制台</span>
          </button>
          <button
            onClick={resetAllData}
            className="px-3.5 py-2 text-xs text-muted-foreground hover:text-foreground border border-border rounded-[2px] hover:border-foreground/40 transition-colors flex items-center gap-1.5"
            title="恢复官方默认演示数据集"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>重置演示数据</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex w-fit max-w-full items-center divide-x divide-border overflow-x-auto rounded-[2px] border border-border bg-card text-xs scrollbar-none">
        {[
          { id: 'overview', label: '空间概览' },
          { id: 'characters', label: `我的角色 (${myCharacters.length})` },
          { id: 'deliveries', label: `我的成片 (${photoshootDeliveries.length})` },
          ...(currentUser.role === 'admin'
            ? [{ id: 'prompts', label: `[管理] 提示词 (${myPrompts.length})` }]
            : []),
          { id: 'sessions', label: `拍摄定制工单 (${creativeSessions.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`whitespace-nowrap px-3.5 py-2 transition-colors ${ activeTab === tab.id ? 'bg-primary font-semibold text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground' }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Overview Tab Content */}
      {activeTab === 'overview' && (
        <div className="space-y-10">
          
          {/* Quick Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-card border border-border rounded-[2px] p-5 space-y-1">
              <span className="text-xs text-muted-foreground font-mono">私有定妆角色</span>
              <p className="text-2xl font-display text-foreground tabular-nums">{myCharacters.length}</p>
            </div>
            <div className="bg-card border border-border rounded-[2px] p-5 space-y-1">
              <span className="text-xs text-muted-foreground font-mono">已交付成片画册</span>
              <p className="text-2xl font-display text-brand-strong tabular-nums">{photoshootDeliveries.length}</p>
            </div>
            <div className="bg-card border border-border rounded-[2px] p-5 space-y-1">
              <span className="text-xs text-muted-foreground font-mono">商用免版权模特</span>
              <p className="text-2xl font-display text-foreground tabular-nums">
                {characters.filter((c) => c.is_commercial_licensed).length}
              </p>
            </div>
            <div className="bg-card border border-border rounded-[2px] p-5 space-y-1">
              <span className="text-xs text-muted-foreground font-mono">拍摄定制工单</span>
              <p className="text-2xl font-display text-foreground tabular-nums">{creativeSessions.length}</p>
            </div>
          </div>

          {/* Starred Favorite Prompts Section (Admin Only) */}
          {currentUser.role === 'admin' && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-display text-foreground flex items-center gap-2">
                  <Star className="w-4 h-4 text-brand-strong fill-primary" />
                  <span>星标收藏的提示词资产</span>
                </h2>
                <button
                  onClick={() => setActiveTab('prompts')}
                  className="text-xs text-brand-strong hover:text-foreground"
                >
                  查看全部提示词 →
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {favoritePrompts.map((p) => (
                  <div
                    key={p.id}
                    className="bg-card border border-border rounded-[2px] p-4 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between text-muted-foreground font-mono">
                      <span className="font-semibold text-foreground">{p.title}</span>
                      <span className="text-brand-strong font-medium">{p.target_model}</span>
                    </div>
                    <p className="p-2.5 bg-muted rounded-[2px] border border-border font-mono text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                      {p.body}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <button
                        onClick={() => handleCopy(p.id, p.body)}
                        className="text-muted-foreground hover:text-foreground flex items-center gap-1"
                      >
                        {copiedId === p.id ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedId === p.id ? '已复制' : '复制'}</span>
                      </button>
                      <button
                        onClick={() => openStudioWithAssets({ promptId: p.id })}
                        className="text-brand-strong hover:text-foreground font-medium flex items-center gap-0.5"
                      >
                        <span>在工坊微调</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Creative Sessions History */}
          <section className="space-y-4">
            <h2 className="text-lg font-display text-foreground flex items-center gap-2">
              <History className="w-4 h-4 text-brand-strong" />
              <span>近期创作工作流历程 (Creative Sessions)</span>
            </h2>

            {creativeSessions.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-border rounded-[2px] text-xs text-muted-foreground">
                暂无创作会话记录。进入拍摄定制台生成作品后将在此自动留痕。
              </div>
            ) : (
              <div className="space-y-3">
                {creativeSessions.slice(0, 5).map((session) => (
                  <div
                    key={session.id}
                    className="p-4 bg-card border border-border rounded-[2px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 font-mono text-muted-foreground text-xs">
                        <span>{session.created_at}</span>
                        <span aria-hidden="true">·</span>
                        {session.character_name && (
                          <>
                            <span>角色: {session.character_name}</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        {session.photoshoot_series_title && (
                          <span>影集: {session.photoshoot_series_title}</span>
                        )}
                      </div>
                      <p className="text-foreground font-medium truncate max-w-xl">
                        {session.title || '自定义拍摄工单'}
                      </p>
                    </div>

                    <button
                      onClick={() =>
                        openStudioWithAssets({
                          characterId: session.character_id,
                          seriesId: session.photoshoot_series_id,
                        })
                      }
                      className="px-3 py-1.5 bg-secondary hover:bg-secondary-hover text-secondary-foreground rounded-[2px] transition-colors shrink-0 text-xs flex items-center gap-1 font-medium"
                    >
                      <span>恢复配置并继续拍摄</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

        </div>
      )}

      {/* Characters Tab */}
      {activeTab === 'characters' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {myCharacters.map((char) => (
              <div
                key={char.id}
                className="bg-card border border-border rounded-[2px] p-4 flex gap-4 items-center"
              >
                <div className="w-20 h-20 rounded-[2px] overflow-hidden bg-background shrink-0 border border-border">
                  <SafeImage
                    src={char.cover_image_url}
                    alt={char.name}
                    aspectRatioClass="aspect-square"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-1 flex-1 min-w-0 text-xs">
                  <div className="text-xs font-mono text-brand-strong font-medium">
                    {char.visibility === 'published' ? '已认证发布' : '私有专属'}
                  </div>
                  <h3 className="font-display text-foreground text-base truncate">{char.name}</h3>
                  <p className="text-muted-foreground line-clamp-1">{char.character_profile.faceShape}</p>
                  <button
                    onClick={() => {
                      openStudioWithAssets({ characterId: char.id });
                      setCurrentView('studio');
                    }}
                    className="text-brand-strong hover:text-foreground pt-1 font-medium flex items-center gap-1"
                  >
                    <Camera className="w-3 h-3" />
                    <span>预约拍摄</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Deliveries Tab */}
      {activeTab === 'deliveries' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">已由虚拟照相馆完成冲印交付的成片画册，可直接下载或查看认证卡。</p>
            <button
              onClick={() => setCurrentView('deliveries')}
              className="text-xs text-brand-strong hover:text-foreground font-medium"
            >
              进入完整交付展厅 →
            </button>
          </div>

          {photoshootDeliveries.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-border rounded-[2px] bg-card text-xs text-muted-foreground space-y-2">
              <Camera className="w-6 h-6 mx-auto text-muted-foreground" />
              <p>暂无已交付画册，进入定制台挑选模特与影集即可拍摄！</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {photoshootDeliveries.map((delivery) => (
                <div
                  key={delivery.id}
                  className="bg-card border border-border hover:border-foreground/40 rounded-[2px] p-5 flex gap-5 items-center transition-colors"
                >
                  <img
                    src={delivery.delivered_photos?.[0]?.image_url || delivery.series_cover}
                    alt={delivery.series_title}
                    className="w-24 h-32 rounded-[2px] object-cover border border-border shrink-0"
                  />
                  <div className="space-y-2 flex-1 min-w-0 text-xs">
                    <span className="text-xs font-mono text-success border border-border bg-muted px-2 py-0.5 rounded-[2px] font-medium">
                      已交付成片 · {delivery.order_number}
                    </span>
                    <h3 className="font-display text-foreground text-base truncate">
                      {delivery.series_title}
                    </h3>
                    <p className="text-muted-foreground text-xs truncate">
                      模特: {delivery.character_name} · 镜头: {delivery.delivered_photos?.[0]?.shot_name || '三机位全套'}
                    </p>
                    <p className="text-muted-foreground text-xs font-mono">
                      {delivery.optical_specs.camera} · {delivery.optical_specs.lens}
                    </p>
                    <button
                      onClick={() => setCurrentView('deliveries')}
                      className="text-brand-strong hover:text-foreground text-xs font-medium flex items-center gap-1 pt-1"
                    >
                      <span>查看画册与高清冲印下载</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Prompts Tab (Admin Only) */}
      {currentUser.role === 'admin' && activeTab === 'prompts' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myPrompts.map((p) => (
              <div key={p.id} className="p-4 bg-card border border-border rounded-[2px] space-y-2 text-xs">
                <div className="flex items-center justify-between font-mono text-muted-foreground">
                  <span className="font-bold text-foreground">{p.title}</span>
                  <span className="text-brand-strong font-medium">{p.target_model}</span>
                </div>
                <div className="p-3 bg-muted rounded-[2px] font-mono text-xs text-muted-foreground line-clamp-3 leading-relaxed border border-border">
                  {p.body}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-muted-foreground font-mono text-xs">{p.updated_at}</span>
                  <button
                    onClick={() => {
                      openStudioWithAssets({ promptId: p.id });
                      setCurrentView('studio');
                    }}
                    className="text-brand-strong hover:text-foreground font-medium flex items-center gap-1"
                  >
                    <span>工坊修订</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sessions Tab */}
      {activeTab === 'sessions' && (
        <div className="space-y-4">
          {creativeSessions.map((session) => (
            <div
              key={session.id}
              className="p-5 bg-card border border-border rounded-[2px] space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between text-muted-foreground font-mono">
                <span className="font-bold text-foreground text-sm">{session.title}</span>
                <span>{session.created_at}</span>
              </div>
              <div className="flex items-center gap-3 text-muted-foreground font-mono text-xs">
                {session.character_name && <span>出镜模特: {session.character_name}</span>}
                {session.photoshoot_series_title && <span>· 拍摄专栏: {session.photoshoot_series_title}</span>}
                {currentUser.role === 'admin' && <span>· 底层引擎: {session.target_model}</span>}
              </div>
              {currentUser.role === 'admin' ? (
                <div className="p-3 bg-muted rounded-[2px] font-mono text-xs text-muted-foreground leading-relaxed border border-border">
                  {session.generated_prompt}
                </div>
              ) : (
                <div className="p-3 bg-muted rounded-[2px] border border-border text-muted-foreground text-xs">
                  拍摄工单已在虚拟暗房完成冲印归档。光学镜头与色彩分级参数已锁定至订单档案。
                </div>
              )}
            </div>
          ))}
        </div>
      )}

    </div>
  );
};
