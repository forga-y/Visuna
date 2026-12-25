/**
 * Virtual Photo Studio Delivery & Photoshoot Order Types
 * Real photography studio closed-loop order fulfillment model
 */

export type OrderStatus = 'pending_processing' | 'refining' | 'shooting' | 'delivered';

export interface DeliveredShotPhoto {
  id: string;
  shot_name: string;
  camera_angle: string;
  lens: string;
  image_url: string;
  lighting_atmosphere: string;
  /** true = 占位示意（复用样册封面等），非按提示词生成的真实成片。
   *  ACT-02：模拟能力必须显式标注，禁止以完成态语言展示（REV-...-01 FAKE-05）。 */
  is_placeholder?: boolean;
}

export interface OpticalCertificate {
  certificate_id: string;
  camera: string;
  lens: string;
  lighting_system: string;
  film_stock: string;
  color_palette: string[];
}

export interface PhotoshootOrder {
  id: string;
  order_number: string;
  user_id: string;
  client_name: string;

  // Selected Photoshoot Series Template
  series_id: string;
  series_title: string;
  series_cover: string;
  series_category?: string;

  // Selected or Uploaded Character (Persona)
  character_id: string;
  character_name: string;
  character_type: 'preset_virtual' | 'custom_upload';
  raw_upload_url?: string; // 客户随工单上传的生活原始照
  refined_character_url?: string; // 工坊清洗精修后的中性灰底定妆照
  refinement_stage?: 'raw_submitted' | 'element_purified' | 'landmark_locked' | 'approved_ready';
  refinement_notes?: string;

  // Custom Shooting Preferences
  aspect_ratio: string;
  lighting_preference?: string;
  custom_variables?: Record<string, string>;
  client_notes?: string;

  // Production Status & Output
  status: OrderStatus;
  delivered_photos: DeliveredShotPhoto[];
  optical_specs: OpticalCertificate;
  studio_notes?: string;
  created_at: string;
  delivered_at?: string;
}

// Backward-compatible alias
export type PhotoshootDelivery = PhotoshootOrder;
