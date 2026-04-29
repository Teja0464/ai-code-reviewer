/**
 * Local test script — runs the AI reviewer against a mock diff
 * without needing a real GitHub PR.
 *
 * Usage:
 *   ANTHROPIC_API_KEY=your_key node tests/test-reviewer.js
 */

require('dotenv').config();
const { reviewDiff } = require('../src/reviewer');

const mockFiles = [
  {
    filename: 'src/auth.js',
    status: 'modified',
    additions: 15,
    deletions: 3,
    patch: `@@ -10,6 +10,21 @@ const express = require('express');
+const JWT_SECRET = "supersecret123";
+
+function generateToken(userId) {
+  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '30d' });
+}
+
+async function loginUser(req, res) {
+  const { email, password } = req.body;
+  const user = await db.query("SELECT * FROM users WHERE email = '" + email + "'");
+  if (user && user.password === password) {
+    const token = generateToken(user.id);
+    res.json({ token });
+  } else {
+    res.status(401).send('Unauthorized');
+  }
+}`,
  },
  {
    filename: 'src/products.js',
    status: 'added',
    additions: 20,
    deletions: 0,
    patch: `@@ -0,0 +1,20 @@
+async function getProducts(categoryId) {
+  const category = await db.findById(categoryId);
+  const products = [];
+  for (const id of category.productIds) {
+    const product = await db.findProductById(id);
+    products.push(product);
+  }
+  return products;
+}
+
+async function updateStock(productId, quantity) {
+  await db.query('UPDATE products SET stock = ' + quantity + ' WHERE id = ' + productId);
+}`,
  },
];

const mockPRContext = {
  prTitle: 'Add user authentication and product listing',
  prBody: 'This PR adds JWT-based login and a product listing endpoint.',
};

async function runTest() {
  console.log('🧪 Running local test with mock PR diff...\n');

  try {
    const comments = await reviewDiff(mockFiles, mockPRContext);

    console.log('\n📋 Review Results:\n');
    console.log(JSON.stringify(comments, null, 2));
    console.log(`\n✅ Test complete — ${comments.length} comment(s) generated`);
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    process.exit(1);
  }
}

runTest();
