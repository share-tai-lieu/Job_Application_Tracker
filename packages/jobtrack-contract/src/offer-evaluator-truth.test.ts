import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAnnualTotalCompensation, evaluateOfferDetails, compareOffers, generateCounterOfferScript } from './offer-evaluator.ts';
import { validateOfferEvaluationInput, validateOfferComparisonInput, validateCounterOfferInput } from './validators.ts';
import type { OfferEvaluationInput, OfferWorkplaceFactorsDTO, OfferEvaluationDTO } from './types.ts';

const factors: OfferWorkplaceFactorsDTO = { workLifeBalance: 8, careerGrowth: 8, teamAndCulture: 8, remoteFlexibility: 8, companyReputationAndStability: 8, healthAndBenefits: 8 };
const complete = (baseSalaryMonthly = 1000, currency: 'VND' | 'USD' = 'USD') => calculateAnnualTotalCompensation({ baseSalaryMonthly, currency, bonusMonthsPerYear: 0, annualBonusCash: 0, stockOptionsOrEquityAnnual: 0, allowanceMonthly: 0 });
const evaluation = (applicationId: string, score = 8, base = 1000, currency: 'VND' | 'USD' = 'USD') => evaluateOfferDetails({ applicationId, company: 'Example', position: 'Engineer', compensation: complete(base, currency), compensationSatisfaction: score, workplaceFactors: { ...factors, workLifeBalance: score, careerGrowth: score, teamAndCulture: score, remoteFlexibility: score, healthAndBenefits: score } });

test('base-only compensation is a supplied subtotal with every omitted component still unknown', () => {
  const comp = calculateAnnualTotalCompensation({ baseSalaryMonthly: 50000000 });
  assert.equal(comp.annualTotalCompensation, 600000000);
  assert.equal(comp.annualSubtotal, 600000000);
  assert.equal(comp.bonusMonthsPerYear, 0);
  assert.equal(comp.isComplete, false);
  assert.deepEqual(comp.unconfirmedFields, ['currency', 'bonusMonthsPerYear', 'annualBonusCash', 'stockOptionsOrEquityAnnual', 'allowanceMonthly']);
  const parsed = validateOfferEvaluationInput({ company: 'Example', position: 'Engineer', compensation: { baseSalaryMonthly: 50000000 } });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) throw new Error('Fixture should validate');
  assert.deepEqual(parsed.data.compensation, { baseSalaryMonthly: 50000000 });
  assert.deepEqual(calculateAnnualTotalCompensation(parsed.data.compensation).unconfirmedFields, comp.unconfirmedFields);
  const result = evaluateOfferDetails({ ...parsed.data, compensation: calculateAnnualTotalCompensation(parsed.data.compensation) });
  assert.equal(result.weightedScore, null);
  assert.equal(result.grade, 'Chưa đủ dữ liệu');
  assert.ok(Object.values(result.workplaceFactors).every(value => value === null));
  assert.deepEqual(result.pros, []);
  assert.deepEqual(result.cons, []);
  const roundTrip = calculateAnnualTotalCompensation(JSON.parse(JSON.stringify(comp)));
  assert.deepEqual(roundTrip, comp);
  const ratedRoundTrip = evaluateOfferDetails({ applicationId: 'partial', company: 'Example', position: 'Engineer', compensation: roundTrip, compensationSatisfaction: 8, workplaceFactors: factors });
  assert.equal(compareOffers([ratedRoundTrip, evaluation('complete')]).comparability?.rankingAvailable, false);
  assert.throws(() => generateCounterOfferScript({ offer: ratedRoundTrip, targetSalary: 60000000 }), /đơn vị tiền tệ/);
  const misconfirmed = { ...comp, isComplete: true };
  assert.throws(() => calculateAnnualTotalCompensation(misconfirmed));
  const malformedMetadata = { ...complete(), unconfirmedFields: ['unsupported-field'] };
  assert.throws(() => calculateAnnualTotalCompensation(malformedMetadata));
});

test('explicit zero components and fractional USD inputs retain exact arithmetic without a bonus assumption', () => {
  const zero = complete(0);
  assert.equal(zero.annualTotalCompensation, 0);
  assert.equal(zero.isComplete, true);
  assert.deepEqual(zero.unconfirmedFields, []);
  const comp = calculateAnnualTotalCompensation({ baseSalaryMonthly: 1250.5, currency: 'USD', bonusMonthsPerYear: 1.5, annualBonusCash: 50.25, stockOptionsOrEquityAnnual: 100.5, allowanceMonthly: 20.25 });
  assert.equal(comp.baseSalaryMonthly, 1250.5);
  assert.equal(comp.currency, 'USD');
  assert.equal(comp.annualTotalCompensation, 17275.5);
  const fractions = calculateAnnualTotalCompensation({ baseSalaryMonthly: 0.1, currency: 'USD', allowanceMonthly: 0.3, bonusMonthsPerYear: 0, annualBonusCash: 0, stockOptionsOrEquityAnnual: 0 });
  assert.equal(evaluateOfferDetails({ company: 'Example', position: 'Engineer', compensation: fractions }).breakdownSummary.annualVariable, 0);
});

test('invalid and unsafe amounts reject instead of silently coercing or clamping', () => {
  for (const amount of [-1, '1000', null, [], true, NaN, Infinity, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => calculateAnnualTotalCompensation({ baseSalaryMonthly: amount as number }));
    assert.equal(validateOfferEvaluationInput({ company: 'Example', position: 'Engineer', compensation: { baseSalaryMonthly: amount } }).ok, false);
  }
  for (const value of ['0', null, false, -1, Infinity, Number.MAX_SAFE_INTEGER]) {
    assert.equal(validateOfferEvaluationInput({ company: 'Example', position: 'Engineer', compensation: { baseSalaryMonthly: 1000, allowanceMonthly: value } }).ok, false);
  }
  assert.equal(validateOfferEvaluationInput({ company: 'Example', position: 'Engineer', compensation: { baseSalaryMonthly: 0 } }).ok, false);
});

test('every required self-rating must be explicitly supplied; employer reputation is display-only', () => {
  for (const missing of ['compensationSatisfaction', 'careerGrowth', 'workLifeBalance', 'teamAndCulture', 'remoteFlexibility', 'healthAndBenefits'] as const) {
    const input = { compensationSatisfaction: 8 as number | undefined, workplaceFactors: { ...factors } as Partial<OfferWorkplaceFactorsDTO> };
    if (missing === 'compensationSatisfaction') input.compensationSatisfaction = undefined;
    else delete input.workplaceFactors[missing];
    const result = evaluateOfferDetails({ company: 'Example', position: 'Engineer', compensation: complete(), ...input });
    assert.equal(result.weightedScore, null, missing);
    assert.deepEqual(result.assessment?.missingDimensions, [missing]);
    assert.equal(result.assessment?.providedDimensionCount, 5);
  }
  for (const companyReputationAndStability of [undefined, 1, 10]) {
    assert.equal(evaluateOfferDetails({ company: 'Example', position: 'Engineer', compensation: complete(), compensationSatisfaction: 8, workplaceFactors: { ...factors, companyReputationAndStability } }).weightedScore, 80);
  }
});

test('identical personal ratings score identically independently of salary anchors or currency', () => {
  for (const offer of [evaluation('small', 8, 1), evaluation('large', 8, 50000000, 'VND')]) {
    assert.equal(offer.weightedScore, 80);
    assert.equal(offer.assessment?.basis, 'user_self_assessment');
    assert.equal(offer.assessment?.weightsSource, 'default_personal_profile');
    assert.deepEqual(offer.weights, { compensationWeight: 40, careerGrowthWeight: 20, workLifeBalanceWeight: 15, cultureWeight: 10, remoteWeight: 10, benefitsWeight: 5 });
    assert.ok(offer.pros.every(text => text.startsWith('Bạn tự đánh giá')));
    assert.doesNotMatch([...offer.pros, ...offer.cons].join(' '), /thị trường|ít tăng ca|bảo hiểm sức khỏe|thăng tiến rõ ràng/);
  }
});

test('rating and weight validation rejects malformed objects and preserves omitted ratings', () => {
  const base = { company: 'Example', position: 'Engineer', compensation: { baseSalaryMonthly: 1000 } };
  for (const value of [null, [], '8', true, { careerGrowth: '8' }, { careerGrowth: 11 }, { inventedFactor: 8 }]) assert.equal(validateOfferEvaluationInput({ ...base, workplaceFactors: value }).ok, false);
  for (const value of [null, [], { careerGrowthWeight: 0 }, { careerGrowthWeight: Infinity }, { inventedWeight: 10 }]) assert.equal(validateOfferEvaluationInput({ ...base, weights: value }).ok, false);
  for (const value of [null, false, '8', 0, 11]) assert.equal(validateOfferEvaluationInput({ ...base, compensationSatisfaction: value }).ok, false);
  const parsed = validateOfferEvaluationInput({ ...base, workplaceFactors: { careerGrowth: 8 } });
  assert.equal(parsed.ok, true);
  if (parsed.ok) assert.deepEqual(parsed.data.workplaceFactors, { careerGrowth: 8 });
  const omitted = validateOfferEvaluationInput({ ...base, compensation: { ...base.compensation, currency: undefined, allowanceMonthly: undefined }, compensationSatisfaction: undefined, workplaceFactors: { careerGrowth: undefined }, weights: { compensationWeight: undefined } });
  assert.equal(omitted.ok, true);
  if (omitted.ok) assert.deepEqual(omitted.data.compensation, base.compensation);
});

test('mixed currency, incomplete amounts, missing ratings and different preferences prevent overall ranking', () => {
  const first = evaluation('a');
  const cases: Array<[OfferEvaluationDTO, string]> = [
    [evaluation('b', 9, 1000, 'VND'), 'mixed_currency'],
    [{ ...evaluation('b'), compensation: calculateAnnualTotalCompensation({ baseSalaryMonthly: 1000, currency: 'USD' }) }, 'unconfirmed_compensation'],
    [evaluateOfferDetails({ applicationId: 'b', company: 'Example', position: 'Engineer', compensation: complete() }), 'missing_assessment'],
    [{ ...evaluation('b'), weights: { ...first.weights, cultureWeight: 20 } }, 'different_weights']
  ];
  for (const [other, reason] of cases) {
    const matrix = compareOffers([first, other]);
    assert.equal(matrix.offers.length, 2);
    assert.deepEqual(matrix.rankedOffers, []);
    assert.equal(matrix.bestOverallOfferId, undefined);
    assert.ok(matrix.comparability?.reasons.includes(reason as never));
  }
});

test('confirmed same-currency compensation can be compared without subjective ratings', () => {
  const offers = [2000, 1000].map((amount, index) => evaluateOfferDetails({ applicationId: `app-${index}`, company: 'Example', position: 'Engineer', compensation: complete(amount) }));
  for (const values of [offers, [...offers].reverse()]) {
    const result = compareOffers(values);
    assert.equal(result.comparability?.compensationComparable, true);
    assert.equal(result.bestCompensationOfferId, 'app-0');
    assert.equal(result.bestOverallOfferId, undefined);
    assert.equal(result.bestWorkLifeBalanceOfferId, undefined);
  }
  const legacy = [evaluation('legacy-a', 8), evaluation('legacy-b', 9)].map(offer => ({ ...offer, assessment: undefined }));
  assert.equal(compareOffers(legacy).bestWorkLifeBalanceOfferId, undefined);
});

test('ties share ranks and never select an arbitrary winner based on input order', () => {
  const offers = [evaluation('a', 8), evaluation('b', 8), evaluation('c', 6)];
  for (const values of [offers, [...offers].reverse()]) {
    const result = compareOffers(values);
    assert.deepEqual(Object.fromEntries(result.rankedOffers.map(row => [row.offer.applicationId, row.rank])), { a: 1, b: 1, c: 3 });
    assert.equal(result.bestOverallOfferId, undefined);
    assert.equal(result.bestCompensationOfferId, undefined);
    assert.equal(result.bestWorkLifeBalanceOfferId, undefined);
  }
  assert.equal(compareOffers([evaluation('a', 8), evaluation('b', 9)]).bestOverallOfferId, 'b');
});

test('duplicate identities reject, and same company with different roles remains distinct', () => {
  const input: OfferEvaluationInput = { applicationId: 'same', company: 'Example', position: 'Engineer', compensation: { baseSalaryMonthly: 1000 } };
  for (const offers of [[input, input], [{ ...input, applicationId: undefined }, { ...input, applicationId: 'other' }]]) assert.equal(validateOfferComparisonInput({ offers }).ok, false);
  assert.equal(validateOfferComparisonInput({ offers: [{ ...input, applicationId: undefined }, { ...input, applicationId: undefined, position: 'Designer' }] }).ok, true);
  assert.equal(compareOffers([evaluation('same'), evaluation('same')]).comparability?.rankingAvailable, false);
  assert.equal(compareOffers([evaluation('only')]).bestOverallOfferId, undefined);
});

test('negotiation tones never invent leverage, achievements, employer praise or acceptance commitments', () => {
  for (const tone of ['polite_confident', 'collaborative', 'firm_competitive'] as const) {
    const result = generateCounterOfferScript({ offer: evaluation('a'), targetSalary: 1200, tone });
    assert.equal(result.targetIncreasePercent, 20);
    assert.deepEqual(result.leverageItems, []);
    const text = [result.emailBody, result.shortScriptForCall, ...result.talkingPoints, ...result.leverageItems].join(' ');
    assert.doesNotMatch(text, /thị trường|chứng minh|xuất sắc|ngay lập tức|ký xác nhận|gắn bó lâu dài|cạnh tranh khác|ấn tượng/);
    assert.doesNotMatch(result.walkAwayAdvice, /\d/);
    assert.match(result.emailBody, /1,200/);
  }
  const zero = generateCounterOfferScript({ offer: { ...evaluation('zero'), compensation: complete(0) }, targetSalary: 1000 });
  assert.equal(zero.targetIncreasePercent, null);
  assert.doesNotMatch(zero.emailBody, /NaN|Infinity|%/);
});

test('only explicitly confirmed same-currency competitor facts can enter negotiation drafts', () => {
  const offer = evaluation('a');
  const competing = { company: 'Confirmed company', position: 'Engineer', annualTotalCompensation: 15000, currency: 'USD' as const, confirmed: true };
  const valid = { offer, targetSalary: 1200, competitiveOffer: competing };
  assert.equal(validateCounterOfferInput(valid).ok, true);
  assert.match(generateCounterOfferScript(valid).emailBody, /Confirmed company/);
  for (const competitiveOffer of [{ ...competing, confirmed: false }, { ...competing, currency: 'VND' }, { ...competing, annualTotalCompensation: Infinity }, { ...competing, confirmed: undefined }]) {
    assert.equal(validateCounterOfferInput({ ...valid, competitiveOffer }).ok, false);
  }
  assert.deepEqual(generateCounterOfferScript({ ...valid, competitiveOffer: { ...competing, confirmed: false } }).leverageItems, []);
  for (const targetSalary of [0, -1, null, '1200', Infinity]) assert.equal(validateCounterOfferInput({ offer, targetSalary }).ok, false);
  assert.equal(validateCounterOfferInput({ offer, targetSalary: 1200, keyStrengths: [{}] }).ok, false);
  const uncertain = { ...offer, compensation: calculateAnnualTotalCompensation({ baseSalaryMonthly: 1000 }) };
  assert.equal(validateCounterOfferInput({ offer: uncertain, targetSalary: 1200 }).ok, false);
});
