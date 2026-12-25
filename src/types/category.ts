/**
 * Photography Category Taxonomy Types
 * 覆盖商业时尚摄影工坊与主流专业人像写真馆的完整四维分类体系
 */

export type PhotographyCategoryGroupKey =
  | 'editorial_art'
  | 'studio_portrait'
  | 'documentary_bridal'
  | 'commercial_brand';

export interface PhotographyCategoryItem {
  /** 标准分类名称（直接作为业务存储值，兼容历史数据） */
  value: string;
  /** 英文专业对照名 */
  labelEn: string;
  /** 所属一级大类标识 */
  groupKey: PhotographyCategoryGroupKey;
  /** 典型光影、焦段与适用场景简述 */
  typicalOpticalHint: string;
  /** 历史别名兼容映射（用于检索或归并匹配） */
  aliases?: string[];
}

export interface PhotographyCategoryGroup {
  groupKey: PhotographyCategoryGroupKey;
  groupLabel: string;
  groupSubtitle: string;
  items: PhotographyCategoryItem[];
}
