const Anthropic = require('@anthropic-ai/sdk');
const fs = require('fs');
const path = require('path');

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const SYSTEM_PROMPT = fs.readFileSync(
  path.join(__dirname, '../prompts/system.md'),
  'utf-8'
);

const MAX_PATCH_LENGTH = 8000; // Truncate very large diffs to stay within token limits
const MAX_FILES_PER_BATCH = 10; // Process in batches to avoid huge prompts

/**
 * Sends the PR diff to Claude and gets back structured review comments.
 */
async function reviewDiff(files, prContext) {
  const allComments = [];

  // Process files in batches
  const batches = chunkArray(files, MAX_FILES_PER_BATCH);

  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];
    console.log(`🧠 Sending batch ${i + 1}/${batches.length} to Claude...`);

    const userPrompt = buildUserPrompt(batch, prContext);

    try {
      const response = await client.messages.create({
        model: 'claude-opus-4-5',
        max_tokens: 4096,
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: userPrompt,
          },
        ],
      });

      const rawText = response.content[0].text;
      const comments = parseAIResponse(rawText, batch);
      allComments.push(...comments);
    } catch (error) {
      console.error(`❌ Claude API error on batch ${i + 1}:`, error.message);
      throw error;
    }
  }

  return allComments;
}

/**
 * Builds the user prompt containing all file diffs and PR context.
 */
function buildUserPrompt(files, { prTitle, prBody }) {
  let prompt = `## PR Context\n`;
  prompt += `**Title:** ${prTitle}\n`;

  if (prBody) {
    prompt += `**Description:** ${prBody.slice(0, 500)}\n`; // Limit PR body length
  }

  prompt += `\n## Changed Files\n\n`;

  for (const file of files) {
    const patch = file.patch?.slice(0, MAX_PATCH_LENGTH) || '';
    const truncated = file.patch?.length > MAX_PATCH_LENGTH;

    prompt += `### File: \`${file.filename}\`\n`;
    prompt += `Status: ${file.status} | +${file.additions} additions | -${file.deletions} deletions\n`;

    if (truncated) {
      prompt += `*(diff truncated due to size)*\n`;
    }

    prompt += `\`\`\`diff\n${patch}\n\`\`\`\n\n`;
  }

  prompt += `\nPlease review the above changes and respond with your findings in the JSON format specified in the system prompt.`;

  return prompt;
}

/**
 * Parses Claude's JSON response into an array of comment objects.
 * Handles cases where Claude wraps JSON in markdown code blocks.
 */
function parseAIResponse(rawText, files) {
  try {
    // Strip markdown code fences if present
    const jsonMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    const jsonText = jsonMatch ? jsonMatch[1] : rawText.trim();

    const parsed = JSON.parse(jsonText);

    if (!parsed.comments || !Array.isArray(parsed.comments)) {
      console.warn('⚠️  Unexpected response format from Claude');
      return [];
    }

    // Enrich comments with metadata and validate
    return parsed.comments
      .filter((c) => c.filename && c.comment)
      .map((c) => ({
        filename: c.filename,
        line: c.line || null,
        severity: c.severity || 'suggestion',
        category: c.category || 'general',
        comment: c.comment,
        suggestion: c.suggestion || null,
      }));
  } catch (error) {
    console.error('❌ Failed to parse Claude response as JSON:', error.message);
    console.error('Raw response:', rawText.slice(0, 500));
    return [];
  }
}

function chunkArray(array, size) {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

module.exports = { reviewDiff };
