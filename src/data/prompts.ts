import { PromptAsset } from '../types';

export const INITIAL_PROMPT_ASSETS: PromptAsset[] = [
  {
    id: 'prmt_01',
    owner_id: 'usr_admin',
    owner_name: 'Visuna 官方策展组',
    title: '林晓 · 赛博东方雨夜高定全身大片',
    body: 'Cinematic haute couture fashion editorial photograph, East Asian female model Lin Xiao, striking sculpted cheekbones with delicate monolid phoenix eyes, wet textured bob hair, wearing futuristic high-slit black silk cheongsam with structured trench coat, walking through misty rainy old Shanghai alley at night, vibrant magenta and cyan neon sign reflections on wet asphalt pavement, Leica Summilux 50mm f/1.4, cinematic low-angle 3/4 shot, natural skin pores, 8k resolution, Leica color grading --ar 3:4 --style raw --v 6.1',
    negative_prompt: 'cartoon, 3d render, plastic skin, oversaturated, deformed hands, extra fingers, text, watermark, blurry',
    target_model: 'Midjourney v6.1',
    tags: ['赛博东方', '林晓', '高定旗袍', '雨夜街景', 'Leica镜头'],
    visibility: 'published',
    current_version_id: 'pv_01_v2',
    character_id: 'char_lin_xiao',
    character_name: '林晓 (Lin Xiao)',
    photoshoot_series_id: 'series_cyber_oriental',
    photoshoot_series_title: '弄堂残响 · 赛博东方高定巡礼',
    is_favorite: true,
    created_at: '2026-03-15 11:20',
    updated_at: '2026-03-16 10:15',
    versions: [
      {
        id: 'pv_01_v1',
        version_number: 1,
        prompt_text: 'Cyberpunk chinese woman in cheongsam in wet shanghai street with neon lights, 8k --v 6.1',
        target_model: 'Midjourney v6.1',
        input_snapshot: {
          character_name: '林晓',
          series_title: '弄堂残响',
          user_brief: '初始草稿生成'
        },
        changelog: '初始提示词草稿创建',
        created_at: '2026-03-15 10:00'
      },
      {
        id: 'pv_01_v2',
        version_number: 2,
        prompt_text: 'Cinematic haute couture fashion editorial photograph, East Asian female model Lin Xiao, striking sculpted cheekbones with delicate monolid phoenix eyes, wet textured bob hair, wearing futuristic high-slit black silk cheongsam with structured trench coat, walking through misty rainy old Shanghai alley at night, vibrant magenta and cyan neon sign reflections on wet asphalt pavement, Leica Summilux 50mm f/1.4, cinematic low-angle 3/4 shot, natural skin pores, 8k resolution, Leica color grading --ar 3:4 --style raw --v 6.1',
        negative_prompt: 'cartoon, 3d render, plastic skin, oversaturated, deformed hands, extra fingers, text, watermark, blurry',
        target_model: 'Midjourney v6.1',
        input_snapshot: {
          character_name: '林晓',
          series_title: '弄堂残响',
          user_brief: '强化林晓特征锚点词（内双凤眼/及颌短发）与徕卡光学参数',
          custom_variables: {
            weather_intensity: '细雨微雾与湿滑反光石面'
          }
        },
        changelog: '注入机位参数与骨相面部锚点，增强物理光学校准与色彩分级',
        created_at: '2026-03-15 11:20'
      }
    ]
  },
  {
    id: 'prmt_02',
    owner_id: 'usr_admin',
    owner_name: 'Visuna 官方策展组',
    title: '沙丘流光 · 黄金落日极简亚麻雕塑感人像',
    body: 'Vogue editorial fashion photography, sculpted model in voluminous flowing sand-beige raw linen drapery standing on sharp ridge of towering desert sand dunes, warm golden hour sun casting razor-sharp architectural shadows, wind sweeping the fabric across the sky, Hasselblad H6D-100c medium format, 100mm lens, f/4, crisp desert sand micro-textures, photorealistic natural lighting --ar 3:4 --style raw --v 6.1',
    negative_prompt: 'unrealistic, blurred sand, plastic face, heavy makeup, artificial buildings',
    target_model: 'Midjourney v6.1',
    tags: ['沙丘', '极简主义', '流体风尚', 'Golden Hour', '中画幅'],
    visibility: 'published',
    current_version_id: 'pv_02_v1',
    photoshoot_series_id: 'series_desert_solitude',
    photoshoot_series_title: '沙丘流光 · 极简荒漠高级时装诗篇',
    is_favorite: true,
    created_at: '2026-03-15 14:30',
    updated_at: '2026-03-15 14:30',
    versions: [
      {
        id: 'pv_02_v1',
        version_number: 1,
        prompt_text: 'Vogue editorial fashion photography, sculpted model in voluminous flowing sand-beige raw linen drapery standing on sharp ridge of towering desert sand dunes, warm golden hour sun casting razor-sharp architectural shadows, wind sweeping the fabric across the sky, Hasselblad H6D-100c medium format, 100mm lens, f/4, crisp desert sand micro-textures, photorealistic natural lighting --ar 3:4 --style raw --v 6.1',
        negative_prompt: 'unrealistic, blurred sand, plastic face, heavy makeup, artificial buildings',
        target_model: 'Midjourney v6.1',
        input_snapshot: {
          series_title: '沙丘流光',
          user_brief: '纯影集系列生成（无固定角色绑定）'
        },
        changelog: '首次发布版',
        created_at: '2026-03-15 14:30'
      }
    ]
  },
  {
    id: 'prmt_03',
    owner_id: 'usr_creator_01',
    owner_name: '陈见微 (Jianwei)',
    title: '陈越 · 意式先锋建筑光影西装肖像',
    body: 'High-end menswear editorial portrait, East Asian male model Alex Chen, sharp masculine jawline, textured styled dark hair, dressed in custom beige unconstructed linen blazer over ivory knitted shirt, natural diffused northern window lighting across concrete gallery wall, Canon RF 50mm f/1.2 L, rich chiaroscuro contrast, subtle film grain, 8k commercial print quality --ar 4:5 --v 6.1',
    target_model: 'Midjourney v6.1',
    tags: ['陈越', '意式西装', '建筑光影', '男士风尚'],
    visibility: 'private',
    current_version_id: 'pv_03_v1',
    character_id: 'char_alex_chen',
    character_name: '陈越 (Alex Chen)',
    is_favorite: false,
    created_at: '2026-03-16 09:20',
    updated_at: '2026-03-16 09:20',
    versions: [
      {
        id: 'pv_03_v1',
        version_number: 1,
        prompt_text: 'High-end menswear editorial portrait, East Asian male model Alex Chen, sharp masculine jawline, textured styled dark hair, dressed in custom beige unconstructed linen blazer over ivory knitted shirt, natural diffused northern window lighting across concrete gallery wall, Canon RF 50mm f/1.2 L, rich chiaroscuro contrast, subtle film grain, 8k commercial print quality --ar 4:5 --v 6.1',
        target_model: 'Midjourney v6.1',
        input_snapshot: {
          character_name: '陈越',
          user_brief: '独立角色工作流生成（未搭配特定影集）'
        },
        changelog: '初始创建',
        created_at: '2026-03-16 09:20'
      }
    ]
  }
];
