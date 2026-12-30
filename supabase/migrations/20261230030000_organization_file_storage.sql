ALTER TABLE management_data.printers
  ADD COLUMN IF NOT EXISTS cartridge_model text;

CREATE TABLE IF NOT EXISTS management_data.organization_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES management_data.organizations(id) ON DELETE CASCADE,
  object_path text NOT NULL UNIQUE,
  display_name text NOT NULL,
  category text NOT NULL CHECK (category IN ('itam', 'service-access', 'network', 'server', 'other')),
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 52428800),
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS organization_files_org_created_idx
  ON management_data.organization_files (organization_id, created_at DESC);

ALTER TABLE management_data.organization_files ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE management_data.organization_files FROM PUBLIC, anon, authenticated;\nGRANT ALL ON TABLE management_data.organization_files TO service_role;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'organization-files',
  'organization-files',
  false,
  52428800,
  ARRAY[
    'application/json',
    'text/json',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'text/csv',
    'application/csv',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint',
    'text/plain',
    'image/png',
    'image/jpeg',
    'application/octet-stream'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;
