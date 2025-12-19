import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ValidationError } from '../utils/errors';


export const validate = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      
      const validated = schema.parse({
        body: req.body || {},
        params: req.params || {},
        query: req.query || {},
      }) as Record<string, any>;

      
      if (validated.body && Object.keys(validated.body).length > 0) req.body = validated.body;
      if (validated.params && Object.keys(validated.params).length > 0) {
        req.params = { ...req.params, ...validated.params };
      }

      next();
    } catch (error: unknown) {
      if (error instanceof ZodError) {
        
        const errorMessages = error.issues.map((issue: any) => {
          const path = issue.path.join('.');
          return `${path}: ${issue.message}`;
        });

        
        throw new ValidationError(
          'Validation failed',
          errorMessages
        );
      }

      
      next(error);
    }
  };
};

