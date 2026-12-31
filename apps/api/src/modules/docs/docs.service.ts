import { z, type ZodType } from 'zod';
import {
  addressIdParamsSchema,
  createAddressSchema,
  updateAddressSchema,
} from '../addresses/addresses.schema.js';
import { requestOtpSchema, verifyOtpSchema } from '../auth/auth.schema.js';
import {
  catalogIdParamsSchema,
  catalogListQuerySchema,
  catalogRefreshBodySchema,
} from '../catalog/catalog.schema.js';
import {
  categoryIdParamsSchema,
  createCategorySchema,
  updateCategorySchema,
} from '../categories/categories.schema.js';
import { cityIdParamsSchema, createCitySchema, updateCitySchema } from '../cities/cities.schema.js';
import {
  createFarmerProfileSchema,
  farmerProfileIdParamsSchema,
  rejectFarmerProfileSchema,
} from '../farmers/farmers.schema.js';
import { homeQuerySchema } from '../home/home.schema.js';
import {
  cancelOrderSchema,
  createOrderSchema,
  listOrdersQuerySchema,
  orderIdParamsSchema,
  updateOrderStatusSchema,
} from '../orders/orders.schema.js';
import {
  createPayoutSchema,
  listPayoutsQuerySchema,
  markPayoutPaidSchema,
  payoutIdParamsSchema,
} from '../payouts/payouts.schema.js';
import {
  createProductSchema,
  listOwnProductsQuerySchema,
  productIdParamsSchema,
  productImageParamsSchema,
  rejectProductSchema,
  setProductDiscountSchema,
  toggleProductFeaturedSchema,
  updateProductSchema,
} from '../products/products.schema.js';
import { createReviewSchema } from '../reviews/reviews.schema.js';
import { statsSummaryQuerySchema } from '../stats/stats.schema.js';
import { errorResponseSchema, healthResponseSchema } from './docs.schema.js';

export type HttpMethod = 'get' | 'post' | 'patch' | 'put' | 'delete';

export interface OpenApiJsonSchema {
  type?: string;
  properties?: Record<string, OpenApiJsonSchema>;
  required?: string[];
  items?: OpenApiJsonSchema;
  enum?: unknown[];
  format?: string;
  description?: string;
  default?: unknown;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  additionalProperties?: boolean | OpenApiJsonSchema;
  oneOf?: OpenApiJsonSchema[];
  anyOf?: OpenApiJsonSchema[];
  [key: string]: unknown;
}

export interface OpenApiParameter {
  name: string;
  in: 'path' | 'query' | 'header';
  required: boolean;
  description?: string;
  schema: OpenApiJsonSchema;
}

export interface OpenApiResponseObject {
  description: string;
  content?: Record<string, { schema: OpenApiJsonSchema }>;
}

export interface OpenApiOperation {
  tags: string[];
  summary: string;
  description?: string;
  security?: Array<Record<string, string[]>>;
  parameters?: OpenApiParameter[];
  requestBody?: {
    required: boolean;
    content: Record<string, { schema: OpenApiJsonSchema }>;
  };
  responses: Record<string, OpenApiResponseObject>;
}

export interface OpenApiDocument {
  openapi: '3.0.3';
  info: {
    title: string;
    version: string;
    description: string;
  };
  servers: Array<{ url: string; description: string }>;
  components: {
    securitySchemes: Record<
      string,
      {
        type: 'apiKey';
        in: 'cookie';
        name: string;
        description: string;
      }
    >;
    schemas: Record<string, OpenApiJsonSchema>;
  };
  paths: Record<string, Partial<Record<HttpMethod, OpenApiOperation>>>;
}

interface RouteDocDefinition {
  method: HttpMethod;
  path: string;
  tag: string;
  summary: string;
  description?: string;
  auth?: 'public' | 'authenticated' | 'consumer' | 'farmer' | 'approved-farmer' | 'admin';
  params?: ZodType;
  query?: ZodType;
  body?: ZodType;
  multipartImageField?: string;
  headers?: Array<{ name: string; required: boolean; description: string }>;
  successStatus?: number;
  successDescription?: string;
  successSchema?: ZodType;
  successContentType?: string;
}

function toOpenApiSchema(schema: ZodType): OpenApiJsonSchema {
  const raw = z.toJSONSchema(schema, {
    target: 'openapi-3.0',
    io: 'input',
    unrepresentable: 'any',
  }) as Record<string, unknown>;

  const { $schema: _ignored, ...rest } = raw;
  return rest as OpenApiJsonSchema;
}

function extractParameters(
  schema: ZodType | undefined,
  location: 'path' | 'query',
): OpenApiParameter[] {
  if (!schema) {
    return [];
  }

  const jsonSchema = toOpenApiSchema(schema);
  const properties = jsonSchema.properties ?? {};
  const requiredSet = new Set(jsonSchema.required ?? []);

  return Object.entries(properties).map(([name, propSchema]) => ({
    name,
    in: location,
    required: location === 'path' ? true : requiredSet.has(name),
    schema: propSchema,
  }));
}

function buildRouteDefinitions(): RouteDocDefinition[] {
  return [
    // Health & Docs
    {
      method: 'get',
      path: '/api/health',
      tag: 'System',
      summary: 'Health check',
      auth: 'public',
      successSchema: healthResponseSchema,
      successDescription: 'API is healthy',
    },
    {
      method: 'get',
      path: '/api/docs',
      tag: 'System',
      summary: 'Interactive API documentation (Swagger UI)',
      auth: 'public',
      successContentType: 'text/html',
      successDescription: 'Swagger UI HTML page',
    },
    {
      method: 'get',
      path: '/api/docs/openapi.json',
      tag: 'System',
      summary: 'OpenAPI 3.0.3 JSON specification',
      auth: 'public',
      successDescription: 'OpenAPI JSON document',
    },

    // Auth
    {
      method: 'post',
      path: '/api/auth/request-otp',
      tag: 'Auth',
      summary: 'Request a 6-digit login/registration OTP by email',
      auth: 'public',
      body: requestOtpSchema,
      successDescription: 'OTP sent to email',
    },
    {
      method: 'post',
      path: '/api/auth/verify-otp',
      tag: 'Auth',
      summary: 'Verify email OTP and issue httpOnly auth cookies',
      auth: 'public',
      body: verifyOtpSchema,
      successDescription: 'Authenticated user profile with auth cookies set',
    },
    {
      method: 'post',
      path: '/api/auth/refresh',
      tag: 'Auth',
      summary: 'Rotate refresh token and issue a fresh access cookie',
      auth: 'public',
      successDescription: 'Refreshed session cookies',
    },
    {
      method: 'post',
      path: '/api/auth/logout',
      tag: 'Auth',
      summary: 'Revoke refresh token and clear auth cookies',
      auth: 'public',
      successDescription: 'Logged out',
    },
    {
      method: 'get',
      path: '/api/auth/me',
      tag: 'Auth',
      summary: 'Get currently authenticated user',
      auth: 'authenticated',
      successDescription: 'Authenticated user details',
    },

    // Home
    {
      method: 'get',
      path: '/api/home',
      tag: 'Catalog',
      summary:
        'Get home page sections (categories, deals, featured, freshHarvest, bestSellers, farmers, latestReviews)',
      auth: 'public',
      query: homeQuerySchema,
      successDescription: 'Home page showcase data (cached per city, max 8 per list)',
    },

    // Home
    {
      method: 'get',
      path: '/api/home',
      tag: 'Catalog',
      summary:
        'Get home page sections (categories, deals, featured, freshHarvest, bestSellers, farmers, latestReviews)',
      auth: 'public',
      query: homeQuerySchema,
      successDescription: 'Home page showcase data (cached per city, max 8 per list)',
    },

    // Catalog
    {
      method: 'get',
      path: '/api/catalog',
      tag: 'Catalog',
      summary: 'List public approved, in-stock, unexpired products',
      auth: 'public',
      query: catalogListQuerySchema,
      successDescription: 'Paginated catalog products',
    },
    {
      method: 'post',
      path: '/api/catalog/refresh',
      tag: 'Catalog',
      summary: 'Refresh effective prices, stock, and city availability for cart product IDs',
      auth: 'public',
      body: catalogRefreshBodySchema,
      successDescription: 'Fresh catalog items for cart synchronization',
    },
    {
      method: 'get',
      path: '/api/catalog/{id}',
      tag: 'Catalog',
      summary: 'Get public product details with images and reviews',
      auth: 'public',
      params: catalogIdParamsSchema,
      successDescription: 'Public product detail',
    },

    // Cities
    {
      method: 'get',
      path: '/api/cities',
      tag: 'Cities',
      summary: 'List active delivery cities and fees',
      auth: 'public',
      successDescription: 'Active cities',
    },
    {
      method: 'post',
      path: '/api/cities',
      tag: 'Cities',
      summary: 'Create a delivery city (Admin)',
      auth: 'admin',
      body: createCitySchema,
      successStatus: 201,
      successDescription: 'Created city',
    },
    {
      method: 'patch',
      path: '/api/cities/{id}',
      tag: 'Cities',
      summary: 'Update a delivery city (Admin)',
      auth: 'admin',
      params: cityIdParamsSchema,
      body: updateCitySchema,
      successDescription: 'Updated city',
    },
    {
      method: 'patch',
      path: '/api/cities/{id}/deactivate',
      tag: 'Cities',
      summary: 'Deactivate a delivery city (Admin)',
      auth: 'admin',
      params: cityIdParamsSchema,
      successDescription: 'Deactivated city',
    },

    // Categories
    {
      method: 'get',
      path: '/api/categories',
      tag: 'Categories',
      summary: 'List active product categories',
      auth: 'public',
      successDescription: 'Active categories',
    },
    {
      method: 'post',
      path: '/api/categories',
      tag: 'Categories',
      summary: 'Create a product category (Admin)',
      auth: 'admin',
      body: createCategorySchema,
      successStatus: 201,
      successDescription: 'Created category',
    },
    {
      method: 'patch',
      path: '/api/categories/{id}',
      tag: 'Categories',
      summary: 'Update a product category (Admin)',
      auth: 'admin',
      params: categoryIdParamsSchema,
      body: updateCategorySchema,
      successDescription: 'Updated category',
    },
    {
      method: 'patch',
      path: '/api/categories/{id}/deactivate',
      tag: 'Categories',
      summary: 'Deactivate a product category (Admin)',
      auth: 'admin',
      params: categoryIdParamsSchema,
      successDescription: 'Deactivated category',
    },

    // Addresses
    {
      method: 'get',
      path: '/api/addresses',
      tag: 'Addresses',
      summary: 'List authenticated consumer addresses',
      auth: 'consumer',
      successDescription: 'Consumer addresses',
    },
    {
      method: 'get',
      path: '/api/addresses/{id}',
      tag: 'Addresses',
      summary: 'Get a specific consumer address',
      auth: 'consumer',
      params: addressIdParamsSchema,
      successDescription: 'Consumer address detail',
    },
    {
      method: 'post',
      path: '/api/addresses',
      tag: 'Addresses',
      summary: 'Create a consumer delivery address',
      auth: 'consumer',
      body: createAddressSchema,
      successStatus: 201,
      successDescription: 'Created address',
    },
    {
      method: 'patch',
      path: '/api/addresses/{id}',
      tag: 'Addresses',
      summary: 'Update a consumer delivery address',
      auth: 'consumer',
      params: addressIdParamsSchema,
      body: updateAddressSchema,
      successDescription: 'Updated address',
    },
    {
      method: 'delete',
      path: '/api/addresses/{id}',
      tag: 'Addresses',
      summary: 'Delete a consumer delivery address',
      auth: 'consumer',
      params: addressIdParamsSchema,
      successStatus: 204,
      successDescription: 'Address deleted',
    },

    // Farmers
    {
      method: 'post',
      path: '/api/farmers/me',
      tag: 'Farmers',
      summary: 'Create or resubmit own farmer profile',
      auth: 'farmer',
      body: createFarmerProfileSchema,
      successStatus: 201,
      successDescription: 'Farmer profile created',
    },
    {
      method: 'get',
      path: '/api/farmers/me',
      tag: 'Farmers',
      summary: 'Read own farmer profile and approval status',
      auth: 'farmer',
      successDescription: 'Farmer profile',
    },
    {
      method: 'get',
      path: '/api/farmers/pending',
      tag: 'Farmers',
      summary: 'List pending farmer profiles for approval (Admin)',
      auth: 'admin',
      successDescription: 'Pending farmer profiles',
    },
    {
      method: 'patch',
      path: '/api/farmers/{id}/approve',
      tag: 'Farmers',
      summary: 'Approve a pending farmer profile (Admin)',
      auth: 'admin',
      params: farmerProfileIdParamsSchema,
      successDescription: 'Approved farmer profile',
    },
    {
      method: 'patch',
      path: '/api/farmers/{id}/reject',
      tag: 'Farmers',
      summary: 'Reject a pending farmer profile with reason (Admin)',
      auth: 'admin',
      params: farmerProfileIdParamsSchema,
      body: rejectFarmerProfileSchema,
      successDescription: 'Rejected farmer profile',
    },

    // Products
    {
      method: 'post',
      path: '/api/products/mine',
      tag: 'Products',
      summary: 'Create a product listing (Approved Farmer)',
      auth: 'approved-farmer',
      body: createProductSchema,
      successStatus: 201,
      successDescription: 'Created product in PENDING status',
    },
    {
      method: 'get',
      path: '/api/products/mine',
      tag: 'Products',
      summary: 'List own product listings (Approved Farmer)',
      auth: 'approved-farmer',
      query: listOwnProductsQuerySchema,
      successDescription: 'Farmer product listings',
    },
    {
      method: 'get',
      path: '/api/products/mine/{id}',
      tag: 'Products',
      summary: 'Get own product listing detail (Approved Farmer)',
      auth: 'approved-farmer',
      params: productIdParamsSchema,
      successDescription: 'Farmer product detail',
    },
    {
      method: 'patch',
      path: '/api/products/mine/{id}',
      tag: 'Products',
      summary: 'Update own product (editing title or price resets to PENDING)',
      auth: 'approved-farmer',
      params: productIdParamsSchema,
      body: updateProductSchema,
      successDescription: 'Updated product',
    },
    {
      method: 'patch',
      path: '/api/products/mine/{id}/discount',
      tag: 'Products',
      summary: 'Set or remove a discount with end date on own product (does not reset approval)',
      auth: 'approved-farmer',
      params: productIdParamsSchema,
      body: setProductDiscountSchema,
      successDescription: 'Updated product discount',
    },
    {
      method: 'patch',
      path: '/api/products/mine/{id}/archive',
      tag: 'Products',
      summary: 'Archive own product listing (Approved Farmer)',
      auth: 'approved-farmer',
      params: productIdParamsSchema,
      successDescription: 'Archived product',
    },
    {
      method: 'post',
      path: '/api/products/mine/{id}/images',
      tag: 'Products',
      summary: 'Upload a product image (max 4 MB, max 4 images per product)',
      auth: 'approved-farmer',
      params: productIdParamsSchema,
      multipartImageField: 'image',
      successStatus: 201,
      successDescription: 'Uploaded WebP product image',
    },
    {
      method: 'delete',
      path: '/api/products/mine/{id}/images/{imageId}',
      tag: 'Products',
      summary: 'Delete a product image and its Cloudinary asset',
      auth: 'approved-farmer',
      params: productImageParamsSchema,
      successDescription: 'Deleted product image',
    },
    {
      method: 'get',
      path: '/api/products/pending',
      tag: 'Products',
      summary: 'List pending products awaiting approval (Admin)',
      auth: 'admin',
      successDescription: 'Pending products',
    },
    {
      method: 'get',
      path: '/api/products/approved',
      tag: 'Products',
      summary: 'List approved products for featuring (Admin)',
      auth: 'admin',
      successDescription: 'Approved products',
    },
    {
      method: 'patch',
      path: '/api/products/{id}/approve',
      tag: 'Products',
      summary: 'Approve a PENDING product (Admin)',
      auth: 'admin',
      params: productIdParamsSchema,
      successDescription: 'Approved product',
    },
    {
      method: 'patch',
      path: '/api/products/{id}/reject',
      tag: 'Products',
      summary: 'Reject a PENDING product with reason (Admin)',
      auth: 'admin',
      params: productIdParamsSchema,
      body: rejectProductSchema,
      successDescription: 'Rejected product',
    },
    {
      method: 'patch',
      path: '/api/products/{id}/featured',
      tag: 'Products',
      summary: 'Toggle isFeatured on an APPROVED product (Admin)',
      auth: 'admin',
      params: productIdParamsSchema,
      body: toggleProductFeaturedSchema,
      successDescription: 'Updated featured flag',
    },

    // Orders
    {
      method: 'post',
      path: '/api/orders',
      tag: 'Orders',
      summary: 'Place a Cash on Delivery order (Consumer)',
      description:
        'Server computes unit prices, commission, and delivery fee. Decrements stock atomically and enforces idempotency.',
      auth: 'consumer',
      headers: [
        {
          name: 'Idempotency-Key',
          required: true,
          description: 'Unique key (8-128 chars) preventing duplicate order creation on retries',
        },
      ],
      body: createOrderSchema,
      successStatus: 201,
      successDescription: 'Created order',
    },
    {
      method: 'get',
      path: '/api/orders',
      tag: 'Orders',
      summary: 'List orders scoped by authenticated user role',
      auth: 'authenticated',
      query: listOrdersQuerySchema,
      successDescription: 'Paginated orders',
    },
    {
      method: 'get',
      path: '/api/orders/{id}',
      tag: 'Orders',
      summary: 'Get order detail scoped by authenticated user role',
      auth: 'authenticated',
      params: orderIdParamsSchema,
      successDescription: 'Order detail',
    },
    {
      method: 'patch',
      path: '/api/orders/{id}/status',
      tag: 'Orders',
      summary: 'Transition order status along allowed state machine (Admin)',
      auth: 'admin',
      params: orderIdParamsSchema,
      body: updateOrderStatusSchema,
      successDescription: 'Updated order',
    },
    {
      method: 'patch',
      path: '/api/orders/{id}/cancel',
      tag: 'Orders',
      summary: 'Cancel own PENDING order and restore stock (Consumer)',
      auth: 'consumer',
      params: orderIdParamsSchema,
      body: cancelOrderSchema,
      successDescription: 'Cancelled order',
    },

    // Payouts
    {
      method: 'get',
      path: '/api/payouts/mine',
      tag: 'Payouts',
      summary: 'Get farmer pending/paid earnings totals and payout history (Farmer)',
      auth: 'farmer',
      successDescription: 'Farmer earnings summary and payout history',
    },
    {
      method: 'get',
      path: '/api/payouts',
      tag: 'Payouts',
      summary: 'List all payouts (Admin)',
      auth: 'admin',
      query: listPayoutsQuerySchema,
      successDescription: 'Payouts list',
    },
    {
      method: 'post',
      path: '/api/payouts',
      tag: 'Payouts',
      summary: 'Create a payout for a farmer unpaid delivered items (Admin)',
      auth: 'admin',
      body: createPayoutSchema,
      successStatus: 201,
      successDescription: 'Created payout',
    },
    {
      method: 'patch',
      path: '/api/payouts/{id}/mark-paid',
      tag: 'Payouts',
      summary: 'Mark a pending payout as PAID (Admin)',
      auth: 'admin',
      params: payoutIdParamsSchema,
      body: markPayoutPaidSchema,
      successDescription: 'Updated payout',
    },

    // Reviews
    {
      method: 'post',
      path: '/api/reviews',
      tag: 'Reviews',
      summary: 'Submit a one-time review for a delivered order item (Consumer)',
      auth: 'consumer',
      body: createReviewSchema,
      successStatus: 201,
      successDescription: 'Created review',
    },

    // Stats
    {
      method: 'get',
      path: '/api/stats/summary',
      tag: 'Stats',
      summary: 'Marketplace summary of orders, delivered sales, commission, and payouts (Admin)',
      auth: 'admin',
      query: statsSummaryQuerySchema,
      successDescription: 'Marketplace summary metrics',
    },
  ];
}

let cachedDocument: OpenApiDocument | null = null;

export function getOpenApiDocument(): OpenApiDocument {
  if (cachedDocument) {
    return cachedDocument;
  }

  const errorSchema = toOpenApiSchema(errorResponseSchema);
  const paths: OpenApiDocument['paths'] = {};

  for (const def of buildRouteDefinitions()) {
    const parameters: OpenApiParameter[] = [
      ...extractParameters(def.params, 'path'),
      ...extractParameters(def.query, 'query'),
      ...(def.headers ?? []).map((h) => ({
        name: h.name,
        in: 'header' as const,
        required: h.required,
        description: h.description,
        schema: { type: 'string' },
      })),
    ];

    const responses: Record<string, OpenApiResponseObject> = {};
    const statusCode = String(def.successStatus ?? 200);
    const contentType = def.successContentType ?? 'application/json';

    if (def.successStatus === 204) {
      responses[statusCode] = {
        description: def.successDescription ?? 'No content',
      };
    } else if (def.successSchema) {
      responses[statusCode] = {
        description: def.successDescription ?? 'Success',
        content: {
          [contentType]: {
            schema: toOpenApiSchema(def.successSchema),
          },
        },
      };
    } else {
      responses[statusCode] = {
        description: def.successDescription ?? 'Success',
      };
    }

    responses['400'] = {
      description: 'Validation error',
      content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
    };

    if (def.auth && def.auth !== 'public') {
      responses['401'] = {
        description: 'Authentication required',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      };
      if (def.auth !== 'authenticated') {
        responses['403'] = {
          description: `Requires role/permission: ${def.auth}`,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
          },
        };
      }
    }

    const operation: OpenApiOperation = {
      tags: [def.tag],
      summary: def.summary,
      ...(def.description ? { description: def.description } : {}),
      ...(def.auth && def.auth !== 'public' ? { security: [{ cookieAuth: [] }] } : {}),
      ...(parameters.length > 0 ? { parameters } : {}),
      responses,
    };

    if (def.body) {
      operation.requestBody = {
        required: true,
        content: {
          'application/json': {
            schema: toOpenApiSchema(def.body),
          },
        },
      };
    } else if (def.multipartImageField) {
      operation.requestBody = {
        required: true,
        content: {
          'multipart/form-data': {
            schema: {
              type: 'object',
              required: [def.multipartImageField],
              properties: {
                [def.multipartImageField]: {
                  type: 'string',
                  format: 'binary',
                  description: 'Image file (JPEG, PNG, or WebP, max 4 MB)',
                },
              },
            },
          },
        },
      };
    }

    const existingPath = paths[def.path] ?? {};
    existingPath[def.method] = operation;
    paths[def.path] = existingPath;
  }

  cachedDocument = {
    openapi: '3.0.3',
    info: {
      title: 'Green Harvest API',
      version: '1.0.0',
      description:
        'Commission-based agricultural produce marketplace API for Bangladesh (Dhaka, Rajshahi, Chattogram) with Cash on Delivery.',
    },
    servers: [{ url: '/', description: 'Current origin' }],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'gh_access_token',
          description: 'httpOnly JWT access token cookie issued by POST /api/auth/verify-otp',
        },
      },
      schemas: {
        ErrorResponse: errorSchema,
        HealthResponse: toOpenApiSchema(healthResponseSchema),
      },
    },
    paths,
  };

  return cachedDocument;
}

export function renderSwaggerUiHtml(specUrl: string = '/api/docs/openapi.json'): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Green Harvest API Docs</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
    <style>
      body { margin: 0; background: #fafafa; }
      .swagger-ui .topbar { background-color: #166534; }
    </style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js" crossorigin="anonymous"></script>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-standalone-preset.js" crossorigin="anonymous"></script>
    <script>
      window.addEventListener('load', function () {
        window.ui = SwaggerUIBundle({
          url: ${JSON.stringify(specUrl)},
          dom_id: '#swagger-ui',
          deepLinking: true,
          persistAuthorization: true,
          presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
          layout: 'StandaloneLayout'
        });
      });
    </script>
  </body>
</html>`;
}
