# VeriHire

**VeriHire** is a verification platform for job offer letters. It helps candidates check whether offer documents are authentic, helps companies prove their official identity, and gives HR teams and administrators fraud-detection tools for suspicious submissions.

## Features

### Candidate
- **Offer Upload**: submit an offer letter for automated verification
- **Document Comparison**: compare offer details against known templates
- **QR Verification**: verify offers through a public QR code page
- **Compensation Vault**: store compensation details privately
- **Consent Management**: control how your data is shared
- **Notifications**: follow verification status

### Company / HR
- **Company Verification**: verify corporate identity and domain ownership
- **HR Dashboard**: review and manage incoming offers
- **Trust Registry**: browse verified companies
- **Fraud Reporting**: flag suspicious offers
- **Duplicate Detection**: find repeated or fake submissions
- **Activity History**: full audit trail

### Trust Admin
- **Admin Console**: approve company filings, adjudicate fraud reports, publish Trust Registry decisions
- **Adaption AI Lab**: import and evaluate recruitment-fraud models trained with [Adaption](https://adaptionlabs.ai) (see below)

### Platform
- AI-assisted verification with Gemini (`GEMINI_API_KEY`)
- Server-side token-bigram text similarity for duplicate detection
- Firebase Authentication (Google sign-in) and Firestore with security rules
- Role-based workspaces: candidate, HR, company admin, Trust Admin
- A demo sandbox with sample data that runs without signing in

## Adaption AI Lab

An admin-only workspace at `/lab` for model operations and evaluation.

| Tab | What it does |
|---|---|
| **Import** | Import from a GitHub repository URL (optional branch and path), or upload an Adaption export. Datasets: CSV, JSONL. Models: ZIP, TAR.GZ, `.safetensors`, `.bin`, `.pt`, `.pth`, `.ckpt`, `.gguf`, plus config JSON. Shows progress, errors, and import history. |
| **Dataset analysis** | Total records, legitimate and fraudulent counts, label distribution, missing values, duplicates, schema, sample records, and suspicious-indicator distribution. Reads the VeriHire recruitment schema, including Adaption prompt/completion exports. |
| **Models** | Detects a LoRA adapter versus a full checkpoint. Shows base model, architecture, PEFT settings, tensor summary, and training loss from `trainer_state.json`. |
| **Evaluation** | Confusion matrix, accuracy (with 95% CI), precision, recall, F1, false positive and false negative analysis, and run history. |
| **Fraud test** | Runs one pasted posting, or one dataset record, through the model. Shows the predicted label, rule-based evidence from the text, the model's explanation, and a recommended action. |

How it handles results:
- **Held-out data only.** Classification metrics are computed only on a dataset marked **Held-out test**. If you also select the training set, records whose text appears in it are excluded.
- **No assumed classifier.** Model outputs are parsed and validated. Outputs that don't map to a clear legitimate/fraudulent label are counted as invalid and shown as coverage. They are never forced into a class.
- **No invented scores.** Risk score and confidence are not shown, because no calibrated method is configured. The AutoScientist win rate appears only if the imported metadata contains it, and it is labelled as separate from classification metrics.
- **Setup states.** Evaluation and the fraud test show a setup message until an inference endpoint is configured. They never show sample results.

Security:
- Every `/api/lab/*` route checks the Firebase ID token on the server. The account needs a verified email, and must either be listed in `ADMIN_EMAILS` or have an `admins/{uid}` document in Firestore.
- The GitHub token, the inference API key, and model files stay on the server and are never sent to the browser.
- Uploaded files are checked by content as well as extension, with size limits. Archives are inspected without extraction, and entries with path traversal, links, or extreme compression ratios are rejected. PyTorch pickle checkpoints are never loaded.

### Which files to upload

| File | Where | Role |
|---|---|---|
| `adapter_model.safetensors`, `adapter_config.json`, `config.json`, `trainer_state.json` | **Model artifacts**, all in one selection | n/a |
| The dataset the model was trained on (for example `india_job_fraud_detection.csv`) | **Dataset** | Training data |
| A labelled dataset the model never saw | **Dataset** | Held-out test |

Do not mark the training dataset as held-out test. Metrics on data the model has already seen look better than they really are.

### Serving the model

VeriHire cannot run a 30B model itself. Evaluation and the fraud test call an **OpenAI-compatible chat-completions endpoint** that serves your trained model. Options:
- **Together AI**: upload the LoRA adapter and deploy a dedicated endpoint ([docs](https://docs.together.ai/docs/dedicated-endpoints/adapter)).
- **vLLM** on your own GPU, for example `vllm serve <base-model> --enable-lora --lora-modules verihire=<adapter-dir> --trust-remote-code`.
- The Adaption dashboard, if it offers an endpoint for your training run.

Set `ADAPTION_INFERENCE_URL`, `ADAPTION_INFERENCE_MODEL`, and, if required, `ADAPTION_INFERENCE_API_KEY`. VeriHire cannot verify which weights the endpoint serves, so each evaluation records the endpoint host and model name.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, Motion, Recharts, `qrcode.react`
- **Backend:** Express (`server.ts`) with Gemini integration and the Adaption Lab API (`lab/`)
- **Database / Auth:** Firebase (Firestore, Authentication)
- **Package manager:** npm (a `bun.lock` is also included)

## Getting Started

**Prerequisites:** Node.js 20+, a Gemini API key, and a Firebase project.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a `.env` file in the project root. The server loads `.env`, not `.env.local`. Get a free Gemini key at https://aistudio.google.com/apikey.

   ```
   GEMINI_API_KEY=your_gemini_key
   ```

   See `.env.example` for every option.

3. Run the dev server:

   ```bash
   npm run dev
   ```

   The app runs on `http://localhost:3000`.

To try the Lab locally without a real admin sign-in, start the server with `LAB_DEV_BYPASS_AUTH=true`. The bypass only works outside production and only for requests from localhost. Never set it on a deployed server.

## Environment Variables

Never commit real values. Set them in `.env` locally, or in your host's dashboard.

**Core**

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Gemini key for offer verification and the fraud explainer |
| `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS`, `GEMINI_TIMEOUT_MS` | No | Model selection and timeout |
| `NODE_ENV` | In production | Set to `production` |
| `PORT` | No | Defaults to `3000` |

**Firebase (optional).** These override `firebase-applet-config.json`. They are read at build time, so rebuild after changing them.

| Variable |
|---|
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIRESTORE_DATABASE_ID` |

**Adaption AI Lab**

| Variable | Default | Description |
|---|---|---|
| `ADMIN_EMAILS` | `gargtanya290@gmail.com` | Comma-separated verified admin emails |
| `ADAPTION_LAB_DATA_DIR` | `./.adaption-lab` | Where imports and history are stored. Point it at a persistent disk in production. |
| `ADAPTION_INFERENCE_URL` | none | OpenAI-compatible endpoint, for example `https://host/v1` |
| `ADAPTION_INFERENCE_MODEL` | none | Model or LoRA name served by the endpoint |
| `ADAPTION_INFERENCE_API_KEY` | none | Endpoint key, if it requires one |
| `ADAPTION_SYSTEM_PROMPT`, `ADAPTION_PROMPT_TEMPLATE` | built-in | Override the prompt. The template supports `{{posting_json}}` and `{{posting_text}}`. |
| `GITHUB_TOKEN` | none | Read-only token for importing from private repositories |
| `LAB_MAX_DATASET_MB` / `LAB_MAX_MODEL_MB` | `50` / `1024` | Upload size limits |
| `LAB_MAX_EVAL_SAMPLES` / `LAB_EVAL_CONCURRENCY` | `500` / `2` | Evaluation size and parallel inference calls |
| `LAB_DEV_BYPASS_AUTH` | off | Local development only |

## Firebase Setup

1. In **Authentication → Sign-in method**, enable **Google**.
2. In **Authentication → Settings → Authorized domains**, add your deployed domain, for example `your-app.onrender.com`.
3. Publish the Firestore rules. A database created in production mode blocks all access until rules are published, and sign-in then fails with `permission-denied`.
   - **Console:** open **Firestore → Rules**, select the database the app uses, paste `firestore.rules`, and click **Publish**.
   - **CLI** (`(default)` database only): `npx firebase-tools deploy --only firestore:rules --project <project-id>`
4. Admin access: the rules treat `gargtanya290@gmail.com` (verified) and users with an `admins/{uid}` document as admins. To use a different admin email, change it in `firestore.rules` and in `ADMIN_EMAIL` in `src/context/VeriHireContext.tsx`, and set `ADMIN_EMAILS` on the server.

After signing in, admins see a **Trust Admin** option on the role selection screen. Other users see only Candidate, HR, and Company Administrator.

## Deploying to Render

1. Create a **Web Service** from this repository.
2. Build command: `npm install --include=dev && npm run build`. Start command: `npm start`.
3. Add the environment variables above, including `NODE_ENV=production` and `GEMINI_API_KEY`.
4. For the Lab, add a **Disk** mounted at `/var/data` and set `ADAPTION_LAB_DATA_DIR=/var/data/lab`. Without a disk, imports and history are lost on every restart. Disks require a paid instance.
5. Add the Render domain to Firebase **Authorized domains**.
6. After changing any `VITE_*` variable, run **Manual Deploy → Clear build cache & deploy**.

Vercel is also supported through `api/[...path].ts`. Its filesystem is temporary and request bodies are small, so use a Node host such as Render for the Lab.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server (Express + Vite via tsx) |
| `npm run build` | Build the frontend and bundle the server for production |
| `npm start` | Run the production server (`server.js`) |
| `npm run lint` | TypeScript typecheck (`tsc --noEmit`) |
| `npm test` | Run unit tests (vitest) |
| `npm run preview` | Preview the production build |

## Project Structure

```
src/
  pages/            # Route pages (dashboards, verification flows, auth, AdaptionLabPage)
  components/       # Shared UI components and layout
    lab/            # Adaption AI Lab panels (import, datasets, models, evaluation, fraud test)
  context/          # React context providers (auth, workspace)
  lib/              # Firebase client, API clients (api.ts, labApi.ts), crypto utilities
  data/             # Demo sandbox data
  types/            # TypeScript types
lab/                # Adaption Lab backend: auth, uploads, archive inspection,
                    # dataset analysis, model inspection, inference, metrics
server.ts           # Express API, Gemini verification logic, Lab route registration
firestore.rules     # Firestore security rules
firebase.json       # Firebase CLI config for deploying the rules
```

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `[permission-denied] Missing or insufficient permissions` after sign-in | Firestore rules aren't published to the database the app uses. See Firebase Setup, step 3. |
| Role selection does nothing, or reports Firestore is unreachable | An ad blocker or browser shield is blocking `firestore.googleapis.com`. Disable it or try incognito. |
| `auth/unauthorized-domain` | Add the deployed domain to Firebase Authorized domains. |
| Lab says "Server sign-in required" | You're in the demo sandbox. Exit it and sign in with Google as an admin. |
| Lab shows Inference "Not set up" | Set `ADAPTION_INFERENCE_URL` and `ADAPTION_INFERENCE_MODEL`, then restart. |
| Lab imports disappear after a deploy | No persistent disk. Set `ADAPTION_LAB_DATA_DIR` to a mounted disk. |
| `Cross-Origin-Opener-Policy ... window.closed` in the console | A harmless warning from the Google sign-in popup. |

## Security

- Firestore security rules are in `firestore.rules` (a draft is kept in `DRAFT_firestore.rules`).
- Rules are tested with `firestore.rules.test.ts`.
- See `security_spec.md` for the security specification.
- AI output never blacklists an entity on its own. Trust Registry decisions are published by a human admin.
