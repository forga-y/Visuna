import fs from 'fs';
import path from 'path';
import { PROJECT_ROOT } from '../paths';

// ============================================================================
// Multimodal Image Resolver & 站内图片路径安全白名单
// ============================================================================

const ALLOWED_IMAGE_EXT_RE = /\.(png|jpe?g|webp|avif)$/i;
const ALLOWED_ASSET_PREFIXES = ['/assets/', '/src/assets/'];

/**
 * 严格校验站内静态图片相对路径：
 * - 必须以 /assets/ 或 /src/assets/ 开头；
 * - 必须为允许的图片扩展名（拒绝 .env / .ts / .json 等非图片文件）；
 * - 拒绝 //、..、反斜杠以及 URL 编码后的 %2e%2e 穿越。
 */
export function isSafeStudioImagePath(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('//')) return undefined;

  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return undefined;
  }
  const cleanPath = decoded.split('?')[0].split('#')[0];
  if (cleanPath.includes('..') || cleanPath.includes('\\')) return undefined;

  const normalized = path.posix.normalize(cleanPath);
  if (!ALLOWED_ASSET_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    return undefined;
  }
  if (!ALLOWED_IMAGE_EXT_RE.test(normalized)) {
    return undefined;
  }
  return trimmed.split('?')[0].split('#')[0];
}

export function resolveInlineImagePart(imageUrl?: string): {
  inlinePart: { inlineData: { mimeType: string; data: string } } | null;
  mimeType: string;
  byteSize: number;
} {
  if (!imageUrl) {
    return { inlinePart: null, mimeType: 'none', byteSize: 0 };
  }

  // Case 1: Data URL（本地上传或剪贴板粘贴）
  const dataMatch = imageUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (dataMatch) {
    const mimeType = dataMatch[1];
    const base64Data = dataMatch[2];
    const byteSize = Math.floor((base64Data.length * 3) / 4);
    return {
      inlinePart: { inlineData: { mimeType, data: base64Data } },
      mimeType,
      byteSize,
    };
  }

  // Case 2: 站内静态图片路径（必须先过白名单，再用 realpathSync 防止符号链接越界）
  const safePath = isSafeStudioImagePath(imageUrl);
  if (safePath) {
    const candidates = [
      path.join(PROJECT_ROOT, safePath),
      path.join(PROJECT_ROOT, 'public', safePath),
    ];
    const normalizedRoot = fs.realpathSync(path.resolve(PROJECT_ROOT));
    for (const candidate of candidates) {
      if (!fs.existsSync(candidate)) continue;
      let realFile: string;
      try {
        realFile = fs.realpathSync(candidate);
      } catch {
        continue;
      }
      if (!realFile.startsWith(normalizedRoot + path.sep)) {
        continue; // 符号链接逃逸出项目根，拒绝
      }
      if (!fs.statSync(realFile).isFile()) continue;

      const buf = fs.readFileSync(realFile);
      const ext = path.extname(realFile).toLowerCase();
      const mimeType =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
          ? 'image/webp'
          : ext === '.avif'
          ? 'image/avif'
          : ext === '.jpg' || ext === '.jpeg'
          ? 'image/jpeg'
          : 'application/octet-stream';
      if (mimeType === 'application/octet-stream') continue;

      return {
        inlinePart: {
          inlineData: {
            mimeType,
            data: buf.toString('base64'),
          },
        },
        mimeType,
        byteSize: buf.length,
      };
    }
  }

  return { inlinePart: null, mimeType: 'external/url', byteSize: 0 };
}
