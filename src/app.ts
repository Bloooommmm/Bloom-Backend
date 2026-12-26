import express from "express";
import swaggerUi from "swagger-ui-express";
import { corsMiddleware } from "./config/index.js";
import { openapiDocument } from "./docs/index.js";
import { errorHandler, requestLogger } from "./middleware/index.js";
import { lessonRouter, trackingRouter, userRouter } from "./modules/index.js";

const app = express();

app.use(corsMiddleware);
app.use(requestLogger);
app.use(express.json());

app.get("/api/docs/openapi.json", (_req, res) => {
  res.json(openapiDocument);
});
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openapiDocument, {
  customSiteTitle: "Bloom API Documentation",
  swaggerOptions: { validatorUrl: null, displayRequestDuration: true },
}));

app.get("/health", (_req, res) => {
  res.status(200).json({ success: true, data: { status: "ok", service: "bloom-backend" } });
});

app.use("/assets/lessons", express.static("public/lessons", { index: false, maxAge: "1d" }));
app.use("/api/users", userRouter);
app.use("/api/lessons", lessonRouter);
app.use("/api/tracking", trackingRouter);

app.use((_req, res) => {
  res.status(404).json({ success: false, message: "Route is not found" });
});

app.use(errorHandler);

export default app;
