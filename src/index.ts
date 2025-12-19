import express, { Express, Request, Response } from "express";
import dotenv from "dotenv";
import { applyGlobalMiddleware, rateLimiters, errorHandlerMiddleware } from "./config/middleware";
import { logger } from "./config/logger";
import { initializeMetrics, stopMetrics } from "./apis/services/metrics.service";
import { lruCache } from "./apis/utils/lru.cache";
import { initializeUserQueue, cleanupUserQueue } from "./apis/services/queue.service";
import { prisma } from "./prisma/client";

if (process.env.NODE_ENV !== "production") {
  dotenv.config();
}

const app: Express = express();


applyGlobalMiddleware(app);

app.get("/", (req: Request, res: Response) => {
  res.status(200).send("Backend is running");
});

app.get("/health", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || "development",
  });
});


import {
  usersRouter,
  cacheRouter,
  metricsRouter,
} from "./apis/routes";

app.use("/users", rateLimiters.api, usersRouter);
app.use("/cache", cacheRouter);
app.use("/metrics", metricsRouter);

app.use(errorHandlerMiddleware);

const PORT = process.env.PORT || 3000;


lruCache.startBackgroundCleanup(30000);


let userQueueInitialized = false;
(async () => {
  try {
    
    await initializeUserQueue(async (userId: number) => {
      
      await new Promise((resolve) => setTimeout(resolve, 200));
      
      const user = await prisma.users.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      
      return user;
    });
    userQueueInitialized = true;
    logger.info('User queue initialized');
  } catch (error) {
    logger.warn('User queue initialization failed (Redis may not be available). Running in degraded mode.');
    
  }
})();


const metricsInterval = initializeMetrics();

app.listen(PORT, () => {
  logger.info(`Server running at http://localhost:${PORT}`, {
    environment: process.env.NODE_ENV || 'development',
    port: PORT,
    queueEnabled: userQueueInitialized,
    cacheStrategy: 'LRU (Least Recently Used)',
  });
});


process.on('SIGTERM', () => {
  logger.info('SIGTERM received, starting graceful shutdown');
  lruCache.stopBackgroundCleanup();
  stopMetrics(metricsInterval);
  if (userQueueInitialized) {
    cleanupUserQueue().catch((err) => {
      logger.error('Error during queue cleanup', {}, err as Error);
    });
  }
  process.exit(0);
});
