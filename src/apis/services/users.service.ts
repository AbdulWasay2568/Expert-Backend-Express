import { prisma } from '../../prisma/client';
import { CreateUserDto, UpdateUserDto } from '../interfaces/users.interface';
import { lruCache } from '../utils/lru.cache';
import { addUserFetchJob, waitForJob, type JobResult } from './queue.service';
import { logger } from '../../config/logger';

export const createUser = async (data: CreateUserDto) => {
  return prisma.users.create({ data });
};

export const getUserById = async (id: number) => {
  const cacheKey = `user:${id}`;
  const startTime = Date.now();

  
  const cached = lruCache.get(cacheKey);
  if (cached !== null) {
    logger.debug(`Cache HIT for user:${id}`);
    const responseTime = Date.now() - startTime;
    lruCache.trackResponseTime(responseTime);
    return cached;
  }

  logger.debug(`Cache MISS for user:${id}`);

  
  const result = await lruCache.deduplicateRequest(cacheKey, async () => {
    try {
      
      const jobId = await addUserFetchJob(id, `${Date.now()}`);
      
      
      const jobResult = await waitForJob<JobResult>(jobId, 30000);
      
      return jobResult.data;
    } catch (error) {
      logger.error(`Queue processing failed for user:${id}`, {}, error as Error);
      
      return prisma.users.findUnique(
        {
          where: { id },
          select: {
            id: true,
            name: true,
            email: true,
            createdAt: true,
            updatedAt: true,
          },
        }
      );
    }
  });

  if (result) {
    lruCache.set(cacheKey, result, 60);
  }

  const responseTime = Date.now() - startTime;
  lruCache.trackResponseTime(responseTime);

  return result;
};

export const getAllUsers = async () => {
  return prisma.users.findMany();
};

export const updateUser = async (id: number, data: UpdateUserDto) => {
  
  lruCache.invalidate(`user:${id}`);
  return prisma.users.update({ where: { id }, data });
};

export const deleteUser = async (id: number) => {
  
  lruCache.invalidate(`user:${id}`);
  return prisma.users.delete({ where: { id } });
};
 
