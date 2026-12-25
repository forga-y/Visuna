import { TargetImageModel, VisibilityState } from './common';

export interface PromptVersion {
  id: string;
  version_number: number;
  prompt_text: string;
  negative_prompt?: string;
  target_model: TargetImageModel;
  input_snapshot: {
    character_name?: string;
    series_title?: string;
    user_brief?: string;
    custom_variables?: Record<string, string>;
  };
  changelog: string;
  created_at: string;
}

export interface PromptAsset {
  id: string;
  owner_id: string;
  owner_name: string;
  title: string;
  body: string;
  negative_prompt?: string;
  target_model: TargetImageModel;
  tags: string[];
  visibility: VisibilityState;
  current_version_id: string;
  versions: PromptVersion[];
  character_id?: string;
  character_name?: string;
  photoshoot_series_id?: string;
  photoshoot_series_title?: string;
  is_favorite?: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreativeSession {
  id: string;
  user_id: string;
  title: string;
  character_id?: string;
  character_name?: string;
  photoshoot_series_id?: string;
  photoshoot_series_title?: string;
  target_model: TargetImageModel;
  user_notes: string;
  generated_prompt: string;
  created_at: string;
  saved_as_prompt_id?: string;
}
