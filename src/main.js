require("dotenv/config");
require("./config/db"); // applies the public-DNS fix before anything else resolves a hostname
require("reflect-metadata");
const { NestFactory } = require("@nestjs/core");
const cookieParser = require("cookie-parser");
const { AppModule } = require("./app.module");
const { MongoExceptionFilter } = require("./common/mongo-exception.filter");
const { trustProxySetting } = require("./config/rate-limit");

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.set("trust proxy", trustProxySetting());
  app.use(cookieParser());
  app.setGlobalPrefix("api");
  app.useGlobalFilters(new MongoExceptionFilter());
  app.enableCors({
    origin: process.env.CORS_ORIGIN || "https://shreekalatrading.com",
    credentials: true,
  });

  const port = process.env.PORT || 4000;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`API listening on http://localhost:${port}/api`);
}

bootstrap();
