FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app

COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN --mount=type=cache,target=/root/.m2 sed -i 's/\r$//' mvnw && chmod +x mvnw && ./mvnw dependency:go-offline -B -Dmaven.artifact.threads=2

COPY src src
RUN --mount=type=cache,target=/root/.m2 ./mvnw package -DskipTests -B -Dmaven.artifact.threads=2

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=build /app/target/*.jar app.jar
RUN chown appuser:appgroup app.jar

USER appuser
EXPOSE 8084
ENTRYPOINT ["java", "-jar", "app.jar"]
