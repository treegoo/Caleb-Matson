# Nexus Newsroom

A Codespaces-ready Flask RSS reader for technology, gaming, Gundam, and Warhammer news. It includes search, category filters, SQLite-backed saved stories shared across browsers using the same app, periodic refresh, on-demand summaries from a local Ollama model, and Nginx request limits.

The Upcoming tech events section lists major events with confirmed dates and links to their official pages. Keynote programming is called out on each event card, with announced keynote speakers receiving a stronger visual highlight. The curated entries are in `TECH_EVENTS` in `app.py`; update them as official schedules change. Microsoft Ignite and AWS re:Invent dates and keynote details come from their [official event pages](https://ignite.microsoft.com/en-US/home), [Ignite keynote listing](https://ignite.microsoft.com/en-US/sessions/KEY01), [re:Invent FAQ](https://aws.amazon.com/events/reinvent/faqs/), and [re:Invent agenda](https://aws.amazon.com/events/reinvent/agenda/).

## Run in GitHub Codespaces

1. Put this folder in a GitHub repository and push it to GitHub.
2. On the repository page, choose **Code → Codespaces → Create codespace on main** (or the branch containing this project).
3. Codespaces builds the app and Nginx containers. Open the forwarded **Nexus Newsroom** port when prompted, or use the **Ports** tab and open port 8080.
4. To rebuild after changing Docker configuration, use **Codespaces: Rebuild Container** from the command palette.

The app is reachable through Nginx at port 8080. The Flask container has no published host port. Reading RSS feeds does not require secrets. Summaries use a local Ollama server and need no API key.

## Enable local AI summaries

Summaries are generated only when you select **Summarize with AI** on an article. The app attempts to retrieve readable article text; if the publisher blocks it, the summary uses the RSS excerpt and labels that limitation. The article text is sent to the configured local Ollama server, and the result is cached in the running app.

- Install and open Ollama, then download the default model with `ollama pull gemma4:e2b`. Ollama's quickstart estimates a 7.2 GB download and recommends 8 GB of available unified memory; performance depends on your hardware.
- For running Flask directly on your Mac, the defaults in `.env.example` point to `http://127.0.0.1:11434/api/chat`. If needed, copy `.env.example` to `.env` and set `OLLAMA_CHAT_URL` and `OLLAMA_MODEL`.
- The app expects Ollama to be running locally. On macOS the Ollama app normally starts its local server; on other systems, start the server with `ollama serve`.
- To run the Flask app without Docker, create/activate a Python virtual environment, install `requirements.txt`, then run `gunicorn --bind 127.0.0.1:8000 --workers=1 --threads=4 --timeout=60 app:app`.
- In Docker Compose on macOS, the app container defaults to `http://host.docker.internal:11434/api/chat`. If the container cannot reach Ollama, run Flask directly on the Mac or configure a reachable Ollama endpoint with `OLLAMA_CHAT_URL`. Do not expose the Ollama port to the public internet.
- In Codespaces, the Ollama server and model must be available to the Codespace environment. The Mac's `127.0.0.1` is not reachable from a remote Codespace.
- `OLLAMA_MODEL` defaults to `gemma4:e2b`. To use another locally downloaded model, change this setting to its Ollama model name.

## Run locally with Docker Compose

Install Docker with Compose, then run `docker compose up --build` from the project folder. Visit <http://localhost:8080>. Stop with `Ctrl+C`.

Saved stories are stored in the `newsroom_data` Docker volume and survive container rebuilds. Running Flask directly stores the database at `instance/nexus.sqlite3`; the app creates that directory automatically. Existing browser-local saved links are imported into SQLite the first time that browser opens the updated app. Open the same Nexus address from your other browsers to share the saved list. The direct-run database and Docker volume are separate stores. Removing the Docker volume (for example, with `docker compose down -v`) permanently deletes its saved stories.

## Notes

- RSS providers are public and can change availability or feed formats.
- Manual refresh requests have a 60-second server-side cooldown. Feed requests run concurrently, with a 20-second total download deadline per source; if a source fails temporarily, its last successful stories remain available. The app uses one Gunicorn worker because its feed cache and cooldown are held in process memory.
- Nginx limits `/api/news` to 30 requests per minute with a burst of 10; refresh requests share that zone with a burst of 2. AI summaries are limited to 10 requests per minute with a burst of 2. Other routes are limited to 120 per minute with a burst of 30. Excess requests return HTTP 429.
- Limits use the client IP Nginx sees. If you later put another proxy in front of Nginx, configure trusted proxy addresses before enabling real-IP forwarding.
- This development setup serves HTTP. Codespaces provides a forwarded development URL; this configuration is not intended as a public production deployment.
- Feed summaries are treated as untrusted text in the interface. Saved story details are stored locally in SQLite and are not committed to the repository.
