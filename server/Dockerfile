# syntax=docker/dockerfile:1

FROM golang:1.25-alpine AS build
WORKDIR /src
COPY go.mod ./
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /openfeedback ./cmd/server
RUN mkdir -p /data/media && chown 65534:65534 /data/media

FROM gcr.io/distroless/static:nonroot
COPY --from=build /openfeedback /openfeedback
COPY --from=build --chown=65534:65534 /data/media /data/media
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/openfeedback"]
