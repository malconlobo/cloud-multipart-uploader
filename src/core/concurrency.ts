export type AsyncFunction<T> = () => Promise<T>;

/**
 * Executes an array of promise-returning functions with a specified concurrency limit.
 */
export function runWithConcurrencyLimit<T>(
  functions: AsyncFunction<T>[],
  limit: number
): Promise<T[]> {
  if (functions.length === 0) {
    return Promise.resolve([]);
  }

  const concurrencyLimit = Math.min(functions.length, Math.max(1, limit));
  const results: T[] = new Array(functions.length);
  
  let nextTaskIndex = 0;
  let completedTasks = 0;

  return new Promise((resolve, reject) => {
    let hasRejected = false;

    async function executeNext() {
      if (hasRejected) return;
      
      if (nextTaskIndex >= functions.length) {
        return;
      }

      const currentTaskIndex = nextTaskIndex++;

      try {
        const result = await functions[currentTaskIndex]();
        results[currentTaskIndex] = result;
        completedTasks++;

        if (completedTasks === functions.length) {
          resolve(results);
          return;
        }

        if (nextTaskIndex < functions.length) {
          executeNext();
        }
      } catch (error) {
        if (!hasRejected) {
          hasRejected = true;
          reject(error);
        }
      }
    }

    for (let i = 0; i < concurrencyLimit; i++) {
      executeNext();
    }
  });
}
