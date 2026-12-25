import { VISUAL_DNA_EXTRACT_SCHEMA } from '../schemas/visual-dna';
import { sanitizeObjectBuzzwords } from '../lib/sanitize';
import { resolveInlineImagePart } from '../lib/image-resolver';

export function buildStructuredExtractFallback(params: {
  title?: string;
  category?: string;
  directorNote?: string;
  standInModelName: string;
  standInModelProfile: string;
  referenceImageUrl?: string;
}) {
  const { title, directorNote, standInModelName, standInModelProfile, referenceImageUrl } = params;
  const isDesert = referenceImageUrl?.includes('desert') || title?.includes('沙');
  const isTokyo = referenceImageUrl?.includes('tokyo') || title?.includes('雨幕') || title?.includes('慢门');

  const visual_dna = isDesert
    ? {
        narrative_hierarchy: {
          theme_narrative:
            '日落前15分钟低角度阳光横切沙丘脊线，人物逆风驻立于明暗交界刀锋线上，长幅生胚亚麻披肩被侧风掀起形成横向流体弧线。',
          primary_anchor: '人物左侧颧骨受低阳硬光切出的清晰明暗交界线与迎风凝视镜头的高光瞳孔',
          secondary_guide: '沙丘S型脊线与向右上方扬起的亚麻织物外轮廓构成双对角线交叉引导',
          ambient_restraint: '远景连绵沙坡压低对比度融入暖褐暮霭，无任何人工建筑或植被干扰',
        },
        staging_subtraction: {
          scene_layers: '前景：贴近镜头下沿被风吹起的细微流沙颗粒；中景：沙脊最高点明暗分界处立身主体；远景：大比例低饱和度背光沙坡',
          subject_action: '双足前后微错踏于沙脊，躯干向迎风侧微倾8°，左手高举轻捏披肩一角控制织物受风张力，下颌微扬平视镜头',
          background_control: '严格保持画面上方与左侧共65%纯净沙色与暮色负空间，剔除脚印杂痕与多余道具，利用自然背光阴影面吞没杂波',
        },
        optics_light_color: {
          camera_framing: '相机离地1.0m微仰10° · 全景至七分身切分，压低地平线至画面下三分之一',
          lens_perspective: '中画幅等效100mm f/2.8长焦压缩空间纵深，将远景沙脊拉近成几何色块，快门1/1000s凝固风中亚麻纤维折痕',
          lighting_direction: '主光：左前方9点钟方向仰角8°日落直射硬光；辅光：右侧沙坡漫反射暖金回补光；明暗反差光比5:1',
          color_relationship: {
            dominant_hex: '#C69762',
            secondary_hex: '#4A3523',
            accent_hex: '#F2E3D0',
            skin_anchor_hex: '#D7AE8A',
            color_contrast_rule: '60%暖金沙土主色搭配30%深赭石背光阴影块，10%生胚米白披肩提亮视觉中心，冷蓝暗部色温偏移抑制燥热感',
            surface_micro_texture: '粗纺生胚亚麻透光经纬纱线、被风扬起的石英沙粒反光、保留真实日晒小麦肌毛孔纹理',
          },
        },
        identity_stripping_note:
          '已剥离参考原图模特的欧美深眼窝骨相与凌乱长发，仅保留「单色垂坠亚麻披肩+逆风控布肢体支点」，交由工坊签约模特接管。',
      }
    : isTokyo
    ? {
        narrative_hierarchy: {
          theme_narrative:
            '夜雨十字路口绿灯亮起瞬间，行人与车流横向拖出流动光带，主体撑透明长柄伞逆流微顿回首，形成动静速度差对峙。',
          primary_anchor: '透明伞檐下方被街边橱窗柔光照亮的清晰双眼合焦点与伞面晶莹雨滴',
          secondary_guide: '横向1/30s慢门拉丝的暖红车尾灯轨迹线将视线水平汇聚至主体肩颈区域',
          ambient_restraint: '周围匆忙路人通过慢门动态模糊退化为深灰剪影色块，绝不出现第二张清晰人脸',
        },
        staging_subtraction: {
          scene_layers: '前景：占画面左缘15%的失焦透明伞骨与滑落水痕；中景：斑马线中段清晰凝结的撑伞主体；远景：横向流动拉丝的街道车灯与湿润路面反光',
          subject_action: '向右侧迈步途中上半身向左回转40°，右手握伞柄稳靠右肩上方，左手插于重磅羊毛大衣口袋稳定重心，目光直视镜头',
          background_control: '利用1/30s慢门动态模糊完成天然背景减法，抹除街招文字与路人五官干扰，保留50%深绿灰暗部呼吸空间',
        },
        optics_light_color: {
          camera_framing: '相机离地1.45m眼平高度跟拍 · 膝上七分身纪实景别',
          lens_perspective: '全画幅35mm f/2.0人文定焦视角，保留适度街道临场透视感，快门1/30s轻微追随摇拍实现主体实、背景虚动',
          lighting_direction: '主光：左前方10点钟商场白炽橱窗漫射柔光穿过透明雨伞照亮面部；轮廓光：右后方车尾灯暖红边缘光；光比3:1',
          color_relationship: {
            dominant_hex: '#101B1E',
            secondary_hex: '#283E44',
            accent_hex: '#D93B2B',
            skin_anchor_hex: '#DFC7B8',
            color_contrast_rule: '60%青绿墨黑雨夜底色搭配30%冷灰湿沥青过渡，10%朱红刹车灯流光点缀，面部维持干净中性暖调不受绿光污染',
            surface_micro_texture: '重磅斜纹羊毛呢大衣粗粝绒毛、PVC透明伞面凝结水珠折射、真实微湿皮肤纹理',
          },
        },
        identity_stripping_note:
          '已剥离原街拍图中博主的个人面部特征与背包Logo，仅提取「透明雨伞前景介质+1/30s动静分离摇拍技法」。',
      }
    : {
        narrative_hierarchy: {
          theme_narrative:
            directorNote && directorNote.trim().length > 6
              ? `基于采编批注（${directorNote.trim()}）：人物驻足于明暗交错的建筑几何空间内，在侧逆光切过肩颈瞬间微侧回眸，形成克制的静态张力。`
              : '雨后初歇的狭窄青砖石库门夹弄内，人物驻立于积水石板路中央微侧回眸，静止挺拔廓形与纵深潮湿暗巷形成冷峻对照。',
          primary_anchor: '受侧逆光精准勾勒的面部颧骨高光切面与清澈虹膜眼神光',
          secondary_guide: '挺括哑光黑缎风衣门襟垂线向下延伸，与地面积水潭冷暖双色镜面反射带相连',
          ambient_restraint: '两侧潮湿砖墙压暗1.3EV退入浅景深焦外，仅提供透视收敛线而不抢夺主体注意力',
        },
        staging_subtraction: {
          scene_layers: '前景：镜头下沿失焦水雾与地面微弱镜面反光；中景：黄金分割位立身人物主体；远景：向中心收敛的幽暗拱券纵深',
          subject_action: '躯干侧转30°避开呆板正对，重心落于左腿，右手轻搭立领边缘构建三角手部支点，下巴微收平视镜头',
          background_control: 'f/1.4大光圈虚化墙面琐碎肌理，保留55%深色负空间，主动剔除街边杂物、清晰文字招牌与多余路人',
        },
        optics_light_color: {
          camera_framing: '相机离地1.2m胸口微低机位，微仰8° · 七分身中全景切分',
          lens_perspective: '全画幅等效50mm f/1.4标准定焦视角，自然人眼透视无边缘拉伸，快门1/160s清晰凝结发丝微动',
          lighting_direction: '主光：右后方4点钟方向洋红侧逆光勾勒发丝肩线；辅光：左前方10点钟青蓝墙面漫反射柔光回补面部；光比3.5:1',
          color_relationship: {
            dominant_hex: '#0B0F19',
            secondary_hex: '#1F3340',
            accent_hex: '#E03B74',
            skin_anchor_hex: '#D8C3B4',
            color_contrast_rule: '60%深墨蓝冷暗基底压稳画面，30%青灰过渡层承接空间，10%洋红轮廓跳色与通透中性肤色冷暖分离',
            surface_micro_texture: '重磅哑光醋酸缎面低反光折痕、湿滑青石板高光水膜、保留天然皮肤微孔与细微碎发质感',
          },
        },
        identity_stripping_note:
          '已彻底剥离外部参考图中的原博主五官骨相与摆拍手势，仅保留空间透视、光比结构与服装廓形，无缝移交工坊签约模特试拍。',
      };

  const derived_shots = buildFallbackDerivedShots(visual_dna, standInModelName, standInModelProfile);

  return {
    suggested_title: title || (isDesert ? '低阳沙脊 · 刀锋阴影与亚麻流体' : isTokyo ? '慢门雨幕 · 追随摇拍纪实套系' : '雨夜石库门 · 冷暖双色积水倒影'),
    suggested_subtitle: isDesert
      ? 'Low-Sun Dune Geometry & Raw Linen'
      : isTokyo
      ? '1/30s Panning Rainy Crossing Editorial'
      : 'Neo-Oriental Wet Alley & Matte Satin',
    visual_dna,
    slot_guardrails:
      '严格遵循物理光源衰减定律，一切色光反射须有明确地面或墙面物理介质承接；保持天然皮肤毛孔与织物纤维经纬，严禁塑料磨皮与虚假平光',
    negative_prompt:
      'original reference face, influencer peace sign pose, plastic airbrushed skin, cluttered background trash, readable text watermark, flat front flash, overexposed forehead',
    derived_shots,
  };
}

export function buildFallbackDerivedShots(
  visualDna: any,
  standInModelName: string,
  standInModelProfile: string
) {
  const light = visualDna?.optics_light_color?.lighting_direction || '右后4点钟侧逆轮廓光 + 左前10点钟漫射柔光补光，光比3.5:1';
  const scene = visualDna?.staging_subtraction?.scene_layers || '前中后三层纵深空间';
  const domHex = visualDna?.optics_light_color?.color_relationship?.dominant_hex || '#0B0F19';
  const accHex = visualDna?.optics_light_color?.color_relationship?.accent_hex || '#E03B74';
  const texture = visualDna?.optics_light_color?.color_relationship?.surface_micro_texture || '重磅哑光面料经纬与真实皮肤微孔';

  return [
    {
      shot_type: 'full',
      shot_code: 'SHOT-01 · 全景全身',
      title: '空间纵深立身 · 全身环境叙事',
      framing_and_angle: '低机位离地0.95m微仰10° · 全身完整入画，头顶与地面倒影各留白15%',
      lens_and_aperture: '35mm f/2.0 适度广角定焦 · 强化环境几何线条向主体收敛的透视纵深',
      subject_pose_direction: '迈步重心落于前脚的动态停顿瞬间，衣摆随步伐微扬，肩颈舒展，目光投向画面斜前方',
      background_control_note: '背景两侧曝光压低1.2EV，保留超过55%纯净负空间，剔除地面与背景一切零碎杂物',
      compiled_prompt_zh: `【全景全身 35mm】出镜模特：${standInModelName}（${standInModelProfile}）。低机位0.95m微仰10°全身构图，${scene}。35mm f/2.0定焦呈现空间透视收敛，${light}，主导色 ${domHex} 搭配点缀色 ${accHex}，${texture}。`,
      compiled_prompt_en: `Full-body environmental editorial portrait of studio model ${standInModelName} (${standInModelProfile}), low camera height 0.95m with 10-degree upward angle, ${scene}. Shot on 35mm f/2.0 prime lens with clean perspective convergence, ${light}, color ratio anchored by 60% ${domHex} and 10% ${accHex}, ${texture}, subtracted clutter-free background.`,
    },
    {
      shot_type: 'half',
      shot_code: 'SHOT-02 · 中景半身',
      title: '三分位回眸 · 半身骨相与光比',
      framing_and_angle: '眼平机位1.45m · 腰部以上半身切分，人物置于右三分之一黄金分割线',
      lens_and_aperture: '85mm f/1.4 肖像定焦 · 压缩远景空间为柔和椭圆形散景色块',
      subject_pose_direction: '躯干侧转30°，单手轻触衣领边缘形成稳定几何支点，下颌微收平视镜头',
      background_control_note: '左侧留出55%焦外纯化暗部负空间，完全抹除远景硬边线条，突显颧骨与眼神高光锚点',
      compiled_prompt_zh: `【中景半身 85mm】出镜模特：${standInModelName}（${standInModelProfile}）。1.45m眼平腰上半身构图，右三分之一黄金位，左侧预留55%焦外负空间。85mm f/1.4肖像头强烈空间压缩，${light}，${texture}。`,
      compiled_prompt_en: `Waist-up medium portrait of studio model ${standInModelName} (${standInModelProfile}), 1.45m eye-level camera on right rule-of-thirds line with 55% clean negative space on left. Shot on 85mm f/1.4 portrait lens with compressed shallow depth of field, torso angled 30 degrees with subtle collar hand anchor, ${light}, ${texture}.`,
    },
    {
      shot_type: 'macro',
      shot_code: 'SHOT-03 · 微距特写',
      title: '眼神锚点与经纬 · 局部微观肌理',
      framing_and_angle: '近摄微俯5° · 锁骨至眉眼紧凑特写，焦点锁定近端虹膜与领口面料交界',
      lens_and_aperture: '90mm Macro f/2.8 微距定焦 · 极浅景深精确刻画睫毛、天然毛孔与织物纱线',
      subject_pose_direction: '颈部线条自然延伸，视线直视镜头，无多余手部遮挡面部光影切面',
      background_control_note: `背景100%抽象为 ${domHex} 纯净色温渐变底，零具象杂波干扰`,
      compiled_prompt_zh: `【微距特写 90mm Macro】出镜模特：${standInModelName}。锁骨至眼部紧凑微距特写，合焦面锁死近端虹膜眼神光与衣领经纬边缘。90mm Macro f/2.8镜头，${light}，背景纯化为 ${domHex} 暗调渐变，忠实呈现天然毛孔与面料微观纹理。`,
      compiled_prompt_en: `Intimate macro close-up from collarbone to eyes of studio model ${standInModelName}, tack-sharp focus on iris catchlight and collar fabric weave. Shot on 90mm Macro f/2.8 lens, ${light}, fully abstracted ${domHex} background, authentic skin micro-pores and natural fabric fibers.`,
    },
  ];
}

