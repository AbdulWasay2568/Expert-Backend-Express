

import * as prometheus from 'prom-client';


export const httpRequestDuration = new prometheus.Histogram({
  name: 'http_request_duration_ms',
  help: 'Duration of HTTP requests in milliseconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [10, 50, 100, 200, 500, 1000, 2000, 5000],
});


export const httpRequestSize = new prometheus.Histogram({
  name: 'http_request_size_bytes',
  help: 'Size of incoming HTTP requests in bytes',
  labelNames: ['method', 'route'],
  buckets: [100, 500, 1000, 5000, 10000, 50000, 100000],
});


export const httpResponseSize = new prometheus.Histogram({
  name: 'http_response_size_bytes',
  help: 'Size of outgoing HTTP responses in bytes',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [100, 500, 1000, 5000, 10000, 50000, 100000, 500000],
});


export const httpRequestsTotal = new prometheus.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
});


export const httpErrorsTotal = new prometheus.Counter({
  name: 'http_errors_total',
  help: 'Total number of HTTP errors',
  labelNames: ['method', 'route', 'status_code', 'error_type'],
});


export const activeRequests = new prometheus.Gauge({
  name: 'http_active_requests',
  help: 'Number of active HTTP requests',
  labelNames: ['method', 'route'],
});


export const requestProcessingTime = new prometheus.Histogram({
  name: 'http_request_processing_time_ms',
  help: 'Request processing time in milliseconds with percentiles',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [10, 50, 100, 200, 500, 1000, 2000, 5000],
});


export const dbQueryDuration = new prometheus.Histogram({
  name: 'db_query_duration_ms',
  help: 'Duration of database queries in milliseconds',
  labelNames: ['operation', 'model'],
  buckets: [5, 10, 25, 50, 100, 250, 500],
});


export const cacheOperations = new prometheus.Counter({
  name: 'cache_operations_total',
  help: 'Total cache operations',
  labelNames: ['operation', 'result'],
});


export const cacheHitRate = new prometheus.Gauge({
  name: 'cache_hit_rate_percent',
  help: 'Cache hit rate as percentage',
});


export const cacheSize = new prometheus.Gauge({
  name: 'cache_size_entries',
  help: 'Number of entries currently in cache',
});


export const cacheHits = new prometheus.Counter({
  name: 'cache_hits_total',
  help: 'Total number of cache hits',
});


export const cacheMisses = new prometheus.Counter({
  name: 'cache_misses_total',
  help: 'Total number of cache misses',
});


export const pendingRequests = new prometheus.Gauge({
  name: 'pending_requests_queue',
  help: 'Number of pending requests in the queue',
});


export const getMetrics = () => prometheus.register.metrics();


export const METRICS_UPDATE_INTERVAL = 10000; 


export const allMetrics = {
  httpRequestDuration,
  httpRequestSize,
  httpResponseSize,
  httpRequestsTotal,
  httpErrorsTotal,
  activeRequests,
  requestProcessingTime,
  dbQueryDuration,
  cacheOperations,
  cacheHitRate,
  cacheSize,
  cacheHits,
  cacheMisses,
  pendingRequests,
} as const;
