const { Octokit } = require('@octokit/rest');

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
});

const SEVERITY_EMOJI = {
  critical: '🔴',
  warning: '🟡',
  suggestion: '🔵',
  praise: '✅',
};

const CATEGORY_LABELS = {
  security: '🔒 Security',
  performance: '⚡ Performance',
  logic: '🧠 Logic',
  style: '🎨 Style',
  naming: '📛 Naming',
  duplication: '♻️ Duplication',
  error_handling: '⚠️ Error Handling',
  documentation: '📝 Documentation',
  general: '💬 General',
};

/**
 * Posts all AI review comments to the PR.
 * Groups comments by severity and posts a summary comment first,
 * then individual inline comments where line numbers are available.
 */
async function postComments(owner, repo, prNumber, comments, passed) {
  const prNum = parseInt(prNumber);

  // Always post a summary comment
  const summaryBody = passed
    ? buildPassedSummary()
    : buildReviewSummary(comments);

  await octokit.issues.createComment({
    owner,
    repo,
    issue_number: prNum,
    body: summaryBody,
  });

  console.log('📝 Posted summary comment');

  // Post inline comments for items that have a specific line number
  const inlineComments = comments.filter(
    (c) => c.line && c.severity !== 'praise'
  );

  for (const comment of inlineComments) {
    try {
      await postInlineComment(owner, repo, prNum, comment);
      // Small delay to avoid hitting GitHub rate limits
      await sleep(300);
    } catch (error) {
      console.warn(
        `⚠️  Could not post inline comment on ${comment.filename}:${comment.line} — ${error.message}`
      );
    }
  }

  if (inlineComments.length > 0) {
    console.log(`📌 Posted ${inlineComments.length} inline comment(s)`);
  }
}

/**
 * Posts a single inline review comment on a specific line of a file.
 */
async function postInlineComment(owner, repo, prNumber, comment) {
  const emoji = SEVERITY_EMOJI[comment.severity] || '💬';
  const category = CATEGORY_LABELS[comment.category] || '💬 General';

  let body = `${emoji} **${category}**\n\n${comment.comment}`;

  if (comment.suggestion) {
    body += `\n\n**Suggestion:**\n${comment.suggestion}`;
  }

  // Get the latest commit SHA for the PR (required for review comments)
  const { data: pr } = await octokit.pulls.get({
    owner,
    repo,
    pull_number: prNumber,
  });

  await octokit.pulls.createReviewComment({
    owner,
    repo,
    pull_number: prNumber,
    commit_id: pr.head.sha,
    path: comment.filename,
    line: comment.line,
    body,
  });
}

/**
 * Builds the overall summary comment body grouped by severity.
 */
function buildReviewSummary(comments) {
  const critical = comments.filter((c) => c.severity === 'critical');
  const warnings = comments.filter((c) => c.severity === 'warning');
  const suggestions = comments.filter((c) => c.severity === 'suggestion');
  const praises = comments.filter((c) => c.severity === 'praise');

  let body = `## 🤖 AI Code Review Summary\n\n`;

  // Stats bar
  body += `| 🔴 Critical | 🟡 Warnings | 🔵 Suggestions | ✅ Praise |\n`;
  body += `|---|---|---|---|\n`;
  body += `| ${critical.length} | ${warnings.length} | ${suggestions.length} | ${praises.length} |\n\n`;

  if (critical.length > 0) {
    body += `### 🔴 Critical Issues\nThese should be addressed before merging.\n\n`;
    for (const c of critical) {
      body += formatCommentForSummary(c);
    }
  }

  if (warnings.length > 0) {
    body += `### 🟡 Warnings\nConsider addressing these.\n\n`;
    for (const c of warnings) {
      body += formatCommentForSummary(c);
    }
  }

  if (suggestions.length > 0) {
    body += `### 🔵 Suggestions\nOptional improvements for code quality.\n\n`;
    for (const c of suggestions) {
      body += formatCommentForSummary(c);
    }
  }

  if (praises.length > 0) {
    body += `### ✅ Good Practices\n\n`;
    for (const c of praises) {
      body += formatCommentForSummary(c);
    }
  }

  body += `\n---\n*Reviewed by [AI Code Reviewer](https://github.com/marketplace) powered by Claude*`;

  return body;
}

function formatCommentForSummary(comment) {
  const category = CATEGORY_LABELS[comment.category] || '💬 General';
  let text = `**${category}** — \`${comment.filename}\``;

  if (comment.line) {
    text += ` (line ${comment.line})`;
  }

  text += `\n> ${comment.comment}\n\n`;

  return text;
}

function buildPassedSummary() {
  return `## 🤖 AI Code Review Summary\n\n✅ **Looks good!** No issues found in this PR.\n\n---\n*Reviewed by AI Code Reviewer powered by Claude*`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = { postComments };
