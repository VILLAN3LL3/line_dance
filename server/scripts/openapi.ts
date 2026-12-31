import type { OpenAPIV3 } from 'openapi-types';

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Line Dance API',
    version: '1.0.0',
    description:
      'API for choreography search and dance group administration. Any database-backed endpoint may return 503 DATABASE_RESTARTING with a Retry-After header if its database file is replaced while open.',
  },
  servers: [
    {
      url: 'http://localhost:3001',
      description: 'Local development server',
    },
  ],
  tags: [
    { name: 'Health' },
    { name: 'Choreographies' },
    { name: 'Metadata' },
    { name: 'Step Figures' },
    { name: 'Saved Filters' },
    { name: 'Practice' },
    { name: 'Statistics' },
    { name: 'Dance Groups' },
    { name: 'Trainers' },
    { name: 'Dance Courses' },
    { name: 'Sessions' },
    { name: 'Session Choreographies' },
    { name: 'Learned Choreographies' },
    { name: 'Group Max Level' },
    { name: 'Group Base Step Figures' },
  ],
  paths: {
    '/api/openapi.json': {
      get: {
        tags: ['Health'],
        summary: 'Get OpenAPI spec',
        responses: {
          200: {
            description: 'OpenAPI 3.0 specification document',
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
            },
          },
        },
      },
    },
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        responses: {
          200: {
            description: 'Service is healthy',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { status: { type: 'string', example: 'ok' } },
                  required: ['status'],
                },
              },
            },
          },
        },
      },
    },
    '/api/url-check': {
      get: {
        tags: ['Metadata'],
        summary: 'Check URL reachability',
        parameters: [
          {
            name: 'url',
            in: 'query',
            required: true,
            schema: { type: 'string', format: 'uri' },
          },
        ],
        responses: {
          200: {
            description: 'URL check result',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    ok: { type: 'boolean', nullable: true },
                    status: { type: 'integer', nullable: true },
                    reason: { type: 'string', description: 'Why a CopperKnob check was skipped' },
                  },
                  required: ['ok', 'status'],
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/api/copperknob/status': {
      get: {
        tags: ['Metadata'],
        summary: 'Check whether CopperKnob integration is enabled',
        responses: {
          200: {
            description: 'Integration status',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { enabled: { type: 'boolean' } },
                  required: ['enabled'],
                },
              },
            },
          },
          429: { description: 'CopperKnob rate limit reached' },
          503: { description: 'CopperKnob is temporarily unavailable' },
        },
      },
    },
    '/api/copperknob/search': {
      get: {
        tags: ['Metadata'],
        summary: 'Search CopperKnob dance metadata',
        parameters: [
          { name: 'q', in: 'query', required: true, schema: { type: 'string', minLength: 1 } },
          {
            name: 'type',
            in: 'query',
            schema: { type: 'string', enum: ['all', 'title', 'music', 'choreographer'] },
          },
          {
            name: 'include_matches',
            in: 'query',
            description: 'Include exact local CopperKnob reference matches for each result',
            schema: { type: 'string', enum: ['true', 'false'], default: 'false' },
          },
        ],
        responses: {
          200: {
            description: 'Matching dances',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    data: {
                      type: 'array',
                      items: {
                        anyOf: [
                          { $ref: '#/components/schemas/CopperKnobDance' },
                          { $ref: '#/components/schemas/CopperKnobMatchedDance' },
                        ],
                      },
                    },
                    skipped: {
                      type: 'integer',
                      minimum: 0,
                      description:
                        'Results omitted because their reference or source URL is invalid',
                    },
                  },
                  required: ['data', 'skipped'],
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          429: { description: 'CopperKnob rate limit reached' },
          503: { description: 'Integration disabled or temporarily unavailable' },
        },
      },
    },
    '/api/copperknob/most-popular': {
      get: {
        tags: ['Metadata'],
        summary: 'Get popular CopperKnob dances and exact local reference matches',
        responses: {
          200: {
            description: 'Popular dances in their original rank order',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['data', 'skipped'],
                  properties: {
                    data: {
                      type: 'array',
                      maxItems: 99,
                      items: { $ref: '#/components/schemas/CopperKnobPopularDance' },
                    },
                    skipped: { type: 'integer', minimum: 0 },
                  },
                },
              },
            },
          },
          429: { description: 'CopperKnob rate limit reached' },
          503: { description: 'Integration disabled or temporarily unavailable' },
        },
      },
    },
    '/api/copperknob/stepsheets/{ref}': {
      get: {
        tags: ['Metadata'],
        summary: 'Get CopperKnob metadata by reference',
        parameters: [{ name: 'ref', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: {
            description: 'Dance metadata',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['data'],
                  properties: { data: { $ref: '#/components/schemas/CopperKnobDance' } },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { description: 'Dance not found' },
          429: { description: 'CopperKnob rate limit reached' },
          503: { description: 'Integration disabled or temporarily unavailable' },
        },
      },
    },
    '/api/choreographies/validate': {
      post: {
        tags: ['Choreographies'],
        summary: 'Validate choreography fields without saving',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ChoreographyCreateRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Choreography data is valid',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { valid: { type: 'boolean', enum: [true] } },
                  required: ['valid'],
                },
              },
            },
          },
          400: { $ref: '#/components/responses/ChoreographyValidationError' },
        },
      },
    },
    '/api/choreographies': {
      get: {
        tags: ['Choreographies'],
        summary: 'List choreographies',
        parameters: [
          { $ref: '#/components/parameters/Page' },
          { $ref: '#/components/parameters/Limit' },
        ],
        responses: {
          200: {
            description: 'Paginated choreographies',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PaginatedChoreographyResponse' },
              },
            },
          },
        },
      },
      post: {
        tags: ['Choreographies'],
        summary: 'Create choreography',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ChoreographyCreateRequest' },
            },
          },
        },
        responses: {
          201: {
            description: 'Created choreography',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MutationResponse' },
              },
            },
          },
          400: { $ref: '#/components/responses/ChoreographyValidationError' },
        },
      },
    },
    '/api/choreographies/search': {
      get: {
        tags: ['Choreographies'],
        summary: 'Search choreographies (returns all matches)',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          {
            name: 'level',
            in: 'query',
            schema: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
          },
          { name: 'max_level_value', in: 'query', schema: { type: 'integer', minimum: 0 } },
          {
            name: 'use_official_level',
            in: 'query',
            description:
              'Filter level and max_level_value on the official level instead of the effective level (personal level when set).',
            schema: { type: 'boolean' },
          },
          {
            name: 'step_figures',
            in: 'query',
            schema: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
          },
          {
            name: 'step_figures_match_mode',
            in: 'query',
            schema: { type: 'string', enum: ['all', 'any', 'exact'] },
          },
          { name: 'without_step_figures', in: 'query', schema: { type: 'boolean' } },
          {
            name: 'tags',
            in: 'query',
            schema: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
          },
          {
            name: 'excluded_tags',
            in: 'query',
            schema: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
          },
          {
            name: 'authors',
            in: 'query',
            schema: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
          },
          { name: 'max_count', in: 'query', schema: { type: 'integer', minimum: 0 } },
          {
            name: 'learning_status',
            in: 'query',
            description: 'Only choreographies with one of these personal learning statuses.',
            schema: {
              oneOf: [
                { $ref: '#/components/schemas/LearningStatus' },
                { type: 'array', items: { $ref: '#/components/schemas/LearningStatus' } },
              ],
            },
          },
        ],
        responses: {
          200: {
            description: 'Search result',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PaginatedChoreographyResponse' },
              },
            },
          },
        },
      },
    },
    '/api/choreographies/duplicates': {
      get: {
        tags: ['Choreographies'],
        summary:
          'Check for duplicate choreographies by name, level, and authors or CopperKnob reference',
        parameters: [
          { name: 'name', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'level', in: 'query', required: false, schema: { type: 'string' } },
          {
            name: 'authors',
            in: 'query',
            required: false,
            schema: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
          },
          { name: 'exclude_id', in: 'query', required: false, schema: { type: 'integer' } },
          { name: 'step_sheet_link', in: 'query', required: false, schema: { type: 'string' } },
          {
            name: 'copperknob_source_url',
            in: 'query',
            required: false,
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: {
            description: 'Matching duplicate choreographies',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      id: { type: 'integer' },
                      name: { type: 'string' },
                      level: { type: 'string' },
                      authors: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['id', 'name', 'level', 'authors'],
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/choreographies/max-count': {
      get: {
        tags: ['Metadata'],
        summary: 'Get max choreography count',
        responses: {
          200: {
            description: 'Maximum count',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { max_count: { type: 'integer' } },
                  required: ['max_count'],
                },
              },
            },
          },
        },
      },
    },
    '/api/practice-log': {
      post: {
        tags: ['Practice'],
        summary: 'Log a practice of one or several dances (all or nothing)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  choreography_ids: {
                    type: 'array',
                    items: { type: 'integer' },
                    minItems: 1,
                    maxItems: 100,
                  },
                  practiced_on: {
                    type: 'string',
                    format: 'date',
                    description: 'Defaults to today; past dates are allowed, future dates are not.',
                  },
                  confidence: { $ref: '#/components/schemas/PracticeConfidence' },
                  song_id: {
                    type: 'integer',
                    nullable: true,
                    description: 'Only with exactly one dance; must be one of its songs.',
                  },
                  note: { type: 'string', nullable: true, maxLength: 500 },
                },
                required: ['choreography_ids'],
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Practice logged',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    logged: { type: 'integer' },
                    practiced_on: { type: 'string', format: 'date' },
                  },
                  required: ['logged', 'practiced_on'],
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      get: {
        tags: ['Practice'],
        summary: 'List the practice log, newest first, page by page',
        parameters: [
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 500, default: 100 },
          },
          {
            name: 'offset',
            in: 'query',
            schema: { type: 'integer', minimum: 0, default: 0 },
          },
          {
            name: 'q',
            in: 'query',
            description: 'Only entries of dances whose name contains this text (ignoring case).',
            schema: { type: 'string', maxLength: 100 },
          },
        ],
        responses: {
          200: {
            description: 'One page of practice entries and the total number of matching entries',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    data: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/PracticeLogEntry' },
                    },
                    total: { type: 'integer' },
                  },
                  required: ['data', 'total'],
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/api/practice-log/{id}': {
      delete: {
        tags: ['Practice'],
        summary: 'Delete a practice entry',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Practice entry removed',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MessageResponse' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/statistics/repertoire': {
      get: {
        tags: ['Statistics'],
        summary: 'Statistics over the learned dances (repertoire dashboard)',
        description:
          'Counts the dances with learning status "learned" by main level (Beginner, Improver, Intermediate, Advanced; prefixes such as easy, low and high are left out; effective level, personal level when set), tempo class and genre of the default song (favorite, else first), choreographer (a dance counts for each of them, the ten most frequent are listed), and creation year. The timeline has one entry per month without gaps: dances learned (by the date of the status), the running total (dances without a date count as learned before the first month) and practices; interval steps are no practice.',
        responses: {
          200: {
            description: 'Repertoire statistics',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RepertoireStatistics' },
              },
            },
          },
        },
      },
    },
    '/api/practice/baseline': {
      post: {
        tags: ['Practice'],
        summary: 'Put learned dances on an interval step once (all or nothing)',
        description:
          'For dances learned long ago without a practice record. Adds an entry that sets the step; it is no practice (not counted, not "last practiced"). The dance is due after the interval of the step for its level, plus up to a quarter more (a fixed number of days per dance, so dances do not all come back on the same day); it is never due earlier. The next practice continues from the step.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  choreography_ids: {
                    type: 'array',
                    items: { type: 'integer' },
                    minItems: 1,
                    maxItems: 1000,
                  },
                  step: {
                    type: 'integer',
                    minimum: 1,
                    maximum: 14,
                    description: 'Step of the interval ladder, see /api/practice/intervals.',
                  },
                },
                required: ['choreography_ids', 'step'],
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Dances set to the step',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { updated: { type: 'integer' }, step: { type: 'integer' } },
                  required: ['updated', 'step'],
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/practice/intervals': {
      get: {
        tags: ['Practice'],
        summary: 'The interval ladder (days per step) of every level tier',
        responses: {
          200: {
            description: 'Level tiers with their interval days; the last step repeats',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    tiers: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          name: { type: 'string' },
                          max_level_value: { type: 'integer', nullable: true },
                          interval_days: { type: 'array', items: { type: 'integer' } },
                        },
                        required: ['name', 'max_level_value', 'interval_days'],
                      },
                    },
                  },
                  required: ['tiers'],
                },
              },
            },
          },
        },
      },
    },
    '/api/practice/settings': {
      get: {
        tags: ['Practice'],
        summary: 'Settings of the practice flash card box',
        responses: {
          200: {
            description: 'Current settings; 0 until the minimum level was configured',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/PracticeSettings' } },
            },
          },
        },
      },
      put: {
        tags: ['Practice'],
        summary: 'Set the minimum level of the flash card box',
        description:
          'Learned dances whose effective level value is below `min_level_value` stay out of the flash card box. They keep their practice log and still appear in the other lists and statistics.',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/PracticeSettings' } },
          },
        },
        responses: {
          200: {
            description: 'Saved settings',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/PracticeSettings' } },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/api/practice/suggestions': {
      get: {
        tags: ['Practice'],
        summary: 'Learned dances with their practice state, the most urgent first',
        description:
          'Intervals grow slowly with the number of consecutive "sure" practices and depend on the effective level (personal level when set): the early steps are shorter for higher levels (Beginner, up to level value 40: 1, 2, 4, 7, 10, 14, 21, 30, 45, 60, 90, 120, 150 days; Improver, up to 80: 1, 2, 3, 5, 8, 12, 18, 26, 38, 55, 80, 115, 150; Intermediate, up to 120: 1, 2, 3, 4, 6, 9, 13, 19, 28, 42, 62, 95, 140; Advanced, above 120: 1, 1, 2, 3, 5, 7, 10, 15, 22, 33, 50, 80, 125). Every level then stays at 182 days (half a year) for good. A "forgotten" practice starts again. A learned dance without entries is due immediately.',
        responses: {
          200: {
            description: 'Practice suggestions',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/PracticeSummary' },
                },
              },
            },
          },
        },
      },
    },
    '/api/choreographies/{id}/rating': {
      put: {
        tags: ['Choreographies'],
        summary: 'Set personal rating for a choreography',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { rating: { type: 'integer', minimum: 0, maximum: 5 } },
                required: ['rating'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Saved rating',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    choreography_id: { type: 'integer' },
                    rating: { type: 'integer' },
                  },
                  required: ['choreography_id', 'rating'],
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Choreographies'],
        summary: 'Remove personal rating for a choreography',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Rating removed',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MessageResponse' },
              },
            },
          },
        },
      },
    },
    '/api/choreographies/{id}/learning-status': {
      put: {
        tags: ['Choreographies'],
        summary: 'Set the personal learning status (wishlist or learned) of a choreography',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { status: { $ref: '#/components/schemas/LearningStatus' } },
                required: ['status'],
              },
            },
          },
        },
        responses: {
          200: {
            description:
              'Saved status. The date is the day the status was set; it stays when the same status is saved again.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    choreography_id: { type: 'integer' },
                    status: { $ref: '#/components/schemas/LearningStatus' },
                    status_date: { type: 'string', nullable: true },
                  },
                  required: ['choreography_id', 'status', 'status_date'],
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Choreographies'],
        summary: 'Remove the personal learning status of a choreography',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Learning status removed',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MessageResponse' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/api/choreographies/{id}': {
      get: {
        tags: ['Choreographies'],
        summary: 'Get choreography by id',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Choreography details',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Choreography' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
          503: {
            description: 'The server is restarting after its database file was replaced',
            headers: {
              'Retry-After': {
                description: 'Seconds to wait before retrying the request',
                schema: { type: 'integer', example: 3 },
              },
            },
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    error: { type: 'string' },
                    code: { type: 'string', enum: ['DATABASE_RESTARTING'] },
                  },
                  required: ['error', 'code'],
                },
              },
            },
          },
        },
      },
      put: {
        tags: ['Choreographies'],
        summary: 'Update choreography',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ChoreographyUpdateRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Update status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MutationResponse' },
              },
            },
          },
          400: { $ref: '#/components/responses/ChoreographyValidationError' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Choreographies'],
        summary: 'Delete choreography',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Deletion status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MessageResponse' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/levels': {
      get: {
        tags: ['Metadata'],
        summary: 'Get levels',
        responses: {
          200: {
            description: 'List of levels',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      id: { type: 'integer' },
                      name: { type: 'string' },
                      value: { type: 'integer' },
                    },
                    required: ['id', 'name', 'value'],
                  },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ['Metadata'],
        summary: 'Create level',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { name: { type: 'string' }, value: { type: 'integer' } },
                required: ['name'],
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Created level',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    id: { type: 'integer' },
                    name: { type: 'string' },
                    value: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/tags': {
      get: {
        tags: ['Metadata'],
        summary: 'Get all tags',
        responses: {
          200: {
            description: 'Tag names',
            content: {
              'application/json': {
                schema: { type: 'array', items: { type: 'string' } },
              },
            },
          },
        },
      },
    },
    '/api/genres': {
      get: {
        tags: ['Metadata'],
        summary: 'Get all genres used by songs',
        responses: {
          200: {
            description: 'Genre names',
            content: {
              'application/json': {
                schema: { type: 'array', items: { type: 'string' } },
              },
            },
          },
        },
      },
    },
    '/api/choreography-info-categories': {
      get: {
        tags: ['Metadata'],
        summary: 'Get choreography information categories',
        responses: {
          200: {
            description: 'Seeded and currently used custom categories',
            content: {
              'application/json': {
                schema: { type: 'array', items: { type: 'string' } },
              },
            },
          },
        },
      },
    },
    '/api/authors': {
      get: {
        tags: ['Metadata'],
        summary: 'Get all authors',
        responses: {
          200: {
            description: 'Author names',
            content: {
              'application/json': {
                schema: { type: 'array', items: { type: 'string' } },
              },
            },
          },
        },
      },
    },
    '/api/authors/stats': {
      get: {
        tags: ['Metadata'],
        summary: 'Get choreography count statistics per author, broken down by level',
        responses: {
          200: {
            description: 'Author stats',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/AuthorStats' },
                },
              },
            },
          },
        },
      },
    },
    '/api/country-codes': {
      get: {
        tags: ['Metadata'],
        summary: 'Get country code → name map',
        responses: {
          200: {
            description: 'Object mapping ISO-2, ISO-3, and alias codes to country names',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  additionalProperties: { type: 'string' },
                  example: { DE: 'Germany', DEU: 'Germany', GER: 'Germany' },
                },
              },
            },
          },
        },
      },
    },
    '/api/step_figures': {
      get: {
        tags: ['Step Figures'],
        summary: 'Get all step figures',
        responses: {
          200: {
            description: 'Step figure names',
            content: {
              'application/json': {
                schema: { type: 'array', items: { type: 'string' } },
              },
            },
          },
        },
      },
      post: {
        tags: ['Step Figures'],
        summary: 'Create step figure definition with optional component hierarchy',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/StepFigureUpsertRequest' },
            },
          },
        },
        responses: {
          201: {
            description: 'Created step figure definition',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StepFigureDefinition' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/api/step_figures/with-ids': {
      get: {
        tags: ['Step Figures'],
        summary: 'Get all step figures with their database IDs',
        responses: {
          200: {
            description: 'Step figures with IDs',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/StepFigureOption' },
                },
              },
            },
          },
        },
      },
    },
    '/api/step_figures/hierarchy': {
      get: {
        tags: ['Step Figures'],
        summary: 'Get full step figure hierarchy',
        responses: {
          200: {
            description: 'Step figure definitions including parent and child references',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/StepFigureDefinition' },
                },
              },
            },
          },
        },
      },
    },
    '/api/step_figures/{id}': {
      put: {
        tags: ['Step Figures'],
        summary: 'Update step figure definition and component hierarchy',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/StepFigureUpsertRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated step figure definition',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StepFigureDefinition' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Step Figures'],
        summary: 'Delete an unreferenced step figure definition',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Deletion status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MessageResponse' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/saved-filters': {
      get: {
        tags: ['Saved Filters'],
        summary: 'List saved filter configurations',
        responses: {
          200: {
            description: 'Saved filters',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/SavedFilterConfiguration' },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ['Saved Filters'],
        summary: 'Create or upsert saved filter configuration',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  filters: { $ref: '#/components/schemas/SearchFilters' },
                },
                required: ['name', 'filters'],
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Saved filter',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SavedFilterConfiguration' },
              },
            },
          },
        },
      },
    },
    '/api/saved-filters/{id}': {
      patch: {
        tags: ['Saved Filters'],
        summary: 'Update saved filter configuration',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  filters: { $ref: '#/components/schemas/SearchFilters' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated filter',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SavedFilterConfiguration' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Saved Filters'],
        summary: 'Delete saved filter configuration',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Deletion status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MessageResponse' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/dance-groups': {
      get: {
        tags: ['Dance Groups'],
        summary: 'List dance groups',
        description: 'Active dance groups; pass archived=true to list archived groups instead.',
        parameters: [
          { name: 'archived', in: 'query', required: false, schema: { type: 'boolean' } },
        ],
        responses: {
          200: {
            description: 'Dance groups',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/DanceGroup' } },
              },
            },
          },
        },
      },
      post: {
        tags: ['Dance Groups'],
        summary: 'Create dance group',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { name: { type: 'string' } },
                required: ['name'],
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Created dance group',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/DanceGroup' },
              },
            },
          },
        },
      },
    },
    '/api/dance-groups/{groupId}/step-figure-suggestions': {
      get: {
        tags: ['Dance Groups'],
        summary: 'Get step figure suggestions for a dance group',
        parameters: [
          {
            name: 'groupId',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
          {
            name: 'max_level_value',
            in: 'query',
            required: false,
            schema: { type: 'integer', minimum: 0 },
          },
        ],
        responses: {
          200: {
            description: 'Ranked step figure suggestions',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/StepFigureSuggestion' },
                },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/dance-groups/{groupId}/base-step-figures': {
      get: {
        tags: ['Group Base Step Figures'],
        summary: 'Get base step figures configured for a dance group',
        parameters: [
          {
            name: 'groupId',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
        ],
        responses: {
          200: {
            description: 'Base step figures',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/StepFigureOption' },
                },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Group Base Step Figures'],
        summary: 'Replace base step figures for a dance group',
        parameters: [
          {
            name: 'groupId',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  step_figure_ids: { type: 'array', items: { type: 'integer' } },
                },
                required: ['step_figure_ids'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated base step figures',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/StepFigureOption' },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/dance-groups/{id}': {
      get: {
        tags: ['Dance Groups'],
        summary: 'Get dance group by id',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Dance group',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/DanceGroup' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Dance Groups'],
        summary: 'Update dance group',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { name: { type: 'string' } },
                required: ['name'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated dance group',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/DanceGroup' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Dance Groups'],
        summary: 'Delete dance group',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Deletion status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MessageResponse' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/dance-groups/{id}/archive': {
      post: {
        tags: ['Dance Groups'],
        summary: 'Archive dance group',
        description:
          'Only possible when the group has no running or planned courses. Archived groups, their courses and sessions are read-only.',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Archived dance group',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/DanceGroup' } },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/dance-groups/{id}/reactivate': {
      post: {
        tags: ['Dance Groups'],
        summary: 'Reactivate archived dance group',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Reactivated dance group',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/DanceGroup' } },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/trainers': {
      get: {
        tags: ['Trainers'],
        summary: 'List trainers',
        responses: {
          200: {
            description: 'Trainers',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Trainer' } },
              },
            },
          },
        },
      },
      post: {
        tags: ['Trainers'],
        summary: 'Create trainer',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  phone: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  gender: {
                    type: 'string',
                    enum: ['female', 'male', 'diverse'],
                    nullable: true,
                    description: 'Optional; used for the salutation in the participant PDF.',
                  },
                },
                required: ['name', 'phone', 'email'],
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Created trainer',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Trainer' },
              },
            },
          },
        },
      },
    },
    '/api/trainers/{id}': {
      put: {
        tags: ['Trainers'],
        summary: 'Update trainer',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  phone: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  gender: {
                    type: 'string',
                    enum: ['female', 'male', 'diverse'],
                    nullable: true,
                    description: 'Optional; used for the salutation in the participant PDF.',
                  },
                },
                required: ['name', 'phone', 'email'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated trainer',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Trainer' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Trainers'],
        summary: 'Delete trainer',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Deletion status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MessageResponse' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/dance-courses': {
      get: {
        tags: ['Dance Courses'],
        summary: 'List dance courses',
        parameters: [
          {
            name: 'dance_group_id',
            in: 'query',
            schema: { type: 'integer' },
            required: false,
          },
        ],
        responses: {
          200: {
            description: 'Dance courses',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/DanceCourse' } },
              },
            },
          },
        },
      },
      post: {
        tags: ['Dance Courses'],
        summary: 'Create dance course',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/DanceCourseCreateRequest' },
            },
          },
        },
        responses: {
          201: {
            description: 'Created dance course',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/DanceCourse' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/api/dance-courses/{id}': {
      put: {
        tags: ['Dance Courses'],
        summary: 'Update dance course',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/DanceCourseUpdateRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated dance course',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/DanceCourse' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Dance Courses'],
        summary: 'Delete dance course',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Deletion status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MessageResponse' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/dance-courses/{id}/export-pdf': {
      get: {
        tags: ['Dance Courses'],
        summary: 'Export course PDF',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'PDF binary',
            content: {
              'application/pdf': {
                schema: { type: 'string', format: 'binary' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/dance-courses/{id}/export-participant-pdf': {
      get: {
        tags: ['Dance Courses'],
        summary: 'Export end-of-course PDF for participants',
        description:
          'Session dates with the dances learned there (official level, count/wall, choreographers, QR codes and links to step sheet and demo video), the steps learned in the course and the trainer contact.',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'PDF binary',
            content: {
              'application/pdf': {
                schema: { type: 'string', format: 'binary' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/sessions': {
      get: {
        tags: ['Sessions'],
        summary: 'List sessions',
        parameters: [
          {
            name: 'dance_course_id',
            in: 'query',
            schema: { type: 'integer' },
            required: false,
          },
        ],
        responses: {
          200: {
            description: 'Sessions',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Session' } },
              },
            },
          },
        },
      },
      post: {
        tags: ['Sessions'],
        summary: 'Create session',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  dance_course_id: { type: 'integer' },
                  session_date: { type: 'string', format: 'date' },
                  comment: { type: 'string', nullable: true },
                },
                required: ['dance_course_id', 'session_date'],
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Created session',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Session' },
              },
            },
          },
        },
      },
    },
    '/api/sessions/{id}': {
      put: {
        tags: ['Sessions'],
        summary: 'Update session date',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  session_date: { type: 'string', format: 'date' },
                  comment: { type: 'string', nullable: true },
                },
                required: ['session_date'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated session',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Session' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Sessions'],
        summary: 'Delete session',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Deletion status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MessageResponse' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/session-choreographies': {
      get: {
        tags: ['Session Choreographies'],
        summary: 'List choreographies in a session',
        parameters: [
          {
            name: 'session_id',
            in: 'query',
            schema: { type: 'integer' },
            required: true,
          },
        ],
        responses: {
          200: {
            description: 'Session choreographies',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/SessionChoreography' },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
        },
      },
      post: {
        tags: ['Session Choreographies'],
        summary: 'Add choreography to session',
        description:
          'Adds a new-dance assignment and automatic repetitions in the next two existing sessions of the same course, ordered by date and ID. Existing assignments are preserved without duplicates. All inserts are atomic.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  session_id: { type: 'integer' },
                  choreography_id: { type: 'integer' },
                },
                required: ['session_id', 'choreography_id'],
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Created link',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SessionChoreography' },
              },
            },
          },
        },
      },
    },
    '/api/session-choreographies/{id}': {
      patch: {
        tags: ['Session Choreographies'],
        summary: 'Choose the song for a choreography in a session',
        description:
          'Sets the song for this assignment and for its automatic repetitions. A null song_id restores the default song. The song must belong to the assigned choreography.',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { song_id: { type: 'integer', nullable: true } },
                required: ['song_id'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated assignment',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SessionChoreography' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Session Choreographies'],
        summary: 'Remove choreography from session',
        description:
          'Removing a source also removes its linked automatic repetitions. Removing a repetition alone leaves the source and other assignments unchanged.',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Deletion status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MessageResponse' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/sessions/reorder-contents': {
      post: {
        tags: ['Sessions'],
        summary: 'Reorder session comments and choreography assignments without changing dates',
        description:
          'Maps independently planned contents from session_ids onto those same sessions ordered by date and ID. Dates and IDs stay fixed. Automatic repetitions are rebuilt across the course for the next two sessions after each source, including excluded sessions when needed. All sessions must belong to the same course; changes are atomic.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['session_ids'],
                properties: {
                  session_ids: {
                    type: 'array',
                    minItems: 2,
                    uniqueItems: true,
                    items: { type: 'integer', minimum: 1 },
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Contents reordered successfully',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/MessageResponse' } },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
          500: { description: 'Reordering failed; changes rolled back' },
        },
      },
    },
    '/api/sessions/{sessionId}/swap/{targetSessionId}': {
      post: {
        tags: ['Sessions'],
        summary: 'Swap choreographies and comments between two sessions in the same course',
        description:
          'Preserves independent assignment metadata and atomically redistributes automatic repetitions to the next two course sessions after each original assignment. Dates and session IDs are unchanged.',
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
          {
            name: 'targetSessionId',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
        ],
        responses: {
          200: {
            description: 'Swap successful',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/MessageResponse' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/sessions/{sessionId}/step-figure-suggestions': {
      get: {
        tags: ['Sessions'],
        summary: 'Get step figure suggestions for a specific session',
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
        ],
        responses: {
          200: {
            description: 'Step figure suggestions with known figures and level cap',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    suggestions: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/StepFigureSuggestion' },
                    },
                    known_step_figures: { type: 'array', items: { type: 'string' } },
                    max_level_value: { type: 'integer', nullable: true },
                  },
                  required: ['suggestions', 'known_step_figures', 'max_level_value'],
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/learned-choreographies': {
      get: {
        tags: ['Learned Choreographies'],
        summary: 'List learned choreographies',
        parameters: [
          {
            name: 'dance_group_id',
            in: 'query',
            schema: { type: 'integer' },
            required: false,
          },
        ],
        responses: {
          200: {
            description: 'Learned choreographies view rows',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/LearnedChoreography' },
                },
              },
            },
          },
        },
      },
    },
    '/api/dance-groups/{groupId}/max-level': {
      get: {
        tags: ['Group Max Level'],
        summary: 'Get max level value for dance group',
        parameters: [
          {
            name: 'groupId',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
        ],
        responses: {
          200: {
            description: 'Max group level value',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { max_group_level_value: { type: 'integer', nullable: true } },
                  required: ['max_group_level_value'],
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Group Max Level'],
        summary: 'Update max level value for dance group',
        parameters: [
          {
            name: 'groupId',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  max_group_level_value: { type: 'integer', nullable: true, minimum: 0 },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated max group level value',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { max_group_level_value: { type: 'integer', nullable: true } },
                  required: ['max_group_level_value'],
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
  },
  components: {
    parameters: {
      IdPath: {
        name: 'id',
        in: 'path',
        required: true,
        schema: { type: 'integer' },
      },
      Page: {
        name: 'page',
        in: 'query',
        required: false,
        schema: { type: 'integer', minimum: 1, default: 1 },
      },
      Limit: {
        name: 'limit',
        in: 'query',
        required: false,
        schema: { type: 'integer', minimum: 1, default: 20 },
      },
    },
    responses: {
      ChoreographyValidationError: {
        description: 'Invalid choreography fields',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ChoreographyValidationError' },
          },
        },
      },
      BadRequest: {
        description: 'Bad request',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
          },
        },
      },
      NotFound: {
        description: 'Resource not found',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
          },
        },
      },
      Conflict: {
        description: 'Conflict with existing relationships or state',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
          },
        },
      },
    },
    schemas: {
      CopperKnobDance: {
        type: 'object',
        properties: {
          ref: { type: 'string' },
          title: { type: 'string', nullable: true },
          choreographer: { type: 'string', nullable: true },
          count: { type: 'string', nullable: true },
          wall: { type: 'string', nullable: true },
          level: { type: 'string', nullable: true },
          music: { type: 'string', nullable: true },
          url: { type: 'string', format: 'uri' },
        },
        required: ['ref', 'title', 'choreographer', 'count', 'wall', 'level', 'music', 'url'],
      },
      CopperKnobMatchedDance: {
        allOf: [
          { $ref: '#/components/schemas/CopperKnobDance' },
          {
            type: 'object',
            required: ['matches'],
            properties: {
              matches: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['id', 'name'],
                  properties: { id: { type: 'integer' }, name: { type: 'string' } },
                },
              },
            },
          },
        ],
      },
      CopperKnobPopularDance: {
        allOf: [
          { $ref: '#/components/schemas/CopperKnobMatchedDance' },
          {
            type: 'object',
            required: ['rank'],
            properties: { rank: { type: 'integer', minimum: 1 } },
          },
        ],
      },
      ChoreographyValidationError: {
        type: 'object',
        required: ['error', 'issues'],
        properties: {
          error: { type: 'string' },
          issues: {
            type: 'array',
            items: {
              type: 'object',
              required: ['field', 'key'],
              properties: {
                field: {
                  type: 'string',
                  description:
                    'Field name or indexed path such as choreography_information.0.category',
                },
                key: {
                  type: 'string',
                  enum: [
                    'required',
                    'invalid_level',
                    'invalid_url',
                    'invalid_information',
                    'invalid_songs',
                    'invalid_integer',
                  ],
                },
              },
            },
          },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string' },
        },
        required: ['error'],
      },
      MessageResponse: {
        type: 'object',
        properties: {
          message: { type: 'string' },
        },
        required: ['message'],
      },
      MutationResponse: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          message: { type: 'string' },
        },
        required: ['id', 'message'],
      },
      LearningStatus: { type: 'string', enum: ['wishlist', 'learned'] },
      StatisticsItem: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          label: { type: 'string' },
          count: { type: 'integer' },
        },
        required: ['key', 'label', 'count'],
      },
      StatisticsMonth: {
        type: 'object',
        properties: {
          month: { type: 'string', example: '2026-11' },
          learned: { type: 'integer' },
          total_learned: { type: 'integer' },
          practices: { type: 'integer' },
        },
        required: ['month', 'learned', 'total_learned', 'practices'],
      },
      RepertoireStatistics: {
        type: 'object',
        properties: {
          total: { type: 'integer' },
          levels: { type: 'array', items: { $ref: '#/components/schemas/StatisticsItem' } },
          tempo: { type: 'array', items: { $ref: '#/components/schemas/StatisticsItem' } },
          genres: { type: 'array', items: { $ref: '#/components/schemas/StatisticsItem' } },
          choreographers: { type: 'array', items: { $ref: '#/components/schemas/StatisticsItem' } },
          other_choreographers: { type: 'integer' },
          years: { type: 'array', items: { $ref: '#/components/schemas/StatisticsItem' } },
          timeline: {
            type: 'object',
            properties: {
              months: { type: 'array', items: { $ref: '#/components/schemas/StatisticsMonth' } },
              undated: { type: 'integer' },
            },
            required: ['months', 'undated'],
          },
        },
        required: [
          'total',
          'levels',
          'tempo',
          'genres',
          'choreographers',
          'other_choreographers',
          'years',
          'timeline',
        ],
      },
      PracticeConfidence: {
        type: 'string',
        enum: ['sure', 'unsure', 'forgotten'],
        default: 'sure',
        description: '"forgotten" resets the interval; "unsure" schedules two extra reviews.',
      },
      PracticeLogEntry: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          choreography_id: { type: 'integer' },
          choreography_name: { type: 'string' },
          practiced_on: { type: 'string', format: 'date' },
          confidence: { $ref: '#/components/schemas/PracticeConfidence' },
          note: { type: 'string', nullable: true },
          song_id: { type: 'integer', nullable: true },
          song_title: { type: 'string', nullable: true },
          step: {
            type: 'integer',
            nullable: true,
            description: 'Set when the entry put the dance on an interval step (no practice).',
          },
        },
        required: ['id', 'choreography_id', 'choreography_name', 'practiced_on', 'confidence'],
      },
      PracticeSettings: {
        type: 'object',
        properties: {
          min_level_value: {
            type: 'integer',
            minimum: 0,
            maximum: 1000,
            description: 'Lowest level value shown in the flash card box; 0 shows every level.',
          },
        },
        required: ['min_level_value'],
      },
      PracticeSummary: {
        type: 'object',
        properties: {
          choreography_id: { type: 'integer' },
          level_value: { type: 'integer', description: 'Value of the effective level.' },
          last_practiced_on: { type: 'string', format: 'date', nullable: true },
          last_note: { type: 'string', nullable: true },
          practice_count: { type: 'integer' },
          next_due_on: { type: 'string', format: 'date', nullable: true },
          is_due: { type: 'boolean' },
          days_overdue: {
            type: 'integer',
            nullable: true,
            description: 'Negative while the dance is not due yet.',
          },
        },
        required: ['choreography_id', 'level_value', 'practice_count', 'is_due'],
      },
      Choreography: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          step_sheet_link: { type: 'string' },
          copperknob_source_url: { type: 'string', format: 'uri' },
          copperknob_ref: {
            type: 'string',
            description: 'CopperKnob reference derived from the URL',
          },
          demo_video_url: { type: 'string' },
          tutorial_video_url: { type: 'string' },
          count: { type: 'integer' },
          wall_count: { type: 'integer' },
          level: {
            type: 'string',
            description: 'Effective level: the personal level when set, otherwise the official one',
          },
          official_level: { type: 'string' },
          personal_level: { type: 'string', nullable: true },
          creation_year: { type: 'integer' },
          choreography_information: {
            type: 'array',
            items: { $ref: '#/components/schemas/ChoreographyInformation' },
          },
          choreography_songs: {
            type: 'array',
            items: { $ref: '#/components/schemas/ChoreographySong' },
          },
          authors: { type: 'array', items: { type: 'string' } },
          tags: { type: 'array', items: { type: 'string' } },
          step_figures: { type: 'array', items: { type: 'string' } },
          rating: { type: 'integer', nullable: true, minimum: 0, maximum: 5 },
          learning_status: {
            nullable: true,
            allOf: [{ $ref: '#/components/schemas/LearningStatus' }],
            description: 'Personal learning status; null when the dance is on neither list',
          },
          learning_status_date: {
            type: 'string',
            nullable: true,
            description: 'Day the current status was set; null for statuses migrated from hashtags',
          },
          created_at: { type: 'string' },
          updated_at: { type: 'string' },
        },
      },
      ChoreographySong: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          title: { type: 'string' },
          artist: { type: 'string' },
          youtube_url: { type: 'string', description: 'Optional; otherwise a search link is used' },
          spotify_url: { type: 'string', description: 'Optional; otherwise a search link is used' },
          note: { type: 'string' },
          bpm: { type: 'integer', minimum: 30, maximum: 300 },
          length_seconds: { type: 'integer', minimum: 1, maximum: 3600 },
          genre: { type: 'string', description: 'Name of a genre; see GET /api/genres' },
          is_favorite: {
            type: 'boolean',
            description:
              'Favorite song, stored in personal data. Without a favorite the first song is the default.',
          },
          is_ai_music: {
            type: 'boolean',
            description: 'The music of the song was generated by AI',
          },
        },
        required: ['id', 'title', 'is_favorite', 'is_ai_music'],
      },
      ChoreographyInformation: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          category: { type: 'string' },
          description: { type: 'string' },
        },
        required: ['id', 'category', 'description'],
      },
      ChoreographyCreateRequest: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          step_sheet_link: { type: 'string' },
          copperknob_source_url: { type: 'string', format: 'uri' },
          demo_video_url: { type: 'string' },
          tutorial_video_url: { type: 'string' },
          count: { type: 'integer' },
          wall_count: { type: 'integer' },
          level: { type: 'string', description: 'Official level' },
          personal_level: {
            type: 'string',
            nullable: true,
            description:
              'Personal level assessment. Omit to keep it unchanged; null or an empty string removes it.',
          },
          learning_status: {
            nullable: true,
            allOf: [{ $ref: '#/components/schemas/LearningStatus' }],
            description:
              'Personal learning status. Omit to keep it unchanged; null or an empty string removes it.',
          },
          creation_year: { type: 'integer' },
          choreography_information: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                category: { type: 'string' },
                description: { type: 'string' },
              },
              required: ['category', 'description'],
            },
          },
          choreography_songs: {
            type: 'array',
            description:
              'Songs of the choreography. Omit to keep them unchanged; an array replaces them. Rows with an existing id keep that id, at most one row may set is_favorite, and blank rows are ignored. Links must be http(s) URLs.',
            items: {
              type: 'object',
              properties: {
                id: { type: 'integer' },
                title: { type: 'string' },
                artist: { type: 'string' },
                youtube_url: { type: 'string' },
                spotify_url: { type: 'string' },
                note: { type: 'string' },
                bpm: { type: 'integer', minimum: 30, maximum: 300 },
                length_seconds: { type: 'integer', minimum: 1, maximum: 3600 },
                genre: {
                  type: 'string',
                  description: 'Created on demand (case-insensitive) and removed when unused',
                },
                is_favorite: { type: 'boolean' },
                is_ai_music: { type: 'boolean', description: 'Defaults to false' },
              },
              required: ['title'],
            },
          },
          authors: { type: 'array', items: { type: 'string' } },
          tags: { type: 'array', items: { type: 'string' } },
          step_figures: { type: 'array', items: { type: 'string' } },
        },
        required: ['name', 'level'],
      },
      ChoreographyUpdateRequest: {
        allOf: [{ $ref: '#/components/schemas/ChoreographyCreateRequest' }],
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer' },
          limit: { type: 'integer' },
          total: { type: 'integer' },
          totalPages: { type: 'integer' },
        },
      },
      PaginatedChoreographyResponse: {
        type: 'object',
        properties: {
          data: { type: 'array', items: { $ref: '#/components/schemas/Choreography' } },
          pagination: { $ref: '#/components/schemas/Pagination' },
        },
        required: ['data', 'pagination'],
      },
      SearchFilters: {
        type: 'object',
        properties: {
          search: { type: 'string' },
          level: { type: 'array', items: { type: 'string' } },
          max_level_value: { type: 'integer', minimum: 0 },
          step_figures: { type: 'array', items: { type: 'string' } },
          step_figures_match_mode: { type: 'string', enum: ['all', 'any', 'exact'] },
          without_step_figures: { type: 'boolean' },
          use_official_level: { type: 'boolean' },
          tags: { type: 'array', items: { type: 'string' } },
          excluded_tags: { type: 'array', items: { type: 'string' } },
          authors: { type: 'array', items: { type: 'string' } },
          max_count: { type: 'integer' },
        },
      },
      StepFigureReference: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
        },
        required: ['id', 'name'],
      },
      StepFigureDefinition: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          components: {
            type: 'array',
            items: { $ref: '#/components/schemas/StepFigureReference' },
          },
          parents: {
            type: 'array',
            items: { $ref: '#/components/schemas/StepFigureReference' },
          },
          used_by_choreography_count: { type: 'integer' },
        },
        required: ['id', 'name', 'components', 'parents', 'used_by_choreography_count'],
      },
      StepFigureUpsertRequest: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          component_ids: {
            type: 'array',
            items: { type: 'integer' },
          },
        },
        required: ['name'],
      },
      SavedFilterConfiguration: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          filters: { $ref: '#/components/schemas/SearchFilters' },
          created_at: { type: 'string' },
          updated_at: { type: 'string' },
          message: { type: 'string' },
        },
        required: ['id', 'name', 'filters'],
      },
      DanceGroup: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          max_group_level_value: { type: 'integer', nullable: true },
          created_at: { type: 'string' },
          archived_at: { type: 'string', nullable: true },
          can_archive: { type: 'boolean' },
        },
        required: ['id', 'name'],
      },
      Trainer: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          phone: { type: 'string' },
          email: { type: 'string', format: 'email' },
          gender: { type: 'string', enum: ['female', 'male', 'diverse'], nullable: true },
          created_at: { type: 'string' },
        },
        required: ['id', 'name', 'phone', 'email'],
      },
      DanceCourse: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          course_id: { type: 'integer', nullable: true },
          name: { type: 'string', nullable: true },
          dance_group_id: { type: 'integer' },
          dance_group_name: { type: 'string' },
          semester: { type: 'string', nullable: true },
          start_date: { type: 'string', format: 'date' },
          youtube_playlist_url: { type: 'string' },
          copperknob_list_url: { type: 'string' },
          spotify_playlist_url: { type: 'string' },
          trainer_id: { type: 'integer', nullable: true },
          trainer_name: { type: 'string', nullable: true },
          trainer_phone: { type: 'string', nullable: true },
          trainer_email: { type: 'string', nullable: true },
          created_at: { type: 'string' },
        },
      },
      DanceCourseCreateRequest: {
        type: 'object',
        properties: {
          course_id: { type: 'integer', nullable: true },
          name: { type: 'string', nullable: true },
          dance_group_id: { type: 'integer' },
          semester: { type: 'string', nullable: true },
          start_date: { type: 'string', format: 'date' },
          youtube_playlist_url: { type: 'string' },
          copperknob_list_url: { type: 'string' },
          spotify_playlist_url: { type: 'string' },
          trainer_id: { type: 'integer', nullable: true },
        },
        required: ['dance_group_id'],
      },
      DanceCourseUpdateRequest: {
        type: 'object',
        properties: {
          course_id: { type: 'integer', nullable: true },
          name: { type: 'string', nullable: true },
          semester: { type: 'string', nullable: true },
          start_date: { type: 'string', format: 'date' },
          youtube_playlist_url: { type: 'string' },
          copperknob_list_url: { type: 'string' },
          spotify_playlist_url: { type: 'string' },
          trainer_id: { type: 'integer', nullable: true },
        },
      },
      Session: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          dance_course_id: { type: 'integer' },
          semester: { type: 'string', nullable: true },
          dance_group_name: { type: 'string' },
          session_date: { type: 'string', format: 'date' },
          comment: { type: 'string', nullable: true },
          created_at: { type: 'string' },
        },
      },
      SessionChoreography: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          session_id: { type: 'integer' },
          choreography_id: { type: 'integer' },
          created_at: { type: 'string' },
          is_new: { type: 'boolean', description: 'Newly learned rather than repeated' },
          repetition_number: {
            type: 'integer',
            minimum: 0,
            description:
              'Zero for new dances; chronological repetition number within the course otherwise',
          },
          repeat_source_id: { type: 'integer', nullable: true },
          auto_repeat: { type: 'boolean', description: 'Source generates automatic repetitions' },
          song_id: {
            type: 'integer',
            nullable: true,
            description:
              'Chosen song of the choreography; null means the default song (favorite, otherwise the first song)',
          },
        },
      },
      LearnedChoreography: {
        type: 'object',
        properties: {
          dance_group_id: { type: 'integer' },
          dance_group_name: { type: 'string' },
          choreography_id: { type: 'integer' },
          times_danced: { type: 'integer' },
          first_learned_date: { type: 'string', format: 'date' },
          last_danced_date: { type: 'string', format: 'date' },
        },
        required: [
          'dance_group_id',
          'dance_group_name',
          'choreography_id',
          'times_danced',
          'first_learned_date',
          'last_danced_date',
        ],
      },
      StepFigureOption: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
        },
        required: ['id', 'name'],
      },
      StepFigureSuggestion: {
        type: 'object',
        properties: {
          step_figure: { type: 'string' },
          step_figures: { type: 'array', items: { type: 'string' } },
          additional_choreographies: { type: 'integer' },
        },
        required: ['step_figure', 'step_figures', 'additional_choreographies'],
      },
      AuthorStats: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          total: { type: 'integer' },
          by_level: {
            type: 'object',
            additionalProperties: { type: 'integer' },
          },
        },
        required: ['name', 'total', 'by_level'],
      },
    },
  },
} satisfies OpenAPIV3.Document;
