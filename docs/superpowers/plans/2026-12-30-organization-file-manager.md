# Company Workspace File Manager Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a private, company-scoped file manager to `/management/organizations` and make its JSON restore flow accept the existing ITAM and Service Access backup formats.

**Architecture:** Keep company data and file metadata scoped to the existing `management_data.organizations` records. Store uploaded files in a private Supabase Storage bucket, with metadata in a new `management_data.organization_files` table; all storage operations go through the authenticated management-data Edge Function. Support existing AES-GCM `SECURE-ARCHIVE-V1` envelopes and plain ITAM v3 / Service Access v2 JSON backups.

**Tech Stack:** Next.js App Router, React, Supabase Edge Functions, Supabase Postgres/Storage, Web Crypto AES-GCM, Node.js tests.

**Spec:** Approved conversation requirements for company-only storage and an Excel-like file manager inside each organization profile.

## Global Constraints

- Scope all UI and APIs to `/management/organizations`; do not change the standalone ITAM or Service Access data-persistence behavior.
- Keep organization data isolated by organization ID and require the existing `organizations` management permission.
- Keep the storage bucket private; do not expose public object URLs.
- Preserve existing encrypted-password handling and do not write credentials in plaintext to storage metadata or audit details.
- Do not deploy the Edge Function or apply production migrations as part of branch-only implementation.

## Review Focus

- Cross-company object access must fail even when a caller supplies another organization's file ID.
- Invalid, oversized, unsupported, or malformed uploads must not create metadata records.
- Rename and delete operations must affect only the selected company's object and metadata.
- Wrong backup passwords or malformed JSON must leave company records unchanged.
- Legacy plain ITAM v3 and Service Access v2 backups must be mapped without dropping account passwords or service addresses.

---

### Task 1: Secure company file storage contract

**Files:**
- Create: `supabase/migrations/20261230030000_organization_file_storage.sql`
- Create: `supabase/functions/management-data/index.ts`
- Test: `tests/organization-file-storage.test.mjs`

- [ ] Add a private `organization-files` bucket with a bounded file-size and allowlisted document MIME types.
- [ ] Add `management_data.organization_files` with organization FK cascade, object path, display name, category, MIME type, size, actor, and timestamps.
- [ ] Extend the management-data Edge Function with list, signed upload, signed download, rename, and delete operations; validate the session and organization ownership for every operation.
- [ ] Add behavioral tests for company isolation, unsupported file rejection, and private signed access.

### Task 2: Organization workspace file manager

**Files:**
- Modify: `app/api/management/data/route.ts`
- Modify: `app/management/organizations/organizations-client.tsx`
- Test: `tests/organization-file-manager.test.mjs`

- [ ] Add a Files tab and a table-style list with file type, name, category, size, upload date, and actions.
- [ ] Support upload, download, rename, delete, category filtering, and JSON preview; keep the list scoped to the selected company.
- [ ] Show ITAM and Service Access data as separate company workspaces; keep existing record editors intact.
- [ ] Test API action allowlisting and UI file-manager behavior through the project's test conventions.

### Task 3: Existing JSON backup compatibility

**Files:**
- Modify: `app/management/organizations/organizations-client.tsx`
- Test: `tests/organization-backup-compatibility.test.mjs`

- [ ] Decrypt existing `SECURE-ARCHIVE-V1` envelopes with PBKDF2-SHA256 / AES-256-GCM and accept the current management backup envelope.
- [ ] Parse plain ITAM v3 (`assets`, `printers`) and Service Access v2 (`sheets`, `data`) backups with an explicit unencrypted-file warning.
- [ ] Validate the entire backup and company identity before any write; preserve IDs and map service/account relationships safely.
- [ ] Test encrypted, plain, malformed, wrong-password, and cross-company cases.

### Task 4: Verification and handoff

- [ ] Run focused tests, the complete `npm test` suite, `npm run typecheck`, and `npm run build`.
- [ ] Review the final diff for unrelated changes and confirm no production deployment or migration was triggered.
- [ ] Report test results and provide the branch/preview reference; ask before any production rollout.
