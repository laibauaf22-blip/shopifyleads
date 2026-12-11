// GEMINI CONNECTION TEST (Phase 0)
//
// Run from the backend folder:   npm run ai:test
//
// Checks 2 things with your .env settings:
//   1. A plain call works (API key + model name are valid).
//   2. Google Search grounding works (needed later so Gemini answers from
//      real web pages with source links instead of guessing).
// Prints only the last 4 characters of the key — never the full key.

import { getGeminiClient, getGeminiModel, getAiStatus, describeAiError } from '../src/services/ai/aiClient.js';

const status = getAiStatus();
console.log('AI status:', status);

const ai = getGeminiClient();
if (!ai) {
  console.error('\n✖ AI enrichment is OFF. Set GEMINI_API_KEY in backend/.env (and keep ENRICHMENT_ENABLED=true).');
  process.exit(1);
}

const model = getGeminiModel();

try {
  console.log(`\n1) Plain call to ${model} ...`);
  const r1 = await ai.models.generateContent({
    model,
    contents: 'Reply with exactly the word: OK',
  });
  console.log('   Reply:', (r1.text || '').trim());

  console.log('\n2) Google Search grounding call ...');
  const r2 = await ai.models.generateContent({
    model,
    contents: 'In one sentence: what does the company Shopify do? Answer only from search results.',
    config: { tools: [{ googleSearch: {} }] },
  });
  const chunks = r2.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  console.log('   Reply:', (r2.text || '').trim());
  console.log(`   Sources returned: ${chunks.length}`);
  chunks.slice(0, 3).forEach((c, i) => console.log(`   [${i + 1}] ${c.web?.title || ''} ${c.web?.uri || ''}`));

  if (!chunks.length) {
    console.warn('\n⚠ Call worked but no search sources came back. Enrichment will still run, but check that grounding is enabled for your key/plan.');
  }
  console.log('\n✔ Gemini is configured correctly.');
} catch (err) {
  console.error('\n✖ Gemini test failed:', describeAiError(err));
  process.exit(1);
}