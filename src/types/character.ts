import { VisibilityState, ReviewStatus, PublicationStatus } from './common';

export interface CharacterProfile {
  archetype: string;
  faceShape: string;
  hairStyle: string;
  skinTone: string;
  heightBuild?: string;
  signatureGaze: string;
  stylingPalette: string[];
  compatibilityTags: string[];
  observedTraits?: string[];
  uncertainInferences?: string[];
}

export type RefinementStage = 
  | 'raw_submitted'        // 刚上传，原图待清洗
  | 'element_purified'     // 已移除背景杂物、重构影棚中性底
  | 'landmark_locked'      // 骨相与五官特征已锁定
  | 'approved_ready';      // 审核定妆完成，可直接用于拍摄

export interface Character {
  id: string;
  owner_id: string | null; // null for platform official characters
  owner_name?: string;
  name: string;
  description: string;
  character_profile: CharacterProfile;
  cover_image_url: string;
  raw_upload_url?: string; // 用户上传原始图（含杂乱背景/杂物）
  purified_image_url?: string; // 专业化精修规范后图像
  refinement_stage?: RefinementStage;
  refinement_notes?: string; // 精修说明（如: 消除耳机杂物、影棚中性灰底构建、骨相校准）
  is_commercial_licensed?: boolean; // 电商商用授权模特
  commercial_scenarios?: string[]; // 适用电商/商用场景（如: 电商女装、高级成衣、珠宝首饰、商务男装）
  visibility: VisibilityState;
  review_status: ReviewStatus;
  publication_status: PublicationStatus;
  is_platform: boolean;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface CharacterProductionSession {
  id: string;
  session_name: string;
  prompt_input: string;
  reference_notes: string;
  generated_drafts: CharacterProfile[];
  selected_draft_index?: number;
  status: 'drafting' | 'completed';
  created_at: string;
}
