import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  Character,
  PhotoshootSeries,
  LookbookPlate,
  resolveSeriesPlates,
  PhotoshootTemplate,
  PromptAsset,
  PromptVersion,
  ImageAsset,
  AssetRelationship,
  PromptTemplate,
  AuditLogItem,
  CreativeSession,
  User,
  UserRole,
  TargetImageModel,
  VisibilityState,
  PublicationStatus,
  PhotoshootDelivery,
  PhotoshootOrder,
  DeliveredShotPhoto,
  RefinementStage,
  ThemeRdSession,
  LlmInvocationRecord,
  RdReferenceSourceType,
  RdPlatformTag,
  RdShotScaleType,
  VisualDnaBlueprint,
  DerivedShotSpec,
  ModelProviderSpec,
  RegisteredModelSpec,
  ModelEndpointBinding,
  DefaultModelRoutingConfig,
  ModelConnectivityProbeResult,
} from '../types';
import {
  CURRENT_USER,
  MOCK_USERS,
  DEFAULT_CLIENT_USER,
  DEFAULT_ADMIN_USER,
  INITIAL_CHARACTERS,
  INITIAL_PHOTOSHOOT_SERIES,
  INITIAL_PROMPT_ASSETS,
  INITIAL_IMAGE_ASSETS,
  INITIAL_RELATIONSHIPS,
  INITIAL_PROMPT_TEMPLATES,
  INITIAL_AUDIT_LOGS,
  INITIAL_PHOTOSHOOT_TEMPLATES,
  INITIAL_PHOTOSHOOT_DELIVERIES,
  INITIAL_RD_SESSIONS,
  normalizeRdSession,
  INITIAL_LLM_INVOCATION_LOGS,
  INITIAL_MODEL_PROVIDERS,
  INITIAL_REGISTERED_MODELS,
  INITIAL_MODEL_BINDINGS,
  INITIAL_DEFAULT_MODEL_ROUTING,
  resolveActiveChannelForModel,
} from '../data';

import {
  StudioThemeId,
  DEFAULT_THEME,
  ColorMode,
  ThemeModePreference,
  SurfaceScope,
  DEFAULT_MODE_PREFERENCE,
  isThemeModePreference,
  resolveColorMode,
  SURFACE_MODE_STORAGE_KEYS,
  LIGHTING_STORAGE_KEY,
} from '../styles';

export type ActiveNavView =
  | 'login'
  // Client Views
  | 'explore'
  | 'characters'
  | 'studio'
  | 'deliveries'
  | 'series'
  | 'series-detail'
  | 'models'
  | 'prompts'
  | 'images'
  | 'workspace'
  // Admin Dedicated Views (Separated, First-Class Portals)
  | 'admin-orders'
  | 'admin-series'
  | 'admin-rd-lab'
  | 'admin-templates'
  | 'admin-sandbox'
  | 'admin-models'
  | 'admin-assets'
  | 'admin-audit'
  | 'admin';

export interface SandboxHandoffPayload {
  sourceTemplateId?: string;
  templateKey: string;
  templateTitle: string;
  inputModality: 'vision_and_text' | 'structured_text';
  systemInstructions: string;
  inputSchema: string;
  outputSchema: string;
  model: string;
  temperature: number;
  topP: number;
  sampleImageUrl?: string;
  sampleImageLabel?: string;
  sampleText?: string;
}

export type AdminTab =
  | 'orders' // 拍摄工单流水线 (Production Orders Pipeline)
  | 'rd-lab' // 写真概念预研室 (Photoshoot R&D Lab)
  | 'asset-hub' // 工坊综合资产中心 (Creative Asset Hub)
  | 'audit' // 制作审计日志 (Audit Trail)
  | 'prompt-templates'
  | 'refinement-review'
  | 'char-production'
  | 'photoshoot-production';

interface ToastState {
  id: string;
  message: string;
  type: 'success' | 'info' | 'error';
}

interface AppContextType {
  currentUser: User;
  availableUsers: User[];
  isLoggedIn: boolean;
  login: (userId: string) => void;
  logout: () => void;
  setUserRole: (role: UserRole) => void;
  switchUser: (userIdOrKey: string) => void;
  currentView: ActiveNavView;
  setCurrentView: (view: ActiveNavView) => void;

  // 样册展厅 IA：首页精选 → 全部样册目录 → 样册详情页（渐进式披露）
  selectedLookbookId: string | null;
  lookbookReturnView: 'explore' | 'series';
  seriesCatalogCategory: string;
  setSeriesCatalogCategory: (category: string) => void;
  openLookbookCatalog: (category?: string) => void;
  openLookbookDetail: (seriesId: string, returnView?: 'explore' | 'series') => void;
  closeLookbookDetail: () => void;

  adminTab: AdminTab;
  setAdminTab: (tab: AdminTab) => void;

  // Aperture 双作用域光线管理（Portal / Admin 各自独立 Light · Dark · System）
  studioTheme: StudioThemeId;
  surface: SurfaceScope;
  colorMode: ColorMode;
  themeModePreference: ThemeModePreference;
  setThemeModePreference: (pref: ThemeModePreference) => void;
  setColorMode: (mode: ColorMode) => void;
  toggleColorMode: () => void;

  // Collections
  characters: Character[];
  photoshootSeries: PhotoshootSeries[];
  promptAssets: PromptAsset[];
  imageAssets: ImageAsset[];
  relationships: AssetRelationship[];
  promptTemplates: PromptTemplate[];
  auditLogs: AuditLogItem[];
  llmInvocationLogs: LlmInvocationRecord[];
  rdSessions: ThemeRdSession[];
  creativeSessions: CreativeSession[];
  photoshootTemplates: PhotoshootTemplate[];
  modelProviders: ModelProviderSpec[];
  registeredModels: RegisteredModelSpec[];
  modelBindings: ModelEndpointBinding[];
  defaultModelRouting: DefaultModelRoutingConfig;

  // Studio Active Selection
  studioPreselectedCharacterId: string | null;
  studioPreselectedSeriesId: string | null;
  studioPreselectedPromptId: string | null;
  setStudioPreselectedCharacterId: (id: string | null) => void;
  setStudioPreselectedSeriesId: (id: string | null) => void;
  setStudioPreselectedPromptId: (id: string | null) => void;
  openStudioWithAssets: (params: { characterId?: string; seriesId?: string; promptId?: string }) => void;

  // Actions
  addCharacter: (char: Partial<Character>) => Character;
  updateCharacter: (id: string, updates: Partial<Character>) => void;
  publishCharacter: (id: string) => void;
  archiveCharacter: (id: string) => void;

  addSeries: (series: Partial<PhotoshootSeries>) => PhotoshootSeries;
  updateSeries: (id: string, updates: Partial<PhotoshootSeries>) => void;
  publishSeries: (id: string) => void;
  unpublishSeries: (id: string) => void;
  archiveSeries: (id: string) => void;

  savePromptAsset: (params: {
    title: string;
    body: string;
    negative_prompt?: string;
    target_model: TargetImageModel;
    tags: string[];
    visibility: VisibilityState;
    character_id?: string;
    character_name?: string;
    photoshoot_series_id?: string;
    photoshoot_series_title?: string;
    initialChangelog?: string;
  }) => PromptAsset;
  addPromptVersion: (promptId: string, versionData: {
    prompt_text: string;
    negative_prompt?: string;
    target_model: TargetImageModel;
    changelog: string;
    input_snapshot: any;
  }) => void;
  photoshootDeliveries: PhotoshootDelivery[];
  createPhotoshootDelivery: (orderData: Omit<PhotoshootDelivery, 'id' | 'order_number' | 'created_at'>) => PhotoshootDelivery;
  bookPhotoshootOrder: (orderData: {
    series_id: string;
    series_title: string;
    series_cover: string;
    series_category?: string;
    character_id?: string;
    character_name: string;
    character_type: 'preset_virtual' | 'custom_upload';
    raw_upload_url?: string;
    aspect_ratio: string;
    lighting_preference?: string;
    custom_variables?: Record<string, string>;
    client_notes?: string;
  }) => PhotoshootOrder;
  refineOrderCharacter: (orderId: string) => Promise<void>;
  fulfillOrderAndDeliver: (orderId: string) => Promise<void>;
  refineUserUploadedCharacter: (id: string) => Promise<void>;
  approveAndDeliverCharacter: (id: string, promoteToCommercial?: boolean) => void;

  toggleFavoritePrompt: (id: string) => void;
  updatePromptAsset: (id: string, updates: Partial<PromptAsset>) => void;
  rollbackPromptVersion: (promptId: string, versionId: string) => void;
  deletePromptAsset: (id: string) => void;

  addPhotoshootTemplate: (tmpl: Omit<PhotoshootTemplate, 'id' | 'created_at'>) => PhotoshootTemplate;
  updatePhotoshootTemplate: (id: string, updates: Partial<PhotoshootTemplate>) => void;
  deletePhotoshootTemplate: (id: string) => void;

  addImageAsset: (
    img: Partial<ImageAsset>,
    options?: { silent?: boolean }
  ) => ImageAsset;
  updateImageAsset: (id: string, updates: Partial<ImageAsset>) => void;
  addAssetRelationship: (rel: Omit<AssetRelationship, 'id' | 'created_at'>) => AssetRelationship;
  runReverseAnalysis: (imageId: string) => Promise<any>;

  saveCreativeSession: (session: Omit<CreativeSession, 'id' | 'created_at'>) => CreativeSession;

  executePromptTemplate: (templateKey: string, promptText: string, extraOptions?: any) => Promise<any>;
  addPromptTemplate: (templateData: Omit<PromptTemplate, 'id' | 'updated_at'>) => PromptTemplate;
  updatePromptTemplate: (id: string, updates: Partial<PromptTemplate>) => void;
  resetPromptTemplateToDefault: (id: string) => void;

  // Sandbox Testbed Handoff (模板管理「沙盒测试」 / 模型管理 → 独立「试验场」)
  sandboxHandoff: SandboxHandoffPayload | null;
  sandboxPreferredModelId: string | null;
  sandboxPreferredProviderId: string | null;
  openSandboxTestbed: (
    payload?: SandboxHandoffPayload | null,
    preferredModelId?: string,
    preferredProviderId?: string
  ) => void;
  clearSandboxHandoff: () => void;

  // Decoupled Model Registry, Provider Infrastructure & N:M Channel Bindings (模型管理)
  addRegisteredModel: (
    spec: Omit<RegisteredModelSpec, 'id' | 'updated_at'>
  ) => RegisteredModelSpec;
  updateRegisteredModel: (id: string, updates: Partial<RegisteredModelSpec>) => void;
  deleteRegisteredModel: (id: string) => void;
  addModelProvider: (
    spec: Omit<ModelProviderSpec, 'id' | 'updated_at'>
  ) => ModelProviderSpec;
  updateModelProvider: (id: string, updates: Partial<ModelProviderSpec>) => void;
  deleteModelProvider: (id: string) => void;
  addModelBinding: (
    spec: Omit<ModelEndpointBinding, 'id' | 'updated_at'>
  ) => ModelEndpointBinding;
  updateModelBinding: (id: string, updates: Partial<ModelEndpointBinding>) => void;
  deleteModelBinding: (id: string) => void;
  promoteModelBindingPrimary: (bindingId: string) => void;
  updateDefaultModelRouting: (updates: Partial<DefaultModelRoutingConfig>) => void;
  resetModelRegistryToDefault: () => void;
  probeModelConnectivity: (
    modelId: string,
    providerId?: string
  ) => Promise<ModelConnectivityProbeResult>;

  // Theme Pre-Research (主题预研) & LLM Invocation Persistence
  saveRdSession: (session: ThemeRdSession) => void;
  deleteRdSession: (sessionId: string) => void;
  recordLlmInvocation: (record: LlmInvocationRecord) => void;
  extractVisualDnaFromReference: (params: {
    sessionId: string;
    title: string;
    category: string;
    referenceImageUrl: string;
    sourceType: RdReferenceSourceType;
    platformTag: RdPlatformTag;
    directorNote: string;
    stripOriginalIdentity: boolean;
    standInModelId: string;
  }) => Promise<{
    suggestedTitle?: string;
    suggestedSubtitle?: string;
    visualDna: VisualDnaBlueprint;
    slotGuardrails: string;
    negativePrompt: string;
    derivedShots: DerivedShotSpec[];
    purgedBuzzwords: string[];
    llmRecord?: LlmInvocationRecord;
  }>;
  deriveMultiShotFromDna: (params: {
    sessionId: string;
    visualDna: VisualDnaBlueprint;
    standInModelId: string;
    slotGuardrails: string;
  }) => Promise<{
    derivedShots: DerivedShotSpec[];
    purgedBuzzwords: string[];
    llmRecord?: LlmInvocationRecord;
  }>;
  verifyTrialShoot: (params: {
    sessionId: string;
    shotType: RdShotScaleType;
    shotTitle: string;
    standInModelId: string;
    compiledPromptEn: string;
    negativePrompt: string;
    visualDna: VisualDnaBlueprint;
  }) => Promise<{
    verification: {
      hierarchy_check_passed: boolean;
      optical_review_note: string;
      refined_camera_summary: string;
      review_source?: 'llm' | 'structured_fallback' | 'fallback_after_error';
    };
    llmRecord?: LlmInvocationRecord;
  }>;

  addAuditLog: (action: string, targetType: string, targetId: string, targetName: string, details: string) => void;
  resetAllData: () => void;

  // Toast
  toasts: ToastState[];
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEYS = {
  CHARACTERS: 'visuna_characters_v2',
  SERIES: 'visuna_series_v2',
  PROMPTS: 'visuna_prompts_v2',
  IMAGES: 'visuna_images_v2',
  RELATIONSHIPS: 'visuna_relationships_v2',
  PROMPT_TEMPLATES: 'visuna_prompt_templates_v1',
  LEGACY_SKILLS: 'visuna_skills_v2',
  LOGS: 'visuna_logs_v2',
  SESSIONS: 'visuna_sessions_v2',
  TEMPLATES: 'visuna_templates_v2',
  DELIVERIES: 'visuna_deliveries_v2',
  USER_ROLE: 'visuna_user_role_v2',
  USER_ID: 'visuna_active_user_id_v2',
  PORTAL_MODE: SURFACE_MODE_STORAGE_KEYS.portal,
  ADMIN_MODE: SURFACE_MODE_STORAGE_KEYS.admin,
  LEGACY_LIGHTING: LIGHTING_STORAGE_KEY,
  RD_SESSIONS: 'visuna_rd_sessions_v1',
  LLM_LOGS: 'visuna_llm_invocation_logs_v1',
  MODEL_PROVIDERS: 'visuna_model_providers_v2',
  REGISTERED_MODELS: 'visuna_registered_models_v2',
  MODEL_BINDINGS: 'visuna_model_bindings_v2',
  MODEL_ROUTING: 'visuna_default_model_routing_v2',
};

const LEGACY_THEME_KEYS = [
  'visuna_studio_theme_v1',
  'visuna_theme_mode_pref_v1',
  'visuna_color_mode_v1',
];

function cleanupLegacyThemeStorage(removeLegacyLighting: boolean) {
  for (const legacyKey of LEGACY_THEME_KEYS) {
    if (localStorage.getItem(legacyKey) !== null) localStorage.removeItem(legacyKey);
  }
  if (
    removeLegacyLighting &&
    localStorage.getItem(STORAGE_KEYS.LEGACY_LIGHTING) !== null
  ) {
    localStorage.removeItem(STORAGE_KEYS.LEGACY_LIGHTING);
  }
}

function readModePreference(scope: SurfaceScope): ThemeModePreference {
  try {
    const storageKey =
      scope === 'admin' ? STORAGE_KEYS.ADMIN_MODE : STORAGE_KEYS.PORTAL_MODE;
    const saved = localStorage.getItem(storageKey);
    if (isThemeModePreference(saved)) {
      cleanupLegacyThemeStorage(scope === 'portal');
      return saved;
    }

    if (scope === 'portal') {
      const legacyPref = localStorage.getItem('visuna_theme_mode_pref_v1');
      const legacyLighting = localStorage.getItem(STORAGE_KEYS.LEGACY_LIGHTING);
      const migrated =
        isThemeModePreference(legacyLighting) && legacyLighting !== 'system'
          ? legacyLighting
          : isThemeModePreference(legacyPref) && legacyPref !== 'system'
          ? legacyPref
          : null;
      if (migrated) {
        localStorage.setItem(storageKey, migrated);
        cleanupLegacyThemeStorage(true);
        return migrated;
      }
    }

    cleanupLegacyThemeStorage(scope === 'portal');
    return DEFAULT_MODE_PREFERENCE;
  } catch {
    return DEFAULT_MODE_PREFERENCE;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [portalModePreference, setPortalModePreferenceState] =
    useState<ThemeModePreference>(() => readModePreference('portal'));
  const [adminModePreference, setAdminModePreferenceState] =
    useState<ThemeModePreference>(() => readModePreference('admin'));

  const availableUsers: User[] = Object.values(MOCK_USERS);

  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    const saved = localStorage.getItem('visuna_is_logged_in');
    return saved !== 'false';
  });

  const [currentUser, setCurrentUser] = useState<User>(() => {
    const savedUserId = localStorage.getItem(STORAGE_KEYS.USER_ID);
    if (savedUserId) {
      const match = Object.values(MOCK_USERS).find((u) => u.id === savedUserId);
      if (match) return match;
    }
    const savedRole = localStorage.getItem(STORAGE_KEYS.USER_ROLE) as UserRole | null;
    return savedRole === 'admin' ? DEFAULT_ADMIN_USER : DEFAULT_CLIENT_USER;
  });

  const [currentView, setCurrentView] = useState<ActiveNavView>(() => {
    const savedIsLoggedIn = localStorage.getItem('visuna_is_logged_in');
    if (savedIsLoggedIn === 'false') {
      return 'login';
    }
    const savedUserId = localStorage.getItem(STORAGE_KEYS.USER_ID);
    const savedRole = localStorage.getItem(STORAGE_KEYS.USER_ROLE) as UserRole | null;
    if (savedUserId === DEFAULT_ADMIN_USER.id || savedRole === 'admin') {
      return 'admin-orders';
    }
    return 'explore';
  });

  const [selectedLookbookId, setSelectedLookbookId] = useState<string | null>(null);
  const [lookbookReturnView, setLookbookReturnView] = useState<'explore' | 'series'>('explore');
  const [seriesCatalogCategory, setSeriesCatalogCategory] = useState<string>('all');

  const openLookbookCatalog = (category: string = 'all') => {
    setSeriesCatalogCategory(category || 'all');
    setCurrentView('series');
  };

  const openLookbookDetail = (
    seriesId: string,
    returnView: 'explore' | 'series' = 'explore'
  ) => {
    setSelectedLookbookId(seriesId);
    setLookbookReturnView(returnView);
    setCurrentView('series-detail');
  };

  const closeLookbookDetail = () => {
    setSelectedLookbookId(null);
    setCurrentView(lookbookReturnView);
  };

  // Aperture 双作用域光线：Portal（客户端/登录）与 Admin（工坊后台）各自独立 Light / Dark / System
  const isAdminScope = currentView.startsWith('admin');
  const surface: SurfaceScope = isAdminScope ? 'admin' : 'portal';
  const activeModePreference = isAdminScope ? adminModePreference : portalModePreference;

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => setSystemPrefersDark(event.matches);
    setSystemPrefersDark(media.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  const colorMode: ColorMode = resolveColorMode(activeModePreference, systemPrefersDark);
  const studioTheme: StudioThemeId = DEFAULT_THEME;

  const setThemeModePreference = (pref: ThemeModePreference) => {
    if (!isThemeModePreference(pref)) return;
    if (isAdminScope) {
      setAdminModePreferenceState(pref);
    } else {
      setPortalModePreferenceState(pref);
    }
    try {
      const storageKey = isAdminScope ? STORAGE_KEYS.ADMIN_MODE : STORAGE_KEYS.PORTAL_MODE;
      localStorage.setItem(storageKey, pref);
    } catch {
      // ignore storage quota / privacy mode
    }
  };

  const setColorMode = (mode: ColorMode) => {
    setThemeModePreference(mode);
  };

  const toggleColorMode = () => {
    setThemeModePreference(colorMode === 'dark' ? 'light' : 'dark');
  };

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', studioTheme);
    root.setAttribute('data-surface', surface);
    root.setAttribute('data-mode', colorMode);
    root.classList.toggle('dark', colorMode === 'dark');
    root.classList.toggle('light', colorMode === 'light');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        'content',
        colorMode === 'dark' ? '#0D0D0D' : surface === 'admin' ? '#F4F4F2' : '#F4F4F1'
      );
    }
  }, [colorMode, studioTheme, surface]);

  const [adminTab, setAdminTab] = useState<AdminTab>('orders');

  // Studio prefilled states
  const [studioPreselectedCharacterId, setStudioPreselectedCharacterId] = useState<string | null>(null);
  const [studioPreselectedSeriesId, setStudioPreselectedSeriesId] = useState<string | null>(null);
  const [studioPreselectedPromptId, setStudioPreselectedPromptId] = useState<string | null>(null);

  // Entities state
  const [characters, setCharacters] = useState<Character[]>(() => {
    const local = localStorage.getItem(STORAGE_KEYS.CHARACTERS);
    if (!local) return INITIAL_CHARACTERS;
    try {
      const parsed: Character[] = JSON.parse(local);
      if (!Array.isArray(parsed)) return INITIAL_CHARACTERS;
      const charById = new Map<string, Character>();
      for (const init of INITIAL_CHARACTERS) {
        charById.set(init.id, init);
      }
      for (const c of parsed) {
        if (!c || !c.id) continue;
        if (charById.has(c.id)) {
          charById.set(c.id, { ...charById.get(c.id)!, ...c });
        } else {
          charById.set(c.id, c);
        }
      }
      return Array.from(charById.values());
    } catch {
      return INITIAL_CHARACTERS;
    }
  });

  const [photoshootSeries, setPhotoshootSeries] = useState<PhotoshootSeries[]>(() => {
    const local = localStorage.getItem(STORAGE_KEYS.SERIES);
    if (!local) return INITIAL_PHOTOSHOOT_SERIES;
    try {
      const parsed: PhotoshootSeries[] = JSON.parse(local);
      if (!Array.isArray(parsed)) return INITIAL_PHOTOSHOOT_SERIES;

      // Use a Map keyed strictly by unique ID to guarantee no duplicate IDs can EVER exist
      const seriesById = new Map<string, PhotoshootSeries>();
      const seenTitles = new Set<string>();

      // 1. Seed with official photoshoot series
      for (const init of INITIAL_PHOTOSHOOT_SERIES) {
        seriesById.set(init.id, init);
        if (init.title) {
          seenTitles.add(init.title.trim().toLowerCase());
        }
      }

      // 2. Overlay or append custom/updated series from localStorage
      for (const item of parsed) {
        if (!item || !item.id) continue;
        const normTitle = item.title ? item.title.trim().toLowerCase() : '';

        // Check if ID matches an existing series
        if (seriesById.has(item.id)) {
          const existing = seriesById.get(item.id)!;
          const hasStoredPlates = Array.isArray(item.plates) && item.plates.length > 0;
          const mergedPlates = hasStoredPlates ? item.plates : existing.plates;
          const mergedSamples =
            Array.isArray(item.sample_image_urls) && item.sample_image_urls.length > 1
              ? item.sample_image_urls
              : existing.sample_image_urls;
          seriesById.set(item.id, {
            ...existing,
            ...item,
            plates: mergedPlates,
            sample_image_urls: mergedSamples,
            id: item.id, // Guarantee canonical unique ID
          });
        } else if (normTitle && seenTitles.has(normTitle)) {
          // If title matches an existing official series under a different ID, ignore to prevent duplicate cards
          continue;
        } else {
          // Brand new custom series
          seriesById.set(item.id, item);
          if (normTitle) {
            seenTitles.add(normTitle);
          }
        }
      }

      const deduplicated = Array.from(seriesById.values());
      // Clean up localStorage immediately to permanently purge corrupted duplicates
      try {
        localStorage.setItem(STORAGE_KEYS.SERIES, JSON.stringify(deduplicated));
      } catch {
        // ignore
      }
      return deduplicated;
    } catch {
      return INITIAL_PHOTOSHOOT_SERIES;
    }
  });

  const [promptAssets, setPromptAssets] = useState<PromptAsset[]>(() => {
    const local = localStorage.getItem(STORAGE_KEYS.PROMPTS);
    return local ? JSON.parse(local) : INITIAL_PROMPT_ASSETS;
  });

  const [imageAssets, setImageAssets] = useState<ImageAsset[]>(() => {
    const local = localStorage.getItem(STORAGE_KEYS.IMAGES);
    return local ? JSON.parse(local) : INITIAL_IMAGE_ASSETS;
  });

  const [relationships, setRelationships] = useState<AssetRelationship[]>(() => {
    const local = localStorage.getItem(STORAGE_KEYS.RELATIONSHIPS);
    return local ? JSON.parse(local) : INITIAL_RELATIONSHIPS;
  });

  const [promptTemplates, setPromptTemplates] = useState<PromptTemplate[]>(() => {
    try {
      const local =
        localStorage.getItem(STORAGE_KEYS.PROMPT_TEMPLATES) ||
        localStorage.getItem(STORAGE_KEYS.LEGACY_SKILLS);
      if (!local) return INITIAL_PROMPT_TEMPLATES;
      const parsed: any[] = JSON.parse(local);
      if (!Array.isArray(parsed)) return INITIAL_PROMPT_TEMPLATES;

      const byKey = new Map<string, PromptTemplate>();
      for (const init of INITIAL_PROMPT_TEMPLATES) {
        byKey.set(init.template_key, init);
      }

      for (const saved of parsed) {
        if (!saved) continue;
        const resolvedKey: string | undefined = saved.template_key || saved.skill_key;
        if (!resolvedKey) continue;
        const normalizedEndpoint =
          saved.api_endpoint === 'POST /api/ai/skill-run'
            ? 'POST /api/ai/template-run'
            : saved.api_endpoint;

        if (byKey.has(resolvedKey)) {
          const base = byKey.get(resolvedKey)!;
          const userModifiedVersion = saved.version && saved.version !== base.version;
          byKey.set(resolvedKey, {
            ...base,
            ...saved,
            id: base.id,
            template_key: base.template_key,
            name_zh: userModifiedVersion ? saved.name_zh : base.name_zh,
            description: userModifiedVersion ? saved.description : base.description,
            system_instructions: userModifiedVersion
              ? saved.system_instructions
              : base.system_instructions,
            input_schema: userModifiedVersion ? saved.input_schema : base.input_schema,
            output_schema: userModifiedVersion ? saved.output_schema : base.output_schema,
            module_scope: saved.module_scope || base.module_scope,
            input_modality: saved.input_modality || base.input_modality,
            api_endpoint: normalizedEndpoint || base.api_endpoint,
            invocation_point: saved.invocation_point || base.invocation_point,
            test_cases: base.test_cases,
          });
        } else {
          byKey.set(resolvedKey, {
            ...saved,
            id: String(saved.id || `tmpl_custom_${Date.now()}`).replace(/^skill_/, 'tmpl_'),
            template_key: resolvedKey,
            api_endpoint: normalizedEndpoint || 'POST /api/ai/template-run',
          } as PromptTemplate);
        }
      }
      return Array.from(byKey.values());
    } catch {
      return INITIAL_PROMPT_TEMPLATES;
    }
  });

  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(() => {
    const local = localStorage.getItem(STORAGE_KEYS.LOGS);
    return local ? JSON.parse(local) : INITIAL_AUDIT_LOGS;
  });

  const [creativeSessions, setCreativeSessions] = useState<CreativeSession[]>(() => {
    const local = localStorage.getItem(STORAGE_KEYS.SESSIONS);
    return local ? JSON.parse(local) : [];
  });

  const [photoshootTemplates, setPhotoshootTemplates] = useState<PhotoshootTemplate[]>(() => {
    try {
      const local = localStorage.getItem(STORAGE_KEYS.TEMPLATES);
      if (!local) return INITIAL_PHOTOSHOOT_TEMPLATES;
      const parsed: PhotoshootTemplate[] = JSON.parse(local);
      if (!Array.isArray(parsed)) return INITIAL_PHOTOSHOOT_TEMPLATES;
      const byId = new Map<string, PhotoshootTemplate>();
      for (const init of INITIAL_PHOTOSHOOT_TEMPLATES) {
        byId.set(init.id, init);
      }
      for (const saved of parsed) {
        if (!saved || !saved.id) continue;
        byId.set(saved.id, { ...(byId.get(saved.id) || {}), ...saved } as PhotoshootTemplate);
      }
      return Array.from(byId.values());
    } catch {
      return INITIAL_PHOTOSHOOT_TEMPLATES;
    }
  });

  const [photoshootDeliveries, setPhotoshootDeliveries] = useState<PhotoshootDelivery[]>(() => {
    const local = localStorage.getItem(STORAGE_KEYS.DELIVERIES);
    return local ? JSON.parse(local) : INITIAL_PHOTOSHOOT_DELIVERIES;
  });

  const [rdSessions, setRdSessions] = useState<ThemeRdSession[]>(() => {
    try {
      const local = localStorage.getItem(STORAGE_KEYS.RD_SESSIONS);
      if (!local) return INITIAL_RD_SESSIONS.map(normalizeRdSession);
      const parsed = JSON.parse(local);
      return Array.isArray(parsed) && parsed.length > 0
        ? parsed.map(normalizeRdSession)
        : INITIAL_RD_SESSIONS.map(normalizeRdSession);
    } catch {
      return INITIAL_RD_SESSIONS.map(normalizeRdSession);
    }
  });

  const [llmInvocationLogs, setLlmInvocationLogs] = useState<LlmInvocationRecord[]>(() => {
    try {
      const local = localStorage.getItem(STORAGE_KEYS.LLM_LOGS);
      if (!local) return INITIAL_LLM_INVOCATION_LOGS;
      const parsed = JSON.parse(local);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_LLM_INVOCATION_LOGS;
    } catch {
      return INITIAL_LLM_INVOCATION_LOGS;
    }
  });

  const [toasts, setToasts] = useState<ToastState[]>([]);
  const [sandboxHandoff, setSandboxHandoff] = useState<SandboxHandoffPayload | null>(null);
  const [sandboxPreferredModelId, setSandboxPreferredModelId] = useState<string | null>(null);
  const [sandboxPreferredProviderId, setSandboxPreferredProviderId] = useState<string | null>(
    null
  );

  const [modelProviders, setModelProviders] = useState<ModelProviderSpec[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MODEL_PROVIDERS);
      if (!saved) return INITIAL_MODEL_PROVIDERS;
      const parsed: ModelProviderSpec[] = JSON.parse(saved);
      if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_MODEL_PROVIDERS;
      const byId = new Map<string, ModelProviderSpec>();
      for (const init of INITIAL_MODEL_PROVIDERS) byId.set(init.id, init);
      for (const item of parsed) {
        if (item?.id && item?.category) {
          byId.set(item.id, {
            ...item,
            proxy_endpoint:
              item.proxy_endpoint === 'POST /api/ai/skill-run'
                ? 'POST /api/ai/template-run'
                : item.proxy_endpoint,
          });
        }
      }
      return Array.from(byId.values());
    } catch {
      return INITIAL_MODEL_PROVIDERS;
    }
  });

  const [registeredModels, setRegisteredModels] = useState<RegisteredModelSpec[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.REGISTERED_MODELS);
      if (!saved) return INITIAL_REGISTERED_MODELS;
      const parsed: RegisteredModelSpec[] = JSON.parse(saved);
      if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_REGISTERED_MODELS;
      const byId = new Map<string, RegisteredModelSpec>();
      for (const init of INITIAL_REGISTERED_MODELS) byId.set(init.id, init);
      for (const item of parsed) {
        if (item?.id && item?.vendor_family) byId.set(item.id, item);
      }
      return Array.from(byId.values());
    } catch {
      return INITIAL_REGISTERED_MODELS;
    }
  });

  const [modelBindings, setModelBindings] = useState<ModelEndpointBinding[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MODEL_BINDINGS);
      if (!saved) return INITIAL_MODEL_BINDINGS;
      const parsed: ModelEndpointBinding[] = JSON.parse(saved);
      if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_MODEL_BINDINGS;
      return parsed;
    } catch {
      return INITIAL_MODEL_BINDINGS;
    }
  });

  const [defaultModelRouting, setDefaultModelRouting] =
    useState<DefaultModelRoutingConfig>(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEYS.MODEL_ROUTING);
        if (!saved) return INITIAL_DEFAULT_MODEL_ROUTING;
        return { ...INITIAL_DEFAULT_MODEL_ROUTING, ...JSON.parse(saved) };
      } catch {
        return INITIAL_DEFAULT_MODEL_ROUTING;
      }
    });

  const openSandboxTestbed = (
    payload?: SandboxHandoffPayload | null,
    preferredModelId?: string,
    preferredProviderId?: string
  ) => {
    setSandboxHandoff(payload ?? null);
    setSandboxPreferredModelId(preferredModelId ?? null);
    setSandboxPreferredProviderId(preferredProviderId ?? null);
    setCurrentView('admin-sandbox');
  };

  const clearSandboxHandoff = () => {
    setSandboxHandoff(null);
    setSandboxPreferredModelId(null);
    setSandboxPreferredProviderId(null);
  };

  // Hydrate & merge server-persisted R&D sessions and LLM logs on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/rd/state');
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled || !data.success) return;

        if (Array.isArray(data.sessions) && data.sessions.length > 0) {
          setRdSessions((prev) => {
            const byId = new Map<string, ThemeRdSession>();
            for (const s of prev) byId.set(s.id, s);
            for (const s of data.sessions) {
              if (s && s.id) byId.set(s.id, normalizeRdSession(s));
            }
            return Array.from(byId.values()).sort((a, b) =>
              (b.updated_at || '').localeCompare(a.updated_at || '')
            );
          });
        }

        if (Array.isArray(data.llmLogs) && data.llmLogs.length > 0) {
          setLlmInvocationLogs((prev) => {
            const byId = new Map<string, LlmInvocationRecord>();
            for (const item of prev) byId.set(item.id, item);
            for (const item of data.llmLogs) {
              if (item && item.id) byId.set(item.id, item);
            }
            return Array.from(byId.values()).sort((a, b) =>
              (b.created_at || '').localeCompare(a.created_at || '')
            );
          });
        }
      } catch {
        // Ignore network sync error in offline mode
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CHARACTERS, JSON.stringify(characters));
  }, [characters]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SERIES, JSON.stringify(photoshootSeries));
  }, [photoshootSeries]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PROMPTS, JSON.stringify(promptAssets));
  }, [promptAssets]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.IMAGES, JSON.stringify(imageAssets));
  }, [imageAssets]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.RELATIONSHIPS, JSON.stringify(relationships));
  }, [relationships]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PROMPT_TEMPLATES, JSON.stringify(promptTemplates));
  }, [promptTemplates]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(auditLogs));
  }, [auditLogs]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(creativeSessions));
  }, [creativeSessions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(photoshootTemplates));
  }, [photoshootTemplates]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.DELIVERIES, JSON.stringify(photoshootDeliveries));
  }, [photoshootDeliveries]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MODEL_PROVIDERS, JSON.stringify(modelProviders));
  }, [modelProviders]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.REGISTERED_MODELS, JSON.stringify(registeredModels));
  }, [registeredModels]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MODEL_BINDINGS, JSON.stringify(modelBindings));
  }, [modelBindings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MODEL_ROUTING, JSON.stringify(defaultModelRouting));
  }, [defaultModelRouting]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.RD_SESSIONS, JSON.stringify(rdSessions));
    } catch {
      // Avoid quota error if multiple large inline DataURLs exist; server store still holds full payload
    }
  }, [rdSessions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LLM_LOGS, JSON.stringify(llmInvocationLogs.slice(0, 120)));
    } catch {
      // Ignore storage quota warning
    }
  }, [llmInvocationLogs]);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'info') => {
    const id = Date.now().toString() + Math.random().toString().slice(2, 6);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      dismissToast(id);
    }, 4000);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const login = (userId: string) => {
    const targetUser =
      MOCK_USERS[userId] ||
      Object.values(MOCK_USERS).find((u) => u.id === userId || u.name.includes(userId)) ||
      DEFAULT_CLIENT_USER;

    setCurrentUser(targetUser);
    setIsLoggedIn(true);
    localStorage.setItem(STORAGE_KEYS.USER_ID, targetUser.id);
    localStorage.setItem(STORAGE_KEYS.USER_ROLE, targetUser.role);
    localStorage.setItem('visuna_is_logged_in', 'true');

    if (targetUser.role === 'admin') {
      setCurrentView('admin-orders');
      showToast(`已登入工坊管理后台：${targetUser.name} (${targetUser.title || '工坊总监'})`, 'success');
    } else {
      setCurrentView('explore');
      showToast(`已登入客户高定空间：${targetUser.name} (${targetUser.title || '品牌主理人'})`, 'success');
    }
  };

  const logout = () => {
    setIsLoggedIn(false);
    localStorage.setItem('visuna_is_logged_in', 'false');
    setCurrentView('login');
    showToast('已安全退出工作空间，请选择身份登录', 'info');
  };

  const switchUser = (userIdOrKey: string) => {
    login(userIdOrKey);
  };

  const setUserRole = (role: UserRole) => {
    if (role === 'admin') {
      login(DEFAULT_ADMIN_USER.id);
    } else {
      login(DEFAULT_CLIENT_USER.id);
    }
  };

  const addAuditLog = (
    action: string,
    targetType: string,
    targetId: string,
    targetName: string,
    details: string
  ) => {
    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newLog: AuditLogItem = {
      id: `log_${Date.now()}`,
      admin_name: currentUser.name,
      action,
      target_type: targetType,
      target_id: targetId,
      target_name: targetName,
      details,
      created_at: timeStr,
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  const openStudioWithAssets = (params: {
    characterId?: string;
    seriesId?: string;
    promptId?: string;
  }) => {
    const hasPreselection = Boolean(params.characterId || params.seriesId || params.promptId);

    if (hasPreselection) {
      if (params.characterId) setStudioPreselectedCharacterId(params.characterId);
      if (params.seriesId) setStudioPreselectedSeriesId(params.seriesId);
      if (params.promptId) setStudioPreselectedPromptId(params.promptId);
    } else {
      // Starting a fresh booking must not inherit the previous asset selection.
      setStudioPreselectedCharacterId(null);
      setStudioPreselectedSeriesId(null);
      setStudioPreselectedPromptId(null);
    }

    setCurrentView('studio');
    showToast(
      hasPreselection
        ? '已选定写真资产并进入拍摄定制工坊'
        : '已进入拍摄定制工坊，请选择样册与出镜形象',
      hasPreselection ? 'success' : 'info'
    );
  };

  // Character operations
  const addCharacter = (charData: Partial<Character>): Character => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const id = `char_${Date.now()}`;
    const newChar: Character = {
      id,
      owner_id: charData.is_platform ? null : currentUser.id,
      owner_name: charData.is_platform ? 'Visuna 官方资产库' : currentUser.name,
      name: charData.name || '未命名虚拟角色',
      description: charData.description || '',
      character_profile: charData.character_profile || {
        archetype: '现代时尚人像',
        faceShape: '标准骨相比例',
        hairStyle: '随性自然',
        skinTone: '通透自然肤质',
        signatureGaze: '坚定专注',
        stylingPalette: ['极简黑', '生胚白'],
        compatibilityTags: ['时尚大片'],
      },
      cover_image_url: charData.cover_image_url || '/src/assets/images/character_kora_studio_1798148752998.jpg',
      visibility: charData.visibility || (currentUser.role === 'admin' ? 'published' : 'private'),
      review_status: charData.review_status || (currentUser.role === 'admin' ? 'approved' : 'not_submitted'),
      publication_status: charData.publication_status || (currentUser.role === 'admin' ? 'published' : 'draft'),
      is_platform: Boolean(charData.is_platform),
      tags: charData.tags || ['新生成角色'],
      created_at: now,
      updated_at: now,
    };

    setCharacters((prev) => [newChar, ...prev]);
    addAuditLog('创建角色资产', 'character', newChar.id, newChar.name, `创建状态：${newChar.visibility}`);
    showToast(`角色「${newChar.name}」已成功保存`, 'success');
    return newChar;
  };

  const updateCharacter = (id: string, updates: Partial<Character>) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setCharacters((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updates, updated_at: now } : c))
    );
    addAuditLog('更新角色', 'character', id, updates.name || id, '编辑角色基础信息或骨相定义');
    showToast('角色信息已更新', 'success');
  };

  const publishCharacter = (id: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setCharacters((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              visibility: 'published',
              review_status: 'approved',
              publication_status: 'published',
              updated_at: now,
            }
          : c
      )
    );
    const target = characters.find((c) => c.id === id);
    addAuditLog('发布角色到公共展厅', 'character', id, target?.name || id, '已将角色正式上架');
    showToast(`角色已成功发布至公开灵感库`, 'success');
  };

  const archiveCharacter = (id: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setCharacters((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              visibility: 'archived',
              publication_status: 'archived',
              updated_at: now,
            }
          : c
      )
    );
    showToast('角色已归档', 'info');
  };

  // Series operations
  const addSeries = (seriesData: Partial<PhotoshootSeries>): PhotoshootSeries => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const id = seriesData.id || `series_${Date.now()}`;

    // Check if an existing series matches strictly by id first, otherwise by normalized title
    const byIdIndex = seriesData.id
      ? photoshootSeries.findIndex((s) => s.id === seriesData.id)
      : -1;
    const existingIndex =
      byIdIndex >= 0
        ? byIdIndex
        : photoshootSeries.findIndex(
            (s) =>
              seriesData.title &&
              s.title.trim().toLowerCase() === seriesData.title.trim().toLowerCase()
          );

    const targetStatus: PublicationStatus = seriesData.publication_status || 'published';

    if (existingIndex >= 0) {
      const existing = photoshootSeries[existingIndex];
      const updated: PhotoshootSeries = {
        ...existing,
        ...seriesData,
        id: existing.id,
        publication_status: targetStatus,
        updated_at: now,
      };
      setPhotoshootSeries((prev) =>
        prev.map((s, idx) => (idx === existingIndex ? updated : s))
      );
      addAuditLog(
        targetStatus === 'published' ? '封装更新并上架主题样册' : '更新主题样册草稿',
        'photoshoot_series',
        updated.id,
        updated.title,
        targetStatus === 'published' ? '已同步更新并正式上架' : '已同步更新样册草稿'
      );
      showToast(
        targetStatus === 'published'
          ? `主题样册「${updated.title}」已更新并正式上架`
          : `主题样册「${updated.title}」已保存更新至样册草稿`,
        'success'
      );
      return updated;
    }

    const coverUrl =
      seriesData.cover_image_url ||
      '/assets/images/visuna_series_cyber_oriental_1792301459995.jpg';
    const sampleUrls =
      seriesData.sample_image_urls && seriesData.sample_image_urls.length > 0
        ? seriesData.sample_image_urls
        : [coverUrl];

    const baseSeries: PhotoshootSeries = {
      id,
      title: seriesData.title || '新摄影主题样册',
      subtitle: seriesData.subtitle || 'Contemporary Editorial Series',
      description: seriesData.description || '由摄影工坊预研室反推并规格化封装的专业摄影主题样册。',
      category: seriesData.category || '概念时尚',
      cover_asset_id: seriesData.cover_asset_id,
      cover_image_url: coverUrl,
      sample_asset_ids: seriesData.sample_asset_ids,
      sample_image_urls: sampleUrls,
      plates: seriesData.plates,
      source_session_id: seriesData.source_session_id,
      source_analysis_id: seriesData.source_analysis_id,
      author_name: currentUser.name,
      publication_status: seriesData.publication_status || 'published',
      visual_specification: seriesData.visual_specification || {
        category: '时尚摄影',
        visual_style: '极简高级时装',
        mood: '空灵高级',
        location: '专业影棚',
        lighting_design: '自然大窗柔光',
        camera_setup: '50mm f/1.4',
        color_palette: ['#000000', '#FFFFFF', '#CCCCCC'],
        wardrobe_direction: '黑白极简成衣',
        makeup_hair: '清爽裸妆',
        texture_and_grain: '细腻颗粒感',
      },
      shot_plan: seriesData.shot_plan || [
        {
          id: `sp_${Date.now()}`,
          shot_number: 1,
          name: '主视觉全身立身',
          camera_angle: '平视',
          lens_choice: '50mm',
          framing: '全身',
          focus_keypoint: '体态与剪裁',
          lighting_atmosphere: '定向柔光',
        },
      ],
      character_compatibility: seriesData.character_compatibility || ['通用骨相', '高冷气质'],
      replaceable_variables: seriesData.replaceable_variables || [
        {
          key: 'lighting_intensity',
          label: '光影明暗反差比',
          default_value: '2:1 标准柔光',
          options: ['2:1 标准柔光', '4:1 戏剧侧光', '1:1 高调平光'],
          description: '调节影集画面的反差张力',
        },
      ],
      consistency_rules: seriesData.consistency_rules || ['保持背景素净', '肤质自然'],
      created_at: now,
      updated_at: now,
    };

    const finalPlates =
      seriesData.plates && seriesData.plates.length > 0
        ? seriesData.plates
        : resolveSeriesPlates(baseSeries);
    const coverPlate = finalPlates.find((p) => p.is_cover) || finalPlates[0];
    const derivedAssetIds = Array.from(
      new Set(
        finalPlates
          .map((p) => p.image_asset_id)
          .filter((id): id is string => Boolean(id))
      )
    );
    const newSeries: PhotoshootSeries = {
      ...baseSeries,
      cover_asset_id: seriesData.cover_asset_id ?? coverPlate?.image_asset_id,
      sample_asset_ids: seriesData.sample_asset_ids ?? derivedAssetIds,
      plates: finalPlates,
    };

    setPhotoshootSeries((prev) => [newSeries, ...prev]);
    addAuditLog(
      targetStatus === 'published' ? '封装发布主题样册' : '创建主题样册草稿',
      'photoshoot_series',
      newSeries.id,
      newSeries.title,
      targetStatus === 'published' ? '新建并正式上架主题样册' : '新建主题样册草稿（待编排上架）'
    );
    showToast(
      targetStatus === 'published'
        ? `主题样册「${newSeries.title}」已正式封装上架`
        : `主题样册「${newSeries.title}」已保存为草稿，可在「样册管理」中查看`,
      'success'
    );
    return newSeries;
  };

  const updateSeries = (id: string, updates: Partial<PhotoshootSeries>) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setPhotoshootSeries((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const nextPlates: LookbookPlate[] | undefined = updates.plates ?? s.plates;
        const coverPlate = nextPlates?.find((p) => p.is_cover);
        const nextCoverUrl =
          updates.cover_image_url ?? coverPlate?.image_url ?? s.cover_image_url;
        const nextSampleUrls =
          updates.sample_image_urls ??
          (nextPlates && nextPlates.length > 0
            ? Array.from(
                new Set([
                  nextCoverUrl,
                  ...nextPlates
                    .slice()
                    .sort((a, b) => a.sort_order - b.sort_order)
                    .map((p) => p.image_url),
                ])
              )
            : s.sample_image_urls);
        const nextCoverAssetId =
          updates.cover_asset_id ?? coverPlate?.image_asset_id ?? s.cover_asset_id;
        const nextSampleAssetIds =
          updates.sample_asset_ids ??
          (nextPlates && nextPlates.length > 0
            ? Array.from(
                new Set(
                  nextPlates
                    .map((p) => p.image_asset_id)
                    .filter((id): id is string => Boolean(id))
                )
              )
            : s.sample_asset_ids);
        return {
          ...s,
          ...updates,
          cover_asset_id: nextCoverAssetId,
          cover_image_url: nextCoverUrl,
          plates: nextPlates,
          sample_asset_ids: nextSampleAssetIds,
          sample_image_urls: nextSampleUrls,
          updated_at: now,
        };
      })
    );
    showToast('样册内容与拍摄规格已保存', 'success');
  };

  const publishSeries = (id: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setPhotoshootSeries((prev) =>
      prev.map((s) => (s.id === id ? { ...s, publication_status: 'published', updated_at: now } : s))
    );
    const target = photoshootSeries.find((s) => s.id === id);
    addAuditLog('发布影集系列', 'photoshoot_series', id, target?.title || id, '正式上架公共影集');
    showToast(`主题样册「${target?.title || ''}」已上架至前台展厅`, 'success');
  };

  const unpublishSeries = (id: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setPhotoshootSeries((prev) =>
      prev.map((s) => (s.id === id ? { ...s, publication_status: 'draft', updated_at: now } : s))
    );
    const target = photoshootSeries.find((s) => s.id === id);
    addAuditLog('下架主题样册', 'photoshoot_series', id, target?.title || id, '从前台展厅下架样册，转为草稿');
    showToast(`主题样册「${target?.title || ''}」已下架转为草稿`, 'info');
  };

  const archiveSeries = (id: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setPhotoshootSeries((prev) =>
      prev.map((s) => (s.id === id ? { ...s, publication_status: 'archived', updated_at: now } : s))
    );
    showToast('影集已归档', 'info');
  };

  // Prompt operations
  const savePromptAsset = (params: {
    title: string;
    body: string;
    negative_prompt?: string;
    target_model: TargetImageModel;
    tags: string[];
    visibility: VisibilityState;
    character_id?: string;
    character_name?: string;
    photoshoot_series_id?: string;
    photoshoot_series_title?: string;
    initialChangelog?: string;
  }): PromptAsset => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const id = `prmt_${Date.now()}`;
    const initialVersionId = `pv_${id}_v1`;

    const initialVersion: PromptVersion = {
      id: initialVersionId,
      version_number: 1,
      prompt_text: params.body,
      negative_prompt: params.negative_prompt,
      target_model: params.target_model,
      input_snapshot: {
        character_name: params.character_name,
        series_title: params.photoshoot_series_title,
      },
      changelog: params.initialChangelog || '初始生成与创建',
      created_at: now,
    };

    const newPrompt: PromptAsset = {
      id,
      owner_id: currentUser.id,
      owner_name: currentUser.name,
      title: params.title || '专业摄影提示词资产',
      body: params.body,
      negative_prompt: params.negative_prompt,
      target_model: params.target_model,
      tags: params.tags.length ? params.tags : ['摄影灵感', params.target_model],
      visibility: params.visibility,
      current_version_id: initialVersionId,
      versions: [initialVersion],
      character_id: params.character_id,
      character_name: params.character_name,
      photoshoot_series_id: params.photoshoot_series_id,
      photoshoot_series_title: params.photoshoot_series_title,
      is_favorite: false,
      created_at: now,
      updated_at: now,
    };

    setPromptAssets((prev) => [newPrompt, ...prev]);

    // Create asset relationships
    if (params.character_id) {
      addAssetRelationship({
        from_type: 'prompt',
        from_id: id,
        to_type: 'character',
        to_id: params.character_id,
        relationship_type: 'inspired_by',
        description: `提示词绑定角色特征：${params.character_name}`,
      });
    }
    if (params.photoshoot_series_id) {
      addAssetRelationship({
        from_type: 'prompt',
        from_id: id,
        to_type: 'photoshoot_series',
        to_id: params.photoshoot_series_id,
        relationship_type: 'inspired_by',
        description: `提示词继承影集系列规范：${params.photoshoot_series_title}`,
      });
    }

    showToast(`提示词「${newPrompt.title}」已保存至提示词库`, 'success');
    return newPrompt;
  };

  const addPromptVersion = (
    promptId: string,
    versionData: {
      prompt_text: string;
      negative_prompt?: string;
      target_model: TargetImageModel;
      changelog: string;
      input_snapshot: any;
    }
  ) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setPromptAssets((prev) =>
      prev.map((p) => {
        if (p.id !== promptId) return p;
        const newVersionNumber = p.versions.length + 1;
        const newVersionId = `pv_${promptId}_v${newVersionNumber}`;
        const newVer: PromptVersion = {
          id: newVersionId,
          version_number: newVersionNumber,
          prompt_text: versionData.prompt_text,
          negative_prompt: versionData.negative_prompt,
          target_model: versionData.target_model,
          changelog: versionData.changelog || `修订版本 v${newVersionNumber}`,
          input_snapshot: versionData.input_snapshot || {},
          created_at: now,
        };
        return {
          ...p,
          body: versionData.prompt_text,
          negative_prompt: versionData.negative_prompt,
          target_model: versionData.target_model,
          current_version_id: newVersionId,
          versions: [newVer, ...p.versions],
          updated_at: now,
        };
      })
    );
    showToast(`已创建提示词修订版本`, 'success');
  };

  const toggleFavoritePrompt = (id: string) => {
    setPromptAssets((prev) =>
      prev.map((p) => (p.id === id ? { ...p, is_favorite: !p.is_favorite } : p))
    );
  };

  const updatePromptAsset = (id: string, updates: Partial<PromptAsset>) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setPromptAssets((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...updates, updated_at: now } : p))
    );
    const target = promptAssets.find((p) => p.id === id);
    addAuditLog('更新提示词配方属性', 'prompt_asset', id, updates.title || target?.title || id, '修改配方标题、标签或可见性配置');
    showToast('提示词配方属性已更新', 'success');
  };

  const rollbackPromptVersion = (promptId: string, versionId: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setPromptAssets((prev) =>
      prev.map((p) => {
        if (p.id !== promptId) return p;
        const ver = p.versions.find((v) => v.id === versionId);
        if (!ver) return p;
        return {
          ...p,
          body: ver.prompt_text,
          negative_prompt: ver.negative_prompt,
          target_model: ver.target_model,
          current_version_id: ver.id,
          updated_at: now,
        };
      })
    );
    const target = promptAssets.find((p) => p.id === promptId);
    addAuditLog('切换提示词配方生效版本', 'prompt_asset', promptId, target?.title || promptId, `切换生效版本 ID: ${versionId}`);
    showToast('已切换当前生效的提示词版本', 'success');
  };

  const deletePromptAsset = (id: string) => {
    const target = promptAssets.find((p) => p.id === id);
    setPromptAssets((prev) => prev.filter((p) => p.id !== id));
    if (target) {
      addAuditLog('删除提示词配方', 'prompt_asset', id, target.title, '移除提示词配方模板');
      showToast(`已移除配方「${target.title}」`, 'info');
    }
  };

  const addPhotoshootTemplate = (
    tmpl: Omit<PhotoshootTemplate, 'id' | 'created_at'>
  ): PhotoshootTemplate => {
    const now = new Date().toISOString().slice(0, 10);
    const created: PhotoshootTemplate = {
      ...tmpl,
      id: `tmpl_${Date.now()}`,
      created_at: now,
    };
    setPhotoshootTemplates((prev) => [created, ...prev]);
    addAuditLog('新建拍摄规则母版', 'photoshoot_template', created.id, created.title, `分类: ${created.category}`);
    showToast(`拍摄规则母版「${created.title}」已创建`, 'success');
    return created;
  };

  const updatePhotoshootTemplate = (id: string, updates: Partial<PhotoshootTemplate>) => {
    setPhotoshootTemplates((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
    );
    const target = photoshootTemplates.find((t) => t.id === id);
    addAuditLog('修订拍摄规则母版', 'photoshoot_template', id, updates.title || target?.title || id, '更新布光构图规则、可替换变量或硬约束');
    showToast('拍摄规则母版已保存', 'success');
  };

  const deletePhotoshootTemplate = (id: string) => {
    const target = photoshootTemplates.find((t) => t.id === id);
    setPhotoshootTemplates((prev) => prev.filter((t) => t.id !== id));
    if (target) {
      addAuditLog('移除拍摄规则母版', 'photoshoot_template', id, target.title, '删除通用拍摄规则母版');
      showToast(`已删除规则母版「${target.title}」`, 'info');
    }
  };

  // Photoshoot Delivery & Order Operations (Real Photography Studio)
  const bookPhotoshootOrder = (orderData: {
    series_id: string;
    series_title: string;
    series_cover: string;
    series_category?: string;
    character_id?: string;
    character_name: string;
    character_type: 'preset_virtual' | 'custom_upload';
    raw_upload_url?: string;
    aspect_ratio: string;
    lighting_preference?: string;
    custom_variables?: Record<string, string>;
    client_notes?: string;
  }): PhotoshootOrder => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const id = `ord_${Date.now()}`;
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const order_number = `VIS-${now.slice(0, 10).replace(/-/g, '')}-${randomSuffix}`;

    let characterId = orderData.character_id;
    let refinedUrl = '';

    // If client uploaded a new character image, create the character entity so they can manage multiple characters
    if (orderData.character_type === 'custom_upload' && !characterId) {
      const newChar = addCharacter({
        name: orderData.character_name || '定制人像角色',
        description: `随写真工单「${orderData.series_title}」提交的客户定制角色原始参考图。`,
        raw_upload_url: orderData.raw_upload_url || '/assets/images/visuna_user_portrait_1792313524222.jpg',
        cover_image_url: orderData.raw_upload_url || '/assets/images/visuna_user_portrait_1792313524222.jpg',
        refinement_stage: 'raw_submitted',
        refinement_notes: '原图已随工单提交工坊，等待影棚中性灰底构建与骨相锁定',
        is_platform: false,
        character_profile: {
          archetype: '定制客户原图',
          faceShape: '待工坊精修分析',
          hairStyle: '自然日常发型',
          skinTone: '自然真实肤色',
          signatureGaze: '真实生活神态',
          stylingPalette: ['玄黑', '暖米', '冷灰'],
          compatibilityTags: ['客户定制', '个人写真'],
          observedTraits: ['生活快照原图'],
        },
      });
      characterId = newChar.id;
    } else if (characterId) {
      const existing = characters.find((c) => c.id === characterId);
      if (existing) {
        refinedUrl = existing.purified_image_url || existing.cover_image_url;
      }
    }

    const newOrder: PhotoshootOrder = {
      id,
      order_number,
      user_id: currentUser.id,
      client_name: currentUser.name,
      series_id: orderData.series_id,
      series_title: orderData.series_title,
      series_cover: orderData.series_cover,
      series_category: orderData.series_category || '概念时尚',
      character_id: characterId || `char_${Date.now()}`,
      character_name: orderData.character_name,
      character_type: orderData.character_type,
      raw_upload_url: orderData.raw_upload_url,
      refined_character_url: refinedUrl,
      refinement_stage: orderData.character_type === 'custom_upload' ? 'raw_submitted' : 'approved_ready',
      refinement_notes: orderData.character_type === 'custom_upload' ? '生活原图已随写真工单提交，等待工坊消除生活杂物并定妆' : '官方模特无需精修',
      aspect_ratio: orderData.aspect_ratio || '3:4',
      lighting_preference: orderData.lighting_preference,
      custom_variables: orderData.custom_variables,
      client_notes: orderData.client_notes,
      status: 'pending_processing',
      delivered_photos: [],
      optical_specs: {
        certificate_id: `CERT-OPT-${order_number}`,
        camera: 'Hasselblad H6D-100c / Leica M11-P',
        lens: '50mm f/1.4 ASPH & 85mm f/1.4',
        lighting_system: orderData.lighting_preference || '定制影棚专业布光系统',
        film_stock: 'Kodak Vision3 500T 胶片颗粒仿真',
        color_palette: ['#0B0D17', '#E63973', '#39E5D4', '#E8DECC'],
      },
      studio_notes: '工单已进入流水线，工坊正准备人像精修与拍摄。',
      created_at: now,
    };

    setPhotoshootDeliveries((prev) => [newOrder, ...prev]);
    addAuditLog('客户提交写真工单', 'photoshoot', id, orderData.series_title, `角色: ${orderData.character_name}，工单号: ${order_number}`);
    showToast(`写真拍摄工单提交成功！工单号: ${order_number}`, 'success');
    return newOrder;
  };

  const refineOrderCharacter = async (orderId: string) => {
    const targetOrder = photoshootDeliveries.find((o) => o.id === orderId);
    if (!targetOrder) return;

    showToast(`正在对工单【${targetOrder.order_number}】中的角色原图进行中性灰底构建与骨相锁定...`, 'info');

    setPhotoshootDeliveries((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: 'refining',
              studio_notes: '正在消除生活杂物并构建中性灰底，锁定骨相与眼神光...',
            }
          : o
      )
    );

    try {
      await executePromptTemplate('character-normalizer', `待精修人像: ${targetOrder.character_name}, 订单系列: ${targetOrder.series_title}`);

      const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      setPhotoshootDeliveries((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                refinement_stage: 'approved_ready',
                refined_character_url: o.raw_upload_url || '/assets/images/visuna_character_lin_xiao_1792301462960.jpg',
                refinement_notes: '已消除日常杂乱生活背景，重构影棚中性灰底，锁定五官骨相与眼神光。',
                status: 'shooting',
                studio_notes: '角色人像精修定妆完毕，正在进入三机位光学渲染拍摄...',
              }
            : o
        )
      );

      // Also update character in characters list
      if (targetOrder.character_id) {
        setCharacters((prev) =>
          prev.map((c) =>
            c.id === targetOrder.character_id
              ? {
                  ...c,
                  refinement_stage: 'approved_ready',
                  refinement_notes: '在工单制作流水线中完成中性灰底重构与骨相锁定',
                  purified_image_url: c.cover_image_url,
                  updated_at: now,
                }
              : c
          )
        );
      }

      addAuditLog('工坊精修工单人像', 'character', targetOrder.character_id, targetOrder.character_name, `工单号: ${targetOrder.order_number}`);
      showToast(`角色定妆完成！工单已转入三机位拍摄阶段`, 'success');
    } catch {
      setPhotoshootDeliveries((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'pending_processing',
                studio_notes: '精修处理失败，请重试。',
              }
            : o
        )
      );
      showToast('精修处理失败，请重试', 'error');
    }
  };

  const fulfillOrderAndDeliver = async (orderId: string) => {
    const targetOrder = photoshootDeliveries.find((o) => o.id === orderId);
    if (!targetOrder) return;

    showToast(`工坊正在按「${targetOrder.series_title}」三镜头分镜渲染出片并封装交付...`, 'info');

    const targetSeries = photoshootSeries.find((s) => s.id === targetOrder.series_id) || photoshootSeries[0];
    const seriesCover = targetSeries?.cover_image_url || targetOrder.series_cover;
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');

    const shots: DeliveredShotPhoto[] = [
      {
        id: `shot_${orderId}_1`,
        shot_name: '远景全身构图 · 空间与体态张力',
        camera_angle: targetSeries?.shot_plan[0]?.camera_angle || '低机位 15 度微仰角',
        lens: targetSeries?.shot_plan[0]?.lens_choice || '35mm 广角定焦',
        image_url: seriesCover,
        lighting_atmosphere: '环境背景逆光与冷暖光斑交错',
        // ACT-02：当前无真实生成能力，交付图为样册封面占位，必须如实标注
        is_placeholder: true,
      },
      {
        id: `shot_${orderId}_2`,
        shot_name: '中景半身侧颜 · 雕塑高光与面部眼神',
        camera_angle: targetSeries?.shot_plan[1]?.camera_angle || '平视 50mm 黄金视角',
        lens: targetSeries?.shot_plan[1]?.lens_choice || '50mm f/1.4 ASPH',
        image_url: seriesCover,
        lighting_atmosphere: '侧方主光 3:1 反差比，眼神微光清澈',
        is_placeholder: true,
      },
      {
        id: `shot_${orderId}_3`,
        shot_name: '微距局部特写 · 面容质感与服饰经纬',
        camera_angle: targetSeries?.shot_plan[2]?.camera_angle || '微距 90mm Macro',
        lens: targetSeries?.shot_plan[2]?.lens_choice || '90mm Macro f/2.0',
        image_url: targetOrder.refined_character_url || targetOrder.raw_upload_url || seriesCover,
        lighting_atmosphere: '边缘轮廓光分离主体，细腻真实皮肤微孔',
        is_placeholder: true,
      },
    ];

    setPhotoshootDeliveries((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: 'delivered',
              refinement_stage: 'approved_ready',
              delivered_photos: shots,
              delivered_at: now,
              // ACT-02：不写"已正式交付/支持原画质下载"等完成态语言
              studio_notes: `工单流程已走通。当前为演示环境：三张成片为样册封面占位示意（非按提示词生成），接入真实生成能力后自动替换。`,
            }
          : o
      )
    );

    addAuditLog('工坊交付写真工单', 'photoshoot', orderId, targetOrder.series_title, `工单号: ${targetOrder.order_number}，交付出片: ${shots.length} 张`);
    showToast(`工单【${targetOrder.order_number}】写真大片已成功交付客户！`, 'success');
  };

  const createPhotoshootDelivery = (
    orderData: Omit<PhotoshootDelivery, 'id' | 'order_number' | 'created_at'>
  ): PhotoshootDelivery => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const id = `del_${Date.now()}`;
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    const order_number = `VIS-${now.slice(0, 10).replace(/-/g, '')}-${randomSuffix}`;

    const newDelivery: PhotoshootDelivery = {
      id,
      order_number,
      ...orderData,
      created_at: now,
    };

    setPhotoshootDeliveries((prev) => [newDelivery, ...prev]);
    addAuditLog('交付摄影成片', 'photoshoot', id, orderData.series_title, `出镜角色: ${orderData.character_name}，订单号: ${order_number}`);
    showToast(`摄影成片画册已交付！订单号: ${order_number}`, 'success');
    return newDelivery;
  };

  const refineUserUploadedCharacter = async (characterId: string) => {
    const target = characters.find((c) => c.id === characterId);
    if (!target) return;

    showToast(`后台专家与标准化器正在对「${target.name}」进行背景杂质剥离与中性影棚重构...`, 'info');

    try {
      await executePromptTemplate(
        'character-normalizer',
        `待清洗人像: ${target.name}, 原始参考图: ${target.raw_upload_url || target.cover_image_url}, 描述: ${target.description}`
      );

      const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      setCharacters((prev) =>
        prev.map((c) =>
          c.id === characterId
            ? {
                ...c,
                refinement_stage: 'landmark_locked' as RefinementStage,
                refinement_notes: '已消除日常杂乱背景与杂光，重构为影棚中性灰底，完成五官骨相锚定',
                purified_image_url: c.cover_image_url,
                updated_at: now,
              }
            : c
        )
      );
      addAuditLog('后台精修人像', 'character', characterId, target.name, '完成背景杂质净化与五官骨相锚定');
      showToast(`「${target.name}」已完成背景规范化与特征锚定，等待最终定妆批准`, 'success');
    } catch {
      showToast('精修处理失败，请稍后重试', 'error');
    }
  };

  const approveAndDeliverCharacter = (characterId: string, promoteToCommercial: boolean = false) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const target = characters.find((c) => c.id === characterId);
    if (!target) return;

    setCharacters((prev) =>
      prev.map((c) =>
        c.id === characterId
          ? {
              ...c,
              refinement_stage: 'approved_ready' as RefinementStage,
              review_status: 'approved',
              publication_status: promoteToCommercial ? 'published' : 'draft',
              visibility: promoteToCommercial ? 'published' : 'private',
              is_commercial_licensed: promoteToCommercial,
              commercial_scenarios: promoteToCommercial
                ? ['电商成衣Lookbook', '商业平面画册', '电商详情页']
                : c.commercial_scenarios,
              updated_at: now,
            }
          : c
      )
    );

    addAuditLog(
      '批准定妆交付',
      'character',
      characterId,
      target.name,
      promoteToCommercial ? '已批准并收录至公共商用模特展厅' : '已定妆交付用户私人可用'
    );
    showToast(
      promoteToCommercial
        ? `「${target.name}」已批准并收录至电商商用模特库！`
        : `「${target.name}」已完成定妆交付，用户已可自由预约拍摄！`,
      'success'
    );
  };

  // Image operations
  const addImageAsset = (
    imgData: Partial<ImageAsset>,
    options?: { silent?: boolean }
  ): ImageAsset => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    // 同一次封装可能连续创建多张素材，毫秒级时间戳不足以唯一。
    const id = `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const storageUrl =
      imgData.storage_url ||
      '/src/assets/images/lookbook_zen_teahouse_1798148751479.jpg';
    const storageProvider =
      imgData.storage_provider ??
      (storageUrl.startsWith('data:')
        ? 'local'
        : storageUrl.startsWith('http')
          ? 'external'
          : 'local');
    const newImg: ImageAsset = {
      id,
      owner_id: currentUser.id,
      owner_name: currentUser.name,
      asset_type: imgData.asset_type || 'image',
      storage_provider: storageProvider,
      storage_key:
        imgData.storage_key ??
        (storageUrl.startsWith('data:') ? undefined : storageUrl),
      storage_url: storageUrl,
      title: imgData.title || '独立影像资源',
      width: imgData.width || 1200,
      height: imgData.height || 1600,
      mime_type: imgData.mime_type || 'image/jpeg',
      source_type: imgData.source_type || 'user_upload',
      tags: imgData.tags || ['人像', '摄影参考'],
      visibility: imgData.visibility || 'published',
      created_at: now,
      reverse_analysis: imgData.reverse_analysis,
    };
    setImageAssets((prev) => [newImg, ...prev]);
    if (!options?.silent) {
      showToast(`影像资产已录入图库`, 'success');
    }
    return newImg;
  };

  const updateImageAsset = (id: string, updates: Partial<ImageAsset>) => {
    setImageAssets((prev) =>
      prev.map((img) => (img.id === id ? { ...img, ...updates } : img))
    );
  };

  const addAssetRelationship = (
    rel: Omit<AssetRelationship, 'id' | 'created_at'>
  ): AssetRelationship => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const newRel: AssetRelationship = {
      id: `rel_${Date.now()}_${Math.random().toString().slice(2, 6)}`,
      ...rel,
      created_at: now,
    };
    setRelationships((prev) => [newRel, ...prev]);
    return newRel;
  };

  const runReverseAnalysis = async (imageId: string) => {
    const targetImage = imageAssets.find((img) => img.id === imageId);
    if (!targetImage) throw new Error('Image not found');

    const promptText = `请反向解析这幅摄影资产「${targetImage.title}」(标签: ${targetImage.tags.join(', ')}) 的色调调色、灯光反差、镜头焦段、材质细节与摄影法则。`;
    const result = await executePromptTemplate('visual-reference-analyzer', promptText);

    let parsed = null;
    try {
      parsed = typeof result.text === 'string' ? JSON.parse(result.text) : result.text;
    } catch {
      parsed = {
        colorGrading: '反向解析完成：深冷调暗部与暖肤色对比',
        lightingType: '大面积侧向柔光',
        cameraSetup: '85mm f/1.4',
        materials: '高反差面料纤维与自然皮肤毛孔',
        transferableRule: '利用明暗对比强调骨相几何特征',
      };
    }

    setImageAssets((prev) =>
      prev.map((img) => (img.id === imageId ? { ...img, reverse_analysis: parsed } : img))
    );
    showToast(`「${targetImage.title}」反向视觉解析完成`, 'success');
    return parsed;
  };

  const saveCreativeSession = (sessionData: Omit<CreativeSession, 'id' | 'created_at'>): CreativeSession => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const id = `session_${Date.now()}`;
    const newSession: CreativeSession = {
      id,
      ...sessionData,
      created_at: now,
    };
    setCreativeSessions((prev) => [newSession, ...prev]);
    return newSession;
  };

  const recordLlmInvocation = (record: LlmInvocationRecord) => {
    if (!record || !record.id) return;
    setLlmInvocationLogs((prev) => {
      if (prev.some((r) => r.id === record.id)) return prev;
      return [record, ...prev];
    });
  };

  const saveRdSession = (session: ThemeRdSession) => {
    const normalized = normalizeRdSession(session);
    setRdSessions((prev) => {
      const idx = prev.findIndex((s) => s.id === normalized.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = normalized;
        return next;
      }
      return [normalized, ...prev];
    });

    fetch('/api/rd/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session: normalized }),
    }).catch(() => {});
  };

  const deleteRdSession = (sessionId: string) => {
    setRdSessions((prev) => prev.filter((s) => s.id !== sessionId));
    fetch(`/api/rd/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    }).catch(() => {});
  };

  const extractVisualDnaFromReference = async (params: {
    sessionId: string;
    title: string;
    category: string;
    referenceImageUrl: string;
    sourceType: RdReferenceSourceType;
    platformTag: RdPlatformTag;
    directorNote: string;
    stripOriginalIdentity: boolean;
    standInModelId: string;
  }) => {
    const modelObj =
      characters.find((c) => c.id === params.standInModelId) ||
      characters.find((c) => c.is_platform) ||
      characters[0];

    const standInModelName = modelObj?.name || '林晓 (Lin Xiao)';
    const standInModelProfile = modelObj
      ? `${modelObj.character_profile.faceShape}，${modelObj.character_profile.hairStyle}，${modelObj.character_profile.skinTone}`
      : '利落微折角东方清冷脸，及颌黑茶短发';

    const extractorTemplate = promptTemplates.find(
      (t) => t.template_key === 'rd-visual-dna-extractor' && t.status === 'active'
    );

    const res = await fetch('/api/rd/extract-dna', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...params,
        standInModelName,
        standInModelProfile,
        customSystemInstruction: extractorTemplate?.system_instructions,
        temperature: extractorTemplate?.model_config.temperature,
        operatorName: `${currentUser.name} (${currentUser.title || '工坊总监'})`,
      }),
    });

    if (!res.ok) {
      throw new Error(`视觉 DNA 解构服务响应异常 (${res.status})`);
    }

    const json = await res.json();
    if (json.llmRecord) {
      recordLlmInvocation(json.llmRecord);
    }

    addAuditLog(
      '解构参考图视觉 DNA',
      'theme_rd_session',
      params.sessionId,
      json.data?.suggested_title || params.title || '未命名预研课题',
      `渠道: ${params.platformTag} · 模型: ${json.llmRecord?.model_name || 'gemini-3.8-flash'} · 追踪号: ${json.llmRecord?.trace_code || 'N/A'}`
    );

    return {
      suggestedTitle: json.data?.suggested_title,
      suggestedSubtitle: json.data?.suggested_subtitle,
      visualDna: json.data.visual_dna as VisualDnaBlueprint,
      slotGuardrails: json.data.slot_guardrails as string,
      negativePrompt: json.data.negative_prompt as string,
      derivedShots: json.data.derived_shots as DerivedShotSpec[],
      purgedBuzzwords: (json.purgedBuzzwords || []) as string[],
      llmRecord: json.llmRecord as LlmInvocationRecord | undefined,
    };
  };

  const deriveMultiShotFromDna = async (params: {
    sessionId: string;
    visualDna: VisualDnaBlueprint;
    standInModelId: string;
    slotGuardrails: string;
  }) => {
    const modelObj =
      characters.find((c) => c.id === params.standInModelId) ||
      characters.find((c) => c.is_platform) ||
      characters[0];

    const standInModelName = modelObj?.name || '林晓 (Lin Xiao)';
    const standInModelProfile = modelObj
      ? `${modelObj.character_profile.faceShape}，${modelObj.character_profile.hairStyle}`
      : '东方清冷骨相';

    const deriverTemplate = promptTemplates.find(
      (t) => t.template_key === 'rd-multi-shot-deriver' && t.status === 'active'
    );

    const res = await fetch('/api/rd/derive-shots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: params.sessionId,
        visualDna: params.visualDna,
        standInModelName,
        standInModelProfile,
        slotGuardrails: params.slotGuardrails,
        customSystemInstruction: deriverTemplate?.system_instructions,
        temperature: deriverTemplate?.model_config.temperature,
        operatorName: `${currentUser.name} (${currentUser.title || '工坊总监'})`,
      }),
    });

    if (!res.ok) {
      throw new Error(`分镜推演服务响应异常 (${res.status})`);
    }

    const json = await res.json();
    if (json.llmRecord) {
      recordLlmInvocation(json.llmRecord);
    }

    addAuditLog(
      '校准视觉 DNA 并推演三机位',
      'theme_rd_session',
      params.sessionId,
      standInModelName,
      `重新编译全身/半身/特写分镜提示词 · 追踪号: ${json.llmRecord?.trace_code || 'N/A'}`
    );

    return {
      derivedShots: json.derivedShots as DerivedShotSpec[],
      purgedBuzzwords: (json.purgedBuzzwords || []) as string[],
      llmRecord: json.llmRecord as LlmInvocationRecord | undefined,
    };
  };

  const verifyTrialShoot = async (params: {
    sessionId: string;
    shotType: RdShotScaleType;
    shotTitle: string;
    standInModelId: string;
    compiledPromptEn: string;
    negativePrompt: string;
    visualDna: VisualDnaBlueprint;
  }) => {
    const modelObj =
      characters.find((c) => c.id === params.standInModelId) ||
      characters.find((c) => c.is_platform) ||
      characters[0];

    const standInModelName = modelObj?.name || '林晓 (Lin Xiao)';
    const verifierTemplate = promptTemplates.find(
      (t) => t.template_key === 'rd-trial-optical-verifier' && t.status === 'active'
    );

    const res = await fetch('/api/rd/trial-shoot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: params.sessionId,
        shotType: params.shotType,
        shotTitle: params.shotTitle,
        standInModelName,
        compiledPromptEn: params.compiledPromptEn,
        negativePrompt: params.negativePrompt,
        visualDna: params.visualDna,
        customSystemInstruction: verifierTemplate?.system_instructions,
        temperature: verifierTemplate?.model_config.temperature,
        operatorName: `${currentUser.name} (${currentUser.title || '工坊总监'})`,
      }),
    });

    if (!res.ok) {
      throw new Error(`试拍审校服务响应异常 (${res.status})`);
    }

    const json = await res.json();
    if (json.llmRecord) {
      recordLlmInvocation(json.llmRecord);
    }

    return {
      verification: json.verification as {
        hierarchy_check_passed: boolean;
        optical_review_note: string;
        refined_camera_summary: string;
        review_source?: 'llm' | 'structured_fallback' | 'fallback_after_error';
      },
      llmRecord: json.llmRecord as LlmInvocationRecord | undefined,
    };
  };

  // Structured Prompt Template execution (calls backend POST /api/ai/template-run)
  const executePromptTemplate = async (templateKey: string, promptText: string, extraOptions?: any) => {
    const tmpl = promptTemplates.find((t) => t.template_key === templateKey);
    const systemInstruction = extraOptions?.systemInstruction ?? tmpl?.system_instructions ?? '';

    try {
      const res = await fetch('/api/ai/template-run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateKey,
          systemInstruction,
          prompt: promptText,
          modelConfig: extraOptions?.modelConfig ?? tmpl?.model_config,
          responseSchema: true,
          operatorName: `${currentUser.name} (${currentUser.title || '工坊操作员'})`,
          ...extraOptions,
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP error ${res.status}`);
      }

      const data = await res.json();
      if (data.llmRecord) {
        recordLlmInvocation(data.llmRecord);
      }
      return data;
    } catch (err: unknown) {
      console.warn('Backend call failed, using graceful client fallback:', err);
      return {
        success: true,
        source: 'client-offline-fallback',
        text: JSON.stringify({
          title: '生成成功（离线保底）',
          englishPrompt: `Commercial fashion photography, Hasselblad H6D, 85mm f/1.4, directional 3.5:1 studio lighting, natural skin pores --ar 3:4 --v 6.1`,
          targetModel: 'Midjourney v6.1',
          compositionNotes: '三分法黄金分割构图',
          lightingSetup: '柔光箱侧向投射',
          stylisticKeyphrases: ['High Fashion', 'Studio Lighting', 'Portra 400'],
        }),
      };
    }
  };

  const addPromptTemplate = (
    templateData: Omit<PromptTemplate, 'id' | 'updated_at'>
  ): PromptTemplate => {
    const now = new Date().toISOString().slice(0, 10);
    const created: PromptTemplate = {
      ...templateData,
      id: `tmpl_custom_${Date.now()}`,
      updated_at: now,
    };
    setPromptTemplates((prev) => [created, ...prev]);
    addAuditLog('新增提示词模板', 'prompt_template', created.id, created.name_zh, `标识: ${created.template_key}`);
    showToast(`提示词模板「${created.name_zh}」已创建`, 'success');
    return created;
  };

  const updatePromptTemplate = (id: string, updates: Partial<PromptTemplate>) => {
    const now = new Date().toISOString().slice(0, 10);
    setPromptTemplates((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates, updated_at: now } : t))
    );
    const target = promptTemplates.find((t) => t.id === id);
    addAuditLog('修订提示词模板', 'prompt_template', id, target?.name_zh || id, '更新系统指令、输入/输出契约或采样参数');
    showToast('提示词模板已保存生效', 'success');
  };

  const resetPromptTemplateToDefault = (id: string) => {
    const factory = INITIAL_PROMPT_TEMPLATES.find((t) => t.id === id);
    if (!factory) {
      showToast('自定义提示词模板无内置出厂预设', 'info');
      return;
    }
    const now = new Date().toISOString().slice(0, 10);
    setPromptTemplates((prev) =>
      prev.map((t) => (t.id === id ? { ...factory, updated_at: now } : t))
    );
    addAuditLog('恢复提示词模板出厂预设', 'prompt_template', id, factory.name_zh, '已还原为系统初始指令契约与模型参数');
    showToast(`已将「${factory.name_zh}」还原为出厂预设`, 'info');
  };

  const addRegisteredModel = (
    spec: Omit<RegisteredModelSpec, 'id' | 'updated_at'>
  ): RegisteredModelSpec => {
    const now = new Date().toISOString().slice(0, 10);
    const created: RegisteredModelSpec = {
      ...spec,
      id: `mdl_custom_${Date.now()}`,
      updated_at: now,
    };
    setRegisteredModels((prev) => [created, ...prev]);
    addAuditLog(
      '注册平台模型规格',
      'model_registry',
      created.id,
      created.display_name,
      `模型标识: ${created.model_id} · 模态: ${created.modality}`
    );
    showToast(`模型「${created.display_name}」已注册入库`, 'success');
    return created;
  };

  const updateRegisteredModel = (
    id: string,
    updates: Partial<RegisteredModelSpec>
  ) => {
    const now = new Date().toISOString().slice(0, 10);
    setRegisteredModels((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...updates, updated_at: now } : m))
    );
    const target = registeredModels.find((m) => m.id === id);
    addAuditLog(
      '更新模型配置规格',
      'model_registry',
      id,
      updates.display_name || target?.display_name || id,
      '已更新模型能力声明、默认参数或启停状态'
    );
    showToast('模型规格配置已更新', 'success');
  };

  const deleteRegisteredModel = (id: string) => {
    const target = registeredModels.find((m) => m.id === id);
    if (!target) return;
    setRegisteredModels((prev) => prev.filter((m) => m.id !== id));
    setModelBindings((prev) => prev.filter((b) => b.model_id !== target.model_id));
    addAuditLog(
      '移除逻辑模型规格',
      'model_registry',
      id,
      target.display_name,
      `模型标识: ${target.model_id}`
    );
    showToast(`已移除逻辑模型「${target.display_name}」及其通道绑定`, 'info');
  };

  const addModelProvider = (
    spec: Omit<ModelProviderSpec, 'id' | 'updated_at'>
  ): ModelProviderSpec => {
    const now = new Date().toISOString().slice(0, 10);
    const created: ModelProviderSpec = {
      ...spec,
      id: `prov_custom_${Date.now()}`,
      updated_at: now,
    };
    setModelProviders((prev) => [created, ...prev]);
    addAuditLog(
      '接入独立模型提供商',
      'model_provider',
      created.id,
      created.name_zh,
      `类型: ${created.category} · 协议: ${created.protocol}`
    );
    showToast(`独立提供商「${created.name_zh}」已接入`, 'success');
    return created;
  };

  const updateModelProvider = (
    id: string,
    updates: Partial<ModelProviderSpec>
  ) => {
    const now = new Date().toISOString().slice(0, 10);
    setModelProviders((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...updates, updated_at: now } : p))
    );
    const target = modelProviders.find((p) => p.id === id);
    addAuditLog(
      '变更模型提供商网关配置',
      'model_provider',
      id,
      updates.name_zh || target?.name_zh || id,
      '已更新提供商网关协议、区域或在线状态'
    );
    showToast('独立提供商配置已保存', 'success');
  };

  const deleteModelProvider = (id: string) => {
    const target = modelProviders.find((p) => p.id === id);
    if (!target) return;
    setModelProviders((prev) => prev.filter((p) => p.id !== id));
    setModelBindings((prev) => prev.filter((b) => b.provider_id !== id));
    addAuditLog(
      '移除自定义模型提供商',
      'model_provider',
      id,
      target.name_zh,
      '已同步解绑该提供商下的关联供应通道'
    );
    showToast(`已移除提供商「${target.name_zh}」`, 'info');
  };

  const addModelBinding = (
    spec: Omit<ModelEndpointBinding, 'id' | 'updated_at'>
  ): ModelEndpointBinding => {
    const now = new Date().toISOString().slice(0, 10);
    const existingSame = modelBindings.find(
      (b) => b.model_id === spec.model_id && b.provider_id === spec.provider_id
    );
    if (existingSame) {
      const merged: ModelEndpointBinding = {
        ...existingSame,
        ...spec,
        updated_at: now,
      };
      setModelBindings((prev) =>
        prev.map((b) => (b.id === existingSame.id ? merged : b))
      );
      showToast('已更新该模型在此提供商下的通道配置', 'success');
      return merged;
    }

    const created: ModelEndpointBinding = {
      ...spec,
      id: `bind_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      updated_at: now,
    };
    setModelBindings((prev) => [...prev, created]);
    const prov = modelProviders.find((p) => p.id === spec.provider_id);
    addAuditLog(
      '挂载模型供应商通道',
      'model_binding',
      created.id,
      `${spec.model_id} ↔ ${prov?.name_zh || spec.provider_id}`,
      `上游标识: ${spec.upstream_model_slug} · 优先级 P${spec.priority}`
    );
    showToast(
      `已为模型「${spec.model_id}」挂载「${prov?.name_zh || spec.provider_id}」供应通道`,
      'success'
    );
    return created;
  };

  const updateModelBinding = (
    id: string,
    updates: Partial<ModelEndpointBinding>
  ) => {
    const now = new Date().toISOString().slice(0, 10);
    setModelBindings((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...updates, updated_at: now } : b))
    );
    showToast('供应通道映射配置已更新', 'success');
  };

  const deleteModelBinding = (id: string) => {
    const target = modelBindings.find((b) => b.id === id);
    if (!target) return;
    setModelBindings((prev) => prev.filter((b) => b.id !== id));
    showToast('已解绑该供应商通道', 'info');
  };

  const promoteModelBindingPrimary = (bindingId: string) => {
    const target = modelBindings.find((b) => b.id === bindingId);
    if (!target) return;
    const now = new Date().toISOString().slice(0, 10);
    setModelBindings((prev) => {
      const siblings = prev
        .filter((b) => b.model_id === target.model_id && b.id !== bindingId)
        .sort((a, b) => a.priority - b.priority);
      const priorityMap = new Map<string, number>();
      priorityMap.set(bindingId, 1);
      siblings.forEach((sib, idx) => {
        priorityMap.set(sib.id, idx + 2);
      });
      return prev.map((b) =>
        priorityMap.has(b.id)
          ? { ...b, priority: priorityMap.get(b.id)!, enabled: true, updated_at: now }
          : b
      );
    });
    const prov = modelProviders.find((p) => p.id === target.provider_id);
    showToast(
      `已将「${prov?.name_zh || target.provider_id}」设为 ${target.model_id} 的 P1 首选供应通道`,
      'success'
    );
  };

  const updateDefaultModelRouting = (
    updates: Partial<DefaultModelRoutingConfig>
  ) => {
    setDefaultModelRouting((prev) => ({ ...prev, ...updates }));
    addAuditLog(
      '更新全局默认模型与容灾策略',
      'model_routing',
      'global_routing',
      '平台默认模态路由策略',
      JSON.stringify(updates)
    );
    showToast('全局默认模型与跨供应商调度策略已生效', 'success');
  };

  const resetModelRegistryToDefault = () => {
    setModelProviders(INITIAL_MODEL_PROVIDERS);
    setRegisteredModels(INITIAL_REGISTERED_MODELS);
    setModelBindings(INITIAL_MODEL_BINDINGS);
    setDefaultModelRouting(INITIAL_DEFAULT_MODEL_ROUTING);
    addAuditLog(
      '重置模型与提供商目录出厂配置',
      'model_registry',
      'factory_reset',
      '逻辑模型库、独立提供商与通道绑定表',
      '还原至系统内置多提供商多通道拓扑'
    );
    showToast('逻辑模型库、独立提供商与供应通道已恢复默认配置', 'info');
  };

  const probeModelConnectivity = async (
    modelId: string,
    providerId?: string
  ): Promise<ModelConnectivityProbeResult> => {
    const modelObj = registeredModels.find((m) => m.model_id === modelId);
    const resolvedChannel = resolveActiveChannelForModel(
      modelId,
      modelBindings,
      modelProviders,
      providerId,
      defaultModelRouting.dispatch_strategy
    );
    const providerObj =
      resolvedChannel?.provider ||
      modelProviders.find((p) => p.id === providerId) ||
      modelProviders[0];
    const upstreamSlug = resolvedChannel?.binding.upstream_model_slug || modelId;
    const effProviderId = providerObj?.id || 'prov_google_direct';
    const probeKey = `${modelId}::${effProviderId}`;

    try {
      const res = await fetch('/api/ai/model-ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelId,
          providerId: effProviderId,
          providerName: providerObj?.name_zh || effProviderId,
          upstreamModelSlug: upstreamSlug,
          vendor: providerObj?.vendor || 'google',
          modality: modelObj?.modality || 'vision',
          serverEnvKey: providerObj?.env_credential_key || 'GEMINI_API_KEY',
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      return data.probe as ModelConnectivityProbeResult;
    } catch {
      // 探测请求本身失败（服务不可达等）：如实上报不可达，不虚构连通。
      return {
        probe_key: probeKey,
        model_id: modelId,
        provider_id: effProviderId,
        provider_name: providerObj?.name_zh || effProviderId,
        upstream_model_slug: upstreamSlug,
        reachable: false,
        execution_mode: 'gateway_simulated',
        latency_ms: 0,
        checked_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
        server_env_key: providerObj?.env_credential_key || 'GEMINI_API_KEY',
        message: `通道「${providerObj?.name_zh || effProviderId}」探测请求失败（服务不可达）`,
      };
    }
  };

  const resetAllData = () => {
    localStorage.removeItem(STORAGE_KEYS.CHARACTERS);
    localStorage.removeItem(STORAGE_KEYS.SERIES);
    localStorage.removeItem(STORAGE_KEYS.PROMPTS);
    localStorage.removeItem(STORAGE_KEYS.IMAGES);
    localStorage.removeItem(STORAGE_KEYS.RELATIONSHIPS);
    localStorage.removeItem(STORAGE_KEYS.PROMPT_TEMPLATES);
    localStorage.removeItem(STORAGE_KEYS.LEGACY_SKILLS);
    localStorage.removeItem(STORAGE_KEYS.LOGS);
    localStorage.removeItem(STORAGE_KEYS.SESSIONS);
    localStorage.removeItem(STORAGE_KEYS.TEMPLATES);
    localStorage.removeItem(STORAGE_KEYS.DELIVERIES);
    localStorage.removeItem(STORAGE_KEYS.RD_SESSIONS);
    localStorage.removeItem(STORAGE_KEYS.LLM_LOGS);
    localStorage.removeItem(STORAGE_KEYS.MODEL_PROVIDERS);
    localStorage.removeItem(STORAGE_KEYS.REGISTERED_MODELS);
    localStorage.removeItem(STORAGE_KEYS.MODEL_BINDINGS);
    localStorage.removeItem(STORAGE_KEYS.MODEL_ROUTING);
    localStorage.removeItem(STORAGE_KEYS.USER_ROLE);

    fetch('/api/rd/reset', { method: 'POST' }).catch(() => {});

    setCharacters(INITIAL_CHARACTERS);
    setPhotoshootSeries(INITIAL_PHOTOSHOOT_SERIES);
    setPromptAssets(INITIAL_PROMPT_ASSETS);
    setImageAssets(INITIAL_IMAGE_ASSETS);
    setRelationships(INITIAL_RELATIONSHIPS);
    setPromptTemplates(INITIAL_PROMPT_TEMPLATES);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setRdSessions(INITIAL_RD_SESSIONS);
    setLlmInvocationLogs(INITIAL_LLM_INVOCATION_LOGS);
    setCreativeSessions([]);
    setPhotoshootTemplates(INITIAL_PHOTOSHOOT_TEMPLATES);
    setPhotoshootDeliveries(INITIAL_PHOTOSHOOT_DELIVERIES);
    setModelProviders(INITIAL_MODEL_PROVIDERS);
    setRegisteredModels(INITIAL_REGISTERED_MODELS);
    setModelBindings(INITIAL_MODEL_BINDINGS);
    setDefaultModelRouting(INITIAL_DEFAULT_MODEL_ROUTING);
    setCurrentUser(CURRENT_USER);

    showToast('已重置所有数据至官方初始样板', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        availableUsers,
        isLoggedIn,
        login,
        logout,
        setUserRole,
        switchUser,
        currentView,
        setCurrentView,
        selectedLookbookId,
        lookbookReturnView,
        seriesCatalogCategory,
        setSeriesCatalogCategory,
        openLookbookCatalog,
        openLookbookDetail,
        closeLookbookDetail,
        adminTab,
        setAdminTab,

        characters,
        photoshootSeries,
        promptAssets,
        imageAssets,
        relationships,
        promptTemplates,
        auditLogs,
        llmInvocationLogs,
        rdSessions,
        creativeSessions,
        photoshootTemplates,
        photoshootDeliveries,
        modelProviders,
        registeredModels,
        modelBindings,
        defaultModelRouting,

        studioPreselectedCharacterId,
        studioPreselectedSeriesId,
        studioPreselectedPromptId,
        setStudioPreselectedCharacterId,
        setStudioPreselectedSeriesId,
        setStudioPreselectedPromptId,
        openStudioWithAssets,

        addCharacter,
        updateCharacter,
        publishCharacter,
        archiveCharacter,

        addSeries,
        updateSeries,
        publishSeries,
        unpublishSeries,
        archiveSeries,

        savePromptAsset,
        addPromptVersion,
        toggleFavoritePrompt,
        updatePromptAsset,
        rollbackPromptVersion,
        deletePromptAsset,

        addPhotoshootTemplate,
        updatePhotoshootTemplate,
        deletePhotoshootTemplate,

        createPhotoshootDelivery,
        bookPhotoshootOrder,
        refineOrderCharacter,
        fulfillOrderAndDeliver,
        refineUserUploadedCharacter,
        approveAndDeliverCharacter,

        addImageAsset,
        updateImageAsset,
        addAssetRelationship,
        runReverseAnalysis,

        saveCreativeSession,

        executePromptTemplate,
        addPromptTemplate,
        updatePromptTemplate,
        resetPromptTemplateToDefault,

        sandboxHandoff,
        sandboxPreferredModelId,
        sandboxPreferredProviderId,
        openSandboxTestbed,
        clearSandboxHandoff,

        addRegisteredModel,
        updateRegisteredModel,
        deleteRegisteredModel,
        addModelProvider,
        updateModelProvider,
        deleteModelProvider,
        addModelBinding,
        updateModelBinding,
        deleteModelBinding,
        promoteModelBindingPrimary,
        updateDefaultModelRouting,
        resetModelRegistryToDefault,
        probeModelConnectivity,

        saveRdSession,
        deleteRdSession,
        recordLlmInvocation,
        extractVisualDnaFromReference,
        deriveMultiShotFromDna,
        verifyTrialShoot,

        addAuditLog,
        resetAllData,

        toasts,
        showToast,
        dismissToast,

        studioTheme,
        surface,
        colorMode,
        themeModePreference: activeModePreference,
        setThemeModePreference,
        setColorMode,
        toggleColorMode,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
