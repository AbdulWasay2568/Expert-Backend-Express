

import { Router, Request, Response } from 'express';
import { getMetrics } from '../../config/metrics';
import { logger } from '../../config/logger';

const router = Router();


router.get('/metrics', (req: Request, res: Response) => {
  try {
    res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
    res.send(getMetrics());
  } catch (error) {
    logger.error('Error retrieving metrics', {}, error as Error);
    res.status(500).json({
      error: 'Failed to retrieve metrics',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});


router.get('/metrics/summary', async (req: Request, res: Response) => {
  try {
    const metricsData = await getMetrics();

    
    const summary = {
      timestamp: new Date().toISOString(),
      metrics: {
        requests: {
          total: parseMetricValue(metricsData, 'http_requests_total'),
          active: parseMetricValue(metricsData, 'http_active_requests'),
          errors: parseMetricValue(metricsData, 'http_errors_total'),
        },
        performance: {
          avgResponseTime: parseMetricValue(
            metricsData,
            'http_request_duration_ms_sum'
          ),
          maxResponseTime: parseMetricValue(
            metricsData,
            'http_request_duration_ms_max'
          ),
          p95ResponseTime: parseMetricPercentile(metricsData, 'http_request_processing_time_ms', 0.95),
          p99ResponseTime: parseMetricPercentile(metricsData, 'http_request_processing_time_ms', 0.99),
        },
        sizes: {
          avgRequestSize: parseMetricValue(
            metricsData,
            'http_request_size_bytes_sum'
          ),
          avgResponseSize: parseMetricValue(
            metricsData,
            'http_response_size_bytes_sum'
          ),
        },
      },
    };

    res.json(summary);
  } catch (error) {
    logger.error('Error retrieving metrics summary', {}, error as Error);
    res.status(500).json({
      error: 'Failed to retrieve metrics summary',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});


router.get('/metrics/by-endpoint', async (req: Request, res: Response) => {
  try {
    const metricsData = await getMetrics();
    const endpointMetrics = parseEndpointMetrics(metricsData);

    res.json({
      timestamp: new Date().toISOString(),
      endpoints: endpointMetrics,
    });
  } catch (error) {
    logger.error('Error retrieving endpoint metrics', {}, error as Error);
    res.status(500).json({
      error: 'Failed to retrieve endpoint metrics',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});


router.get('/metrics/by-status', async (req: Request, res: Response) => {
  try {
    const metricsData = await getMetrics();
    const statusMetrics = parseStatusMetrics(metricsData);

    res.json({
      timestamp: new Date().toISOString(),
      byStatus: statusMetrics,
    });
  } catch (error) {
    logger.error('Error retrieving status metrics', {}, error as Error);
    res.status(500).json({
      error: 'Failed to retrieve status metrics',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});


router.get('/metrics/health', async (req: Request, res: Response) => {
  try {
    const metricsData = await getMetrics();
    const errorCount = parseMetricValue(metricsData, 'http_errors_total');
    const activeReqs = parseMetricValue(metricsData, 'http_active_requests');
    const totalReqs = parseMetricValue(metricsData, 'http_requests_total');

    const health = {
      status: errorCount > totalReqs * 0.1 ? 'degraded' : 'healthy',
      activeRequests: activeReqs,
      totalRequests: totalReqs,
      errorCount: errorCount,
      errorRate: totalReqs > 0 ? ((errorCount / totalReqs) * 100).toFixed(2) + '%' : '0%',
      timestamp: new Date().toISOString(),
    };

    res.json(health);
  } catch (error) {
    logger.error('Error retrieving health metrics', {}, error as Error);
    res.status(500).json({
      error: 'Failed to retrieve health metrics',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});


function parseMetricValue(metricsData: string, metricName: string): number {
  const regex = new RegExp(`^${metricName} (.+)$`, 'm');
  const match = metricsData.match(regex);
  return match ? parseFloat(match[1]) : 0;
}


function parseMetricPercentile(
  metricsData: string,
  metricName: string,
  percentile: number
): number {
  const regex = new RegExp(
    `^${metricName}\\{.*quantile="${percentile}".*\\} (.+)$`,
    'm'
  );
  const match = metricsData.match(regex);
  return match ? parseFloat(match[1]) : 0;
}


function parseEndpointMetrics(metricsData: string): Record<string, any> {
  const endpoints: Record<string, any> = {};

  const durationRegex =
    /http_request_duration_ms_bucket.*route="([^"]+)".*} (\d+)/g;
  let match;

  while ((match = durationRegex.exec(metricsData)) !== null) {
    const route = match[1];
    if (!endpoints[route]) {
      endpoints[route] = {
        requests: 0,
        avgResponseTime: 0,
        minResponseTime: Infinity,
        maxResponseTime: 0,
      };
    }
  }

  return endpoints;
}


function parseStatusMetrics(metricsData: string): Record<string, any> {
  const statusMetrics: Record<string, any> = {};

  const statusRegex =
    /http_requests_total.*status_code="(\d+)".*} (\d+)/g;
  let match;

  while ((match = statusRegex.exec(metricsData)) !== null) {
    const statusCode = match[1];
    const count = parseInt(match[2]);

    if (!statusMetrics[statusCode]) {
      statusMetrics[statusCode] = {
        count: 0,
        percentage: '0%',
      };
    }

    statusMetrics[statusCode].count = count;
  }

  
  const totalRequests = Object.values(statusMetrics).reduce(
    (sum: number, item: any) => sum + item.count,
    0
  );

  Object.keys(statusMetrics).forEach((code) => {
    statusMetrics[code].percentage =
      totalRequests > 0
        ? ((statusMetrics[code].count / totalRequests) * 100).toFixed(2) + '%'
        : '0%';
  });

  return statusMetrics;
}

export default router;
