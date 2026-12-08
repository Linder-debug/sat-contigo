# Security Specifications - SAT Contigo 2026

## 1. Data Invariants
- Each user profile document is stored in the `/usuarios/{usuarioId}` collection.
- The document ID `{usuarioId}` must exactly match the `request.auth.uid` of the authenticated user (Identity Integrity).
- The `dni` field must be a string of exactly 8 numeric digits. No other formats are allowed.
- The `nombre` field must be a string between 3 and 100 characters.
- The `email` field must be explicitly `null`.
- The `createdAt` timestamp must be strictly equal to `request.time` (Temporal Integrity).
- Users can only read and write their own profile document (Privacy and Authorization).

## 2. The "Dirty Dozen" Payloads
These payloads attempt to bypass boundaries and must be strictly blocked by the security rules:

1. **Identity Spoofing**: Attempt to create/update user document `user_abc` while authenticated as `user_xyz`.
2. **User ID Poisoning (Malicious Path)**: Attempt to read or write using a path variable `{usuarioId}` of size > 128 characters or containing invalid wildcards.
3. **Invalid DNI Type**: `dni: 12345678` (boolean or number instead of string).
4. **Invalid DNI Length (Short)**: `dni: "12345"` (5 digits instead of 8).
5. **Invalid DNI Length (Long)**: `dni: "123456789"` (9 digits instead of 8).
6. **DNI with Letters**: `dni: "1234567A"` (non-numeric).
7. **Name too Short**: `nombre: "Al"` (fewer than 3 characters).
8. **Name too Long**: `nombre: "A..."` (more than 100 characters).
9. **Email Hijack**: `email: "admin@sat.local"` (non-null value when null is required).
10. **Timestamp Fraud**: `createdAt` set to a future or custom date in the past instead of `request.time`.
11. **Shadow Field Injection**: `isAdmin: true` (unauthorized fields not defined in the schema).
12. **Unauthenticated Write**: Attempting to write profile details without a valid Firebase session.

## 3. Rule Verification Targets
- `allow read`: Only succeeds if `isSignedIn() && request.auth.uid == usuarioId`
- `allow create`: Only succeeds if `isSignedIn() && request.auth.uid == usuarioId && isValidUsuario(request.resource.data)`
- `allow update`: Only succeeds if `isSignedIn() && request.auth.uid == usuarioId && isValidUsuario(request.resource.data) && (incoming().diff(existing()).affectedKeys().hasOnly(['nombre']) || ...)`
- `allow delete`: Only succeeds if `false` (users cannot self-delete from the SAT database).
