const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const Health = require('../models/Health');
const { addHealth } = require('../controllers/healthController');

function response() {
  return {code:200,body:null,status(code){this.code=code;return this;},json(value){this.body=value;return this;}};
}
const payload = () => ({height:170,weight:65,glucose:110,glucoseContext:'ogtt_2h'});
const reply = () => ({prediction:'Nhãn fixture',predictionClass:'1',predictionStatus:'available',predictionSource:'gaussian-naive-bayes',modelVersion:'gnb-0123456789abcdef',inputGlucoseUnit:'mg/dL',modelGlucoseUnit:'mmol/L',riskLevel:'Nguy hiểm',warnings:[]});

test('validates positive numbers before writing or requesting inference', async t => {
  const save=t.mock.method(Health,'create',async () => {throw new Error('must not save');});
  const predict=t.mock.method(axios,'post',async () => {throw new Error('must not call');});
  for (const body of [{...payload(),glucose:0},{...payload(),glucose:-1},{...payload(),height:true},{...payload(),glucose:[]},{...payload(),heartRate:-10},{...payload(),systolic:0},{...payload(),diastolic:'Infinity'},{...payload(),height:1e-200},{...payload(),glucoseUnit:'mmol/L'}]) {
    const res=response(); await addHealth({user:{id:'fixture'},body},res); assert.equal(res.code,400);
  }
  assert.equal(save.mock.callCount(),0);assert.equal(predict.mock.callCount(),0);
});

test('persists a real model result separately from the monitoring risk', async t => {
  t.mock.method(Health,'create',async value => value);
  t.mock.method(axios,'post',async (url,body) => {assert.equal(body.glucoseUnit,'mg/dL');assert.equal(body.bmi,22.49);return {data:reply()};});
  const res=response();await addHealth({user:{id:'fixture'},body:payload()},res);
  assert.equal(res.code,201);assert.equal(res.body.predictionStatus,'available');assert.equal(res.body.predictionClass,'1');assert.equal(res.body.risk,'Ổn định');assert.equal(res.body.riskSource,'monitoring-rule');assert.equal(res.body.predictionDatasetUnit,'mmol/L');
});

test('missing glucose never sends a fabricated zero to the model', async t => {
  t.mock.method(Health,'create',async value => value);
  const predict=t.mock.method(axios,'post',async () => {throw new Error('must not call');});
  const res=response(); await addHealth({user:{id:'fixture'},body:{height:170,weight:65}},res);
  assert.equal(res.code,201);assert.equal(res.body.predictionStatus,'insufficient_data');assert.equal(predict.mock.callCount(),0);
});

test('legacy service output is not accepted as a validated model prediction', async t => {
  t.mock.method(Health,'create',async value => value);
  t.mock.method(axios,'post',async () => ({data:{prediction:'2'}}));
  const res=response(); await addHealth({user:{id:'fixture'},body:payload()},res);
  assert.equal(res.code,201);assert.equal(res.body.predictionStatus,'unavailable');assert.equal(res.body.predictionSource,null);
});

test('stores other measurement contexts without running an inapplicable Pima prediction', async t => {
  t.mock.method(Health,'create',async value => value);
  const predict=t.mock.method(axios,'post',async () => {throw new Error('must not call');});
  for (const glucoseContext of ['unknown','fasting','post_meal_2h','random']) {
    const res=response();await addHealth({user:{id:'fixture'},body:{...payload(),glucoseContext}},res);
    assert.equal(res.code,201);assert.equal(res.body.glucoseContext,glucoseContext);assert.equal(res.body.predictionStatus,'unsupported_context');assert.equal(res.body.predictionSource,null);
  }
  assert.equal(predict.mock.callCount(),0);
});

test('service failure still stores the valid measurement without inventing a prediction', async t => {
  t.mock.method(Health,'create',async value => value);
  t.mock.method(axios,'post',async () => {throw new Error('offline fixture');});
  const res=response(); await addHealth({user:{id:'fixture'},body:payload()},res);
  assert.equal(res.code,201);assert.equal(res.body.predictionStatus,'unavailable');assert.equal(res.body.risk,'Ổn định');
});
