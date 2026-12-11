import { describe, expect, it } from 'vitest';
import { nextStep, topics } from '../lib/demo';
import { unavailableAuth } from '../lib/auth';
describe('demo foundations', () => {
 it('contains conversation-first topics', () => { expect(topics).toContain('Friendship'); expect(topics).toContain('Culture'); });
 it('returns to setup after a demo', () => { expect(nextStep(nextStep(nextStep(nextStep('setup'))))).toBe('setup'); });
 it('never supplies a mock session', async () => { expect(await unavailableAuth.getSession()).toBeNull(); });
});
