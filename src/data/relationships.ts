import { AssetRelationship } from '../types';

export const INITIAL_RELATIONSHIPS: AssetRelationship[] = [
  {
    id: 'rel_01',
    from_type: 'photoshoot_series',
    from_id: 'series_cyber_oriental',
    to_type: 'image',
    to_id: 'img_cyber_oriental_cover',
    relationship_type: 'showcase',
    description: '官方主视觉样片',
    created_at: '2026-03-12 14:00'
  },
  {
    id: 'rel_02',
    from_type: 'character',
    from_id: 'char_lin_xiao',
    to_type: 'image',
    to_id: 'img_lin_xiao_portrait',
    relationship_type: 'reference',
    description: '林晓官方骨相基准图',
    created_at: '2026-03-10 11:00'
  },
  {
    id: 'rel_03',
    from_type: 'prompt',
    from_id: 'prmt_01',
    to_type: 'character',
    to_id: 'char_lin_xiao',
    relationship_type: 'inspired_by',
    description: '继承林晓的核心五官与气质特征词',
    created_at: '2026-03-15 11:20'
  },
  {
    id: 'rel_04',
    from_type: 'prompt',
    from_id: 'prmt_01',
    to_type: 'photoshoot_series',
    to_id: 'series_cyber_oriental',
    relationship_type: 'inspired_by',
    description: '应用赛博弄堂影集的光学与天气变量',
    created_at: '2026-03-15 11:20'
  },
  {
    id: 'rel_05',
    from_type: 'image',
    from_id: 'img_cyber_oriental_cover',
    to_type: 'prompt',
    to_id: 'prmt_01',
    relationship_type: 'reverse_analyzed_from',
    description: '通过反向视觉解析器提取光影结构并注入提示词',
    created_at: '2026-03-15 11:25'
  }
];
