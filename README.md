# Webview Maker — Android APK/AAB Builder

Build Android packages from HTML or web content using a React + Vite configuration wizard and a GitHub Actions Android build worker.

## Deployment architecture

- **Vercel:** hosts the Vite frontend and serverless API routes under `/api`.
- **GitHub Actions:** runs Java 17, Android SDK 34, Gradle, release signing and APK/AAB compilation.
- **Artifacts:** GitHub Actions stores the generated APK/AAB files in a ZIP artifact for seven days.
- **Job status:** the Vercel API reads workflow-run status from GitHub, so job state is not held in a serverless process's memory.

## Deploy to Vercel

1. Import this repository into Vercel and select the Vite framework.
2. Set these environment variables in Vercel Project Settings → Environment Variables:
   - `BUILD_API_KEY`: a long random private key; enter the same value in Step 10 of the builder.
   - `GH_TOKEN`: fine-grained GitHub token with **Actions: Read and write**, **Contents: Read-only**, and Metadata read access for this repository.
   - `GITHUB_REPO`: `jorjanswebdesign/Webview-maker`
   - `GITHUB_BUILD_REF`: `main` (or the branch that contains the Android worker workflow).
3. Deploy. The Vercel build uses `bun install --frozen-lockfile` and `bun run build`.
4. Ensure the `Android Build Worker` workflow is enabled in GitHub Actions.

## GitHub release-signing secrets

For a stable production signing identity, configure these repository secrets under Settings → Secrets and variables → Actions:

- `KEYSTORE_BASE64`: Base64-encoded release keystore.
- `KEYSTORE_PASS`: keystore password.
- `KEY_ALIAS`: key alias.
- `KEY_PASS`: private-key password.

Do not put signing keys, passwords, or GitHub tokens in source code, Vite variables, browser configuration, or committed `.env` files. If no keystore secret is configured, the workflow creates an ephemeral key for testing; that key cannot sign future app updates.

## Local frontend development

```bash
bun install
bun run dev
```

The legacy Express server is retained for local development only. Production Vercel API requests are handled by `api/[...path].ts` and dispatched to GitHub Actions.

## Build artifact behavior

The build console downloads the GitHub Actions artifact ZIP. Extract it to access the APK and/or AAB. Artifacts expire after seven days; configure a longer retention period in the workflow if required.

## Security notes

- API validates app configuration with the shared Zod schema.
- GitHub token is read only from Vercel server environment variables.
- Build dispatch requires the owner-provided `BUILD_API_KEY`; do not share it with untrusted users.
- Signing credentials are read only from GitHub Actions repository secrets.
- Large configurations are rejected before dispatch to respect GitHub workflow input limits.
- Never reuse the signing key previously committed to this repository. Rotate/revoke it if it was used for a published app.
