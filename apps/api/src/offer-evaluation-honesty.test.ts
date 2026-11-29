import test from 'node:test';
import assert from 'node:assert/strict';
import type { Pool } from 'pg';
import type { OfferEvaluationInput, OfferComparisonInput, CounterOfferNegotiationInput } from '@jobtrack/contract';
import { AiProService } from './services/ai-pro-service.ts';
import { DomainError } from './services/jobtrack-service.ts';

function fixture() {
  let databaseCalls = 0;
  const block = () => { databaseCalls += 1; throw new Error('No database access permitted for this fixture'); };
  const pool = { query: block, connect: block } as unknown as Pool;
  return { service: new AiProService(pool), get databaseCalls() { return databaseCalls; } };
}

function input(id = 'offer-a', score = 8, currency: 'VND' | 'USD' = 'USD'): OfferEvaluationInput {
  return {
    applicationId: id, company: 'Example', position: 'Engineer', compensationSatisfaction: score,
    compensation: { baseSalaryMonthly: 1000, currency, bonusMonthsPerYear: 0, annualBonusCash: 0, stockOptionsOrEquityAnnual: 0, allowanceMonthly: 0 },
    workplaceFactors: { careerGrowth: score, workLifeBalance: score, teamAndCulture: score, remoteFlexibility: score, healthAndBenefits: score }
  };
}

const invalidRequest = (error: unknown) => error instanceof DomainError && error.status === 422 && error.code === 'invalid_request';

test('Offer service preserves all omitted amounts and unknown assessments without database access', async () => {
  const f = fixture();
  const result = await f.service.evaluateOffer('owner-fixture', { company: 'Example', position: 'Engineer', compensation: { baseSalaryMonthly: 1000 } });
  assert.equal(result.compensation.annualSubtotal, 12000);
  assert.equal(result.compensation.isComplete, false);
  assert.deepEqual(result.compensation.unconfirmedFields, ['currency', 'bonusMonthsPerYear', 'annualBonusCash', 'stockOptionsOrEquityAnnual', 'allowanceMonthly']);
  assert.equal(result.weightedScore, null);
  assert.equal(result.assessment?.missingDimensions.length, 6);
  assert.ok(Object.values(result.workplaceFactors).every(value => value === null));
  assert.equal(f.databaseCalls, 0);
});

test('Offer service forwards explicit self-ratings and keeps salary units and arithmetic', async () => {
  const f = fixture();
  for (const currency of ['USD', 'VND'] as const) {
    const request = input('offer-a', 8, currency);
    request.compensation.baseSalaryMonthly = currency === 'USD' ? 1250.5 : 50000000;
    const result = await f.service.evaluateOffer('owner-fixture', request);
    assert.equal(result.weightedScore, 80);
    assert.equal(result.compensation.currency, currency);
    assert.equal(result.compensation.annualTotalCompensation, request.compensation.baseSalaryMonthly * 12);
    assert.equal(result.compensation.isComplete, true);
    assert.deepEqual(result.compensation.unconfirmedFields, []);
  }
  assert.equal(f.databaseCalls, 0);
});

test('Offer service rejects invalid raw inputs instead of bypassing the route validator', async () => {
  const f = fixture();
  const valid = input();
  const invalid = [
    { ...valid, company: '' }, { ...valid, compensationSatisfaction: '8' },
    ...[0, -1, '1000', null, Infinity].map(baseSalaryMonthly => ({ ...valid, compensation: { ...valid.compensation, baseSalaryMonthly } })),
    { ...valid, workplaceFactors: { careerGrowth: 99 } }, { ...valid, unknownField: true }
  ];
  for (const request of invalid) await assert.rejects(() => f.service.evaluateOffer('owner-fixture', request as OfferEvaluationInput), invalidRequest);
  for (const request of [{ offers: [valid] }, { offers: [valid, valid] }]) await assert.rejects(() => f.service.compareOfferList('owner-fixture', request as OfferComparisonInput), invalidRequest);
  assert.equal(f.databaseCalls, 0);
});

test('Offer service does not rank mixed currency or partial packages and keeps ties', async () => {
  const f = fixture();
  const first = input('a');
  for (const other of [input('b', 9, 'VND'), { ...input('b'), compensation: { baseSalaryMonthly: 1000, currency: 'USD' as const } }]) {
    const result = await f.service.compareOfferList('owner-fixture', { offers: [first, other] });
    assert.equal(result.offers.length, 2);
    assert.deepEqual(result.rankedOffers, []);
    assert.equal(result.bestOverallOfferId, undefined);
  }
  const ties = await f.service.compareOfferList('owner-fixture', { offers: [first, input('b')] });
  assert.deepEqual(ties.rankedOffers.map(row => row.rank), [1, 1]);
  assert.equal(ties.bestOverallOfferId, undefined);
  const ranked = await f.service.compareOfferList('owner-fixture', { offers: [first, input('b', 9)] });
  assert.equal(ranked.bestOverallOfferId, 'b');
  assert.equal(f.databaseCalls, 0);
});

test('Offer service negotiation uses supplied facts and explicit competitor confirmation only', async () => {
  const f = fixture();
  const offer = await f.service.evaluateOffer('owner-fixture', input());
  const result = await f.service.generateCounterOffer('owner-fixture', { offer, targetSalary: 1200, keyStrengths: ['Verified fixture skill'] });
  assert.equal(result.targetIncreasePercent, 20);
  assert.match(result.emailBody, /Example/);
  assert.match(result.emailBody, /1,200/);
  assert.match(result.talkingPoints.join(' '), /Verified fixture skill/);
  assert.deepEqual(result.leverageItems, []);
  assert.doesNotMatch(result.emailBody, /thị trường|ký xác nhận|ngay lập tức/);
  assert.doesNotMatch(result.walkAwayAdvice, /\d/);
  const competitor = { company: 'Other', position: 'Engineer', annualTotalCompensation: 15000, currency: 'USD' as const, confirmed: true };
  for (const competitiveOffer of [{ ...competitor, confirmed: false }, { ...competitor, currency: 'VND' as const }]) await assert.rejects(() => f.service.generateCounterOffer('owner-fixture', { offer, targetSalary: 1200, competitiveOffer }), invalidRequest);
  const confirmed = await f.service.generateCounterOffer('owner-fixture', { offer, targetSalary: 1200, competitiveOffer: competitor });
  assert.match(confirmed.emailBody, /Other/);
  const zero = await f.service.generateCounterOffer('owner-fixture', { offer: { ...offer, compensation: { ...offer.compensation, baseSalaryMonthly: 0 } }, targetSalary: 1000 });
  assert.equal(zero.targetIncreasePercent, null);
  await assert.rejects(() => f.service.generateCounterOffer('owner-fixture', { offer, targetSalary: 0 } as CounterOfferNegotiationInput), invalidRequest);
  assert.equal(f.databaseCalls, 0);
});
