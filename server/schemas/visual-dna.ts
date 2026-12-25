import { Type } from '@google/genai';

// ============================================================================
// Structured Schemas for Gemini（三层九维 Visual DNA / 三机位 / 试拍审校）
// ============================================================================
export const VISUAL_DNA_EXTRACT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    suggested_title: { type: Type.STRING, description: '简练专业的四字·副标摄影课题名称' },
    suggested_subtitle: { type: Type.STRING, description: '英文Editorial副标题' },
    visual_dna: {
      type: Type.OBJECT,
      properties: {
        narrative_hierarchy: {
          type: Type.OBJECT,
          properties: {
            theme_narrative: {
              type: Type.STRING,
              description: '具体正在发生的物理瞬间与戏剧停顿，禁止使用高级感/电影感/氛围感等空泛形容词',
            },
            primary_anchor: {
              type: Type.STRING,
              description: '第一视觉锚点：视线最先落定的高光切面、眼神或关键动作支点',
            },
            secondary_guide: {
              type: Type.STRING,
              description: '第二视觉引导：服装廓形折线、环境几何延伸线或反射带',
            },
            ambient_restraint: {
              type: Type.STRING,
              description: '第三环境衬底：退后弱化的空间背景交代',
            },
          },
          required: ['theme_narrative', 'primary_anchor', 'secondary_guide', 'ambient_restraint'],
        },
        staging_subtraction: {
          type: Type.OBJECT,
          properties: {
            scene_layers: {
              type: Type.STRING,
              description: '前/中/后景三层物理空间介质交代',
            },
            subject_action: {
              type: Type.STRING,
              description: '躯干朝向角度、重心落脚、手部具体支点动作与视线方向',
            },
            background_control: {
              type: Type.STRING,
              description: '背景减法控制：景深虚化程度、几何分割比、负空间留白占比与需剔除的干扰物',
            },
          },
          required: ['scene_layers', 'subject_action', 'background_control'],
        },
        optics_light_color: {
          type: Type.OBJECT,
          properties: {
            camera_framing: {
              type: Type.STRING,
              description: '相机离地高度、俯仰角度与景别切分',
            },
            lens_perspective: {
              type: Type.STRING,
              description: '等效焦段透视特征、光圈景深与快门动静凝结速度',
            },
            lighting_direction: {
              type: Type.STRING,
              description: '主光时钟方向与软硬性质、辅光/轮廓光位置及具体明暗光比（如3.5:1）',
            },
            color_relationship: {
              type: Type.OBJECT,
              properties: {
                dominant_hex: { type: Type.STRING, description: '60%主导色Hex如#121820' },
                secondary_hex: { type: Type.STRING, description: '30%辅助色Hex' },
                accent_hex: { type: Type.STRING, description: '10%点缀跳色Hex' },
                skin_anchor_hex: { type: Type.STRING, description: '人物肤色明度锚点Hex' },
                color_contrast_rule: { type: Type.STRING, description: '冷暖色温对比与明度压制规则' },
                surface_micro_texture: { type: Type.STRING, description: '服装经纬材质与真实皮肤微肌理' },
              },
              required: [
                'dominant_hex',
                'secondary_hex',
                'accent_hex',
                'skin_anchor_hex',
                'color_contrast_rule',
                'surface_micro_texture',
              ],
            },
          },
          required: ['camera_framing', 'lens_perspective', 'lighting_direction', 'color_relationship'],
        },
        identity_stripping_note: {
          type: Type.STRING,
          description: '说明已从原图中剥离了哪些不可复用的个体五官、发型或网红摆拍动作，保留了哪些可迁移廓形',
        },
      },
      required: ['narrative_hierarchy', 'staging_subtraction', 'optics_light_color', 'identity_stripping_note'],
    },
    slot_guardrails: {
      type: Type.STRING,
      description: '物理光学真实感护栏：光源衰减一致性、天然皮肤毛孔与织物经纬约束',
    },
    negative_prompt: {
      type: Type.STRING,
      description: '英文负向抑制词，抑制原图人物脸型残留、塑料磨皮、杂乱路标与假平光',
    },
    derived_shots: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          shot_type: { type: Type.STRING, description: '必须是 full, half, macro 之一' },
          shot_code: { type: Type.STRING },
          title: { type: Type.STRING },
          framing_and_angle: { type: Type.STRING },
          lens_and_aperture: { type: Type.STRING },
          subject_pose_direction: { type: Type.STRING },
          background_control_note: { type: Type.STRING },
          compiled_prompt_zh: { type: Type.STRING },
          compiled_prompt_en: { type: Type.STRING },
        },
        required: [
          'shot_type',
          'shot_code',
          'title',
          'framing_and_angle',
          'lens_and_aperture',
          'subject_pose_direction',
          'background_control_note',
          'compiled_prompt_zh',
          'compiled_prompt_en',
        ],
      },
    },
  },
  required: [
    'suggested_title',
    'suggested_subtitle',
    'visual_dna',
    'slot_guardrails',
    'negative_prompt',
    'derived_shots',
  ],
};

export const TRIAL_VERIFY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    hierarchy_check_passed: { type: Type.BOOLEAN },
    optical_review_note: {
      type: Type.STRING,
      description: '从主次锚点、光比方向、背景减法与模特骨相适配度四个角度出具简明专业的审片结论',
    },
    refined_camera_summary: {
      type: Type.STRING,
      description: '精简相机曝光参数摘要，如 85mm f/1.4 · 1/160s · 光比 3.5:1',
    },
  },
  required: ['hierarchy_check_passed', 'optical_review_note', 'refined_camera_summary'],
};
