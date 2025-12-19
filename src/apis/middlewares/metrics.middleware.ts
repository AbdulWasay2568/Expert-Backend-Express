

import { Request, Response, NextFunction } from 'express';
import * as prometheus from 'prom-client';
import { logger } from '../../config/logger';
import { lruCache } from '../utils/lru.cache';
import {
  httpRequestDuration,
  httpRequestSize,
  httpResponseSize,
  httpRequestsTotal,
  httpErrorsTotal,
  activeRequests,
  requestProcessingTime,
  dbQueryDuration,
  cacheOperations,
  cacheHits,
  cacheMisses,
  pendingRequests,
} from '../../config/metrics';


declare global {
  namespace Express {
    interface Request {
      metricsStartTime?: number;
      metricsRoute?: string;
    }
  }
}


export const metricsMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  
  req.metricsStartTime = Date.now();

  
  const route = req.route?.path || normalizeRoute(req.path);
  req.metricsRoute = route;

  
  activeRequests.labels(req.method, route).inc();

  
  const originalSend = res.send;

  
  res.send = function (data: any) {
    
    const duration = Date.now() - (req.metricsStartTime || Date.now());
    const statusCode = res.statusCode.toString();
    const requestSize = req.get('content-length')
      ? parseInt(req.get('content-length') || '0')
      : 0;
    const responseSize = Buffer.byteLength(JSON.stringify(data || ''));

    
    try {
      
      httpRequestDuration.labels(req.method, route, statusCode).observe(duration);
      requestProcessingTime
        .labels(req.method, route, statusCode)
        .observe(duration);

      
      if (requestSize > 0) {
        httpRequestSize.labels(req.method, route).observe(requestSize);
      }
      httpResponseSize.labels(req.method, route, statusCode).observe(responseSize);

      
      httpRequestsTotal.labels(req.method, route, statusCode).inc();

      
      lruCache.trackResponseTime(duration);

      
      if (parseInt(statusCode) >= 400) {
        const errorType = getErrorType(parseInt(statusCode));
        httpErrorsTotal
          .labels(req.method, route, statusCode, errorType)
          .inc();
      }

      
      if (duration > 1000) {
        logger.warn('Slow request detected', {
          route: `${req.method} ${route}`,
          duration: `${duration}ms`,
          status: statusCode,
          path: req.path,
        });
      }

      
      if (parseInt(statusCode) >= 500) {
        logger.error('Server error in request', {
          route: `${req.method} ${route}`,
          status: statusCode,
          duration: `${duration}ms`,
          path: req.path,
        });
      }
    } catch (error) {
      logger.error('Error recording metrics', {}, error as Error);
    }

    
    activeRequests.labels(req.method, route).dec();

    
    return originalSend.call(this, data);
  };

  next();
};


function normalizeRoute(path: string): string {
  return path
    .replace(/\/\d+/g, '/:id') 
    .replace(/\/[a-f0-9-]{36}/g, '/:uuid') 
    .split('?')[0]; 
}


function getErrorType(statusCode: number): string {
  if (statusCode === 400) return 'bad_request';
  if (statusCode === 401) return 'unauthorized';
  if (statusCode === 403) return 'forbidden';
  if (statusCode === 404) return 'not_found';
  if (statusCode === 409) return 'conflict';
  if (statusCode === 429) return 'rate_limited';
  if (statusCode >= 500) return 'server_error';
  return 'unknown';
}


export const recordDbMetric = (
  operation: string,
  model: string,
  duration: number
) => {
  dbQueryDuration.labels(operation, model).observe(duration);

  if (duration > 100) {
    logger.warn('Slow database query detected', {
      operation,
      model,
      duration: `${duration}ms`,
    });
  }
};


export const recordCacheMetric = (
  operation: 'get' | 'set',
  result: 'hit' | 'miss'
) => {
  cacheOperations.labels(operation, result).inc();
};


export const getMetrics = () => {
  return prometheus.register.metrics();
};


export const resetMetrics = () => {
  prometheus.register.resetMetrics();
};
