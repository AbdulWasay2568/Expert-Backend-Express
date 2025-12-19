

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogContext {
  timestamp?: string;
  requestId?: string;
  [key: string]: any;
}

class Logger {
  private logLevel: LogLevel;
  private isDevelopment: boolean;

  constructor() {
    this.isDevelopment = process.env.NODE_ENV !== 'production';
    
    this.logLevel = this.isDevelopment ? 'debug' : 'warn';
  }

  private shouldLog(level: LogLevel): boolean {
    const levels: Record<LogLevel, number> = {
      debug: 0,
      info: 1,
      warn: 2,
      error: 3,
    };
    return levels[level] >= levels[this.logLevel];
  }

  private formatTimestamp(): string {
    return new Date().toISOString();
  }

  private formatMessage(level: LogLevel, message: string, context?: LogContext): string {
    const timestamp = context?.timestamp || this.formatTimestamp();
    const requestId = context?.requestId ? ` [${context.requestId}]` : '';
    const contextStr = Object.entries(context || {})
      .filter(([key]) => !['timestamp', 'requestId'].includes(key))
      .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
      .join(', ');

    const levelEmoji = {
      debug: '🔍',
      info: 'ℹ️',
      warn: '⚠️',
      error: '❌',
    }[level];

    const contextPart = contextStr ? `\n   ${contextStr}` : '';
    return `${levelEmoji} [${timestamp}]${requestId} ${message}${contextPart}`;
  }

  
  debug(message: string, context?: LogContext): void {
    if (this.shouldLog('debug')) {
      console.debug(this.formatMessage('debug', message, context));
    }
  }

  
  info(message: string, context?: LogContext): void {
    if (this.shouldLog('info')) {
      console.info(this.formatMessage('info', message, context));
    }
  }

  
  warn(message: string, context?: LogContext): void {
    if (this.shouldLog('warn')) {
      console.warn(this.formatMessage('warn', message, context));
    }
  }

  
  error(message: string, context?: LogContext, error?: Error): void {
    if (this.shouldLog('error')) {
      const errorStr = error ? `\n   Error: ${error.message}\n   Stack: ${error.stack}` : '';
      console.error(this.formatMessage('error', message, context) + errorStr);
    }
  }

  
  setLogLevel(level: LogLevel): void {
    this.logLevel = level;
  }

  
  getLogLevel(): LogLevel {
    return this.logLevel;
  }
}


export const logger = new Logger();
