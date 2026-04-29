const { Octokit } = require('@octokit/rest');

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
});

/**
 * Fetches the list of changed files and their diffs for a given PR.
 * Also fetches PR metadata (title, body) for richer AI context.
 */
async function getPRDiff(owner, repo, prNumber) {
  // Fetch PR metadata
  const { data: pr } = await octokit.pulls.get({
    owner,
    repo,
    pull_number: parseInt(prNumber),
  });

  // Fetch list of changed files with their patches (diffs)
  const { data: files } = await octokit.pulls.listFiles({
    owner,
    repo,
    pull_number: parseInt(prNumber),
    per_page: 100, // Max 100 files per review
  });

  // Filter to only reviewable files (skip binary files, lock files, etc.)
  const reviewableFiles = files.filter((file) => {
    const skipPatterns = [
      /package-lock\.json$/,
      /yarn\.lock$/,
      /pnpm-lock\.yaml$/,
      /\.png$/, /\.jpg$/, /\.jpeg$/, /\.gif$/, /\.svg$/, /\.ico$/,
      /\.woff$/, /\.woff2$/, /\.ttf$/, /\.eot$/,
      /dist\//,
      /build\//,
      /\.min\.js$/,
      /\.map$/,
    ];

    const shouldSkip = skipPatterns.some((pattern) => pattern.test(file.filename));
    if (shouldSkip) {
      console.log(`⏭️  Skipping: ${file.filename}`);
    }
    return !shouldSkip && file.patch; // Only include files that have a patch (diff)
  });

  console.log(`🔍 Reviewing ${reviewableFiles.length} of ${files.length} changed file(s)`);

  return {
    files: reviewableFiles,
    prTitle: pr.title,
    prBody: pr.body || '',
  };
}

/**
 * Fetches the full content of a specific file at a given commit SHA.
 * Useful if the AI needs broader context beyond just the diff.
 */
async function getFileContent(owner, repo, filePath, ref) {
  try {
    const { data } = await octokit.repos.getContent({
      owner,
      repo,
      path: filePath,
      ref,
    });

    if (data.encoding === 'base64') {
      return Buffer.from(data.content, 'base64').toString('utf-8');
    }
    return data.content;
  } catch (error) {
    console.warn(`⚠️  Could not fetch content for ${filePath}: ${error.message}`);
    return null;
  }
}

module.exports = { getPRDiff, getFileContent };
