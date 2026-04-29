# 🤖 AI Code Reviewer

A GitHub Action that automatically reviews pull requests using Claude (Anthropic). When a PR is opened or updated, it fetches the diff, sends it to Claude for analysis, and posts structured feedback as GitHub review comments.

## Features

- 🔴 Flags critical issues (security vulnerabilities, broken logic)
- 🟡 Warns about performance issues and error handling gaps  
- 🔵 Suggests code quality improvements
- ✅ Calls out genuinely good patterns
- 📌 Posts inline comments on specific lines where applicable
- 📋 Always posts a summary comment with a full breakdown

## Architecture

```
PR opened/updated
       │
       ▼
GitHub Actions triggers workflow
       │
       ▼
src/github.js → Fetches PR diff via GitHub API
       │
       ▼
src/reviewer.js → Sends diff to Claude (Anthropic API)
       │         Uses prompts/system.md as the review persona
       ▼
src/commenter.js → Posts summary + inline comments back to PR
```

## Setup

### 1. Add the workflow file

The workflow file is already at `.github/workflows/ai-review.yml`. Push it to your repository.

### 2. Add secrets to your GitHub repository

Go to your repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**

| Secret name | Value |
|---|---|
| `ANTHROPIC_API_KEY` | Your Anthropic API key from [console.anthropic.com](https://console.anthropic.com) |

> **Note:** `GITHUB_TOKEN` is provided automatically by GitHub Actions — you don't need to add it.

### 3. Push and open a PR

The action will trigger automatically on any new or updated PR.

## Local Testing

Test the AI reviewer locally without a real PR:

```bash
# Install dependencies
npm install

# Copy and fill in your env file
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY

# Run the test against a mock diff
npm test
```

The test file (`tests/test-reviewer.js`) contains a mock diff with intentional security issues (hardcoded JWT secret, SQL injection) — Claude should flag these.

## Customising the Review

### Adjust what Claude reviews

Edit `prompts/system.md` to change:
- Review priorities and what to focus on
- Severity thresholds
- Tone (stricter, friendlier, more concise)
- Language or framework-specific rules

### Skip certain files

In `src/github.js`, add patterns to the `skipPatterns` array:

```js
const skipPatterns = [
  /package-lock\.json$/,
  /your-generated-file\.js$/,  // Add your pattern here
  // ...
];
```

### Limit to specific file types

Uncomment and edit the `paths` filter in `.github/workflows/ai-review.yml`:

```yaml
on:
  pull_request:
    paths:
      - '**.ts'
      - '**.py'
```

## Cost Estimate

Each PR review costs roughly **$0.01–$0.05** depending on diff size, using Claude Opus.  
Switch to `claude-sonnet-4-5` in `src/reviewer.js` for ~10x lower cost with slightly less depth.

## Tech Stack

- **Runtime**: Node.js 20
- **AI**: Anthropic Claude via `@anthropic-ai/sdk`
- **GitHub API**: `@octokit/rest`
- **CI/CD**: GitHub Actions

## License

MIT
