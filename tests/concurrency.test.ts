import { runWithConcurrencyLimit } from '../src/core/concurrency';

describe('runWithConcurrencyLimit', () => {
  it('should execute all functions and return results', async () => {
    const fn1 = jest.fn().mockResolvedValue(1);
    const fn2 = jest.fn().mockResolvedValue(2);
    const fn3 = jest.fn().mockResolvedValue(3);

    const results = await runWithConcurrencyLimit([fn1, fn2, fn3], 2);

    expect(results).toEqual([1, 2, 3]);
    expect(fn1).toHaveBeenCalledTimes(1);
    expect(fn2).toHaveBeenCalledTimes(1);
    expect(fn3).toHaveBeenCalledTimes(1);
  });

  it('should limit concurrency to the specified number', async () => {
    let activeTasks = 0;
    let maxActiveTasks = 0;

    const createDelayedTask = (id: number) => async () => {
      activeTasks++;
      maxActiveTasks = Math.max(maxActiveTasks, activeTasks);
      await new Promise(resolve => setTimeout(resolve, 50));
      activeTasks--;
      return id;
    };

    const tasks = Array.from({ length: 10 }, (_, i) => createDelayedTask(i));

    const results = await runWithConcurrencyLimit(tasks, 3);

    expect(results).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(maxActiveTasks).toBe(3);
  });

  it('should handle empty function array', async () => {
    const results = await runWithConcurrencyLimit([], 2);
    expect(results).toEqual([]);
  });

  it('should reject immediately if any function rejects', async () => {
    const fn1 = jest.fn().mockResolvedValue(1);
    const fn2 = jest.fn().mockRejectedValue(new Error('Task 2 failed'));
    const fn3 = jest.fn().mockResolvedValue(3);

    await expect(runWithConcurrencyLimit([fn1, fn2, fn3], 2)).rejects.toThrow('Task 2 failed');
  });
});
