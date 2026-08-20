# Pawbook Security Audit

**Date:** 2026-08-19
**Scope:** Full source review — API routes (`src/app/api/**`), models, libs, config, frontend pages/components. Static analysis only; no live running instance was tested.
**Method:** Manual code review of every source file plus environment/disclosure checks (`.env*` presence, hardcoded secret scan).

---

## Executive summary

Pawbook is a Next.js 16 + Mongoose social app whose core auth model is sound in several places (httpOnly cookie, bcrypt hashing, server-side authorization on destructive operations, string-coercion of inputs that defangs NoSQL operator injection). However, there are two **critical** and several **high** severity issues that would allow full account takeover and stored content injection if the app is deployed as-is. Notably, **no `.env` file exists in this checkout**, which means the widely-known JWT fallback secret `dev-secret-change-me` is the live signing key, and MongoDB connects to a default local URI with no credentials.

---

## Findings by severity

### CRITICAL

#### C1. JWT signing secret is a hardcoded, publicly known fallback — and it is active
- **Files:** `src/lib/current-user.ts`, `src/app/api/users/login/route.ts`, `src/app/api/users/profile/route.ts`, `src/app/api/users/profile/[id]/route.ts`, `src/app/api/users/upload-image/route.ts`, `src/app/api/users/adopt/route.ts`, `src/app/api/users/discover/route.ts`, `src/app/api/users/follow-stats/route.ts`, `src/app/api/users/spots/route.ts`
- Every authentication check is `jwt.verify(token, process.env.TOKEN_SECRET || "dev-secret-change-me")`.
- **Confirmed on this machine:** no `.env`, `.env.local`, or `.env.production` exists, so `TOKEN_SECRET` is undefined and the fallback string is used to sign and verify all tokens.
- **Impact:** Anyone who knows the string `dev-secret-change-me` (it is in the source, which is committed/shared) can forge a JWT containing `{ id: "<any user ObjectId>" }` and authenticate as that user. This is total account takeover, plus potential `isAdmin` impersonation if admin features are added. Combined with the default local Mongo URI, the entire auth chain runs on known defaults.
- **Fix:** Require `TOKEN_SECRET` at boot; fail fast if missing. Generate a strong random value and store it only in env/secret manager. Use a single auth helper so the secret is set in one place.

#### C2. Signup response exposes the password hash and full user document
- **File:** `src/app/api/users/signup/route.ts`
- `return NextResponse.json({ message: "...", success: true, savedUser })` where `savedUser` is the raw Mongoose document from `createUser()`.
- Mongoose docs serialize all schema fields: `password` (bcrypt hash), `forgotPasswordToken`, `verifyToken`, `isAdmin`, `followers`, `following`, etc.
- **Impact:** The client receives the full bcrypt hash plus token fields for every new account. A hash this weak (bcrypt cost 10) is still crackable offline given the response, enabling credential recovery.
- **Fix:** Return only `{ _id, username, email }`. Never serialize a Mongoose user document to a client response. Add `.select("-password")` or an explicit response DTO. Audit all other routes for the same pattern (discover/profile endpoints already use explicit `select`, so they are OK).

---

### HIGH

#### H1. Unrestricted file upload → stored XSS / hostile file hosting
- **Files:** `src/app/api/feed/upload/route.ts`, `src/app/api/users/upload-image/route.ts`
- `feed/upload` validates only `file.type.startsWith("image/")` — this is client-supplied and trivially spoofed. There is **no magic-byte validation, no extension allowlist, no re-encoding**.
- `users/upload-image` has **no file-type check and no size limit at all**.
- Files are written verbatim to `public/uploads/` and served statically from the same origin.
- **Impact:** An attacker uploads `evil.html` with `Content-Type: image/png`. The file is stored as `...-evil.html`, served as `text/html` from the app origin. Sending the link to a victim runs attacker HTML/JS on the Pawbook origin (cookies are httpOnly, but the attacker gets full page control, CSRF calls to the API, and impersonation of the site). The same mechanism lets the origin host phishing pages or malware.
- **Also:** `users/upload-image` has no size cap — a low-cost disk-fill DoS.
- **Fix:** Validate magic bytes (e.g., PNG/JPEG/GIF/WebP signatures), enforce a strict extension allowlist against the *server-provided* name, cap size (e.g., 2–5 MB on both routes), re-encode images server-side (sharp) or, minimally, serve uploads with `Content-Disposition: attachment` + `X-Content-Type-Options: nosniff`, or store outside `public/` and stream through a validated handler.

#### H2. No rate limiting on auth or abuse-prone endpoints
- **Files:** `login`, `signup`, `messages`, `adopt`, `discover` routes.
- No throttling, lockout, captcha, or IP limiting anywhere. JWT expires in 1 day with no refresh/revocation, so a brute-forced or stolen session persists up to 24 h even after "logout".
- **Impact:** Credential stuffing / brute force on login; DM spam; mass follow/adoption request spam.
- **Fix:** Rate limit by IP per endpoint (an in-house helper or `upstash-rate-limit`/`express-rate-limit` equivalent for route handlers); exponential backoff on repeated failed logins; consider token versioning or a session collection so logout can revoke.

#### H3. Bulk email harvesting via the discover API
- **File:** `src/app/api/users/discover/route.ts`
- `User.find({}).select("username email name age location image bio followers following adopted")` and the response spreads the full doc (`...user`), so every authenticated user can dump **every account's email address**.
- **Fix:** Remove `email` from the discover `select` (and from follow-stats/profile-of-other-user queries). Only the account owner should see their own email (own-profile route already does this correctly).

#### H4. External URL injection in `image` / `attachment` fields
- **Files:** `PUT /api/users/profile` (accepts `image`), `POST /api/feed` (accepts `attachment`), `POST /api/users/spots` (address/lat/lng rendered into `google.com/maps` links).
- Any authenticated user can set `profile.image` / `post.attachment` to an arbitrary external URL (e.g., `https://attacker.example/tracker.gif` or `//evil.com/pixel`). It renders as `<img src="...">` for all profile visitors / feed followers.
- **Impact:** External tracking of every page view (IP, referrer) by a third party, hotlink abuse, and user-visible broken/malicious images; also serves as a vector to stage phishing images. Not direct XSS (React escapes the URL attribute context) but real data leakage.
- **Fix:** Only accept `/uploads/...` paths (validate a path prefix), and/or proxy uploaded images through the API with content-type enforcement.

#### H5. No email verification / no password policy / account-enumeration oracle
- **File:** `src/app/api/users/signup/route.ts`, `src/app/api/users/login/route.ts`
- `isVerified`, `verifyToken`, `verifyTokenExpiry` exist in the schema but no verification flow is implemented. Anyone can register any email address, and email is the login identifier.
- Passwords are only checked for non-empty — no minimum length/strength; bcrypt truncates at 72 bytes, so two long passwords sharing the first 72 bytes are equivalent.
- Login replies "User does not exist" (400) vs "Invalid password" (400) — an oracle that confirms whether an email is registered.
- **Fix:** Min password length (≥ 12), reject > 72-byte inputs or pre-hash, implement verification email flow, and return a uniform "invalid credentials" message.

---

### MEDIUM

#### M1. Auth logic duplicated across 7 files
- A centralized `getCurrentUser` exists in `src/lib/current-user.ts`, but `profile`, `profile/[id]`, `upload-image`, `adopt`, `discover`, `follow-stats`, `spots` each re-implement inline JWT verification — 9 copies of the secret fallback string.
- **Fix:** Route everything through one helper. Also centralize the "dev secret" policy so C1 is fixed once.

#### M2. Stateless JWT: no revocation, no session, logout is cosmetic
- `logout` only clears the cookie; the token remains valid server-side until 1-day expiry. No `jti`, no token blacklist/version, no `iat` reuse checks.
- **Fix:** Add a token version (`tokenVersion` on user) checked on each verify, or store sessions server-side.

#### M3. Missing security headers
- `next.config.ts` is empty. No CSP, `X-Content-Type-Options`, `X-Frame-Options`/`frame-ancestors`, or `Referrer-Policy`. Together with H1 (raw static uploads), this maximizes blast radius.
- **Fix:** Add a strict CSP (especially `img-src 'self' data:; object-src 'none'; frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`.

#### M4. Verbose 500 error bodies leak internals
- `signup`, `profile`, `profile/[id]`, `adopt`, `discover`, `spots` return `error.message` on 500 (Mongoose/stack details).
- **Fix:** Log server-side; return a generic `{ message: "Internal server error" }`.

#### M5. Unauthenticated + unvalidated spots endpoint
- `GET /api/users/spots` requires no auth (contradicts the "protected routes" doc) and `POST /api/users/spots` has no input validation (title required by schema, but lat/lng unchecked — `NaN`/`Infinity` accepted; addresses rendered into Google Maps links).
- **Fix:** Gate `GET` behind auth if that's the contract, validate numeric ranges for lat/lng, cap field lengths.

#### M6. Duplicate-key errors surface as 500
- Username uniqueness is schema-enforced but only email is pre-checked; a taken username yields a Mongoose `E11000` bubbled as a 500 with internals.
- **Fix:** Pre-check username, or map `E11000` to a clean 409/400.

---

### LOW

- **L1.** Logout clears the cookie without `secure`/`sameSite` flags (minor inconsistency).
- **L2.** `src/models/userModel.js` imports `verify` from `"crypto"` — unused.
- **L3.** Both `bcrypt` (native) and `bcryptjs` are installed while only `bcryptjs` is used — redundant dependency.
- **L4.** `mongo-test.js` committed at repo root with a hardcoded local connection string (low risk, undesirable in a shared repo).
- **L5.** `Notification.collection.insertOne` intentionally bypasses Mongoose validation (hot-reload workaround) — fine today, but validation drift is possible.
- **L6.** No test suite (`package.json` has no `test` script) — nothing guards security regressions.

---

## What is done well

- **Cookie hygiene:** login sets `httpOnly`, `sameSite: lax`, `secure` in production.
- **Password storage:** bcryptjs with cost 10; login compares via `bcrypt.compare`.
- **Authorization:** post deletion checks authorship (403); adoption approval requires `notification.recipient === currentUser`; message reads are scoped to the two parties; self-follow/self-message/self-adopt are blocked.
- **Mass-assignment containment:** profile PUT and signup whitelist fields — `isAdmin`, `password` cannot be set via the API.
- **NoSQL injection:** user-supplied values are coerced to strings (and email normalized) before use, which neutralizes `$ne`/`$gt` operator injection in queries.
- **Feed scoping:** feed returns only the user's posts + posts from followed accounts.
- **Schema caps:** post body ≤ 2000, comment/message ≤ 1000, trimmed.

---

## Prioritized remediation checklist

1. **Enforce `TOKEN_SECRET`** — fail fast when missing; rotate the dev secret; centralize auth in one helper (C1).
2. **Strip the signup response** to `{ _id, username, email }` (C2).
3. **Harden uploads** — magic-byte + extension allowlist + size cap on both routes; serve with `nosniff`/`Content-Disposition` or out-of-`public` storage (H1).
4. **Remove `email` from the discover response** (H3).
5. **Validate and restrict `image`/`attachment` to `/uploads/...`** (H4).
6. **Add rate limiting** on login/signup/messages; token versioning for revocation (H2, M2).
7. **Security headers** in `next.config.ts` (M3).
8. **Uniform error bodies** — log details, return generic messages (M4).
9. **Email verification + password policy** (H5).
10. **Gate/validate spots endpoint** (M5).
