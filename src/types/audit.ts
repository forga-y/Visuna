export interface AuditLogItem {
  id: string;
  admin_name: string;
  action: string;
  target_type: string;
  target_id: string;
  target_name: string;
  details: string;
  created_at: string;
}
