import rateLimit from 'express-rate-limit';
import { Request } from 'express';


export const generalLimiter = rateLimit({
  windowMs: 60 * 1000, 
  max: 10, 
  message: 'Rate limit exceeded: Maximum 10 requests per minute allowed.',
  standardHeaders: true, 
  legacyHeaders: false, 
  skip: (req: Request) => {
    
    return req.path === '/health';
  },
});


export const burstLimiter = rateLimit({
  windowMs: 10 * 1000, 
  max: 5, 
  message: 'Rate limit exceeded: Maximum burst capacity (5 requests per 10 seconds) reached.',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => {
    return req.path === '/health';
  },
});


export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 5, 
  message: 'Too many authentication attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, 
});


export const apiLimiter = rateLimit({
  windowMs: 60 * 1000, 
  max: 10, 
  message: 'Too many API requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
