# Member Account Lifecycle Implementation Plan

> **For agentic workers:** Use the host's available task-by-task implementation workflow. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add secure deactivate, reactivate, and permanent-delete actions for ordinary management members.

**Architecture:** Keep authorization and lifecycle state transitions inside the existing `management-auth` Supabase Edge Function. Forward the new actions through the Next.js auth route and expose state-aware controls with a confirmation dialog in the members UI. Existing foreign keys already cascade sessions and set historical audit actor references to NULL on account deletion, preserving audit rows and their recorded usernames.

**Tech Stack:** Next.js 16, React 19, TypeScript, Supabase Edge Functions, Postgres, Node test runner.

## Global Constraints

- Work only on `feature/portal-monitoring-management-pages`; do not deploy the website to Production.
- `hd` and `pwmgmt` must not be deactivated or deleted; enforce this in the Edge Function, not only in the UI.
- Deactivation revokes active sessions and prevents new logins; reactivation preserves credentials and prior permissions.
- Permanent deletion requires explicit confirmation, removes the account and cascaded sessions, and preserves audit history.
- Keep existing user creation, listing, and password reset behavior intact.

---

### Task 1: Edge-function lifecycle operations

**Files:**
- Modify: `supabase/functions/management-auth/index.ts`
- Test: `tests/management-user-lifecycle.test.mjs`

**Interfaces:**
- Consumes: authenticated `sessionToken`, action, and target `userId`.
- Produces: `users-deactivate`, `users-activate`, and `users-delete` actions returning `{ success: true }` on success.

- [ ] **Step 1: Add focused failing tests**

Assert source-level contract for all three action handlers, super-admin protection, session revocation on deactivation, and audit metadata for deletion. These checks are a regression guard for the Edge Function entrypoint, whose Deno runtime is not available in the repository's Node test runner.

- [ ] **Step 2: Verify the relevant failure**

Run: `npm test -- --test-name-pattern="management member lifecycle"`
Expected: the new lifecycle contract tests fail because the action handlers are absent.

- [ ] **Step 3: Implement minimum behavior**

Require super-admin for each action. Resolve target by ID; return `user_not_found` when absent and `reserved_account` for `super_admin`, `hd`, or `pwmgmt`. Deactivation sets `is_active=false` and revokes all unrevoked sessions. Activation sets `is_active=true`. Deletion removes the account; the verified database foreign keys cascade sessions and set `audit_logs.admin_id` to NULL, retaining audit rows. Record actor and target identifiers in deletion audit metadata.

- [ ] **Step 4: Verify the focused pass**

Run the same focused test command; expect all lifecycle contract assertions to pass.

- [ ] **Step 5: Run the affected integration check**

Run: `node --test tests/management-user-lifecycle.test.mjs`; expect all lifecycle contract tests to pass. The full repository suite currently has three unrelated failures in asset filename and /itam route tests, observed before implementation.

- [ ] **Step 6: Commit the passing deliverable**

Commit the Edge Function and focused tests as `feat: add secure member lifecycle actions`.

### Task 2: Next.js API forwarding

**Files:**
- Modify: `app/api/management/auth/route.ts`
- Test: `tests/management-user-lifecycle.test.mjs`

**Interfaces:**
- Consumes: the three lifecycle actions and a target `userId`.
- Produces: authenticated proxy calls to the existing Edge Function; no session token is exposed to the browser.

- [ ] **Step 1: Add failing assertions** that the route allowlist includes the three actions and forwards `userId`.
- [ ] **Step 2: Run the focused test** and confirm the assertions fail before implementation.
- [ ] **Step 3: Forward only `userId` for lifecycle actions**, retaining the existing HttpOnly-cookie session handling and origin check.
- [ ] **Step 4: Rerun the focused test** and confirm the route contract passes.
- [ ] **Step 5: Run `npm test`** and confirm the full Node test suite passes.
- [ ] **Step 6: Commit** as `feat: proxy member lifecycle actions`.

### Task 3: Member management UI

**Files:**
- Modify: `app/management/users/users-client.tsx`
- Modify: `app/management/users/users.module.css`
- Test: `tests/management-user-lifecycle.test.mjs`

**Interfaces:**
- Consumes: member `is_active` state and the lifecycle API actions.
- Produces: deactivate/reactivate/delete controls, confirmation dialog, updated member list, and Persian success/error feedback.

- [ ] **Step 1: Add failing assertions** for state-dependent action labels, confirmation copy, and protected-account UI.
- [ ] **Step 2: Run the focused test** and confirm the assertions fail before implementation.
- [ ] **Step 3: Add controls**: active members see deactivate and delete; inactive members see activate and delete. Protected accounts show no lifecycle controls. Require explicit confirmation for every state change, with irreversible-delete warning for deletion.
- [ ] **Step 4: Rerun the focused test** and confirm UI contract assertions pass.
- [ ] **Step 5: Run `npm test` and `npm run build`**; expect all tests and the production compilation to pass.
- [ ] **Step 6: Commit** as `feat: add member lifecycle controls`.

### Task 4: Deploy and verify Preview integration

**Files:**
- Update: Supabase Edge Function `management-auth` in project `hcvohrnbsqhhoidkggyn`.
- Verify: Vercel Preview deployment for branch `feature/portal-monitoring-management-pages`.

**Interfaces:**
- Consumes: the committed Edge Function source and Next.js Preview build.
- Produces: Preview URL with lifecycle controls; no Production website deployment.

- [ ] Deploy the backwards-compatible Edge Function update and verify it remains active.
- [ ] Push all code changes to the feature branch and inspect the Vercel Preview build.
- [ ] Verify the Preview members page responds behind authentication and that no Production website deployment was triggered.
- [ ] Report any live-account workflow that could not be exercised without the user's authenticated session.
