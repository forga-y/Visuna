import { ImageAsset } from '../types';

/**
 * 素材引用解析（当前本地素材优先）：
 * - asset_id 是规范引用；
 * - storage_url 是解析后的展示地址（本地路径 / DataURL / 未来 OSS 签名 URL）。
 * 当资产记录不存在时回退到旧缓存，避免页面空白。
 * 后续接 OSS 时，这里再按 storage_key 向服务端换取新鲜签名 URL。
 */
export function resolveImageAssetUrl(
  assets: ImageAsset[],
  assetId: string | undefined,
  fallbackUrl: string
): string {
  if (!assetId) return fallbackUrl;
  return assets.find((asset) => asset.id === assetId)?.storage_url || fallbackUrl;
}

/** 根据展示 URL 推断存储来源；当前本地路径/DataURL 都会落为 local。 */
export function inferStorageProvider(
  url: string
): ImageAsset['storage_provider'] {
  if (url.startsWith('data:')) return 'local';
  if (url.startsWith('http://') || url.startsWith('https://')) return 'external';
  return 'local';
}

export function inferStorageKey(url: string): string | undefined {
  // Data URL 没有对象 key；http(s) 可能是 OSS/CDN 签名地址，
  // 真实 key 必须由服务端上传结果提供，不能把 URL 当 key。
  if (url.startsWith('data:')) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return undefined;
  return url;
}
