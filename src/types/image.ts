import { VisibilityState, RelationshipType } from './common';

/** 站点素材类型；当前以图片为主，为视频/音频/文档预留同一套引用模型。 */
export type AssetKind = 'image' | 'video' | 'audio' | 'document';

/** 素材存储来源；storage_url 是解析后的展示地址，storage_key 才是可再解析的对象引用。 */
export type AssetStorageProvider = 'oss' | 'local' | 'external';

/**
 * 兼容既有命名的站点素材记录。当前图片字段完整；视频/音频/文档
 * 先复用 asset_type + storage 引用，等类型专属元数据（时长/编码/页数）
 * 出现后再拆成 MediaAsset 判别联合，不提前复制一套资产表。
 */
export interface ImageAsset {
  id: string;
  owner_id: string;
  owner_name: string;
  /** 当前素材类型；旧数据缺省按 image 处理。 */
  asset_type?: AssetKind;
  /** 当前实际使用 local；oss/external 为后续扩展，不在本轮接线。 */
  storage_provider?: AssetStorageProvider;
  /** 本地路径；后续接 OSS 时存 object key，外链可为空。 */
  storage_key?: string;
  /** 解析后的展示地址（OSS 签名 URL / CDN / 本地路径），不是唯一真相。 */
  storage_url: string;
  title: string;
  width: number;
  height: number;
  mime_type: string;
  source_type:
    | 'curated'
    | 'user_upload'
    | 'reference_analyzed'
    | 'rd_reference'
    | 'trial_output'
    | 'series_plate';
  tags: string[];
  visibility: VisibilityState;
  created_at: string;
  reverse_analysis?: {
    colorGrading: string;
    lightingType: string;
    cameraSetup: string;
    materials: string;
    transferableRule: string;
  };
}

export interface AssetRelationship {
  id: string;
  from_type: 'character' | 'photoshoot_series' | 'prompt' | 'image';
  from_id: string;
  to_type: 'character' | 'photoshoot_series' | 'prompt' | 'image';
  to_id: string;
  relationship_type: RelationshipType;
  description?: string;
  created_at: string;
}
