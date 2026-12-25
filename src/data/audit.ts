import { AuditLogItem } from '../types';

export const INITIAL_AUDIT_LOGS: AuditLogItem[] = [
  {
    id: 'log_01',
    admin_name: '陈见微 (Jianwei)',
    action: '发布影集系列',
    target_type: 'photoshoot_series',
    target_id: 'series_cyber_oriental',
    target_name: '弄堂残响 · 赛博东方高定巡礼',
    details: '审核通过分镜规划与 3 组可替换变量，正式上架公共探索流。',
    created_at: '2026-03-12 14:15'
  },
  {
    id: 'log_02',
    admin_name: '系统自动审计',
    action: '角色特征标准化完成',
    target_type: 'character',
    target_id: 'char_lin_xiao',
    target_name: '林晓 (Lin Xiao)',
    details: '完成了 12 处骨相锚点提取与多角度提示词适配度校验，置信度 0.96。',
    created_at: '2026-03-10 11:30'
  },
  {
    id: 'log_03',
    admin_name: '陈见微 (Jianwei)',
    action: '升级提示词模板版本',
    target_type: 'prompt_template',
    target_id: 'tmpl_prompt_generator',
    target_name: '多引擎成片提示词转译模板',
    details: '更新为 v2.0.1，增加对 Flux 1.1 Pro 自然语言反差渲染语法支持。',
    created_at: '2026-03-16 09:00'
  }
];
