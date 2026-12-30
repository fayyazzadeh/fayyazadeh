Plan: `docs/superpowers/plans/2026-12-30-organization-file-manager.md`

Task 1: complete. Added the private company file bucket, metadata table migration, server-side file operations, company ownership checks, permission checks, and audit events. Production migration/function deployment intentionally not applied.
Task 2: complete. Added the organization profile file-manager tab with upload, download, rename, delete, category filtering, JSON preview, and XLSX preview. Password-like fields are masked in previews.
Task 3: complete. Added restore support for current management backups, encrypted SECURE-ARCHIVE-V1 backups, plain ITAM v3 / Service Access v2 JSON, and legacy ITAM root-array backups. Import is a non-destructive upsert/merge.
Task 4: complete. Focused new tests: 12/12 pass. GitHub Actions verification: `npm run typecheck` passed and `npm run build` passed. Full test suite: 59/62 passed; 3 pre-existing unrelated failures remain in asset-management filename tests and the public /itam route assertion. No production migration, Edge Function deployment, or production deploy was performed.
