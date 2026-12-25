import {
  PhotographyCategoryGroup,
  PhotographyCategoryItem,
} from '../types/category';

/**
 * 全网商业摄影工坊与主流专业写真馆标准分类目录（4 大板块 · 15 个核心品类）
 * 兼顾时尚杂志大片、大众消费级写真馆热门流派（新中式/韩系/胶片/轻婚纱）与 B 端品牌商业拍摄。
 */
export const PHOTOGRAPHY_CATEGORY_GROUPS: PhotographyCategoryGroup[] = [
  {
    groupKey: 'editorial_art',
    groupLabel: '时尚与艺术大片',
    groupSubtitle: '杂志封面、先锋视觉与暗调雕塑肖像',
    items: [
      {
        value: '概念时尚',
        labelEn: 'Avant-Garde Editorial',
        groupKey: 'editorial_art',
        typicalOpticalHint: '戏剧性冷暖色温对撞、非对称构图与先锋服饰叙事',
      },
      {
        value: '高定时装',
        labelEn: 'Haute Couture & Architecture',
        groupKey: 'editorial_art',
        typicalOpticalHint: '礼服重工廓形、现代主义建筑几何切光与中画幅高解析质感',
        aliases: ['高定建筑'],
      },
      {
        value: '古典肖像',
        labelEn: 'Classical & Silver Gelatin',
        groupKey: 'editorial_art',
        typicalOpticalHint: '伦勃朗 4:1 单灯明暗交界、暗房黑白银盐颗粒与静穆骨相雕刻',
        aliases: ['古典黑白肖像', '古典艺术'],
      },
      {
        value: '极简主义艺术',
        labelEn: 'Minimalist Fine Art',
        groupKey: 'editorial_art',
        typicalOpticalHint: '60% 以上纯净负空间留白、几何阴影切割与克制肢体张力',
      },
    ],
  },
  {
    groupKey: 'studio_portrait',
    groupLabel: '主流写真馆美学',
    groupSubtitle: '大众高复购热门写真风格与东方审美',
    items: [
      {
        value: '新中式国风',
        labelEn: 'Neo-Chinese & Oriental',
        groupKey: 'studio_portrait',
        typicalOpticalHint: '宋制汉服与改良旗袍、竹影屏风散射光与清雅低饱和水墨影调',
      },
      {
        value: '韩系清透写真',
        labelEn: 'Korean Airy Portrait',
        groupKey: 'studio_portrait',
        typicalOpticalHint: '高调均匀漫射柔光、氧气感伪素颜原生肤质与温柔眼神交互',
      },
      {
        value: '复古胶片港风',
        labelEn: 'Vintage Film & 90s Retro',
        groupKey: 'studio_portrait',
        typicalOpticalHint: '135/120 负片色偏颗粒、90 年代港星浓郁暗调或千禧机顶直闪',
      },
      {
        value: '法式油画复古',
        labelEn: 'French Chic & Oil Painting',
        groupKey: 'studio_portrait',
        typicalOpticalHint: 'Gobo 窗影斑驳投射、丝绒暖棕油画色调与松弛慵懒姿态',
      },
      {
        value: '季节与节日限定',
        labelEn: 'Seasonal & Festive Edition',
        groupKey: 'studio_portrait',
        typicalOpticalHint: '新年红韵、冬日初雪、毕业纪念等强仪式感节点主题套系',
      },
    ],
  },
  {
    groupKey: 'documentary_bridal',
    groupLabel: '纪实外景与婚旅',
    groupSubtitle: '真实街头松弛感、自然旷野与亲密关系记录',
    items: [
      {
        value: '纪实街拍',
        labelEn: 'Street & Candid Lifestyle',
        groupKey: 'documentary_bridal',
        typicalOpticalHint: '35mm 人文视角、慢门动态抓拍、城市街巷烟火与生活松弛感',
      },
      {
        value: '自然旷野旅拍',
        labelEn: 'Wilderness & Golden Hour',
        groupKey: 'documentary_bridal',
        typicalOpticalHint: '荒漠沙脊、山海海岸线、日落黄金时刻逆光发丝与长风流体感',
      },
      {
        value: '轻婚纱与伴侣',
        labelEn: 'Light Bridal & Couple',
        groupKey: 'documentary_bridal',
        typicalOpticalHint: '去繁就简现代轻婚纱、头纱透光逆影与纪念日亲密互动纪实',
      },
    ],
  },
  {
    groupKey: 'commercial_brand',
    groupLabel: '商业品牌与职场',
    groupSubtitle: '电商成衣画册、职场精英形象与高奢静物人像',
    items: [
      {
        value: '电商Lookbook',
        labelEn: 'E-Commerce Lookbook',
        groupKey: 'commercial_brand',
        typicalOpticalHint: '5500K 零色差标准柔光箱、中性灰白无影底与成衣剪裁多机位呈现',
        aliases: ['商业Lookbook'],
      },
      {
        value: '商务形象照',
        labelEn: 'Executive & Personal IP',
        groupKey: 'commercial_brand',
        typicalOpticalHint: '85mm 严谨蝴蝶光/伦勃朗光、干练西装廓形与高信任度职场眼神光',
      },
      {
        value: '美妆珠宝特写',
        labelEn: 'Beauty & Luxury Macro',
        groupKey: 'commercial_brand',
        typicalOpticalHint: '90-100mm 微距镜头、高反光金属宝石控光与零塑料感毛孔唇纹细节',
      },
    ],
  },
];

/** 扁平化全量摄影分类列表 */
export const PHOTOGRAPHY_CATEGORIES: PhotographyCategoryItem[] =
  PHOTOGRAPHY_CATEGORY_GROUPS.flatMap((g) => g.items);

/** 纯字符串分类名数组（便于快速校验与遍历） */
export const PHOTOGRAPHY_CATEGORY_VALUES: string[] = PHOTOGRAPHY_CATEGORIES.map(
  (c) => c.value
);

/** 根据分类名或历史别名查找分类元数据 */
export function findPhotographyCategoryMeta(
  categoryValue?: string
): PhotographyCategoryItem | undefined {
  if (!categoryValue) return undefined;
  const trimmed = categoryValue.trim();
  return PHOTOGRAPHY_CATEGORIES.find(
    (item) => item.value === trimmed || item.aliases?.includes(trimmed)
  );
}

/**
 * 判断某个当前选中值是否已存在于标准分组中；
 * 若为历史遗留的自定义分类字符串，返回 true 以便下拉框补充兼容选项不丢值。
 */
export function isCustomLegacyCategory(categoryValue?: string): boolean {
  if (!categoryValue || !categoryValue.trim()) return false;
  return !PHOTOGRAPHY_CATEGORY_VALUES.includes(categoryValue.trim());
}
