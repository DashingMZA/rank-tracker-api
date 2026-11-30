---
name: Bug report
about: Report a problem with rank-tracker-api
title: "[Bug] "
labels: bug
assignees: ""
---

## Describe the bug

A clear and concise description of what the bug is.

> Please write your issue in English.

## Steps to reproduce

1. Start the server (`pnpm dev`) with a SerpApi key in `.env`
2. Call `POST /api/rankings` with this body (remove your key — never paste it here):
   ```json
   {
     "domain": "example.com",
     "keywords": ["test keyword"],
     "engines": [{ "name": "google" }]
   }
   ```
3. See the error

## Expected behavior

A clear and concise description of what you expected to happen.

## Screenshots

If applicable, add screenshots to help explain your problem.

## Environment

- Node.js version: <!-- e.g. 26.13.1 (`node --version`) -->
- pnpm version: <!-- e.g. 12.19.0 (`pnpm --version`) -->
- OS: <!-- e.g. Ubuntu 24.04 / macOS 15 / Windows 11 -->
- Endpoint: <!-- e.g. POST /api/rankings -->
- Search engine(s): <!-- e.g. google / bing / duckduckgo / yahoo / brave / baidu / none -->
- Rank-tracker-api version / commit: <!-- e.g. v0.1.0, or the commit SHA -->

## Error details

Paste the exact response or error here, e.g. the JSON body returned
by `POST /api/rankings` (`{ "error": "..." }`), or the ranking
`errors` object for a keyword. For a SerpApi error, paste the error
message only — never your API key.

<!-- Remove any personal information (API keys, tokens, URLs with secrets) before pasting. -->

## Additional context

Add any other context about the problem here.
