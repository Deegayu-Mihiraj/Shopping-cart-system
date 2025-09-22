// Load testing script to simulate 100 concurrent users
const http = require('http');
const https = require('https');
const { URL } = require('url');

const config = {
  baseUrl: process.env.TEST_URL || 'http://localhost:3000',
  concurrentUsers: parseInt(process.env.CONCURRENT_USERS) || 100,
  requestsPerUser: parseInt(process.env.REQUESTS_PER_USER) || 10,
  delay: parseInt(process.env.DELAY_BETWEEN_REQUESTS) || 1000, // ms between requests
};

console.log('🧪 Load Testing Configuration:');
console.log(`   • Base URL: ${config.baseUrl}`);
console.log(`   • Concurrent Users: ${config.concurrentUsers}`);
console.log(`   • Requests per User: ${config.requestsPerUser}`);
console.log(`   • Delay between requests: ${config.delay}ms`);
console.log('');

// Test endpoints to simulate realistic user behavior
const testEndpoints = [
  { path: '/', method: 'GET', weight: 3 }, // Homepage (most common)
  { path: '/products', method: 'GET', weight: 2 }, // Product listing
  { path: '/categories', method: 'GET', weight: 2 }, // Categories
  { path: '/auth/login', method: 'GET', weight: 1 }, // Login page
  { path: '/auth/register', method: 'GET', weight: 1 }, // Register page
  { path: '/health', method: 'GET', weight: 1 }, // Health check
];

// Create weighted array for realistic distribution
const createWeightedEndpoints = () => {
  const weighted = [];
  testEndpoints.forEach(endpoint => {
    for (let i = 0; i < endpoint.weight; i++) {
      weighted.push(endpoint);
    }
  });
  return weighted;
};

const weightedEndpoints = createWeightedEndpoints();

// Statistics tracking
const stats = {
  totalRequests: 0,
  successfulRequests: 0,
  failedRequests: 0,
  rateLimitedRequests: 0,
  responseTimes: [],
  errors: {},
  startTime: Date.now(),
};

// Make HTTP request
const makeRequest = (endpoint, userId) => {
  return new Promise((resolve) => {
    const url = new URL(endpoint.path, config.baseUrl);
    const isHttps = url.protocol === 'https:';
    const client = isHttps ? https : http;
    
    const options = {
      hostname: url.hostname,
      port: url.port || (isHttps ? 443 : 80),
      path: url.pathname + url.search,
      method: endpoint.method,
      headers: {
        'User-Agent': `LoadTest-User-${userId}`,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate',
        'Connection': 'keep-alive',
        'Cache-Control': 'max-age=0',
      },
      timeout: 30000, // 30 second timeout
    };

    const startTime = Date.now();
    const req = client.request(options, (res) => {
      const responseTime = Date.now() - startTime;
      stats.responseTimes.push(responseTime);
      stats.totalRequests++;

      if (res.statusCode === 429) {
        stats.rateLimitedRequests++;
        console.log(`⚠️  User ${userId}: Rate limited on ${endpoint.path}`);
      } else if (res.statusCode >= 200 && res.statusCode < 300) {
        stats.successfulRequests++;
      } else {
        stats.failedRequests++;
        const errorKey = `${res.statusCode}-${endpoint.path}`;
        stats.errors[errorKey] = (stats.errors[errorKey] || 0) + 1;
      }

      // Consume response data to avoid memory leaks
      res.on('data', () => {});
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          responseTime,
          endpoint: endpoint.path,
          userId
        });
      });
    });

    req.on('error', (err) => {
      const responseTime = Date.now() - startTime;
      stats.totalRequests++;
      stats.failedRequests++;
      
      const errorKey = `ERROR-${err.code || 'UNKNOWN'}`;
      stats.errors[errorKey] = (stats.errors[errorKey] || 0) + 1;
      
      console.error(`❌ User ${userId}: Request failed - ${err.message}`);
      resolve({
        error: err.message,
        responseTime,
        endpoint: endpoint.path,
        userId
      });
    });

    req.on('timeout', () => {
      req.destroy();
      console.error(`⏰ User ${userId}: Request timeout on ${endpoint.path}`);
    });

    req.end();
  });
};

// Simulate a single user's behavior
const simulateUser = async (userId) => {
  console.log(`👤 User ${userId} started`);
  
  for (let i = 0; i < config.requestsPerUser; i++) {
    const endpoint = weightedEndpoints[Math.floor(Math.random() * weightedEndpoints.length)];
    
    try {
      const result = await makeRequest(endpoint, userId);
      
      if (result.statusCode && result.statusCode < 300) {
        process.stdout.write(`✓`);
      } else if (result.statusCode === 429) {
        process.stdout.write(`⚠`);
      } else {
        process.stdout.write(`✗`);
      }
    } catch (error) {
      process.stdout.write(`❌`);
      console.error(`User ${userId} request ${i+1} failed:`, error.message);
    }

    // Wait between requests to simulate realistic user behavior
    if (i < config.requestsPerUser - 1) {
      await new Promise(resolve => setTimeout(resolve, config.delay + Math.random() * 1000));
    }
  }
  
  console.log(`\n👤 User ${userId} completed`);
};

// Calculate and display statistics
const displayStats = () => {
  const duration = Date.now() - stats.startTime;
  const avgResponseTime = stats.responseTimes.length > 0 
    ? Math.round(stats.responseTimes.reduce((a, b) => a + b, 0) / stats.responseTimes.length)
    : 0;
  
  const sortedTimes = stats.responseTimes.sort((a, b) => a - b);
  const p95 = sortedTimes[Math.floor(sortedTimes.length * 0.95)] || 0;
  const p99 = sortedTimes[Math.floor(sortedTimes.length * 0.99)] || 0;

  console.log('\n' + '='.repeat(60));
  console.log('📊 LOAD TEST RESULTS');
  console.log('='.repeat(60));
  console.log(`⏱️  Duration: ${Math.round(duration / 1000)}s`);
  console.log(`📋 Total Requests: ${stats.totalRequests}`);
  console.log(`✅ Successful: ${stats.successfulRequests} (${Math.round(stats.successfulRequests/stats.totalRequests*100)}%)`);
  console.log(`❌ Failed: ${stats.failedRequests} (${Math.round(stats.failedRequests/stats.totalRequests*100)}%)`);
  console.log(`⚠️  Rate Limited: ${stats.rateLimitedRequests} (${Math.round(stats.rateLimitedRequests/stats.totalRequests*100)}%)`);
  console.log(`⚡ Requests/sec: ${Math.round(stats.totalRequests / (duration / 1000))}`);
  console.log('');
  console.log('📈 Response Times:');
  console.log(`   • Average: ${avgResponseTime}ms`);
  console.log(`   • 95th percentile: ${p95}ms`);
  console.log(`   • 99th percentile: ${p99}ms`);
  console.log(`   • Min: ${Math.min(...stats.responseTimes)}ms`);
  console.log(`   • Max: ${Math.max(...stats.responseTimes)}ms`);
  
  if (Object.keys(stats.errors).length > 0) {
    console.log('\n🚨 Errors:');
    Object.entries(stats.errors).forEach(([error, count]) => {
      console.log(`   • ${error}: ${count}`);
    });
  }
  
  console.log('\n💡 Recommendations:');
  if (stats.rateLimitedRequests > stats.totalRequests * 0.1) {
    console.log('   • High rate limiting detected. Consider increasing rate limits.');
  }
  if (avgResponseTime > 2000) {
    console.log('   • High average response time. Consider performance optimization.');
  }
  if (stats.failedRequests > stats.totalRequests * 0.05) {
    console.log('   • High failure rate. Check server logs for issues.');
  }
  if (stats.successfulRequests / stats.totalRequests > 0.95 && avgResponseTime < 1000) {
    console.log('   • 🎉 Excellent performance! Server handles load well.');
  }
  
  console.log('='.repeat(60));
};

// Main load testing function
const runLoadTest = async () => {
  console.log(`🚀 Starting load test with ${config.concurrentUsers} concurrent users...\n`);
  
  stats.startTime = Date.now();
  
  // Create array of user simulation promises
  const userPromises = [];
  for (let i = 1; i <= config.concurrentUsers; i++) {
    userPromises.push(simulateUser(i));
    
    // Stagger user starts to simulate realistic traffic ramp-up
    if (i % 10 === 0) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
  
  // Wait for all users to complete
  console.log('\n⏳ Waiting for all users to complete...\n');
  await Promise.all(userPromises);
  
  // Display results
  displayStats();
};

// Handle process termination
process.on('SIGINT', () => {
  console.log('\n\n🛑 Load test interrupted by user');
  displayStats();
  process.exit(0);
});

// Start the load test
runLoadTest().catch(error => {
  console.error('❌ Load test failed:', error);
  process.exit(1);
});

module.exports = { runLoadTest };
