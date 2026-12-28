# One call centre per mech (client). Stdlib only, so the image is tiny.
# Build:  docker build -t studex-callcentre callcentre/
# Run:    docker run --env-file mech.env -p 127.0.0.1:8790:8080 studex-callcentre
# Cloud Run: deploy this image and put CALLCENTRE_* secrets in Secret Manager.
FROM python:3.12-slim
RUN useradd -m callcentre
WORKDIR /app
COPY server.py intake.py mech.py ./
COPY mechs ./mechs
COPY static ./static
USER callcentre
ENV CALLCENTRE_DATA=/home/callcentre/data PORT=8080
EXPOSE 8080
CMD ["sh", "-c", "python3 server.py --host 0.0.0.0 --port ${PORT}"]
