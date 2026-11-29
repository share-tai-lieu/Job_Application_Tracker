# Follow-up API: public dossier projection

Status: required before calling public sharing fully privacy-safe. This is a tracked planning dependency, not an API implementation or deployment.

## Verified source state

- `PublicDossier.tsx` no longer renders simulation readiness, roadmap progress, active interview counts, verification status, or the fingerprint.
- `PublicDossierViewDTO` still contains `roadmapProgress`, `simulationReadiness`, `activeInterviewsCount`, `verificationFingerprint`, and `isVerified` in `packages/jobtrack-contract/src/portfolio-dossier.ts`.
- `synthesizePublicDossier` places those values in the public projection according to stored display settings. `apps/api/src/portfolio.test.ts` explicitly verifies that real roadmap progress reaches the anonymous public dossier endpoint when enabled.
- The UI fix therefore does not prevent a caller with a public share token from reading enabled fields in the API response.

## Acceptance for the separate API task

- Define the public response projection so heuristic simulation scores and scheduled-interview counts are never returned to anonymous viewers. Keep roadmap values out of the public response unless the product owner explicitly re-approves their publication.
- Do not interpret `isVerified` or a content fingerprint as evidence that skills, employment history, scores, or identity were verified. Remove or rename these contract fields in a separately reviewed contract change, or document precisely what integrity guarantee the fingerprint proves.
- Preserve stored profiles, legacy tokens, and privacy preferences; do not silently rewrite settings or revoke links. New public projections must default to the approved minimal fields.
- Add anonymous API tests with every legacy display toggle enabled and assert sensitive fields are absent or null. Retain tests for token expiry, revocation, and profile-data preservation.
- Do not log CVs, profile content, tokens, or personal data. No migration is assumed; check whether the implementation can remain a projection-only service change.

## Current disposition

The web UI behavior is implemented and covered by `g35-dossier-honesty.spec.ts`. This follow-up remains open; the current work must not be described as fixing public API disclosure or making the backend response privacy-safe.
