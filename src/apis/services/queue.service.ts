

import { logger } from '../../config/logger';

interface UserFetchJob {
  id: string;
  userId: number;
  requestId: string;
  timestamp: number;
  state: 'waiting' | 'active' | 'completed' | 'failed';
  attempts: number;
  maxAttempts: number;
  result?: any;
  error?: string;
}

export interface JobResult {
  userId: number;
  data: any;
  processedAt: number;
  duration: number;
}


class InMemoryQueue {
  private jobs = new Map<string, UserFetchJob>();
  private waitingJobs: string[] = [];
  private activeJobs = new Set<string>();
  private activeJobsByUserId = new Map<number, string>(); // Track active job per userId for deduplication
  private processFn: ((userId: number) => Promise<any>) | null = null;
  private maxConcurrency = 10;
  private isPaused = false;
  private stats = {
    waiting: 0,
    active: 0,
    completed: 0,
    failed: 0,
  };

  async initialize(processFn: (userId: number) => Promise<any>): Promise<void> {
    this.processFn = processFn;
    logger.info('In-memory queue initialized', {
      concurrency: this.maxConcurrency,
      maxAttempts: 3,
    });
    this.startWorker();
  }

  
  async addJob(userId: number, requestId: string): Promise<string> {
    // Check if there's already an active or waiting job for this userId
    const existingJobId = this.activeJobsByUserId.get(userId);
    if (existingJobId) {
      const existingJob = this.jobs.get(existingJobId);
      if (existingJob && (existingJob.state === 'waiting' || existingJob.state === 'active')) {
        logger.debug(`Reusing existing job for userId: ${userId}`, { 
          existingJobId, 
          state: existingJob.state,
          requestId 
        });
        return existingJobId;
      }
    }

    const jobId = `user-${userId}-${Date.now()}-${Math.random()}`;
    
    const job: UserFetchJob = {
      id: jobId,
      userId,
      requestId,
      timestamp: Date.now(),
      state: 'waiting',
      attempts: 0,
      maxAttempts: 3,
    };

    this.jobs.set(jobId, job);
    this.waitingJobs.push(jobId);
    this.activeJobsByUserId.set(userId, jobId); // Track this job for the userId
    this.stats.waiting++;

    logger.debug(`Job added to queue`, { jobId, userId, requestId });
    return jobId;
  }

  
  private async startWorker(): Promise<void> {
    const interval = setInterval(async () => {
      if (this.isPaused) return;

      while (
        this.waitingJobs.length > 0 &&
        this.activeJobs.size < this.maxConcurrency
      ) {
        const jobId = this.waitingJobs.shift();
        if (!jobId) break;

        const job = this.jobs.get(jobId);
        if (!job) continue;

        this.activeJobs.add(jobId);
        job.state = 'active';
        this.stats.waiting--;
        this.stats.active++;

        this.processJob(jobId).catch((error) => {
          logger.error(`Job processing error: ${jobId}`, {}, error as Error);
        });
      }
    }, 50); 

    
    (this as any).workerInterval = interval;
  }

  
  private async processJob(jobId: string): Promise<void> {
    const job = this.jobs.get(jobId);
    if (!job || !this.processFn) return;

    const startTime = Date.now();

    try {
      logger.info(`Processing job: ${jobId}`, {
        userId: job.userId,
        requestId: job.requestId,
      });

      
      await new Promise((resolve) => setTimeout(resolve, 200));
      
      
      const data = await this.processFn(job.userId);

      const duration = Date.now() - startTime;

      job.state = 'completed';
      job.result = {
        userId: job.userId,
        data,
        processedAt: Date.now(),
        duration,
      };

      this.stats.active--;
      this.stats.completed++;

      logger.info(`Job completed: ${jobId}`, {
        userId: job.userId,
        duration: `${duration}ms`,
      });
    } catch (error) {
      job.attempts++;

      if (job.attempts >= job.maxAttempts) {
        job.state = 'failed';
        job.error = error instanceof Error ? error.message : 'Unknown error';
        this.stats.active--;
        this.stats.failed++;

        // Remove from active jobs tracking on final failure
        this.activeJobsByUserId.delete(job.userId);

        logger.error(`Job failed after ${job.attempts} attempts: ${jobId}`, {
          error: job.error,
        });
      } else {
        
        job.state = 'waiting';
        this.waitingJobs.push(jobId);
        this.stats.active--;
        this.stats.waiting++;

        logger.warn(`Job retry scheduled: ${jobId}`, {
          attempt: job.attempts,
          maxAttempts: job.maxAttempts,
        });
      }
    } finally {
      this.activeJobs.delete(jobId);

      // Remove from active jobs tracking when completed or failed
      if (job && (job.state === 'completed' || job.state === 'failed')) {
        this.activeJobsByUserId.delete(job.userId);
      }
    }
  }

  
  getJobStatus(jobId: string) {
    const job = this.jobs.get(jobId);
    if (!job) return null;

    return {
      id: jobId,
      state: job.state,
      data: { userId: job.userId, requestId: job.requestId },
      result: job.result,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      error: job.error,
    };
  }

  
  getStats() {
    return {
      stats: this.stats,
      isPaused: this.isPaused,
      jobCount: this.jobs.size,
    };
  }

  
  async waitForJob<T>(jobId: string, timeoutMs: number = 30000): Promise<T> {
    const startTime = Date.now();
    const pollInterval = 100;

    while (Date.now() - startTime < timeoutMs) {
      const job = this.jobs.get(jobId);

      if (!job) {
        throw new Error(`Job ${jobId} not found`);
      }

      if (job.state === 'completed') {
        return job.result as T;
      }

      if (job.state === 'failed') {
        throw new Error(`Job ${jobId} failed: ${job.error}`);
      }

      await new Promise((resolve) => setTimeout(resolve, pollInterval));
    }

    throw new Error(`Job ${jobId} timeout after ${timeoutMs}ms`);
  }

  
  pause(): void {
    this.isPaused = true;
    logger.info('In-memory queue paused');
  }

  
  resume(): void {
    this.isPaused = false;
    logger.info('In-memory queue resumed');
  }

  
  async cleanup(): Promise<void> {
    if ((this as any).workerInterval) {
      clearInterval((this as any).workerInterval);
    }
    this.jobs.clear();
    this.waitingJobs = [];
    this.activeJobs.clear();
    this.activeJobsByUserId.clear();
    logger.info('In-memory queue cleaned up');
  }
}


let queueInstance: InMemoryQueue | null = null;


export async function initializeUserQueue(
  processFn: (userId: number) => Promise<any>
): Promise<InMemoryQueue> {
  try {
    queueInstance = new InMemoryQueue();
    await queueInstance.initialize(processFn);
    logger.info('User queue initialized successfully');
    return queueInstance;
  } catch (error) {
    logger.error('Failed to initialize user queue', {}, error as Error);
    throw error;
  }
}


export async function addUserFetchJob(userId: number, requestId: string): Promise<string> {
  if (!queueInstance) {
    throw new Error('User queue not initialized. Call initializeUserQueue() first.');
  }

  return queueInstance.addJob(userId, requestId);
}


export function getJobStatus(jobId: string) {
  if (!queueInstance) {
    throw new Error('User queue not initialized');
  }

  return queueInstance.getJobStatus(jobId);
}


export function getQueueStats() {
  if (!queueInstance) {
    throw new Error('User queue not initialized');
  }

  return queueInstance.getStats();
}


export async function waitForJob<T>(jobId: string, timeoutMs: number = 30000): Promise<T> {
  if (!queueInstance) {
    throw new Error('User queue not initialized');
  }

  return queueInstance.waitForJob<T>(jobId, timeoutMs);
}


export async function cleanupUserQueue(): Promise<void> {
  if (!queueInstance) return;

  try {
    await queueInstance.cleanup();
    queueInstance = null;
  } catch (error) {
    logger.error('Error during queue cleanup', {}, error as Error);
    throw error;
  }
}


export async function pauseQueue(): Promise<void> {
  if (!queueInstance) {
    throw new Error('User queue not initialized');
  }
  queueInstance.pause();
}


export async function resumeQueue(): Promise<void> {
  if (!queueInstance) {
    throw new Error('User queue not initialized');
  }
  queueInstance.resume();
}
