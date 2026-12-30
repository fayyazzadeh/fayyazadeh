Plan: `docs/superpowers/plans/2026-12-30-organization-file-manager.md`

Task 1: implementation complete; migration and Edge Function source added. Focused upload-policy tests pass locally. Production migration/function deployment intentionally not applied.
Task 2: implementation complete; API action allowlist and organization file manager UI added. Full app typecheck/build still pending.
Task 3: implementation complete; encrypted SECURE-ARCHIVE-V1 and management envelopes, plain ITAM v3 / Service Access v2, and legacy ITAM array imports supported. Focused backup tests pass locally.
Task 4: pending final verification. The existing full test suite has three known unrelated failures in asset-management backup filename tests. A first CI run also exposed one malformed-backup assertion, which has since been fixed. Fresh preview build could not be started because the Vercel daily deployment quota was reached.
