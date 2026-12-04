const articlesEl = document.querySelector("#articles");
const eventsEl = document.querySelector("#events");
const searchEl = document.querySelector("#search");
const categoryEl = document.querySelector("#category");
const statusEl = document.querySelector("#status");
const legacySavedKey = "nexus-newsroom-saved";

let articles = [];
const savedArticles = new Map();
const aiSummaries = new Map();

function render() {
  const query = searchEl.value.trim().toLowerCase();
  const category = categoryEl.value;
  const displayArticles = category === "saved" ? [...savedArticles.values()] : articles;
  const filtered = displayArticles.filter((article) => {
    const matchesCategory = category === "all"
      || (category === "saved" ? savedArticles.has(article.link) : article.category === category);
    const searchable = `${article.title} ${article.summary} ${article.source}`.toLowerCase();
    return matchesCategory && searchable.includes(query);
  });

  articlesEl.replaceChildren();
  if (filtered.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No stories match these filters.";
    articlesEl.append(empty);
    return;
  }

  for (const article of filtered) {
    const card = document.createElement("article");
    card.className = "card";

    const meta = document.createElement("p");
    meta.className = "meta";
    meta.textContent = `${article.source} · ${article.category}`;

    const title = document.createElement("h2");
    const link = document.createElement("a");
    link.href = article.link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = article.title;
    title.append(link);

    const summary = document.createElement("p");
    summary.className = "summary";
    summary.textContent = article.summary
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const aiButton = document.createElement("button");
    aiButton.type = "button";
    aiButton.className = "ai-summary-button";
    aiButton.textContent = "Summarize with AI";

    const aiPanel = document.createElement("section");
    aiPanel.className = "ai-summary";
    aiPanel.hidden = true;

    const aiLabel = document.createElement("p");
    aiLabel.className = "ai-label";
    aiLabel.textContent = "AI summary";

    const aiText = document.createElement("p");
    aiText.className = "ai-summary-text";

    const aiNote = document.createElement("p");
    aiNote.className = "ai-summary-note";
    aiPanel.append(aiLabel, aiText, aiNote);

    const cachedSummary = aiSummaries.get(article.link);
    if (cachedSummary) {
      showAiSummary(aiPanel, aiText, aiNote, cachedSummary);
      aiButton.textContent = "Hide AI summary";
    }

    aiButton.addEventListener("click", async () => {
      if (aiSummaries.has(article.link)) {
        aiPanel.hidden = !aiPanel.hidden;
        aiButton.textContent = aiPanel.hidden ? "Show AI summary" : "Hide AI summary";
        return;
      }

      aiButton.disabled = true;
      aiButton.textContent = "Summarizing…";
      aiPanel.hidden = false;
      aiText.textContent = "Reading the article and preparing a summary…";
      aiNote.textContent = "Article text is sent to your local Ollama model only when you request a summary.";

      try {
        const response = await fetch("/api/summary", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: article.link }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || `Request failed (${response.status})`);
        }

        aiSummaries.set(article.link, data);
        showAiSummary(aiPanel, aiText, aiNote, data);
        aiButton.textContent = "Hide AI summary";
      } catch (error) {
        aiText.textContent = error.message || "Could not create a summary.";
        aiNote.textContent = "You can try again later.";
        aiButton.textContent = "Try again";
      } finally {
        aiButton.disabled = false;
      }
    });

    const save = document.createElement("button");
    save.type = "button";
    save.className = "save";
    const isSaved = savedArticles.has(article.link);
    save.textContent = isSaved ? "★ Saved" : "☆ Save";
    save.addEventListener("click", async () => {
      save.disabled = true;
      save.textContent = isSaved ? "Removing…" : "Saving…";
      try {
        const response = await fetch("/api/saved", {
          method: isSaved ? "DELETE" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(isSaved ? { link: article.link } : article),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || `Request failed (${response.status})`);
        }

        if (isSaved) {
          savedArticles.delete(article.link);
        } else {
          savedArticles.set(data.article.link, data.article);
        }
        render();
      } catch (error) {
        save.disabled = false;
        save.textContent = isSaved ? "★ Saved" : "☆ Save";
        statusEl.textContent = error.message || "Could not update saved articles.";
      }
    });

    card.append(meta, title, summary, aiButton, aiPanel, save);
    articlesEl.append(card);
  }
}

function formatEventDates(startDate, endDate) {
  const start = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  const options = { month: "short", day: "numeric" };
  const startLabel = start.toLocaleDateString(undefined, options);
  const endLabel = end.toLocaleDateString(undefined, options);
  const year = end.getFullYear();
  return `${startLabel} – ${endLabel}, ${year}`;
}

function renderEvents(events) {
  eventsEl.replaceChildren();
  if (events.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No upcoming event dates are listed yet.";
    eventsEl.append(empty);
    return;
  }

  for (const event of events) {
    const card = document.createElement("article");
    card.className = "event-card";

    const dateLabel = document.createElement("p");
    dateLabel.className = "event-date";
    dateLabel.textContent = formatEventDates(event.start_date, event.end_date);

    const heading = document.createElement("h3");
    const eventLink = document.createElement("a");
    eventLink.href = event.url;
    eventLink.target = "_blank";
    eventLink.rel = "noopener noreferrer";
    eventLink.textContent = event.name;
    heading.append(eventLink);

    const location = document.createElement("p");
    location.className = "event-location";
    location.textContent = event.location;

    const description = document.createElement("p");
    description.className = "event-description";
    description.textContent = event.description;

    const keynote = document.createElement("div");
    keynote.className = `event-keynote${event.keynote_label.includes("SPOTLIGHT") ? " spotlight" : ""}`;

    const keynoteLabel = document.createElement("span");
    keynoteLabel.className = "keynote-label";
    keynoteLabel.textContent = event.keynote_label;

    const keynoteLink = document.createElement("a");
    keynoteLink.className = "keynote-title";
    keynoteLink.href = event.keynote_url;
    keynoteLink.target = "_blank";
    keynoteLink.rel = "noopener noreferrer";
    keynoteLink.textContent = event.keynote_title;

    const keynoteDetail = document.createElement("p");
    keynoteDetail.className = "keynote-detail";
    keynoteDetail.textContent = event.keynote_detail;
    keynote.append(keynoteLabel, keynoteLink, keynoteDetail);

    const detailsLink = document.createElement("a");
    detailsLink.className = "event-details";
    detailsLink.href = event.url;
    detailsLink.target = "_blank";
    detailsLink.rel = "noopener noreferrer";
    detailsLink.textContent = "Official event details ↗";

    card.append(dateLabel, heading, location, description, keynote, detailsLink);
    eventsEl.append(card);
  }
}

async function loadEvents() {
  try {
    const response = await fetch("/api/events");
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    renderEvents(data.events);
  } catch {
    const message = document.createElement("p");
    message.className = "empty";
    message.textContent = "Upcoming events are temporarily unavailable.";
    eventsEl.replaceChildren(message);
  }
}

function showAiSummary(panel, text, note, data) {
  text.textContent = data.summary;
  note.textContent = data.basis === "publisher excerpt"
    ? "Based on the publisher’s RSS excerpt; the full article wasn’t available to summarize."
    : `Based on the article text · ${data.model}`;
  panel.hidden = false;
}

async function load(refresh = false) {
  statusEl.textContent = refresh ? "Refreshing feeds…" : "Loading headlines…";

  try {
    const response = await fetch(refresh ? "/api/refresh" : "/api/news", {
      method: refresh ? "POST" : "GET",
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }

    articles = data.articles;
    const updated = new Date(data.updated * 1000).toLocaleTimeString();
    statusEl.textContent = `${articles.length} stories · Updated ${updated}`;
    render();
  } catch (error) {
    statusEl.textContent = error.message.startsWith("Please wait")
      ? error.message
      : "Could not load feeds. Try again shortly.";
  }
}

async function loadSavedArticles() {
  const response = await fetch("/api/saved");
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }

  const next = new Map(data.articles.map((article) => [article.link, article]));
  const changed = next.size !== savedArticles.size
    || [...next].some(([link, article]) => savedArticles.get(link)?.saved_at !== article.saved_at);
  if (changed) {
    savedArticles.clear();
    for (const [link, article] of next) {
      savedArticles.set(link, article);
    }
    render();
  }
}

async function migrateLegacySavedArticles() {
  let legacyLinks;
  try {
    legacyLinks = JSON.parse(localStorage.getItem(legacySavedKey) || "[]");
  } catch {
    localStorage.removeItem(legacySavedKey);
    return;
  }
  if (!Array.isArray(legacyLinks) || legacyLinks.length === 0) {
    localStorage.removeItem(legacySavedKey);
    return;
  }

  const feedArticles = new Map(articles.map((article) => [article.link, article]));
  const imports = [...new Set(legacyLinks.filter((link) => {
    if (typeof link !== "string") return false;
    try {
      return ["http:", "https:"].includes(new URL(link).protocol);
    } catch {
      return false;
    }
  }))]
    .filter((link) => !savedArticles.has(link))
    .map((link) => {
      const current = feedArticles.get(link);
      if (current) return current;
      let source = "Saved article";
      try {
        source = new URL(link).hostname;
      } catch {
        // Keep older links visible even if their headline is no longer in the feed.
      }
      return {
        link,
        title: "Previously saved article",
        summary: "",
        source,
        category: "saved",
        published: "",
      };
    });

  for (let index = 0; index < imports.length; index += 20) {
    const batch = imports.slice(index, index + 20);
    const response = await fetch("/api/saved/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ articles: batch }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }
  }
  localStorage.removeItem(legacySavedKey);
  await loadSavedArticles();
}

async function initialize() {
  const [feedResult, savedResult] = await Promise.allSettled([load(), loadSavedArticles()]);
  if (savedResult.status === "rejected") {
    statusEl.textContent = "Could not load saved articles. Try again shortly.";
    return;
  }
  try {
    await migrateLegacySavedArticles();
  } catch (error) {
    statusEl.textContent = error.message || "Could not import saved articles.";
  }
  if (feedResult.status === "rejected") {
    statusEl.textContent = "Could not load feeds. Try again shortly.";
  }
  render();
}

searchEl.addEventListener("input", render);
categoryEl.addEventListener("change", render);
document.querySelector("#refresh").addEventListener("click", () => load(true));

initialize();
loadEvents();
setInterval(() => load(), 5 * 60 * 1000);
setInterval(() => loadSavedArticles().catch(() => {}), 30 * 1000);
