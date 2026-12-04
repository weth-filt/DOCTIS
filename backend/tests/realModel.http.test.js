const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const Health = require('../models/Health');

test('local real Flask model -> health controller; persistence is isolated fixture only', { skip: process.env.DOCTIS_ML_HTTP_TEST !== '1' }, async t => {
  // Fixed loopback URL: this test never calls Vercel/Atlas or sends patient data.
  process.env.AI_SERVICE_URL='http://127.0.0.1:8000';
  const {addHealth}=require('../controllers/healthController');
  const ready=await axios.get('http://127.0.0.1:8000/health');
  assert.equal(ready.data.ready,true);
  t.mock.method(Health,'create',async value => ({...value,_id:'fixture-only-no-database'}));
  const payload={height:200,weight:90,glucose:110,glucoseUnit:'mg/dL',glucoseContext:'ogtt_2h'};
  const direct=await axios.post('http://127.0.0.1:8000/predict',{glucose:110,bmi:22.5,glucoseUnit:'mg/dL',glucoseContext:'ogtt_2h'});
  const res={code:200,status(code){this.code=code;return this;},json(value){this.body=value;return this;}};
  await addHealth({user:{id:'isolated-public-data-fixture'},body:payload},res);
  assert.equal(res.code,201);assert.equal(res.body.predictionStatus,'available');
  assert.equal(res.body.predictionClass,direct.data.predictionClass);
  assert.equal(res.body.predictionModelVersion,ready.data.modelVersion);
  assert.equal(res.body.riskSource,'monitoring-rule');
  assert.equal(res.body.glucoseContext,'ogtt_2h');assert.equal(res.body.bmi,22.5);
});
