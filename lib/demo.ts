export const topics = ['Friendship', 'Culture', 'Language practice', 'Everyday life'] as const;
export type DemoStep = 'setup' | 'waiting' | 'call' | 'ended';
export function nextStep(step: DemoStep): DemoStep {
  switch (step) { case 'setup': return 'waiting'; case 'waiting': return 'call'; case 'call': return 'ended'; case 'ended': return 'setup'; }
}
