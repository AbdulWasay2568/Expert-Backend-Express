

import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../../config/logger';


declare global {
  namespace Express {
    interface Request {
      id?: string;
      startTime?: number;
      user?: { id: string; role: string };
    }
  }
}


export const loggingMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  
  req.id = req.get('x-request-id') || uuidv4();
  res.set('x-request-id', req.id);

  
  req.startTime = Date.now();

  
  const timestamp = new Date().toISOString();
  const method = req.method;
  const path = req.path;
  const ip = req.ip || 'unknown';
  const userId = (req as any).user?.id || 'guest';

  logger.debug(`REQUEST RECEIVED: ${method} ${path}`, {
    timestamp,
    requestId: req.id,
    ip,
    user: userId,
    query: JSON.stringify(req.query),
  });

  
  const originalSend = res.send;

  
  res.send = function (data: any) {
    const responseTime = Date.now() - (req.startTime || Date.now());
    const statusCode = res.statusCode;
    const size = data ? Buffer.byteLength(JSON.stringify(data)) : 0;

    logger.debug(`RESPONSE SENT: ${method} ${path}`, {
      timestamp: new Date().toISOString(),
      requestId: req.id,
      status: statusCode,
      responseTime: `${responseTime}ms`,
      size: `${size} bytes`,
    });

    
    return originalSend.call(this, data);
  };

  next();
};


export const requestIdMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  req.id = req.get('x-request-id') || uuidv4();
  res.set('x-request-id', req.id);
  next();
};
