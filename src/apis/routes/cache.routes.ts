import { Router, Request, Response } from 'express';
import { lruCache } from '@/apis/utils/lru.cache';
import { getQueueStats } from '@/apis/services/queue.service';

const cacheRouter = Router();

cacheRouter.get('/status', async (req: Request, res: Response) => {
  try {
    const cacheInfo = lruCache.getInfo();
    let queueStats = null;
    
    try {
      queueStats = await getQueueStats();
    } catch (error) {
      
    }

    res.json({
      timestamp: new Date().toISOString(),
      cache: cacheInfo,
      queue: queueStats,
      cacheStrategy: 'LRU (Least Recently Used)',
      message: 'Cache and queue status retrieved successfully',
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to retrieve cache status',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

cacheRouter.delete('/', (req: Request, res: Response) => {
  try {
    lruCache.clear();
    res.json({
      timestamp: new Date().toISOString(),
      message: 'All cache cleared successfully',
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to clear cache',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default cacheRouter;

