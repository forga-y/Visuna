// ============================================================================
// Anti-Slop Buzzword Sanitizer（反空泛护栏：服务端统一清洗）
// ============================================================================
const SERVER_BANNED_BUZZWORDS = [
  '高级感',
  '电影感',
  '氛围感',
  '大片感',
  '绝美',
  '神仙光影',
  '质感拉满',
  '超清大片',
  'cinematic atmosphere',
  'cinematic vibes',
  'luxury feel',
  'breathtaking',
  'masterpiece',
  'best quality',
  '8k resolution',
  'ultra hd',
  'hyper-detailed',
  'poetic and minimalist',
];

export function sanitizeObjectBuzzwords<T>(input: T): { sanitized: T; purged: string[] } {
  const found = new Set<string>();

  function cleanStr(str: string): string {
    let res = str;
    for (const word of SERVER_BANNED_BUZZWORDS) {
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`[,，、\\s]*${escaped}[,，、\\s]*`, 'gi');
      if (regex.test(res)) {
        found.add(word);
        res = res.replace(regex, (m) => (m.includes(',') || m.includes('，') ? ', ' : ' '));
      }
    }
    return res
      .replace(/\s+,/g, ',')
      .replace(/,\s*,+/g, ', ')
      .replace(/^,\s*|\s*,\s*$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function walk(val: any): any {
    if (typeof val === 'string') return cleanStr(val);
    if (Array.isArray(val)) return val.map(walk);
    if (val && typeof val === 'object') {
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(val)) {
        out[k] = walk(v);
      }
      return out;
    }
    return val;
  }

  const sanitized = walk(input);
  return { sanitized, purged: Array.from(found) };
}
