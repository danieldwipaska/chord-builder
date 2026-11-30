# ChordBuilder

A monochrome lyric and chord sheet builder built with Next.js, TypeScript, Tailwind CSS, and MongoDB Atlas, ready for deployment on Vercel.

## Features

- **Line-Accurate Lyric Layout**: Preserves exact line breaks, leading spaces, and stanza spacing without paragraph wrapping.
- **Character-Level Chord Placement**: Place chords directly above any letter, word, or trailing beat on a fixed monospace grid, nudge left/right by single characters, or tap directly on letters in Chord Tap mode.
- **Transposition & Export**: Transpose entire sheets by semitones, export as aligned plain text (`.txt`) or ChordPro, print clean sheets, or publish a read-only public link.
- **Authentication & Security**:
  - `bcryptjs` password hashing and `HttpOnly`, `SameSite=Lax`, signed HS256 JWT cookies (`jose`).
  - MongoDB-backed (with in-memory burst fallback) rate limiting on login, registration, and sheet APIs, plus 5-attempt account lockout protection against brute-force attacks.
  - Strict Zod input validation, chord symbol regex whitelisting, control-character sanitization, same-origin CSRF verification, and strict security headers (`CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`).

## Local Setup

1. Copy `.env.example` to `.env.local`:

   ```bash
   cp .env.example .env.local
   ```

2. Fill in your MongoDB Atlas URI and a random `AUTH_SECRET` (at least 32 characters, e.g. `openssl rand -base64 32`):

   ```env
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/chord_builder?retryWrites=true&w=majority
   MONGODB_DB=chord_builder
   AUTH_SECRET=your-long-random-secret-here
   ```

3. Install dependencies and start the development server:

   ```bash
   npm install
   npm run dev
   ```

## Deploying to Vercel (Free Tier)

1. In MongoDB Atlas, allow network access from Vercel (`0.0.0.0/0` in Network Access) and create a database user.
2. Push this repository to GitHub and import it into Vercel.
3. Add `MONGODB_URI`, `MONGODB_DB`, and `AUTH_SECRET` in Vercel Project Settings -> Environment Variables.
4. Deploy.
