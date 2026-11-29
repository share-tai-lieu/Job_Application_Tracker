import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FOLLOW_UP_TEMPLATES, generateFollowUpEmail } from './follow-up.ts';

test('follow-up template metadata is stable and copy does not invent accomplishments or dates', () => {
  assert.deepEqual(DEFAULT_FOLLOW_UP_TEMPLATES.map(({ id, stage, tone, recommendedWaitDays }) => [id, stage, tone, recommendedWaitDays]), [
    ['tpl-applied-checkin', 'Applied', 'polite_check_in', 5],
    ['tpl-applied-value-add', 'Applied', 'value_add', 7],
    ['tpl-interview-thank-you', 'Interview', 'post_interview_thank_you', 1],
    ['tpl-interview-follow-up', 'Interview', 'polite_check_in', 4],
    ['tpl-offer-follow-up', 'Offer', 'offer_follow_up', 2]
  ]);
  for (const template of DEFAULT_FOLLOW_UP_TEMPLATES) {
    assert.doesNotMatch(template.subjectTemplate + template.bodyTemplate, /appliedDate|hôm nay|vừa hoàn thiện|đã nộp|đã gửi hồ sơ|hoàn toàn phù hợp|onboarding|dự án công nghệ/);
  }
});

test('all 35 status and tone combinations retain timing while keeping unknown facts unknown', () => {
  for (const stage of ['Saved', 'Applied', 'Screening', 'Interview', 'Offer', 'Rejected', 'Withdrawn'] as const) {
    for (const tone of ['polite_check_in', 'value_add', 'urgent_inquiry', 'post_interview_thank_you', 'offer_follow_up'] as const) {
      const result = generateFollowUpEmail({ company: 'Công ty Mẫu', position: 'Kế toán', stage, tone });
      const context = `${stage}/${tone}`;
      const text = [result.subject, result.body, ...result.keySuggestions].join('\n');
      assert.ok(result.subject.includes('Công ty Mẫu') && result.subject.includes('Kế toán'), context);
      assert.ok(result.body.includes('Công ty Mẫu') && result.body.length > 10, context);
      assert.doesNotMatch(text, /\{\{|\}\}|hôm nay|Kỹ thuật|định hướng phát triển sản phẩm|onboarding|vừa hoàn thiện|đã nộp|đã gửi hồ sơ|hoàn toàn phù hợp|khung giờ vàng|8:30|13:30|đã nhận|đã chấp nhận/, context);
      const expected = stage === 'Applied' ? tone === 'value_add' ? 7 : 5 : stage === 'Interview' ? tone === 'polite_check_in' ? 4 : 1 : stage === 'Offer' ? 2 : 5;
      assert.equal(result.recommendedWaitDays, expected, context);
      if (tone === 'post_interview_thank_you') assert.match(result.body, /xin cảm ơn/, context);
      if (tone === 'offer_follow_up') assert.match(result.body, /trao đổi thêm về đề nghị công việc/, context);
      if (['Saved', 'Screening', 'Rejected', 'Withdrawn'].includes(stage) && (tone === 'polite_check_in' || tone === 'urgent_inquiry')) {
        assert.equal(result.subject, 'Trao đổi về vị trí Kế toán tại Công ty Mẫu', context);
        assert.doesNotMatch(result.body, /hồ sơ|phỏng vấn|đề nghị công việc/, context);
      }
    }
  }
});

test('explicit follow-up facts are repeated without being upgraded into achievements', () => {
  const result = generateFollowUpEmail({ company: 'Công ty Mẫu', position: 'Kế toán', stage: 'Applied', tone: 'value_add', candidateName: 'Nguyễn An', recruiterName: 'Chị Hà', interviewRound: 'Trao đổi nhân sự', discussionHighlight: 'Đang tìm hiểu PostgreSQL', additionalNotes: 'Tôi có thể cung cấp thêm hồ sơ khi cần.' });
  assert.ok(result.subject.endsWith(' - Nguyễn An'));
  for (const fact of ['Chị Hà', 'Thông tin vòng phỏng vấn: Trao đổi nhân sự', 'Nội dung muốn trao đổi: Đang tìm hiểu PostgreSQL', 'Tôi có thể cung cấp thêm hồ sơ khi cần.', 'Trân trọng,\nNguyễn An']) assert.ok(result.body.includes(fact), fact);
  assert.doesNotMatch(result.body, /hoàn thiện|hoàn thành|dự án|thành tích|hoàn toàn phù hợp|phỏng vấn sắp tới|hôm nay/);
});

test('literal dollar replacement syntax and user placeholder braces survive one-pass rendering', () => {
  const input = { company: 'Công ty $& {{position}}', position: 'Kế toán {{company}}', stage: 'Interview' as const, tone: 'post_interview_thank_you' as const, recruiterName: "HR $' $$", candidateName: 'Ứng viên $` {{company}}', interviewRound: 'Vòng $& {{additionalNotes}}', discussionHighlight: 'Nội dung {{recruiterName}} $&', additionalNotes: 'Ghi chú {{company}} $&' };
  const result = generateFollowUpEmail(input);
  assert.ok(result.subject.includes(input.company) && result.subject.includes(input.position));
  assert.ok(result.subject.endsWith(` - ${input.candidateName}`));
  for (const fact of [input.company, input.position, input.recruiterName, input.candidateName, input.interviewRound, input.discussionHighlight, input.additionalNotes]) assert.ok(result.body.includes(fact), fact);
});

test('optional sections require nonblank input and supplied whitespace is preserved', () => {
  for (const blank of [undefined, '', ' \t\n ']) {
    const result = generateFollowUpEmail({ company: '', position: '', stage: 'Offer', tone: 'offer_follow_up', candidateName: blank, recruiterName: blank, interviewRound: blank, discussionHighlight: blank, additionalNotes: blank });
    assert.ok(result.body.startsWith('Kính gửi Bộ phận Tuyển dụng,\n\n') && result.body.endsWith('Trân trọng,'));
    assert.doesNotMatch(result.body, /Thông tin vòng phỏng vấn:|Nội dung muốn trao đổi:|onboarding|Ứng viên/);
    assert.doesNotMatch(result.subject, / - $/);
  }
  const input = { company: ' Công ty Mẫu ', position: ' Kế toán ', stage: 'Saved' as const, tone: 'polite_check_in' as const, candidateName: '  Nguyễn An  ', recruiterName: '  Chị Hà  ', interviewRound: '  Vòng nhân sự  ', discussionHighlight: '  Nội dung cung cấp  ', additionalNotes: '  Ghi chú cung cấp  ' };
  const result = generateFollowUpEmail(input);
  for (const fact of [input.company, input.position, input.candidateName, input.recruiterName, input.interviewRound, input.discussionHighlight, input.additionalNotes]) assert.ok(result.body.includes(fact), fact);
});
