require('dotenv').config();

const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const fs = require('fs');
const { createProxyMiddleware } = require('http-proxy-middleware');
const path = require('path');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yaml');

const openApiGroups = [
  ['Auth', 'auth'],
  ['Courses', 'courses'],
  ['Learning', 'learning'],
  ['Progress', 'progress'],
];
const openApiDirectory = path.resolve(__dirname, '../../docs/openapi');
const openApiSpecs = Object.fromEntries(openApiGroups.map(([, group]) => {
  const filePath = path.join(openApiDirectory, `${group}.yaml`);
  return [group, YAML.parse(fs.readFileSync(filePath, 'utf8'))];
}));
const mergedComponents = {};
const mergedPaths = {};
const mergedTags = new Map();
for (const [group, spec] of Object.entries(openApiSpecs)) {
  for (const [section, entries] of Object.entries(spec.components || {})) {
    if (section === 'responses') {
      const prefixedResponses = Object.fromEntries(
        Object.entries(entries).map(([name, response]) => [
          `${group}${name}`,
          response,
        ]),
      );
      mergedComponents.responses = {
        ...(mergedComponents.responses || {}),
        ...prefixedResponses,
      };
      continue;
    }
    mergedComponents[section] = {
      ...(mergedComponents[section] || {}),
      ...entries,
    };
  }
  const groupPaths = JSON.parse(JSON.stringify(spec.paths || {}));
  const renameResponseRefs = (value) => {
    if (Array.isArray(value)) {
      value.forEach(renameResponseRefs);
      return;
    }
    if (!value || typeof value !== 'object') {
      return;
    }
    for (const [key, child] of Object.entries(value)) {
      if (key === '$ref' && typeof child === 'string' && child.startsWith('#/components/responses/')) {
        value[key] = `#/components/responses/${group}${child.slice('#/components/responses/'.length)}`;
      } else {
        renameResponseRefs(child);
      }
    }
  };
  renameResponseRefs(groupPaths);
  Object.assign(mergedPaths, groupPaths);
  for (const tag of spec.tags || []) {
    mergedTags.set(tag.name, tag);
  }
}
const mergedOpenApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'English Learning API',
    version: '1.0.0',
    description: 'Tài liệu API công khai của hệ thống English Learning.',
  },
  servers: [{ url: '/', description: 'Gateway hiện tại' }],
  tags: [...mergedTags.values()],
  paths: mergedPaths,
  components: mergedComponents,
};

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
const secureHeaders = helmet();
const docsHeaders = helmet({ contentSecurityPolicy: false });
const routes = [
  ['/api/auth', process.env.AUTH_SERVICE_URL],
  ['/api/courses', process.env.COURSE_SERVICE_URL],
  ['/api/learning', process.env.LEARNING_SERVICE_URL],
  ['/api/progress', process.env.PROGRESS_SERVICE_URL],
];

app.use((req, res, next) => {
  if (req.path === '/docs' || req.path.startsWith('/docs/')) {
    docsHeaders(req, res, next);
    return;
  }
  secureHeaders(req, res, next);
});
app.options('*', cors(corsOptions));
app.use(cors(corsOptions));
app.get('/health', (req, res) => {
  res.json({ success: true, data: { status: 'OK' }, message: 'OK' });
});

app.get('/docs/openapi.json', (req, res) => {
  res.json(mergedOpenApiSpec);
});
app.get('/docs/openapi/:group.json', (req, res) => {
  const spec = openApiSpecs[req.params.group];
  if (!spec) {
    res.status(404).json({ success: false, data: null, message: 'OpenAPI group not found' });
    return;
  }
  res.json(spec);
});
app.use('/docs', swaggerUi.serve, swaggerUi.setup(null, {
  customSiteTitle: 'English Learning API',
  swaggerOptions: {
    urls: openApiGroups.map(([name, group]) => ({
      name,
      url: `/docs/openapi/${group}.json`,
    })),
    'urls.primaryName': 'Auth',
    displayRequestDuration: true,
    persistAuthorization: true,
  },
}));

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
