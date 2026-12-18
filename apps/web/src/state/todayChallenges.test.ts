import { describe, expect, it } from 'vitest';
import { dailyPlan, statusOf } from './todayChallenges';

describe('recomanació dels reptes d’avui', () => {
  it('dona prioritat al resultat si encara queda el desat de la partida', () => {
    expect(statusOf(true, true)).toBe('done');
    expect(statusOf(false, true)).toBe('started');
    expect(statusOf(false, false)).toBe('pending');
  });

  it('reprèn la primera partida a mitges i després busca la primera pendent', () => {
    const games = ['done', 'pending', 'started', 'started', 'done'] as const;
    const queue = games.map((status, id) => ({ status, id }));
    expect(dailyPlan(queue)).toEqual({ completed: 2, next: queue[2] });
    queue[2].status = 'done';
    expect(dailyPlan(queue).next).toBe(queue[3]);
    queue[3].status = 'done';
    expect(dailyPlan(queue).next).toBe(queue[1]);
    queue[1].status = 'done';
    expect(dailyPlan(queue)).toEqual({ completed: 5, next: undefined });
  });
});
