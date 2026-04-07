const ITERATIONS = 1000000;
const testString = "```json\n{\"test\": true}\n```";

function withInlineRegex() {
  let result;
  for (let i = 0; i < ITERATIONS; i++) {
    result = testString.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  }
  return result;
}

const JSON_BLOCK_REGEX = /```json\n?/g;
const BLOCK_REGEX = /```\n?/g;

function withModuleRegex() {
  let result;
  for (let i = 0; i < ITERATIONS; i++) {
    result = testString.replace(JSON_BLOCK_REGEX, '').replace(BLOCK_REGEX, '').trim();
  }
  return result;
}

console.log("Starting benchmark...");

const startInline = performance.now();
withInlineRegex();
const endInline = performance.now();
const timeInline = endInline - startInline;
console.log(`Inline Regex: ${timeInline.toFixed(2)} ms`);

const startModule = performance.now();
withModuleRegex();
const endModule = performance.now();
const timeModule = endModule - startModule;
console.log(`Module Regex: ${timeModule.toFixed(2)} ms`);

const improvement = ((timeInline - timeModule) / timeInline * 100).toFixed(2);
console.log(`Improvement: ${improvement}%`);
