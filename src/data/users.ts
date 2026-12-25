import { User } from '../types';

export const MOCK_USERS: Record<string, User> = {
  // Client 1: Primary VIP Client / Creator
  client_suqing: {
    id: 'usr_client_suqing',
    name: '苏晴 (Su Qing)',
    role: 'user',
    email: 'suqing.atelier@visuna-clients.com',
    avatarUrl: '/assets/images/visuna_user_portrait_1792313524222.jpg',
    title: '独立女装品牌主理人',
    tier: '黑卡高定会员',
    organization: 'SUQING ATELIER 高定工作室',
    bio: '主理极简新东方美学服饰。在前台上传个人生活原图定制专属骨相角色，并选定工坊写真集一键预约拍摄。',
    stats: {
      custom_characters: 2,
      total_orders: 3,
      delivered_albums: 2,
    },
  },

  // Client 2: Commercial E-commerce Partner
  client_linyi: {
    id: 'usr_client_linyi',
    name: '林逸 (Lin Yi)',
    role: 'user',
    email: 'linyi.commercial@shan-shui.cn',
    avatarUrl: '/assets/images/visuna_character_alex_chen_1792301462785.jpg',
    title: '新中式男装品牌买手 / 视觉总监',
    tier: '企业签约合作伙伴',
    organization: '山水集电商视觉中心',
    bio: '批量调用 Visuna 官方商业虚拟模特与写真系列模板，产出天猫及独立站电商 Lookbook。',
    stats: {
      custom_characters: 1,
      total_orders: 5,
      delivered_albums: 4,
    },
  },

  // Admin: Studio Master / Chief Visual Director
  admin_luzhun: {
    id: 'usr_admin_luzhun',
    name: '陆准 (Lu Zhun)',
    role: 'admin',
    email: 'master.lu@visuna-studio.com',
    avatarUrl: '/src/assets/images/character_kora_studio_1798148752998.jpg',
    title: 'Visuna 摄影工坊总监 / 资深视觉指导',
    tier: '工坊总控 Studio Master',
    organization: 'VISUNA 虚拟摄影研创中心',
    bio: '统筹工单接单与人像精修定妆、主持预研室镜头焦段与光影反差反推研发、封装发布写真模板与资产归档。',
    studio_permissions: [
      '工单中心：接单与排期调度',
      '人像精修：消除生活杂物与骨相定妆',
      '预研室：视觉反推与写真集封装发布',
      '资产库：全域模型/模特/写真管理',
      '审计流：数字暗房制作日志',
    ],
    stats: {
      custom_characters: 12,
      total_orders: 8,
      delivered_albums: 7,
    },
  },
};

// Default initial user for the studio
export const DEFAULT_CLIENT_USER = MOCK_USERS.client_suqing;
export const DEFAULT_ADMIN_USER = MOCK_USERS.admin_luzhun;

// For backward compatibility
export const CURRENT_USER: User = DEFAULT_CLIENT_USER;
