const test = require('node:test');
const assert = require('node:assert/strict');
const { readModelPrediction } = require('../utils/modelPrediction');

const validReply = () => ({ prediction:'Nhãn kiểm tra', predictionClass:'1', predictionStatus:'available', predictionSource:'gaussian-naive-bayes', modelVersion:'gnb-0123456789abcdef', inputGlucoseUnit:'mg/dL', modelGlucoseUnit:'mmol/L', warnings:[] });

test('accepts a versioned unit-aware result, preserving a separate model label', () => {
  const parsed = readModelPrediction(validReply());
  assert.equal(parsed.predictionClass,'1');
  assert.equal(parsed.predictionSource,'gaussian-naive-bayes');
  assert.equal(parsed.predictionDatasetUnit,'mmol/L');
  assert.equal(parsed.predictionModelVersion,'gnb-0123456789abcdef');
});

test('does not mark old, malformed, erroneous or unit-unknown replies available', () => {
  const replies = [null, {prediction:'2'}, {...validReply(),error:'failed'}, {...validReply(),predictionClass:4}, {...validReply(),predictionStatus:'unavailable'}, {...validReply(),modelVersion:''}, {...validReply(),inputGlucoseUnit:'mmol/L'}, {...validReply(),modelGlucoseUnit:null}, {...validReply(),warnings:['x',{}]}];
  for (const reply of replies) assert.equal(readModelPrediction(reply),null);
});
