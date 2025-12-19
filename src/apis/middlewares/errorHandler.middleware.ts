

import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/errors';
import { logger } from '../../config/logger';

export interface ErrorResponse {
  success: false;
  message: string;
  statusCode: number;
  requestId?: string;
  errors?: string[];
  timestamp: string;
}


export const errorHandler = (
  err: Error | ApiError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const timestamp = new Date().toISOString();
  const requestId = (req as any).id || 'unknown';

  
  logger.error(`ERROR OCCURRED: ${err.name}`, {
    timestamp,
    requestId,
    path: `${req.method} ${req.path}`,
    message: err.message,
    status: err instanceof ApiError ? err.statusCode : 500,
  }, err);

  
  if (err instanceof ApiError) {
    const errorResponse: ErrorResponse = {
      success: false,
      message: err.message,
      statusCode: err.statusCode,
      requestId,
      timestamp,
    };

    
    if (process.env.NODE_ENV !== 'production' && err.errors) {
      errorResponse.errors = err.errors;
    }

    return res.status(err.statusCode).json(errorResponse);
  }

  
  if (err.name === 'PrismaClientKnownRequestError' && (err as any).code === 'P2002') {
    const target = (err as any).meta?.target?.[0] || 'field';
    const errorResponse: ErrorResponse = {
      success: false,
      message: `${target} already exists`,
      statusCode: 409,
      requestId,
      timestamp,
    };
    return res.status(409).json(errorResponse);
  }

  
  if (err.name === 'PrismaClientValidationError') {
    const errorResponse: ErrorResponse = {
      success: false,
      message: 'Invalid data provided',
      statusCode: 400,
      requestId,
      timestamp,
      errors: process.env.NODE_ENV !== 'production' ? [err.message] : undefined,
    };
    return res.status(400).json(errorResponse);
  }

  
  if (err.name === 'JsonWebTokenError') {
    const errorResponse: ErrorResponse = {
      success: false,
      message: 'Invalid token',
      statusCode: 401,
      requestId,
      timestamp,
    };
    return res.status(401).json(errorResponse);
  }

  if (err.name === 'TokenExpiredError') {
    const errorResponse: ErrorResponse = {
      success: false,
      message: 'Token expired',
      statusCode: 401,
      requestId,
      timestamp,
    };
    return res.status(401).json(errorResponse);
  }

  
  if (err.name === 'MulterError' || err.message?.includes('File')) {
    const errorResponse: ErrorResponse = {
      success: false,
      message: err.message || 'File upload failed',
      statusCode: 400,
      requestId,
      timestamp,
    };
    return res.status(400).json(errorResponse);
  }

  
  const errorResponse: ErrorResponse = {
    success: false,
    message:
      process.env.NODE_ENV === 'production'
        ? 'Internal server error'
        : err.message,
    statusCode: 500,
    requestId,
    timestamp,
  };

  res.status(500).json(errorResponse);
};
