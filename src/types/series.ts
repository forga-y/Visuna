import { PublicationStatus } from './common';

export type LookbookShotScale = 'wide' | 'medium' | 'closeup' | 'candid';

export const LOOKBOOK_SHOT_SCALE_LABELS: Record<LookbookShotScale, string> = {
  wide: '全景造像',
  medium: '中景半身',
  closeup: '情绪特写',
  candid: '氛围抓拍',
};

export interface LookbookPlate {
  id: string;
  /** 图片素材引用；image_url 是解析后的展示缓存。 */
  image_asset_id?: string;
  image_url: string;
  title: string;
  shot_scale: LookbookShotScale;
  camera_spec: string;
  lighting_note: string;
  caption?: string;
  is_cover?: boolean;
  sort_order: number;
}

export interface ShotPlanItem {
  id: string;
  shot_number: number;
  name: string;
  camera_angle: string;
  lens_choice: string;
  framing: string;
  focus_keypoint: string;
  lighting_atmosphere: string;
}

export interface VisualSpecification {
  category: string;
  visual_style: string;
  mood: string;
  location: string;
  lighting_design: string;
  camera_setup: string;
  color_palette: string[];
  wardrobe_direction: string;
  makeup_hair?: string;
  texture_and_grain: string;
}

export interface ReplaceableVariable {
  key: string;
  label: string;
  default_value: string;
  options: string[];
  description: string;
}

export interface PhotoshootSeries {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  /** 封面素材引用；cover_image_url 是解析后的展示缓存。封面是样册字段，不是独立实体。 */
  cover_asset_id?: string;
  cover_image_url: string;
  /** 样册内页素材引用集合；sample_image_urls 是展示缓存。 */
  sample_asset_ids?: string[];
  sample_image_urls: string[];
  plates?: LookbookPlate[];
  /** 生成该样册的预研会话与解析快照，样册自身保留来源。 */
  source_session_id?: string;
  source_analysis_id?: string;
  visual_specification: VisualSpecification;
  shot_plan: ShotPlanItem[];
  character_compatibility: string[];
  replaceable_variables: ReplaceableVariable[];
  consistency_rules: string[];
  publication_status: PublicationStatus;
  created_at: string;
  updated_at: string;
  author_name: string;
}

/**
 * Normalizes a PhotoshootSeries into an ordered list of LookbookPlate items,
 * gracefully upgrading legacy series that only stored cover_image_url / sample_image_urls.
 */
export function resolveSeriesPlates(series: PhotoshootSeries): LookbookPlate[] {
  if (Array.isArray(series.plates) && series.plates.length > 0) {
    return [...series.plates].sort((a, b) => a.sort_order - b.sort_order);
  }

  const urls = Array.from(
    new Set([series.cover_image_url, ...(series.sample_image_urls || [])].filter(Boolean))
  );

  const fallbackScales: LookbookShotScale[] = ['wide', 'medium', 'closeup', 'candid'];

  return urls.map((url, idx) => {
    const matchedShot = series.shot_plan?.[idx];
    return {
      id: `${series.id}_plate_${idx + 1}`,
      image_url: url,
      title:
        idx === 0
          ? `${series.title.split('·')[0].trim()} · 封面主视觉`
          : matchedShot?.name || `套系正片 #${String(idx + 1).padStart(2, '0')}`,
      shot_scale: fallbackScales[idx % fallbackScales.length],
      camera_spec: matchedShot
        ? `${matchedShot.lens_choice} · ${matchedShot.camera_angle}`
        : series.visual_specification?.camera_setup || '50mm f/1.4 标准视角',
      lighting_note:
        matchedShot?.lighting_atmosphere ||
        series.visual_specification?.lighting_design ||
        '影棚定向柔光',
      caption: matchedShot?.focus_keypoint || series.description,
      is_cover: url === series.cover_image_url || idx === 0,
      sort_order: idx + 1,
    };
  });
}

export interface PhotoshootTemplate {
  id: string;
  title: string;
  category: string;
  base_rules: string;
  variables: ReplaceableVariable[];
  constraints: string[];
  created_at: string;
}

export interface PhotoshootExplorationSession {
  id: string;
  topic: string;
  category: string;
  initial_ideas: string;
  alternative_directions: {
    id: string;
    title: string;
    style: string;
    lighting: string;
    pros: string;
  }[];
  selected_direction_id?: string;
  handoff_notes?: string;
  created_at: string;
}
