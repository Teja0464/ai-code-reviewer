const { getPRDiff } = require('./github');
const { reviewDiff } = require('./reviewer');
const { postComments } = require('./commenter');

async function run() {
  try {
    console.log('🤖 AI Code Reviewer starting...');

    const prNumber = process.env.PR_NUMBER;
    const repo = process.env.GITHUB_REPOSITORY;
    const [owner, repoName] = repo.split('/');

    console.log(`📋 Reviewing PR #${prNumber} in ${repo}`);

    // Step 1: Fetch the PR diff from GitHub
    const { files, prTitle, prBody } = await getPRDiff(owner, repoName, prNumber);

    if (!files || files.length === 0) {
      console.log('✅ No files changed in this PR. Skipping review.');
      return;
    }

    console.log(`📁 Found ${files.length} changed file(s)`);

    // Step 2: Send diff to AI for review
    const reviewComments = await reviewDiff(files, { prTitle, prBody });

    if (!reviewComments || reviewComments.length === 0) {
      console.log('✅ AI found no issues to comment on. Great PR!');

      // Post a summary comment saying the review passed
      await postComments(owner, repoName, prNumber, [], true);
      return;
    }

    console.log(`💬 AI generated ${reviewComments.length} comment(s)`);

    // Step 3: Post review comments back to the PR
    await postComments(owner, repoName, prNumber, reviewComments, false);

    console.log('✅ Review posted successfully!');
  } catch (error) {
    console.error('❌ Error during review:', error.message);
    process.exit(1);
  }
}

run();
