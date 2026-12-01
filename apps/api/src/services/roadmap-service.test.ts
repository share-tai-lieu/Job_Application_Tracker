import test from 'node:test';
import assert from 'node:assert/strict';
import type { Pool } from 'pg';
import { DomainError } from './jobtrack-service.ts';
import { RoadmapService } from './roadmap-service.ts';

function createPool(statements: string[]) {
  return {
    query: async (sql: string, values: unknown[] = []) => {
      statements.push(sql);
      if (sql.includes('CREATE TABLE IF NOT EXISTS career_roadmaps')) return { rows: [], rowCount: 0 };
      if (sql.includes('SELECT company, position, notes')) return { rows: [], rowCount: 0 };
      if (sql.includes("to_regclass('candidate_profiles')") || sql.includes("to_regclass('user_resumes')")) {
        return { rows: [{ exists: false }], rowCount: 1 };
      }
      if (sql.includes('INSERT INTO career_roadmaps')) {
        return {
          rows: [{
            id: values[0],
            user_id: values[1],
            title: values[2],
            target_role: values[3],
            duration_weeks: values[4],
            milestones: JSON.parse(String(values[5])),
            created_at: '2026-12-01T00:00:00Z',
            updated_at: '2026-12-01T00:00:00Z'
          }],
          rowCount: 1
        };
      }
      throw new Error(`Unexpected roadmap query: ${sql}`);
    }
  } as unknown as Pool;
}

test('roadmap generation rejects empty focus skills without storing an empty plan', async () => {
  const statements: string[] = [];
  const service = new RoadmapService(createPool(statements));

  await assert.rejects(
    service.generateRoadmap('user-id', { targetRole: 'Staff Engineer' }),
    (error: unknown) => error instanceof DomainError && error.status === 422
  );
  assert.equal(statements.some(sql => sql.includes('INSERT INTO career_roadmaps')), false);
});

test('roadmap generation accepts explicit focus skills when no recommendations exist', async () => {
  const statements: string[] = [];
  const service = new RoadmapService(createPool(statements));

  const roadmap = await service.generateRoadmap('user-id', {
    targetRole: 'Staff Engineer',
    focusSkills: ['Kubernetes']
  });

  assert.equal(roadmap.targetRole, 'Staff Engineer');
  assert.equal(roadmap.milestones.length, 4);
  assert.equal(roadmap.milestones[0].skill, 'Kubernetes');
  assert.equal(statements.some(sql => sql.includes('INSERT INTO career_roadmaps')), true);
});
