# VeriHire

**VeriHire** is a verification platform for job offer letters. It helps candidates verify the authenticity of offer documents, helps companies verify their official identity, and gives HR teams fraud-detection tools for suspicious submissions.

## Features

### Candidate
- **Offer Upload** — submit an offer letter for automated verification
- **Document Comparison** — compare offer details against known templates
- **QR Verification** — verify offers via a public QR code page
- **Compensation Vault** — securely store compensation details
- **Consent Management** — control how your data is shared
- **Notifications** — stay updated on verification status

### Company / HR
- **Company Verification** — verify corporate identity and domain ownership
- **HR Dashboard** — review and manage incoming offers
- **Trust Registry** — browse verified companies
- **Fraud Reporting** — flag suspicious offers
- **Duplicate Detection** — identify repeated/fake submissions
- **Activity History** — full audit trail

### Platform
- **AI-assisted verification** powered by OpenRouter (`OPENROUTER_API_KEY`)
- Token bigram / text-similarity analysis server-side
- Firebase Firestore backend with security rules
- Role-based workspaces (candidate, company, HR, admin)

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, Framer Motion, Recharts, `qrcode.react`
- **Backend:** Express server (`server.ts`) with OpenRouter AI integration
- **Database / Auth:** Firebase (Firestore, Authentication)
- **Package manager:** bun / npm

## Getting Started

**Prerequisites:** Node.js 20+, an OpenRouter API key, and Firebase project config

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a `.env.local` with your OpenRouter API key (free at https://openrouter.ai/keys):

   ```
   OPENROUTER_API_KEY=your_openrouter_key
   OPENROUTER_MODEL=google/gemma-4-31b-it:free
   ```

   Firebase config is already provided via `firebase-applet-config.json`.

3. Run the dev server:

   ```bash
   npm run dev
   ```

   The app runs on `http://localhost:3000`.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start dev server (Express + Vite via tsx) |
| `npm run build` | Build frontend + bundle server for production |
| `npm start` | Run production server (`server.js`) |
| `npm run lint` | TypeScript typecheck (`tsc --noEmit`) |
| `npm test` | Run unit tests (vitest) |
| `npm run preview` | Preview production build |

## Project Structure

```
src/
  pages/        # Route pages (dashboards, verification flows, auth)
  components/   # Shared UI components and layout
  context/      # React context providers (auth, workspace)
  lib/          # Firebase client + crypto utilities
  data/         # Static data / types
  types/        # TypeScript types
server.ts       # Express API + OpenRouter verification logic
firestore.rules # Firestore security rules
```

## Security

- Firestore security rules are defined in `firestore.rules` (a draft is kept in `DRAFT_firestore.rules`).
- Rules are tested with `firestore.rules.test.ts`.
- See `security_spec.md` for the security specification.
