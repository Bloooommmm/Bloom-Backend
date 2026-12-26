const json = (schema: Record<string, unknown>) => ({
  "application/json": { schema },
});

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

const success = (schema: Record<string, unknown>, description: string) => ({
  description,
  content: json(schema),
});

const errorResponse = (description: string) => ({
  description,
  content: {
    "application/json": {
      schema: ref("ErrorResponse"),
      example: { success: false, message: description },
    },
  },
});

const serverError = { "500": errorResponse("Internal Server Error") };

const lessonMetadata = {
  category: { type: ["string", "null"], enum: ["PERIOD_BASICS", "MY_CYCLE", "SELF_CARE", "BODY_FEELINGS", null] },
  description: { type: ["string", "null"], minLength: 1, maxLength: 500 },
  imageUrl: { type: ["string", "null"], format: "uri", pattern: "^https://", maxLength: 2048 },
  sourceUrl: { type: ["string", "null"], format: "uri", pattern: "^https://", maxLength: 2048 },
};

export const openapiDocument = {
  openapi: "3.1.0",
  info: {
    title: "Bloom API",
    version: "1.0.0",
    description:
      "REST API for Bloom: profiles, cycle education, periods, and daily logs. Firebase ID token is required for /api/users/me. The endpoint creates or updates the current user profile. Swagger describes supported payloads; it does not add runtime validation. Malformed JSON and unexpected provider/database failures currently return 500.",
    contact: {
      name: "Bloom Team",
      url: "https://github.com/Bloooommmm/Bloom-Backend",
    },
  },
  servers: [
    { url: "/", description: "Current API host" },
  ],
  security: [],
  tags: [
    { name: "Health", description: "Service health checks" },
    { name: "Users", description: "User profile operations" },
    { name: "Lessons", description: "Cycle education content" },
    { name: "Tracking", description: "Authenticated period and mood records" },
  ],
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Check API health",
        operationId: "getHealth",
        description: "Liveness only; does not query PostgreSQL.",
        responses: {
          "200": success(ref("HealthResponse"), "The API is available."),
        },
      },
    },
    "/api/users/me": {
      patch: {
        tags: ["Users"],
        summary: "Save personalization for the signed-in user",
        operationId: "saveCurrentProfile",
        security: [{ firebaseBearer: [] }],
        requestBody: { required: true, content: json({
          type: "object",
          required: ["nickname", "hasStartedPeriod", "usualPeriodLength", "lastPeriodStart"],
          properties: {
            nickname: { type: "string", minLength: 1, maxLength: 60 },
            hasStartedPeriod: { type: ["boolean", "null"] },
            usualPeriodLength: { type: ["integer", "null"], minimum: 1, maximum: 14 },
            lastPeriodStart: { type: ["string", "null"], format: "date" },
          },
        }) },
        responses: {
          "200": success(ref("UserResponse"), "Profile saved."),
          "400": errorResponse("Invalid personalization"),
          "401": errorResponse("Invalid or expired Firebase token"),
        },
      },
      get: {
        tags: ["Users"],
        summary: "Get or create current Firebase user profile",
        operationId: "getCurrentUser",
        security: [{ firebaseBearer: [] }],
        responses: {
          "200": success(ref("UserResponse"), "Current user profile returned."),
          "401": errorResponse("Invalid or expired Firebase token"),
          ...serverError,
        },
      },
    },
    "/api/tracking/periods": {
      get: { 
        tags: ["Tracking"], 
        summary: "List current user's period records", 
        operationId: "listPeriods", 
        security: [{ firebaseBearer: [] }], 
        responses: 
          { "200": success({ type: "object" }, 
            "Period records returned."), 
            "401": errorResponse("Invalid or expired Firebase token"), 
            ...serverError 
          } 
        },
      post: {
         tags: ["Tracking"], 
         summary: "Record a period", 
         operationId: "createPeriod", 
         security: [{ firebaseBearer: [] }], 
         requestBody: { required: true, 
         content: json({ type: "object", 
         required: ["startDate"], 
         properties: { startDate: { type: "string", format: "date" }, endDate: { type: ["string", "null"], format: "date" } } }) }, responses: { "201": success({ type: "object" }, "Period recorded."), "400": errorResponse("A valid date is required"), "401": errorResponse("Invalid or expired Firebase token"), ...serverError } },
    },
    "/api/tracking/periods/{id}": {
      patch: { tags: ["Tracking"], summary: "Update a period record", operationId: "updatePeriod", security: [{ firebaseBearer: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: json({ type: "object", properties: { startDate: { type: "string", format: "date" }, endDate: { type: ["string", "null"], format: "date" } } }) }, responses: { "200": success({ type: "object" }, "Period updated."), "400": errorResponse("A valid date is required"), "404": errorResponse("Period is not found"), "409": errorResponse("These dates overlap another period"), ...serverError } },
      delete: { tags: ["Tracking"], summary: "Delete a period record", operationId: "deletePeriod", security: [{ firebaseBearer: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": success({ type: "object" }, "Period deleted."), "404": errorResponse("Period is not found"), ...serverError } },
    },
    "/api/tracking/daily-logs": {
      get: { tags: ["Tracking"], summary: "List daily logs or fetch one by date", operationId: "listDailyLogs", security: [{ firebaseBearer: [] }], parameters: [{ name: "date", in: "query", required: false, description: "Optional YYYY-MM-DD date to fetch a single log.", schema: { type: "string", format: "date" } }], responses: { "200": success({ type: "object" }, "Daily logs returned."), "404": errorResponse("Daily log is not found"), "401": errorResponse("Invalid or expired Firebase token"), ...serverError } },
      put: { tags: ["Tracking"], summary: "Create or update a daily log", operationId: "saveDailyLog", security: [{ firebaseBearer: [] }], requestBody: { required: true, content: json({ type: "object", required: ["date"], properties: { date: { type: "string", format: "date" }, flow: { type: ["string", "null"], enum: ["LIGHT", "MEDIUM", "HEAVY", null] }, moods: { type: "array", items: { type: "string", enum: ["HAPPY", "CALM", "SAD", "ANGRY", "WORRIED"] } }, symptoms: { type: "array", items: { type: "string", enum: ["CRAMPS", "HEADACHE", "FATIGUE", "BLOATING", "ACNE"] } }, note: { type: "string" } } }) }, responses: { "200": success({ type: "object" }, "Daily log saved."), "400": errorResponse("A valid date is required"), "401": errorResponse("Invalid or expired Firebase token"), ...serverError } },
    },
    "/api/tracking/daily-logs/{date}": {
      delete: {
        tags: ["Tracking"], summary: "Delete your daily log for a date", operationId: "deleteDailyLog",
        security: [{ firebaseBearer: [] }],
        parameters: [{ name: "date", in: "path", required: true, schema: { type: "string", format: "date" } }],
        responses: {
          "200": success({ type: "object", properties: { success: { type: "boolean" }, data: { type: "object", properties: { date: { type: "string", format: "date-time" } } } } }, "Daily log deleted."),
          "400": errorResponse("A valid date is required"),
          "401": errorResponse("Invalid or expired Firebase token"),
          "404": errorResponse("Daily log is not found"), ...serverError,
        },
      },
    },
    "/api/lessons": {
      post: {
        tags: ["Lessons"],
        summary: "Create a lesson",
        operationId: "createLesson",
        security: [{ firebaseBearer: [] }],
        description: "Title and content must contain non-whitespace text. Generates slug from title with a timestamp suffix. Read time is ceil(word count / 200), minimum 1 minute. Published by default; only literal false creates a draft.",
        requestBody: {
          required: true,
          content: json(ref("CreateLessonRequest")),
        },
        responses: {
          "201": success(ref("LessonResponse"), "Lesson created."),
          "400": {
            description: "Title or content is missing, blank, or not a string.",
            content: { "application/json": { schema: ref("ErrorResponse"), examples: {
              title: { value: { success: false, message: "A lesson title is required" } },
              content: { value: { success: false, message: "Lesson content is required" } },
            } } },
          },
          "409": errorResponse("Resource already exists"),
          ...serverError,
        },
      },
      get: {
        tags: ["Lessons"],
        summary: "List lessons",
        operationId: "listLessons",
        description: "Newest first. Published lessons by default; all=true requires a Firebase admin and includes drafts. No pagination; meta.total is the returned array length.",
        parameters: [{ $ref: "#/components/parameters/AllLessons" }],
        responses: {
          "200": success(ref("LessonListResponse"), "Lessons returned."),
          ...serverError,
        },
      },
    },
    "/api/lessons/{identifier}": {
      parameters: [
        {
          name: "identifier",
          in: "path",
          required: true,
          description: "A lesson slug for GET, or a lesson ID for PATCH and DELETE.",
          schema: { type: "string", example: "period-cramps-101-what-is-actually-going-on" },
        },
      ],
      get: {
        tags: ["Lessons"],
        summary: "Get a lesson by slug",
        operationId: "getLessonBySlug",
        description: "Use the slug, not the ID. Only published lessons are visible.",
        responses: {
          "200": success(ref("LessonResponse"), "Lesson returned."),
          "404": errorResponse("Lesson is not found"),
          ...serverError,
        },
      },
      patch: {
        tags: ["Lessons"],
        summary: "Update a lesson",
        operationId: "updateLesson",
        security: [{ firebaseBearer: [] }],
        description: "Use the lesson ID, not the slug. Updates supplied title/content/isPublished only; slug stays unchanged. Content changes recalculate read time. Empty objects are accepted.",
        parameters: [{ name: "identifier", in: "path", required: true, description: "Lesson ID returned by a list or create response.", schema: { type: "string", example: "cmwitgzpp000314uom7iohbjr" } }],
        requestBody: {
          required: true,
          content: json(ref("UpdateLessonRequest")),
        },
        responses: {
          "200": success(ref("LessonResponse"), "Lesson updated."),
          "400": errorResponse("A lesson title is required"),
          "404": errorResponse("Resource is not found"),
          ...serverError,
        },
      },
      delete: {
        tags: ["Lessons"],
        summary: "Delete a lesson",
        operationId: "deleteLesson",
        security: [{ firebaseBearer: [] }],
        description: "Use the lesson ID, not the slug. Deletes permanently and returns an empty body.",
        parameters: [{ name: "identifier", in: "path", required: true, description: "Lesson ID returned by a list or create response.", schema: { type: "string", example: "cmwitgzpp000314uom7iohbjr" } }],
        responses: {
          "204": { description: "Lesson deleted." },
          "404": errorResponse("Resource is not found"),
          ...serverError,
        },
      },
    }
  },
  components: {
    securitySchemes: { firebaseBearer: { type: "http", scheme: "bearer", bearerFormat: "Firebase ID token" } },
    parameters: {
      Id: {
        name: "id",
        in: "path",
        required: true,
        description: "Resource ID.",
        schema: { type: "string", example: "cmwitgzpp000314uom7iohbjr" },
      },
      AllLessons: {
        name: "all",
        in: "query",
        required: false,
        description: "Set to true to include unpublished lessons.",
        schema: { type: "boolean", default: false, example: false },
      },
    },
    schemas: {
      ErrorResponse: {
        type: "object",
        required: ["success", "message"],
        properties: {
          success: { type: "boolean", const: false },
          message: { type: "string", example: "Resource is not found" },
          details: { description: "Optional validation or provider details." },
        },
      },
      HealthResponse: {
        type: "object",
        required: ["success", "data"],
        properties: {
          success: { type: "boolean", const: true },
          data: {
            type: "object",
            required: ["status", "service"],
            properties: {
              status: { type: "string", example: "ok" },
              service: { type: "string", example: "bloom-backend" },
            },
          },
        },
      },
      User: {
        type: "object",
        required: ["id", "email", "name", "createdAt", "updatedAt"],
        properties: {
          id: { type: "string", example: "cmwitgzpp000314uom7iohbjr" },
          email: { type: "string", format: "email", example: "luna@example.com" },
          name: { type: ["string", "null"], example: "Luna" },
          nickname: { type: ["string", "null"] },
          hasStartedPeriod: { type: ["boolean", "null"] },
          usualPeriodLength: { type: ["integer", "null"] },
          lastPeriodStart: { type: ["string", "null"], format: "date-time" },
          onboardingCompleted: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      UserResponse: {
        type: "object",
        required: ["success", "data"],
        properties: { success: { type: "boolean", const: true }, data: ref("User") },
      },
      UserListResponse: {
        type: "object",
        required: ["success", "data", "meta"],
        properties: {
          success: { type: "boolean", const: true },
          data: { type: "array", items: ref("User") },
          meta: { type: "object", properties: { total: { type: "integer", minimum: 0, example: 4 } } },
        },
      },
      CreateUserRequest: {
        type: "object",
        required: ["email"],
        properties: {
          email: { type: "string", format: "email", example: "luna@example.com" },
          name: { type: "string", example: "Luna" },
          password: { type: "string", format: "password", writeOnly: true, example: "temporary-password" },
        },
      },
      UpdateUserRequest: {
        type: "object",
        properties: {
          email: { type: "string", format: "email", example: "new-email@example.com" },
          name: { type: "string", example: "Luna Bloom" },
          password: { type: "string", format: "password", writeOnly: true, example: "new-password" },
        },
      },
      Lesson: {
        type: "object",
        required: ["id", "title", "slug", "content", "estimatedReadTime", "isPublished", "createdAt", "updatedAt"],
        properties: {
          ...lessonMetadata,
          id: { type: "string", example: "cmwitgzpp000314uom7iohbjr" },
          title: { type: "string", example: "Period Cramps 101: What Is Actually Going On?" },
          slug: { type: "string", example: "period-cramps-101-what-is-actually-going-on" },
          content: { type: "string" },
          estimatedReadTime: { type: "integer", minimum: 1, example: 2 },
          isPublished: { type: "boolean", example: true },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      LessonResponse: {
        type: "object",
        required: ["success", "data"],
        properties: { success: { type: "boolean", const: true }, data: ref("Lesson") },
      },
      LessonListResponse: {
        type: "object",
        required: ["success", "data", "meta"],
        properties: {
          success: { type: "boolean", const: true },
          data: { type: "array", items: ref("Lesson") },
          meta: { type: "object", properties: { total: { type: "integer", minimum: 0, example: 4 } } },
        },
      },
      CreateLessonRequest: {
        type: "object",
        required: ["title", "content"],
        properties: {
          ...lessonMetadata,
          title: { type: "string", minLength: 1, example: "Understanding cycle fatigue" },
          content: { type: "string", minLength: 1, example: "A short, supportive lesson about fatigue." },
          isPublished: { type: "boolean", default: true, example: true },
        },
      },
      UpdateLessonRequest: {
        type: "object",
        properties: {
          ...lessonMetadata,
          title: { type: "string", minLength: 1, example: "Understanding cycle fatigue" },
          content: { type: "string", minLength: 1, example: "Updated lesson content." },
          isPublished: { type: "boolean", example: false },
        },
      },
      InsightRequest: {
        type: "object",
        required: ["mood", "symptoms"],
        properties: {
          mood: { type: "string", minLength: 1, example: "irritable and tired" },
          symptoms: {
            oneOf: [{ type: "string" }, { type: "array", items: { type: "string" } }],
            example: ["cramps", "headache"],
          },
          cyclePhase: { type: "string", example: "menstruation" },
          extraNotes: { type: "string", example: "I have a big exam tomorrow." },
        },
      },
      Insight: {
        type: "object",
        description: "Expected model output. Fields are not guaranteed because the provider JSON is returned without schema validation.",
        properties: {
          validation: { type: "string", example: "It makes sense to feel more sensitive and tired right now." },
          explanation: { type: "string", example: "Hormone changes can affect energy and mood during this phase." },
          actionableTips: { type: "array", items: { type: "string" }, example: ["Drink water", "Try gentle stretching"] },
          encouragement: { type: "string", example: "You are doing your best, and that is enough today." },
        },
      },
      InsightResponse: {
        type: "object",
        required: ["success", "data"],
        properties: { success: { type: "boolean", const: true }, data: ref("Insight") },
      },
    },
  },
} as const;

