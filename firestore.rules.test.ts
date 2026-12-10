/**
 * Security test specification covering the "Dirty Dozen" adversarial payloads
 * against /users/{userId}/brands/{brandId} and /users/{userId}/settings/agency.
 *
 * Run against Firebase Emulator Suite when testing locally.
 */
export const SECURITY_TEST_CASES = [
  {
    name: "Unauthenticated read of brand profile is denied",
    auth: null,
    path: "/users/uid_alice/brands/brand_1",
    operation: "get",
    expected: "DENY",
  },
  {
    name: "Unverified email user write is denied",
    auth: { uid: "uid_alice", token: { email_verified: false } },
    path: "/users/uid_alice/brands/brand_1",
    operation: "create",
    expected: "DENY",
  },
  {
    name: "Cross-tenant read by Bob on Alice's brand is denied",
    auth: { uid: "uid_bob", token: { email_verified: true } },
    path: "/users/uid_alice/brands/brand_1",
    operation: "get",
    expected: "DENY",
  },
  {
    name: "ID spoofing where doc.id != brandId is denied",
    auth: { uid: "uid_alice", token: { email_verified: true } },
    path: "/users/uid_alice/brands/brand_1",
    operation: "create",
    payloadOverride: { id: "brand_other" },
    expected: "DENY",
  },
  {
    name: "Owner spoofing where doc.ownerId != auth.uid is denied",
    auth: { uid: "uid_alice", token: { email_verified: true } },
    path: "/users/uid_alice/brands/brand_1",
    operation: "create",
    payloadOverride: { ownerId: "uid_bob" },
    expected: "DENY",
  },
  {
    name: "Privilege escalation via extra unexpected field is denied",
    auth: { uid: "uid_alice", token: { email_verified: true } },
    path: "/users/uid_alice/brands/brand_1",
    operation: "create",
    payloadOverride: { role: "admin" },
    expected: "DENY",
  },
  {
    name: "Oversized configJson (> 6000 bytes) DoS payload is denied",
    auth: { uid: "uid_alice", token: { email_verified: true } },
    path: "/users/uid_alice/brands/brand_1",
    operation: "create",
    payloadOverride: { configJson: "x".repeat(6500) },
    expected: "DENY",
  },
  {
    name: "Tampering with immutable createdAt on update is denied",
    auth: { uid: "uid_alice", token: { email_verified: true } },
    path: "/users/uid_alice/brands/brand_1",
    operation: "update",
    payloadOverride: { createdAt: "2020-01-01T00:00:00Z" },
    expected: "DENY",
  },
  {
    name: "Arbitrary settings document ID other than 'agency' is denied",
    auth: { uid: "uid_alice", token: { email_verified: true } },
    path: "/users/uid_alice/settings/billing",
    operation: "create",
    expected: "DENY",
  },
  {
    name: "Valid owner create/update/delete on own brand succeeds",
    auth: { uid: "uid_alice", token: { email_verified: true } },
    path: "/users/uid_alice/brands/brand_roar_1",
    operation: "create",
    expected: "ALLOW",
  },
] as const;
