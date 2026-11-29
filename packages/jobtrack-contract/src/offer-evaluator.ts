import type {
  OfferCompensationDTO, OfferCompensationField, OfferWorkplaceFactorsDTO, OfferWorkplaceAssessmentDTO,
  OfferWeightsDTO, OfferEvaluationDTO, OfferComparisonMatrixDTO, CounterOfferScriptDTO,
  CounterOfferNegotiationInput, OfferEvaluationInput, OfferAssessmentDimension
} from './types.ts';

const compensationFields: OfferCompensationField[] = ['currency', 'bonusMonthsPerYear', 'annualBonusCash', 'stockOptionsOrEquityAnnual', 'allowanceMonthly'];
const factorLabels: Record<keyof OfferWorkplaceFactorsDTO, string> = {
  workLifeBalance: 'cân bằng công việc và cuộc sống', careerGrowth: 'cơ hội phát triển',
  teamAndCulture: 'đội ngũ và văn hóa', remoteFlexibility: 'mức độ linh hoạt',
  companyReputationAndStability: 'uy tín và độ ổn định', healthAndBenefits: 'phúc lợi'
};
const defaultWeights: OfferWeightsDTO = {
  compensationWeight: 40, careerGrowthWeight: 20, workLifeBalanceWeight: 15,
  cultureWeight: 10, remoteWeight: 10, benefitsWeight: 5
};
const dimensions: OfferAssessmentDimension[] = ['compensationSatisfaction', 'careerGrowth', 'workLifeBalance', 'teamAndCulture', 'remoteFlexibility', 'healthAndBenefits'];

function finiteAmount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER) throw new RangeError('Số tiền phải là số hữu hạn, không âm và trong giới hạn tính toán an toàn.');
  return value;
}

function rating(value: unknown): number | null {
  if (value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 1 || value > 10) throw new RangeError('Điểm tự đánh giá phải từ 1 đến 10.');
  return value;
}

export function calculateAnnualTotalCompensation(input: OfferEvaluationInput['compensation']): OfferCompensationDTO {
  const previous = input as Partial<OfferCompensationDTO>;
  const previousUnknown = previous.unconfirmedFields;
  if (previousUnknown !== undefined && (!Array.isArray(previousUnknown) || previousUnknown.some(field => !compensationFields.includes(field)) || new Set(previousUnknown).size !== previousUnknown.length)) throw new RangeError('Metadata khoản thù lao chưa xác nhận không hợp lệ.');
  if (previous.isComplete !== undefined && typeof previous.isComplete !== 'boolean') throw new RangeError('Trạng thái xác nhận thù lao không hợp lệ.');
  const baseSalaryMonthly = finiteAmount(input.baseSalaryMonthly);
  if (input.currency !== undefined && input.currency !== 'VND' && input.currency !== 'USD') throw new RangeError('Loại tiền tệ chưa hợp lệ.');
  const currency = input.currency ?? 'VND';
  const bonusMonthsPerYear = input.bonusMonthsPerYear === undefined ? 0 : finiteAmount(input.bonusMonthsPerYear);
  if (bonusMonthsPerYear > 12) throw new RangeError('Số tháng thưởng phải từ 0 đến 12.');
  const annualBonusCash = input.annualBonusCash === undefined ? 0 : finiteAmount(input.annualBonusCash);
  const stockOptionsOrEquityAnnual = input.stockOptionsOrEquityAnnual === undefined ? 0 : finiteAmount(input.stockOptionsOrEquityAnnual);
  const allowanceMonthly = input.allowanceMonthly === undefined ? 0 : finiteAmount(input.allowanceMonthly);
  const annualTotalCompensation = finiteAmount(baseSalaryMonthly * 12 + baseSalaryMonthly * bonusMonthsPerYear + allowanceMonthly * 12 + annualBonusCash + stockOptionsOrEquityAnnual);
  const unconfirmedFields = compensationFields.filter(field => input[field] === undefined || previousUnknown?.includes(field));
  if (previous.isComplete !== undefined && previous.isComplete !== (unconfirmedFields.length === 0)) throw new RangeError('Trạng thái xác nhận không khớp các khoản chưa xác nhận.');
  return {
    baseSalaryMonthly, currency, bonusMonthsPerYear, annualBonusCash, stockOptionsOrEquityAnnual, allowanceMonthly,
    annualTotalCompensation, annualSubtotal: annualTotalCompensation, unconfirmedFields, isComplete: unconfirmedFields.length === 0
  };
}

export function evaluateOfferDetails(params: {
  applicationId?: string; company: string; position: string; compensation: OfferCompensationDTO;
  workplaceFactors?: Partial<OfferWorkplaceFactorsDTO>; weights?: Partial<OfferWeightsDTO>; compensationSatisfaction?: number;
}): OfferEvaluationDTO {
  const { applicationId, company, position, compensation } = params;
  const workplaceFactors = Object.fromEntries(Object.keys(factorLabels).map(key => [key, rating(params.workplaceFactors?.[key as keyof OfferWorkplaceFactorsDTO])])) as OfferWorkplaceAssessmentDTO;
  const compensationSatisfaction = rating(params.compensationSatisfaction);
  const weights = Object.fromEntries(Object.entries(defaultWeights).map(([key, fallback]) => {
    const value = params.weights?.[key as keyof OfferWeightsDTO] ?? fallback;
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > Number.MAX_SAFE_INTEGER) throw new RangeError('Trọng số cá nhân phải là số hữu hạn lớn hơn 0.');
    return [key, value];
  })) as unknown as OfferWeightsDTO;
  const ratings: Record<OfferAssessmentDimension, number | null> = {
    compensationSatisfaction, careerGrowth: workplaceFactors.careerGrowth, workLifeBalance: workplaceFactors.workLifeBalance,
    teamAndCulture: workplaceFactors.teamAndCulture, remoteFlexibility: workplaceFactors.remoteFlexibility, healthAndBenefits: workplaceFactors.healthAndBenefits
  };
  const missingDimensions = dimensions.filter(key => ratings[key] === null);
  const totalWeight = finiteAmount(Object.values(weights).reduce((sum, value) => sum + value, 0));
  const weightedScore = missingDimensions.length > 0 ? null : Math.round((
    ratings.compensationSatisfaction! * (weights.compensationWeight / totalWeight) +
    ratings.careerGrowth! * (weights.careerGrowthWeight / totalWeight) +
    ratings.workLifeBalance! * (weights.workLifeBalanceWeight / totalWeight) +
    ratings.teamAndCulture! * (weights.cultureWeight / totalWeight) +
    ratings.remoteFlexibility! * (weights.remoteWeight / totalWeight) +
    ratings.healthAndBenefits! * (weights.benefitsWeight / totalWeight)
  ) * 100) / 10;
  const grade = weightedScore === null ? 'Chưa đủ dữ liệu' : weightedScore >= 85 ? 'Xuất sắc' : weightedScore >= 70 ? 'Tốt' : weightedScore >= 55 ? 'Cân nhắc' : 'Không khuyến nghị';
  const pros: string[] = [];
  const cons: string[] = [];
  for (const [key, label] of Object.entries(factorLabels)) {
    const value = workplaceFactors[key as keyof OfferWorkplaceFactorsDTO];
    if (value === null) continue;
    const text = `Bạn tự đánh giá ${label} ${value}/10.`;
    if (value >= 8) pros.push(text);
    else if (value <= 5) cons.push(text);
  }
  if (compensationSatisfaction !== null) {
    const text = `Bạn tự đánh giá mức phù hợp của thù lao ${compensationSatisfaction}/10.`;
    if (compensationSatisfaction >= 8) pros.push(text);
    else if (compensationSatisfaction <= 5) cons.push(text);
  }
  const monthlyGross = finiteAmount(compensation.baseSalaryMonthly + compensation.allowanceMonthly);
  const annualGuaranteed = finiteAmount(compensation.baseSalaryMonthly * 12 + compensation.allowanceMonthly * 12);
  const annualTotal = finiteAmount(compensation.annualTotalCompensation);
  const annualVariable = finiteAmount(compensation.baseSalaryMonthly * compensation.bonusMonthsPerYear + compensation.annualBonusCash + compensation.stockOptionsOrEquityAnnual);
  return {
    applicationId, company, position, compensation, workplaceFactors, compensationSatisfaction, weights, weightedScore, grade, pros, cons,
    assessment: {
      basis: 'user_self_assessment', requiredDimensions: [...dimensions], missingDimensions, providedDimensionCount: dimensions.length - missingDimensions.length,
      weightsSource: params.weights && Object.keys(params.weights).length > 0 ? 'custom_personal_profile' : 'default_personal_profile',
      displayOnlyFactors: ['companyReputationAndStability']
    },
    breakdownSummary: { monthlyGross, annualGuaranteed, annualVariable, annualTotal, annualSubtotal: annualTotal, basis: 'user_supplied_amounts' }
  };
}

export function hasAmbiguousOfferIdentity(offers: Array<{ applicationId?: string; company: string; position: string }>): boolean {
  const ids = new Set<string>();
  const identities = new Map<string, boolean>();
  const normalize = (value: string) => value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  for (const offer of offers) {
    const id = offer.applicationId?.trim();
    if (id && ids.has(id)) return true;
    if (id) ids.add(id);
    const identity = JSON.stringify([normalize(offer.company), normalize(offer.position)]);
    if (identities.has(identity) && (!id || identities.get(identity) === false)) return true;
    identities.set(identity, Boolean(id));
  }
  return false;
}

export function compareOffers(offers: OfferEvaluationDTO[]): OfferComparisonMatrixDTO {
  const reasons: NonNullable<OfferComparisonMatrixDTO['comparability']>['reasons'] = [];
  if (offers.length < 2) reasons.push('insufficient_offers');
  if (new Set(offers.map(offer => offer.compensation.currency)).size > 1) reasons.push('mixed_currency');
  if (offers.some(offer => offer.compensation.isComplete !== true || !Array.isArray(offer.compensation.unconfirmedFields) || offer.compensation.unconfirmedFields.length > 0)) reasons.push('unconfirmed_compensation');
  if (offers.some(offer => offer.weightedScore === null || !Number.isFinite(offer.weightedScore) || offer.assessment?.basis !== 'user_self_assessment' || offer.assessment.missingDimensions.length > 0)) reasons.push('missing_assessment');
  const profiles = offers.map(offer => Object.keys(defaultWeights).map(key => offer.weights[key as keyof OfferWeightsDTO]));
  if (profiles.some(profile => JSON.stringify(profile) !== JSON.stringify(profiles[0]))) reasons.push('different_weights');
  if (hasAmbiguousOfferIdentity(offers)) reasons.push('ambiguous_identity');
  const rankingAvailable = reasons.length === 0;
  const compensationComparable = !reasons.some(reason => ['insufficient_offers', 'mixed_currency', 'unconfirmed_compensation', 'ambiguous_identity'].includes(reason));
  const ranked = rankingAvailable ? [...offers].sort((a, b) => b.weightedScore! - a.weightedScore!) : [];
  const rankedOffers = ranked.map(offer => ({ offer, rank: ranked.findIndex(other => other.weightedScore === offer.weightedScore) + 1, deltaScore: Math.round((offer.weightedScore! - ranked[0].weightedScore!) * 10) / 10 }));
  const uniqueMaximumId = (value: (offer: OfferEvaluationDTO) => number) => {
    const sorted = [...offers].sort((a, b) => value(b) - value(a));
    return sorted.length >= 2 && value(sorted[0]) > value(sorted[1]) ? sorted[0].applicationId : undefined;
  };
  const bestOverallOfferId = rankingAvailable ? uniqueMaximumId(offer => offer.weightedScore!) : undefined;
  const bestCompensationOfferId = compensationComparable ? uniqueMaximumId(offer => offer.compensation.annualTotalCompensation) : undefined;
  const bestWorkLifeBalanceOfferId = offers.length >= 2 && !reasons.includes('ambiguous_identity') && offers.every(offer => offer.assessment?.basis === 'user_self_assessment' && offer.workplaceFactors.workLifeBalance !== null && Number.isFinite(offer.workplaceFactors.workLifeBalance)) ? uniqueMaximumId(offer => offer.workplaceFactors.workLifeBalance!) : undefined;
  const reasonLabels: Record<NonNullable<OfferComparisonMatrixDTO['comparability']>['reasons'][number], string> = {
    insufficient_offers: 'cần ít nhất hai lời mời', mixed_currency: 'khác đơn vị tiền tệ, chưa có cơ sở quy đổi',
    unconfirmed_compensation: 'còn khoản thù lao chưa xác nhận', missing_assessment: 'còn điểm tự đánh giá chưa nhập',
    different_weights: 'chưa dùng cùng trọng số cá nhân', ambiguous_identity: 'các hồ sơ so sánh chưa có danh tính riêng biệt'
  };
  const recommendationSummary = rankingAvailable
    ? 'Thứ hạng chỉ dựa trên điểm tự đánh giá và cùng trọng số cá nhân. Các điểm bằng nhau được giữ đồng hạng; không suy ra năng lực hoặc điều kiện thực tế của nhà tuyển dụng.'
    : `Chưa xếp hạng: ${reasons.map(reason => reasonLabels[reason]).join('; ')}. Có thể xem riêng dữ liệu từng lời mời.`;
  return { offers, rankedOffers, bestOverallOfferId, bestCompensationOfferId, bestWorkLifeBalanceOfferId, recommendationSummary, comparability: { rankingAvailable, compensationComparable, reasons } };
}

function formatSalary(amount: number, currency: 'VND' | 'USD'): string {
  return currency === 'USD' ? `$${amount.toLocaleString('en-US', { maximumFractionDigits: 20 })}` : `${amount.toLocaleString('vi-VN', { maximumFractionDigits: 20 })} VND`;
}

export function generateCounterOfferScript(input: CounterOfferNegotiationInput): CounterOfferScriptDTO {
  const { offer } = input;
  const targetSalary = finiteAmount(input.targetSalary);
  if (targetSalary === 0) throw new RangeError('Mức lương mong muốn phải lớn hơn 0.');
  const currentBase = finiteAmount(offer.compensation.baseSalaryMonthly);
  const curr = offer.compensation.currency;
  if (!['VND', 'USD'].includes(curr) || offer.compensation.unconfirmedFields?.includes('currency')) throw new RangeError('Cần xác nhận đơn vị tiền tệ trước khi tạo bản nháp.');
  const tone = input.tone ?? 'polite_confident';
  const targetFormatted = formatSalary(targetSalary, curr);
  const currentFormatted = formatSalary(currentBase, curr);
  const percent = currentBase > 0 ? Math.round(((targetSalary - currentBase) / currentBase) * 100) : NaN;
  const targetIncreasePercent = Number.isFinite(percent) && Math.abs(percent) <= Number.MAX_SAFE_INTEGER ? percent : null;
  const competitor = input.competitiveOffer;
  const confirmedCompetitor = competitor?.confirmed === true && competitor.currency === curr && competitor.company.trim() !== '' && competitor.position.trim() !== '' && typeof competitor.annualTotalCompensation === 'number' && Number.isFinite(competitor.annualTotalCompensation) && competitor.annualTotalCompensation >= 0 && competitor.annualTotalCompensation <= Number.MAX_SAFE_INTEGER ? competitor : null;
  const talkingPoints = [
    `Kiểm tra mức lương cơ bản đã nhập: ${currentFormatted}/tháng.`,
    `Mức lương cơ bản bạn muốn trao đổi: ${targetFormatted}/tháng.`
  ];
  if (input.keyStrengths?.length) talkingPoints.push(`Các điểm bạn cung cấp để rà soát: ${input.keyStrengths.join('; ')}.`);
  const leverageItems = confirmedCompetitor ? [`Lời mời bạn đã xác nhận: ${confirmedCompetitor.company}, ${confirmedCompetitor.position}, tổng thu nhập ${formatSalary(confirmedCompetitor.annualTotalCompensation, curr)}/năm.`] : [];
  const competitiveText = confirmedCompetitor ? `Tôi có lời mời cho vị trí ${confirmedCompetitor.position} tại ${confirmedCompetitor.company}, với tổng thu nhập ${formatSalary(confirmedCompetitor.annualTotalCompensation, curr)}/năm.\n\n` : '';
  const request = tone === 'collaborative' ? `Tôi mong muốn thảo luận linh hoạt về gói đãi ngộ, với mức lương cơ bản dự kiến ${targetFormatted}/tháng.` : tone === 'firm_competitive' ? `Tôi đề xuất trao đổi mức lương cơ bản ${targetFormatted}/tháng.` : `Quý công ty có thể cân nhắc mức lương cơ bản ${targetFormatted}/tháng không?`;
  const emailSubject = `Trao đổi về đãi ngộ vị trí ${offer.position} — ${offer.company}`;
  const emailBody = `Kính gửi Bộ phận Tuyển dụng ${offer.company},\n\nCảm ơn Quý công ty đã gửi thư mời cho vị trí ${offer.position}.\n\n${competitiveText}${request}\n\nTôi sẵn sàng trao đổi thêm về các thành phần thu nhập và điều khoản liên quan trước khi đưa ra quyết định.\n\nTrân trọng,\n[Họ và tên của bạn]`;
  const shortScriptForCall = `Cảm ơn anh/chị về lời mời cho vị trí ${offer.position}. Tôi muốn trao đổi mức lương cơ bản ${targetFormatted}/tháng và làm rõ các điều khoản của gói đãi ngộ.`;
  return {
    tone, targetSalary, targetIncreasePercent, emailSubject, emailBody, shortScriptForCall, talkingPoints, leverageItems,
    walkAwayAdvice: 'Bạn tự xác định mức tối thiểu phù hợp với nhu cầu và lựa chọn của mình, kiểm tra các điều khoản rồi quyết định. Công cụ không xác định ngưỡng chấp nhận thay bạn.'
  };
}
