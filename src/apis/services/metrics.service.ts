

import { logger } from '../../config/logger';
import { cacheSize, cacheHitRate, cacheHits, cacheMisses, pendingRequests, METRICS_UPDATE_INTERVAL } from '../../config/metrics';
import { lruCache } from '../../apis/utils/lru.cache';


export const initializeMetrics = (): NodeJS.Timeout => {
  logger.info('Initializing metrics collection', { interval: `${METRICS_UPDATE_INTERVAL}ms` });

  const interval = setInterval(() => {
    updateCacheMetrics();
    updatePendingRequestMetrics();
  }, METRICS_UPDATE_INTERVAL);

  return interval;
};


export const updateCacheMetrics = (): void => {
  try {
    const stats = lruCache.getStats();
    const total = stats.hits + stats.misses;

    
    cacheSize.set(stats.entries);

    
    const hitRate = total > 0 ? (stats.hits / total) * 100 : 0;
    cacheHitRate.set(hitRate);

    
    cacheHits.inc(stats.hits - (cacheHits as any).get()?.values?.[0]?.value || 0);

    
    cacheMisses.inc(stats.misses - (cacheMisses as any).get()?.values?.[0]?.value || 0);

    logger.debug('Cache metrics updated', {
      size: stats.entries,
      hits: stats.hits,
      misses: stats.misses,
      hitRate: `${hitRate.toFixed(2)}%`,
    });
  } catch (error) {
    logger.error('Failed to update cache metrics', {}, error as Error);
  }
};


export const updatePendingRequestMetrics = (): void => {
  try {
    const pendingCount = lruCache.getPendingRequestCount();
    pendingRequests.set(pendingCount);

    if (pendingCount > 0) {
      logger.debug('Pending request metric updated', { pendingCount });
    }
  } catch (error) {
    logger.error('Failed to update pending request metrics', {}, error as Error);
  }
};


export const stopMetrics = (interval: NodeJS.Timeout): void => {
  clearInterval(interval);
  logger.info('Metrics collection stopped');
};
