# Pinned axe-core test fixture

Version:4.10.3, from the installed upstream npm package `axe-core`. Upstream source release: `dequelabs/axe-core`, tag `v4.10.3`.

The gzip contains the complete unmodified upstream `axe.min.js`, including its copyright/license header. Raw UTF-8 byte size:553446. SHA256: `880970c081707360e64f34cea25ff91892f5bc95675b0776925b9709dd8a68bb`. It was compressed using Node gzip level9; the loader verifies the uncompressed hash before injecting it.

The adjacent MPL2 license and third-party license notices preserve the full terms from the same package. Only the two trailing spaces after `Applies to:` in the third-party notice were removed for repository whitespace checks. This is unchanged test fixture data, not application runtime code. No header or notice has been stripped.

E2E uses only these repository files and installed Playwright/pngjs; it does not resolve a developer-specific path, global npm cache or network package at runtime. To update this fixture, deliberately select an upstream version, preserve all notices, update the raw hash and review the audit behavior before accepting a new baseline.
