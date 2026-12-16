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
   - `GH_TOKEN`: fine-grained GitHub token with **Actions: Read and write**, **Contents: Read-only**, and Metadata read access for the worker repository.
   - `GITHUB_REPO`: `jorjanswebdesign/Webview-maker` (or your worker fork).
   - `GITHUB_BUILD_REF`: `main` (or the branch containing the worker workflow).
   - `BUILD_API_KEY`: optional private owner key for hosted production builds. Use a long random value; trusted users enter it in Step 10.
   - `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`: required for the public demo's durable limit of 3 builds per IP per hour. Create a free Upstash Redis database and copy its REST URL/token.
3. Deploy. The Vercel build uses `bun install --frozen-lockfile` and `bun run build`.
4. Ensure the `Android Build Worker` workflow is enabled in GitHub Actions.

### Public demo usage

Open the builder, complete the wizard, choose APK in Step 10, then click **Build Demo APK (free, temporary key)**. No `BUILD_API_KEY` is required. Demo dispatch uses the hosted worker's `GH_TOKEN` / `GITHUB_REPO`, enforces 3 builds per IP per hour using Upstash, and always generates an ephemeral signing key. The installed app name is suffixed with `(DEMO)`. Demo APKs are for testing only and cannot receive updates signed with a later temporary key.

### Use your own GitHub token

In Step 10, enter both:
- A fine-grained GitHub Personal Access Token scoped to your worker repository with **Actions: Read and write**, **Contents: Read-only**, and Metadata read access.
- Repository in `owner/repo` format.

The repository must contain the `.github/workflows/build-apk.yml` workflow and the matching `android-template/` and `scripts/prepare-template.ts` project files. The token is sent from the browser only for the build dispatch, status polling, and artifact downloads. The API does not write it to storage, logs, workflow inputs, or build configuration. Clear both fields to use the hosted worker. Your browser session must remain open with those credentials in memory to poll and download a user-owned build.

### Self-hosting / private production API key

For the hosted production worker, configure `BUILD_API_KEY`, `GH_TOKEN`, `GITHUB_REPO`, and `GITHUB_BUILD_REF` in Vercel. Enter the same private key in Step 10 and choose **Build Production APK / AAB**. Production builds use the repository's configured release keystore secrets when present. Never expose `BUILD_API_KEY` in client-side environment variables or commit it to the repository. If you use your own GitHub token, the private API key is not required.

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

The build console offers both the APK/AAB artifact ZIP and the configured Android Studio project source ZIP. Both are retained by GitHub Actions for seven days; download and keep local copies before expiry. If an artifact expires, run the build again.

## Security notes

- API validates app configuration with the shared Zod schema.
- The hosted GitHub token is read only from Vercel server environment variables. User-supplied tokens are request-scoped and are never logged or persisted.
- Hosted production dispatch requires the owner-provided `BUILD_API_KEY`; own-token production dispatch does not. Public demo builds use Upstash rate limiting.
- Signing credentials are read only from GitHub Actions repository secrets.
- Large configurations are rejected before dispatch to respect GitHub workflow input limits.
- Never reuse the signing key previously committed to this repository. Rotate/revoke it if it was used for a published app.


## Separate iOS project

A standalone SwiftUI + WKWebView iOS starter is available in [`ios-project/`](ios-project/README.md). It is intentionally separate from the Android Gradle template and does not change Android APK/AAB builds.

The iOS project has its own Xcode project and a GitHub Actions workflow that builds for the iOS Simulator on a macOS runner. This allows compilation checks without owning an iPhone. It currently produces a simulator build artifact, **not** a signed IPA. See the iOS project README for setup and limitations.
