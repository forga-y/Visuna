/**
 * Visuna Common & Shared Types
 */

export type UserRole = 'admin' | 'user';

export type VisibilityState = 'private' | 'pending_review' | 'published' | 'archived';

export type ReviewStatus = 'not_submitted' | 'under_review' | 'approved' | 'rejected';

export type PublicationStatus = 'draft' | 'pending_review' | 'published' | 'archived';

export type TargetImageModel =
  | 'Midjourney v6.1'
  | 'Flux 1.1 Pro'
  | 'Stable Diffusion 3.5'
  | 'Imagen 3'
  | 'Gemini Nano Banana 2.1'
  | 'Gemini 3.1 Flash Image'
  | 'DALL-E 3'
  | (string & {});

export type RelationshipType = 
  | 'reference'
  | 'inspired_by'
  | 'generated_from'
  | 'reverse_analyzed_from'
  | 'showcase';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  avatarUrl: string;
  bio?: string;
  title?: string;
  tier?: string;
  organization?: string;
  studio_permissions?: string[];
  stats?: {
    custom_characters: number;
    total_orders: number;
    delivered_albums: number;
  };
}
