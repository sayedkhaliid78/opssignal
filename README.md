# OpsSignal · Agentic Incident Triage

A portfolio prototype for incident triage in a multi-tenant SaaS setting. Built with React, TypeScript, Express, and an optional server-side OpenAI LLM integration. The application is a local educational prototype, not a production monitoring platform.

## What it demonstrates

- A synthetic event timeline with tenant-specific selection; no real customer data. A deterministic metric freshness indicator uses the fixed demo clock (09:17 UTC) and a ten-minute threshold; delayed telemetry does not establish a service outage. The Contoso sample cites its one HTTP error-rate observation while explicitly leaving overall health unknown; modifying the evidence invalidates the predefined finding.
- Three specialist prompts (reliability, database, release) executed concurrently by the backend.
- Schema validation and evidence-ID checks; blank telemetry is rejected before provider calls, and malformed, blank or unsupported findings fail closed. The live provider checks [completion metadata](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) before accepting text, so incomplete or refused completions are unavailable even if they contain valid JSON.
- Partial failures do not hide the successful findings; a persistent accessible status summarizes completed, missing and reviewed results. Recommendations are read-only and require human review.
- Offline fixture mode lets reviewers see the UX without any API key; it is explicitly labeled and does not pretend to use an LLM.

## Run locally (Node 24+)

```sh
npm ci
npm test
npm run typecheck
npm run build
npm start
```

Open http://127.0.0.1:3000. To run real LLM analysis, copy .env.example to .env, configure your own OpenAI API key and supported model, then run `npm start`. API usage may incur charges. Never commit .env or enter a key into the browser.

The live backend is deliberately bound to loopback and accepts only local Host headers and same-origin browser requests (local CLI requests without an Origin are allowed). This is defense in depth against unwanted browser access, not authentication. The static Pages build supports offline sample analysis only. Production deployment would require authenticated tenant authorization, rate limits, persistent storage, redaction, request auditing, evaluation, and deployment security. Evidence validation ensures cited IDs exist; it does not establish that the model's reasoning is correct.

## Architecture

React UI → Express API → validated tenant-scoped events → parallel specialist prompts → validated findings → human review.

Tests exercise request validation, evidence references, malformed output, concurrent requests, and partial failure. Live calls require a user-supplied key; do not represent fixture or stub testing as a live-model test.

## AI-assisted development transparency

This prototype was implemented by an AI coding assistant at the portfolio owner's request. The owner should review, run, explain, and extend it before presenting it as evidence of personal engineering ability. No claim of professional production LLM experience is made. See AGENT_WORKFLOW.md for the actual implementation and testing approach and a suggested hands-on review.
