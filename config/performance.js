// Performance optimization configurations for 100+ concurrent users

const configureServerPerformance = (app, server) => {
  // Set server timeout configurations
  if (server) {
    // Increase server timeout for high concurrency
    server.timeout = parseInt(process.env.REQUEST_TIMEOUT) || 30000; // 30 seconds
    server.keepAliveTimeout = parseInt(process.env.KEEP_ALIVE_TIMEOUT) || 65000; // 65 seconds
    server.headersTimeout = 66000; // Slightly more than keepAliveTimeout
    
    // Set maximum concurrent connections
    server.maxConnections = parseInt(process.env.MAX_CONCURRENT_CONNECTIONS) || 1000;
    
    // Configure socket settings
    server.on('connection', (socket) => {
      // Set socket timeout
      socket.setTimeout(45000); // 45 seconds
      
      // Enable keep-alive
      socket.setKeepAlive(true, 30000); // Keep alive for 30 seconds
      
      // Set no delay for better performance
      socket.setNoDelay(true);
    });
    
    console.log(`📊 Server configured for high concurrency:`);
    console.log(`   • Max connections: ${server.maxConnections}`);
    console.log(`   • Request timeout: ${server.timeout}ms`);
    console.log(`   • Keep-alive timeout: ${server.keepAliveTimeout}ms`);
  }
  
  // Optimize Express settings for performance
  app.set('x-powered-by', false); // Remove X-Powered-By header for security
  
  // Enable trust proxy for accurate IP detection (important for rate limiting)
  app.set('trust proxy', true);
  
  // Set view cache for better performance in production
  if (process.env.NODE_ENV === 'production') {
    app.set('view cache', true);
  }
};

// Memory usage monitoring
const monitorMemoryUsage = () => {
  const interval = setInterval(() => {
    const memUsage = process.memoryUsage();
    const formatBytes = (bytes) => Math.round(bytes / 1024 / 1024 * 100) / 100;
    
    console.log(`💾 Memory Usage: RSS: ${formatBytes(memUsage.rss)}MB, Heap: ${formatBytes(memUsage.heapUsed)}MB/${formatBytes(memUsage.heapTotal)}MB`);
    
    // Warning if memory usage is high
    if (memUsage.heapUsed / memUsage.heapTotal > 0.9) {
      console.warn('⚠️  High memory usage detected! Consider restarting the server.');
    }
  }, 60000); // Check every minute
  
  // Clean up on process exit
  process.on('SIGINT', () => {
    clearInterval(interval);
  });
  
  process.on('SIGTERM', () => {
    clearInterval(interval);
  });
};

// Connection monitoring
const monitorConnections = (server) => {
  if (!server) return;
  
  let connectionCount = 0;
  
  server.on('connection', (socket) => {
    connectionCount++;
    console.log(`🔗 New connection. Total: ${connectionCount}`);
    
    socket.on('close', () => {
      connectionCount--;
      console.log(`❌ Connection closed. Total: ${connectionCount}`);
    });
  });
  
  // Log connection stats periodically
  setInterval(() => {
    console.log(`📊 Active connections: ${connectionCount}`);
  }, 30000); // Every 30 seconds
};

// Garbage collection optimization
const optimizeGarbageCollection = () => {
  // Force garbage collection periodically in development
  if (process.env.NODE_ENV === 'development' && global.gc) {
    setInterval(() => {
      global.gc();
      console.log('🗑️  Manual garbage collection triggered');
    }, 300000); // Every 5 minutes
  }
};

// Process monitoring
const monitorProcessHealth = () => {
  process.on('uncaughtException', (err) => {
    console.error('💥 Uncaught Exception:', err);
    // Don't exit immediately, log and continue
    console.error('Process continuing after uncaught exception...');
  });
  
  process.on('unhandledRejection', (reason, promise) => {
    console.error('🚫 Unhandled Rejection at:', promise, 'reason:', reason);
    // Don't exit immediately, log and continue
    console.error('Process continuing after unhandled rejection...');
  });
  
  // Log process stats
  setInterval(() => {
    console.log(`⏱️  Uptime: ${Math.floor(process.uptime())}s, CPU Usage: ${Math.round(process.cpuUsage().user / 1000000)}ms`);
  }, 300000); // Every 5 minutes
};

// Cluster-ready configuration (for future scaling)
const isClusterEnabled = () => {
  return process.env.NODE_ENV === 'production' && process.env.ENABLE_CLUSTER === 'true';
};

// Export all optimization functions
module.exports = {
  configureServerPerformance,
  monitorMemoryUsage,
  monitorConnections,
  optimizeGarbageCollection,
  monitorProcessHealth,
  isClusterEnabled
};
