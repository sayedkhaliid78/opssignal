# AI coding workflow

Actual development workflow:
1. The assistant scoped a small incident triage product using synthetic data and a clear separation between demo and live mode.
2. The assistant implemented independent specialist prompts, a typed React interface and Express API.
3. The assistant checked input schemas, tenant isolation, output references, and the server-only credential boundary.
4. Automated tests exercise concurrency, partial failure, malformed output, and evidence rejection; no paid API call is required.
5. The assistant prepared an offline deployment build and documented live configuration and known limitations.

The parallel specialists are runtime LLM calls, not a claim that multiple development agents were used. The user has not yet independently implemented or reviewed this code.

Owner review checklist:
- Run tests and build locally.
- Explain input validation, Promise.all, and why we use evidence IDs and human review.
- Add a synthetic incident and test failure recovery.
- If using live LLM mode, configure a personal API key locally and compare the generated output with the evidence; never disclose credentials.
- Review git diff and commit a change personally. Use honest wording in the application about AI-assisted development and the user's own contributions.
