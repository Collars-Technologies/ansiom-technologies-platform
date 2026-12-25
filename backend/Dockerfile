# syntax=docker/dockerfile:1
# Build
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
COPY src src
# Tests need Docker themselves, so they run before this step: mvn verify
# The cache keeps downloaded libraries between builds.
RUN --mount=type=cache,target=/root/.m2 mvn -B -ntp package -Dmaven.test.skip=true && cp target/*.jar app.jar \
  && java -Djarmode=tools -jar app.jar extract --destination out

# Run
# Not alpine: the WebP library needs glibc.
FROM eclipse-temurin:21-jre
RUN useradd --system app && mkdir -p /app /data/media && chown app /app /data/media
WORKDIR /app
USER app
# Photos of the seed catalogue
COPY --chown=app media-seed media-seed
COPY --from=build --chown=app /app/out .
# Starts once without a database and stores the prepared classes. Real starts then take about half as long.
# The values below exist only during this step.
RUN DB_PASSWORD=none JWT_SECRET="$(head -c 48 /dev/urandom | base64 | tr -d '\n')" \
  java -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh -Dspring.flyway.enabled=false \
    -Dspring.jpa.hibernate.ddl-auto=none -Dspring.jpa.properties.hibernate.boot.allow_jdbc_metadata_access=false \
    -Dspring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect -jar app.jar > training.log 2>&1 \
  || (cat training.log && exit 1); rm training.log; test -s app.jsa
# Uploaded files, unless they go to S3 storage. Mount a volume here, or they vanish with the container.
ENV MEDIA_LOCAL_PATH=/data/media
# Fewer memory pools of the C library. The picture code uses memory outside of Java.
ENV MALLOC_ARENA_MAX=2
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=60s \
  CMD wget -qO /dev/null http://localhost:${PORT:-8080}/actuator/health || exit 1
ENTRYPOINT ["java", "-XX:SharedArchiveFile=app.jsa", "-Xlog:cds=off", "-Xlog:cds+dynamic=off", "-XX:TieredStopAtLevel=1", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
