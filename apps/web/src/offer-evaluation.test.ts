import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { aiRepository } from './data';
import { fixture } from './demo';

const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, value: string) => { storageMap.set(key, String(value)); },
  removeItem: (key: string) => { storageMap.delete(key); },
  clear: () => { storageMap.clear(); },
  get length() { return storageMap.size; },
  key: (index: number) => Array.from(storageMap.keys())[index] ?? null
};

describe('Offer Evaluation & AI Negotiation Repository (demoMode)', () => {
  beforeEach(() => {
    storageMap.clear();
    vi.stubGlobal('localStorage', localStorageMock);
    storageMap.set('jobtrack.design.v1', JSON.stringify(fixture()));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('evaluates single offer and calculates accurate TC breakdown and scores', async () => {
    const res = await aiRepository.evaluateOffer({
      applicationId: 'app-offer-1',
      company: 'Shopee Vietnam',
      position: 'Senior Backend Engineer',
      compensationSatisfaction: 8,
      compensation: {
        baseSalaryMonthly: 50000000,
        currency: 'VND',
        bonusMonthsPerYear: 2,
        annualBonusCash: 30000000,
        stockOptionsOrEquityAnnual: 100000000,
        allowanceMonthly: 3000000
      },
      workplaceFactors: {
        workLifeBalance: 7,
        careerGrowth: 9,
        teamAndCulture: 8,
        remoteFlexibility: 8,
        companyReputationAndStability: 8,
        healthAndBenefits: 9
      }
    });

    expect(res.company).toBe('Shopee Vietnam');
    expect(res.position).toBe('Senior Backend Engineer');
    expect(res.compensation.baseSalaryMonthly).toBe(50000000);
    expect(res.compensation.annualTotalCompensation).toBe(866000000);
    expect(res.breakdownSummary.annualGuaranteed).toBe(636000000);
    expect(res.breakdownSummary.annualTotal).toBe(866000000);
    expect(res.weightedScore).toBe(81);
    expect(res.pros.length).toBeGreaterThan(0);
    expect(res.cons).toEqual([]);
    expect(res.pros.every(text => text.startsWith('Bạn tự đánh giá'))).toBe(true);
  });

  it('compares multiple offers and produces ranked decision matrix', async () => {
    const res = await aiRepository.compareOffers({
      offers: [
        {
          applicationId: 'offer-a',
          company: 'Fintech Unicorn A',
          position: 'Lead Engineer',
          compensationSatisfaction: 8,
          compensation: {
            baseSalaryMonthly: 80000000,
            currency: 'VND',
            bonusMonthsPerYear: 3,
            allowanceMonthly: 5000000,
            annualBonusCash: 0,
            stockOptionsOrEquityAnnual: 0
          },
          workplaceFactors: {
            workLifeBalance: 5,
            careerGrowth: 8,
            teamAndCulture: 7,
            remoteFlexibility: 6,
            companyReputationAndStability: 7,
            healthAndBenefits: 7
          }
        },
        {
          applicationId: 'offer-b',
          company: 'Global Tech Center B',
          position: 'Senior Staff Engineer',
          compensationSatisfaction: 8,
          compensation: {
            baseSalaryMonthly: 90000000,
            currency: 'VND',
            bonusMonthsPerYear: 2,
            allowanceMonthly: 4000000,
            annualBonusCash: 0,
            stockOptionsOrEquityAnnual: 0
          },
          workplaceFactors: {
            workLifeBalance: 8,
            careerGrowth: 9,
            teamAndCulture: 9,
            remoteFlexibility: 9,
            companyReputationAndStability: 9,
            healthAndBenefits: 9
          }
        }
      ]
    });

    expect(res.offers.length).toBe(2);
    expect(res.rankedOffers.length).toBe(2);
    expect(res.rankedOffers[0]?.rank).toBe(1);
    expect(res.bestOverallOfferId).toBeDefined();
    expect(res.bestCompensationOfferId).toBeDefined();
    expect(res.recommendationSummary).toBeTruthy();
  });

  it('generates counter offer negotiation script tailored to target salary and tone', async () => {
    const offerEval = await aiRepository.evaluateOffer({
      company: 'Tech Corp Vietnam',
      position: 'Engineering Manager',
      compensation: {
        baseSalaryMonthly: 60000000,
        currency: 'VND',
        bonusMonthsPerYear: 2,
        allowanceMonthly: 2000000
      }
    });

    const script = await aiRepository.generateCounterOffer({
      offer: offerEval,
      targetSalary: 72000000,
      tone: 'collaborative',
      keyStrengths: ['Bảo hiểm sức khỏe cho gia đình', 'Làm việc linh hoạt 2 ngày WFH']
    });

    expect(script.emailSubject).toContain('Tech Corp Vietnam');
    expect(script.emailBody).toContain('72.000.000');
    expect(script.shortScriptForCall).toBeTruthy();
    expect(script.targetIncreasePercent).toBe(20);
    expect(script.leverageItems).toEqual([]);
    expect(script.talkingPoints.join(' ')).toContain('Bảo hiểm sức khỏe cho gia đình');
    expect(script.emailBody).not.toMatch(/thị trường|ký xác nhận|ngay lập tức/);
    expect(script.walkAwayAdvice).toBeTruthy();
  });

  it('keeps omitted compensation and personal ratings unknown instead of filling defaults', async () => {
    const result = await aiRepository.evaluateOffer({ company: 'Verified company', position: 'Verified role', compensation: { baseSalaryMonthly: 1200 } });
    expect(result.compensation.annualTotalCompensation).toBe(14400);
    expect(result.compensation.isComplete).toBe(false);
    expect(result.compensation.unconfirmedFields).toEqual(expect.arrayContaining(['currency', 'bonusMonthsPerYear', 'annualBonusCash', 'stockOptionsOrEquityAnnual', 'allowanceMonthly']));
    expect(result.weightedScore).toBeNull();
    expect(result.assessment?.providedDimensionCount).toBe(0);
    expect(result.pros).toEqual([]);
    expect(result.cons).toEqual([]);
  });

  it('retains mixed-currency partial offers without claiming an overall or compensation winner', async () => {
    const result = await aiRepository.compareOffers({ offers: [
      { applicationId: 'vnd', company: 'Company V', position: 'Engineer', compensation: { baseSalaryMonthly: 30000000, currency: 'VND' } },
      { applicationId: 'usd', company: 'Company U', position: 'Engineer', compensation: { baseSalaryMonthly: 1500, currency: 'USD' } }
    ] });
    expect(result.offers.map(offer => offer.compensation.currency)).toEqual(['VND', 'USD']);
    expect(result.offers.every(offer => offer.weightedScore === null)).toBe(true);
    expect(result.comparability?.rankingAvailable).toBe(false);
    expect(result.rankedOffers).toEqual([]);
    expect(result.bestOverallOfferId).toBeUndefined();
    expect(result.bestCompensationOfferId).toBeUndefined();
  });

  it('rejects coerced numeric inputs, duplicate identities and unconfirmed negotiation claims', async () => {
    const input = { applicationId: 'same', company: 'Verified company', position: 'Verified role', compensation: { baseSalaryMonthly: 1200, currency: 'USD' as const } };
    await expect(aiRepository.evaluateOffer({ ...input, compensation: { ...input.compensation, baseSalaryMonthly: '1200' as unknown as number } })).rejects.toThrow();
    await expect(aiRepository.compareOffers({ offers: [input, input] })).rejects.toThrow();
    const offer = await aiRepository.evaluateOffer(input);
    await expect(aiRepository.generateCounterOffer({ offer, targetSalary: 1500, tone: 'collaborative', competitiveOffer: { company: 'Unconfirmed', position: 'Engineer', annualTotalCompensation: 20000, currency: 'USD', confirmed: false } })).rejects.toThrow();
  });
});
