

import { Express, RequestHandler } from "express";
import cors from "cors";
import express from "express";
import {
  generalLimiter,
  burstLimiter,
  apiLimiter,
} from "../apis/middlewares/rateLimiter.middleware";
import { loggingMiddleware, requestIdMiddleware } from "../apis/middlewares/logging.middleware";
import { metricsMiddleware } from "../apis/middlewares/metrics.middleware";
import { errorHandler } from "../apis/middlewares/errorHandler.middleware";


const globalMiddleware: RequestHandler[] = [
  
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true,
  }),
  
  
  express.json(),
  
  
  metricsMiddleware,
  requestIdMiddleware,
  loggingMiddleware,
  
  
  burstLimiter,
  generalLimiter,
];


export const rateLimiters = {
  api: apiLimiter,
};


export const errorHandlerMiddleware = errorHandler;


export const applyGlobalMiddleware = (app: Express): void => {
  globalMiddleware.forEach((middleware) => {
    app.use(middleware);
  });
};


export const getMiddleware = (name: keyof typeof middlewareMap) => {
  return middlewareMap[name];
};


export const middlewareMap = {
  cors: cors,
  jsonParser: express.json,
  metrics: metricsMiddleware,
  requestId: requestIdMiddleware,
  logging: loggingMiddleware,
  burstLimiter,
  generalLimiter,
} as const;
