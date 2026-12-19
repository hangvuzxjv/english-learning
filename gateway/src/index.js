require('dotenv').config();

const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const { createProxyMiddleware } = require('http-proxy-middleware');

const requiredServices = [
  ['AUTH_SERVICE_URL', process.env.AUTH_SERVICE_URL],
  ['COURSE_SERVICE_URL', process.env.COURSE_SERVICE_URL],
  ['LEARNING_SERVICE_URL', process.env.LEARNING_SERVICE_URL],
  ['PROGRESS_SERVICE_URL', process.env.PROGRESS_SERVICE_URL],
];
const missingServices = requiredServices.filter(([, target]) => !target);
if (missingServices.length > 0) {
  throw new Error(`Missing required environment variables: ${missingServices.map(([name]) => name).join(', ')}`);
}
for (const [name, target] of requiredServices) {
  try {
    const url = new URL(target);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error('Unsupported protocol');
    }
  } catch {
    throw new Error(`${name} must be a valid HTTP or HTTPS URL`);
  }
}

const app = express();
const allowedOrigins = (process.env.CORS_ORIGINS || '*')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const corsOptions = {
  origin(origin, callback) {
    if (allowedOrigins.includes('*')) {
      callback(null, '*');
      return;
    }
    callback(null, Boolean(origin && allowedOrigins.includes(origin)));
  },
  optionsSuccessStatus: 204,
};
const routes = [
  ['/api/auth', process.env.AUTH_SERVICE_URL],
  ['/api/courses', process.env.COURSE_SERVICE_URL],
  ['/api/learning', process.env.LEARNING_SERVICE_URL],
  ['/api/progress', process.env.PROGRESS_SERVICE_URL],
];

app.use(helmet());
app.options('*', cors(corsOptions));
app.use(cors(corsOptions));
app.get('/health', (req, res) => {
  res.json({ success: true, data: { status: 'OK' }, message: 'OK' });
});

for (const [path, target] of routes) {
  app.use(path, createProxyMiddleware({
    target,
    changeOrigin: true,
    xfwd: true,
    on: {
      error(error, req, res) {
        console.error(`Gateway upstream error for ${req.originalUrl}:`, error.message);
        if (!res.headersSent) {
          res.writeHead(502, { 'Content-Type': 'application/json' });
        }
        res.end(JSON.stringify({
          success: false,
          data: null,
          message: 'Upstream service unavailable',
        }));
      },
    },
  }));
}

app.use((req, res) => {
  res.status(404).json({ success: false, data: null, message: 'Route not found' });
});

const port = Number(process.env.PORT) || 8080;
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}
app.listen(port, () => {
  console.log(`Gateway listening on port ${port}`);
});
