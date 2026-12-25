export type PromptTemplateKey =
  | 'rd-visual-dna-extractor'
  | 'rd-multi-shot-deriver'
  | 'rd-trial-optical-verifier'
  | 'character-designer'
  | 'character-normalizer'
  | 'photoshoot-explorer'
  | 'photoshoot-series-designer'
  | 'visual-reference-analyzer'
  | 'photography-prompt-generator'
  | (string & {});

export type PromptTemplateScope =
  | 'rd_pipeline'
  | 'order_character'
  | 'studio_synthesis';

export type PromptTemplateModality = 'vision_and_text' | 'structured_text';

export interface PromptTemplateSampleCase {
  title: string;
  input: string;
  expected_output_hint: string;
  sample_image_url?: string;
  sample_image_label?: string;
}

/**
 * 结构化提示词模板 (Structured Prompt Template)
 * 一体化定义：系统角色与规则指令 + 输入/输出 JSON 契约 + 默认逻辑模型与采样参数
 */
export interface PromptTemplate {
  id: string;
  template_key: PromptTemplateKey;
  name: string;
  name_zh: string;
  description: string;
  module_scope?: PromptTemplateScope;
  input_modality?: PromptTemplateModality;
  api_endpoint?: string;
  invocation_point?: string;
  system_instructions: string;
  input_schema: string;
  output_schema: string;
  model_config: {
    model: string;
    temperature: number;
    topP: number;
  };
  version: string;
  status: 'active' | 'draft' | 'deprecated';
  test_cases: PromptTemplateSampleCase[];
  updated_at: string;
}
