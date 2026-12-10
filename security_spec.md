# Security Specification — ROAR Motion Studio Firestore Rules

## 1. Data Invariants
1. `/users/{userId}/brands/{brandId}`: Strictly private to `auth.uid == userId` with verified email; `id`, `ownerId`, and `createdAt` are immutable; `updatedAt == request.time`.
2. `/users/{userId}/settings/agency`: Strictly private to `auth.uid == userId`; only `settingId == 'agency'` allowed.
3. `/reviews/{reviewId}`:
   - Contains **zero PII** (only `brandName`, `studioName`, `note`, `configJson`, `status`, `clientName`, `clientFeedback`, `feedbackTimestampSec`).
   - `reviewId` must be 8–64 alphanumeric/hyphen/underscore chars (`isValidReviewId`).
   - `list` is strictly scoped to `resource.data.ownerId == request.auth.uid` (no cross-tenant scraping).
   - `create` requires `ownerId == request.auth.uid`, initial `status == 'pending'`, and server timestamps (`request.time`).
   - `update` uses tiered action-based checks:
     - **Owner Action**: can update `brandName`, `studioName`, `note`, `configJson`, `status`, `updatedAt`.
     - **Client Reviewer Action**: can ONLY update `status` (`approved` | `changes_requested`), `clientName`, `clientFeedback`, `feedbackTimestampSec`, `updatedAt`, and ONLY while `resource.data.status == 'pending'` (terminal lock once approved/decided).
   - `delete` is strictly owner-only.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified email create** on `/reviews/{id}` (`email_verified: false`).
2. **Owner spoofing** on `/reviews/{id}` (`ownerId != auth.uid`).
3. **Ghost/shadow field injection** (`isAdmin: true`) on `/reviews/{id}` create or update.
4. **Short/poisoned ID** (`reviewId: "abc"` < 8 chars or containing `$` / `.`).
5. **Pre-approved creation bypass** (`status: "approved"` on create instead of `"pending"`).
6. **Client-forged timestamp** (`updatedAt` != `request.time`).
7. **Unauthorized list scraping** of `/reviews` without `where('ownerId', '==', auth.uid)`.
8. **Reviewer tampering with brand config** (reviewer attempts to modify `configJson` or `brandName`).
9. **Terminal state overwrite** (reviewer attempts to change status after review is already `approved`).
10. **Denial-of-wallet string overflow** (`clientFeedback` > 600 chars or `configJson` > 6000 chars).
11. **Invalid timestamp bounds** (`feedbackTimestampSec: -5` or `999`).
12. **Unauthorized delete** (non-owner attempts to delete another designer's review link).
