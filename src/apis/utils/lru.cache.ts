

import { logger } from '../../config/logger';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

interface CacheStats {
  hits: number;
  misses: number;
  entries: number;
  avgResponseTime?: number;
  evictions: number;
  maxCapacity: number;
}


export class LRUCache {
  private cache = new Map<string, CacheEntry<any>>();
  private accessOrder = new Map<string, number>(); 
  private stats = {
    hits: 0,
    misses: 0,
    evictions: 0,
    totalResponseTime: 0,
    requestCount: 0,
  };
  private cleanupInterval: NodeJS.Timeout | null = null;
  private pendingRequests = new Map<string, Promise<any>>();
  private maxCapacity: number;
  private currentTimestamp = 0; 

  constructor(maxCapacity: number = 1000) {
    this.maxCapacity = maxCapacity;
    logger.info(`LRU Cache initialized`, { maxCapacity });
  }

  
  get<T>(key: string): T | null {
    const entry = this.cache.get(key);

    
    if (!entry) {
      this.stats.misses++;
      logger.debug(`Cache MISS: ${key}`);
      return null;
    }

    
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      this.accessOrder.delete(key);
      this.stats.misses++;
      logger.debug(`Cache EXPIRED: ${key}`);
      return null;
    }

    
    this.stats.hits++;
    this.currentTimestamp++;
    this.accessOrder.set(key, this.currentTimestamp);
    logger.debug(`Cache HIT: ${key}`, { size: this.cache.size });
    return entry.data as T;
  }

  
  set<T>(key: string, data: T, ttlSeconds: number = 600): void {
    
    if (this.cache.has(key)) {
      this.cache.set(key, { data, expiresAt: Date.now() + ttlSeconds * 1000 });
      this.currentTimestamp++;
      this.accessOrder.set(key, this.currentTimestamp);
      logger.debug(`Cache UPDATE: ${key}`, { ttl: `${ttlSeconds}s`, size: this.cache.size });
      return;
    }

    
    if (this.cache.size >= this.maxCapacity) {
      this.evictLRU();
    }

    
    const expiresAt = Date.now() + ttlSeconds * 1000;
    this.cache.set(key, { data, expiresAt });
    this.currentTimestamp++;
    this.accessOrder.set(key, this.currentTimestamp);
    logger.debug(`Cache SET: ${key}`, { ttl: `${ttlSeconds}s`, size: this.cache.size, maxCapacity: this.maxCapacity });
  }

  
  private evictLRU(): void {
    let lruKey: string | null = null;
    let lruTime = Infinity;

    
    this.accessOrder.forEach((time, key) => {
      if (time < lruTime) {
        lruTime = time;
        lruKey = key;
      }
    });

    if (lruKey) {
      this.cache.delete(lruKey);
      this.accessOrder.delete(lruKey);
      this.stats.evictions++;
      logger.debug(`Cache LRU EVICTION: ${lruKey}`, { 
        size: this.cache.size, 
        totalEvictions: this.stats.evictions 
      });
    }
  }

  
  async getOrSet<T>(
    key: string,
    fetchFn: () => Promise<T>,
    ttlSeconds: number = 600
  ): Promise<T> {
    
    const cached = this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    
    const data = await fetchFn();

    
    this.set(key, data, ttlSeconds);

    return data;
  }

  
  invalidate(key: string): void {
    this.cache.delete(key);
    this.accessOrder.delete(key);
    logger.debug(`Cache INVALIDATE: ${key}`);
  }

  
  invalidatePattern(pattern: RegExp): void {
    const keysToDelete: string[] = [];

    this.cache.forEach((_, key) => {
      if (pattern.test(key)) {
        keysToDelete.push(key);
      }
    });

    keysToDelete.forEach(key => {
      this.cache.delete(key);
      this.accessOrder.delete(key);
    });

    logger.debug(`Cache PATTERN INVALIDATION`, { patternMatches: keysToDelete.length });
  }

  
  trackResponseTime(responseTimeMs: number): void {
    this.stats.totalResponseTime += responseTimeMs;
    this.stats.requestCount++;
  }

  
  getAverageResponseTime(): number {
    if (this.stats.requestCount === 0) return 0;
    return parseFloat(
      (this.stats.totalResponseTime / this.stats.requestCount).toFixed(2)
    );
  }

  
  clear(): void {
    this.cache.clear();
    this.accessOrder.clear();
    this.stats = { 
      hits: 0, 
      misses: 0, 
      evictions: 0,
      totalResponseTime: 0, 
      requestCount: 0 
    };
    this.currentTimestamp = 0;
    logger.info('Cache cleared completely');
  }

  
  getStats(): CacheStats {
    const total = this.stats.hits + this.stats.misses;
    const hitRate = total > 0 ? ((this.stats.hits / total) * 100).toFixed(2) : '0.00';
    const avgResponseTime = this.getAverageResponseTime();

    return {
      hits: this.stats.hits,
      misses: this.stats.misses,
      entries: this.cache.size,
      avgResponseTime,
      evictions: this.stats.evictions,
      maxCapacity: this.maxCapacity,
    };
  }

  
  getInfo() {
    const stats = this.getStats();
    const total = stats.hits + stats.misses;
    const hitRate = total > 0 ? ((stats.hits / total) * 100).toFixed(2) : '0.00';

    return {
      stats,
      hitRate: `${hitRate}%`,
      size: this.cache.size,
      maxCapacity: this.maxCapacity,
      avgResponseTimeMs: stats.avgResponseTime,
      totalRequests: this.stats.requestCount,
      evictions: this.stats.evictions,
      pendingRequests: this.pendingRequests.size,
      timestamp: new Date().toISOString(),
    };
  }

  
  startBackgroundCleanup(intervalMs: number = 30000): void {
    if (this.cleanupInterval) {
      logger.warn('Background cleanup already running');
      return;
    }

    this.cleanupInterval = setInterval(() => {
      this.cleanupStaleEntries();
    }, intervalMs);

    logger.info(`Cache cleanup background task started`, { interval: `${intervalMs}ms` });
  }

  
  stopBackgroundCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
      logger.info('Cache cleanup background task stopped');
    }
  }

  
  private cleanupStaleEntries(): void {
    const now = Date.now();
    let deletedCount = 0;

    this.cache.forEach((entry, key) => {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        this.accessOrder.delete(key);
        deletedCount++;
      }
    });

    if (deletedCount > 0) {
      logger.debug(`Cache cleanup: removed stale entries`, { count: deletedCount, remaining: this.cache.size });
    }
  }

  
  async deduplicateRequest<T>(
    key: string,
    fetchFn: () => Promise<T>
  ): Promise<T> {
    
    if (this.pendingRequests.has(key)) {
      logger.debug(`Deduplicating concurrent request: ${key}`, { pending: this.pendingRequests.size });
      return this.pendingRequests.get(key)!;
    }

    logger.debug(`New request queued: ${key}`, { totalPending: this.pendingRequests.size + 1 });

    
    const promise = fetchFn()
      .then((data) => {
        
        this.pendingRequests.delete(key);
        logger.debug(`Request completed: ${key}`, { pending: this.pendingRequests.size });
        return data;
      })
      .catch((error) => {
        
        this.pendingRequests.delete(key);
        logger.error(`Request failed: ${key}`, { pending: this.pendingRequests.size }, error as Error);
        throw error;
      });

    
    this.pendingRequests.set(key, promise);

    return promise;
  }

  
  getPendingRequestCount(): number {
    return this.pendingRequests.size;
  }

  
  setMaxCapacity(newCapacity: number): void {
    this.maxCapacity = newCapacity;
    logger.info(`Cache max capacity updated`, { newCapacity });
    
    
    while (this.cache.size > this.maxCapacity) {
      this.evictLRU();
    }
  }

  
  getSize(): number {
    return this.cache.size;
  }
}


export const lruCache = new LRUCache(1000);
