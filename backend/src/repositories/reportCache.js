import Redis from 'ioredis';

export function createReportCache(url, ttl = 300) {
  const redis = new Redis(url, {
    enableOfflineQueue: false,
    commandTimeout: 350,
    maxRetriesPerRequest: 0,
  });
  redis.on('error', () => { /* PostgreSQL remains available when Redis is offline. */ });

  return {
    async get(key) {
      try {
        return JSON.parse(await redis.get(key));
      } catch {
        return null;
      }
    },
    async set(key, report) {
      try {
        await redis.set(key, JSON.stringify(report), 'EX', ttl);
      } catch {
        // A failed cache write does not fail a report request.
      }
    },
    close() {
      redis.disconnect();
    },
  };
}
