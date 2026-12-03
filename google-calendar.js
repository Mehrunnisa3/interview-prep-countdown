// google-calendar.js — "Add to Google Calendar" (page code, not part of engine/).
//
// How it works, with no server:
//  1. Google Identity Services (GIS) asks the user, in a Google pop-up, to let
//     this site add events. It returns a short-lived access token (the "token
//     model"). The token stays in a local variable for this one sync and is
//     never saved anywhere.
//  2. With that token, the browser calls the Google Calendar REST API directly
//     (fetch, no other Google library).
//  3. The scope is calendar.app.created: the narrowest one. It only lets this
//     app create its own calendars and change events in them; it can't see or
//     touch the user's other calendars.
//  4. It makes (or reuses) a calendar called "Interview prep", then adds every
//     event of the plan: the same events, titles, notes and reminders as the
//     .ics file (calendarEvents in engine/ics.js), in the plan's time zone.
//  5. Each event has a fixed ID made from the plan (date + task), so adding
//     the plan again updates events instead of duplicating them. Events this
//     app added earlier that are no longer in the plan are deleted, so after
//     "Change details" the calendar shows only the new plan. Events the user
//     added to that calendar themselves are never touched.
//
// The only thing kept in the browser is the "Interview prep" calendar's ID
// (localStorage), so the next sync reuses that calendar.
// Needs config.js (GOOGLE_CLIENT_ID) and the engine loaded first.

const GOOGLE_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
const GOOGLE_IDENTITY_SCRIPT = "https://accounts.google.com/gsi/client";
const CALENDAR_API = "https://www.googleapis.com/calendar/v3";
const CALENDAR_NAME = "Interview prep";
const CALENDAR_ID_KEY = "interviewPrep.googleCalendarId";
const OWN_EVENT_MARK = "interviewPrepCountdown";     // private marker on every event this app adds

// Problems are sorted into three kinds, each with its own message on screen:
//   "notConnected": the pop-up was closed, or access wasn't allowed
//   "testing":      Google said 403 (e.g. the account isn't an approved test user)
//   "other":        network trouble or anything else
class GoogleSyncError extends Error {
  constructor(kind, detail, status) {
    super(detail);
    this.kind = kind;
    this.status = status;
  }
}

// Google sign-in only works on the live site: not on a copy opened from disk
// (file://) or a local test server.
function isLocalPage() {
  return location.protocol === "file:" ||
    ["localhost", "127.0.0.1", "::1", "[::1]"].includes(location.hostname);
}

// Loads Google's sign-in script once, ahead of the click: the sign-in pop-up
// must open straight from the click, or browsers may block it.
function loadGoogleIdentity() {
  if (isLocalPage() || document.querySelector(`script[src="${GOOGLE_IDENTITY_SCRIPT}"]`)) return;
  const script = document.createElement("script");
  script.src = GOOGLE_IDENTITY_SCRIPT;
  script.async = true;
  document.head.append(script);
}

// Opens Google's pop-up and resolves with an access token. Must be called
// straight from a click.
function getGoogleToken() {
  return new Promise((resolve, reject) => {
    const oauth2 = window.google && google.accounts && google.accounts.oauth2;
    if (!oauth2) {
      reject(new GoogleSyncError("other", "Google sign-in script not loaded"));
      return;
    }
    const client = oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: GOOGLE_SCOPE,
      callback: (response) => {
        if (response.error) {
          reject(new GoogleSyncError(response.error === "access_denied" ? "notConnected" : "other", response.error));
        } else if (!oauth2.hasGrantedAllScopes(response, GOOGLE_SCOPE)) {
          reject(new GoogleSyncError("notConnected", "calendar access not allowed"));
        } else {
          resolve(response.access_token);
        }
      },
      // The pop-up was closed, or couldn't open.
      error_callback: (error) => reject(new GoogleSyncError("notConnected", error.type)),
    });
    client.requestAccessToken();
  });
}

// One call to the Calendar API. Throws a GoogleSyncError on failure.
async function calendarApi(token, method, path, body) {
  let response;
  try {
    response = await fetch(CALENDAR_API + path, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    throw new GoogleSyncError("other", `network: ${error.message}`);
  }
  if (response.status === 204) return null;            // done, nothing to read (e.g. after a delete)
  if (!response.ok) {
    throw new GoogleSyncError(response.status === 403 ? "testing" : "other", `HTTP ${response.status}`, response.status);
  }
  return response.json();
}

// Reuses the "Interview prep" calendar this browser made before, or makes a
// new one (also if the user deleted it in Google Calendar).
async function findOrCreateCalendar(token, timeZone) {
  let savedId = null;
  try { savedId = localStorage.getItem(CALENDAR_ID_KEY); } catch { /* storage blocked: make a new one */ }
  if (savedId) {
    try {
      await calendarApi(token, "GET", `/calendars/${encodeURIComponent(savedId)}`);
      return savedId;
    } catch (error) {
      if (error.status !== 404 && error.status !== 410) throw error;
    }
  }
  const calendar = await calendarApi(token, "POST", "/calendars", { summary: CALENDAR_NAME, timeZone });
  try { localStorage.setItem(CALENDAR_ID_KEY, calendar.id); } catch { /* fine: next time makes a new one */ }
  return calendar.id;
}

// A fixed event ID from the event's key. Google only allows the letters a–v
// and digits 0–9 (base32hex), 5 to 1024 characters, so the key is encoded
// that way: "2026-12-08|research|0" → "ip" + 44 characters.
function googleEventId(key) {
  const alphabet = "0123456789abcdefghijklmnopqrstuv";
  let bits = 0;
  let value = 0;
  let id = "ip";
  for (const byte of new TextEncoder().encode(key)) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      id += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) id += alphabet[(value << (5 - bits)) & 31];
  return id;
}

// "2026-12-08", 1110 → "2026-12-08T18:30:00" (minutes past midnight roll into
// the next day). Google reads it in the plan's time zone.
function localDateTime(date, minutes) {
  const day = addDays(date, Math.floor(minutes / 1440));
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${day}T${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00`;
}

// One plan event as a Google Calendar event.
function googleEvent(event, timeZone) {
  return {
    id: googleEventId(event.key),
    summary: event.title,
    description: event.description,
    start: { dateTime: localDateTime(event.date, event.startMinutes), timeZone },
    end: { dateTime: localDateTime(event.date, event.startMinutes + event.minutes), timeZone },
    reminders: { useDefault: false, overrides: [{ method: "popup", minutes: event.reminderMinutes }] },
    status: "confirmed",
    extendedProperties: { private: { [OWN_EVENT_MARK]: "1" } },
  };
}

// Adds (or updates) the whole plan in Google Calendar and removes this app's
// events that are no longer in it. Resolves with the number of events in the plan.
async function syncPlanToGoogle(plan) {
  const token = await getGoogleToken();          // kept only in this function
  const calendarId = await findOrCreateCalendar(token, plan.timeZone);
  const eventsPath = `/calendars/${encodeURIComponent(calendarId)}/events`;

  // What's in the calendar already (including deleted events: Google keeps
  // their IDs reserved, so re-adding one means updating it).
  const existing = new Map();                    // id → { cancelled, ours }
  let pageToken = "";
  do {
    const page = await calendarApi(token, "GET",
      `${eventsPath}?showDeleted=true&maxResults=2500${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`);
    for (const item of page.items || []) {
      existing.set(item.id, {
        cancelled: item.status === "cancelled",
        ours: Boolean(item.extendedProperties && item.extendedProperties.private &&
          item.extendedProperties.private[OWN_EVENT_MARK]),
      });
    }
    pageToken = page.nextPageToken || "";
  } while (pageToken);

  const events = calendarEvents(plan).map((event) => googleEvent(event, plan.timeZone));
  for (const event of events) {
    const eventPath = `${eventsPath}/${event.id}`;
    if (existing.has(event.id)) {
      await calendarApi(token, "PUT", eventPath, event);
    } else {
      try {
        await calendarApi(token, "POST", eventsPath, event);
      } catch (error) {
        if (error.status !== 409) throw error;   // the ID exists after all: update it instead
        await calendarApi(token, "PUT", eventPath, event);
      }
    }
  }

  // Remove this app's events that aren't in the plan any more.
  const inPlan = new Set(events.map((event) => event.id));
  for (const [id, info] of existing) {
    if (info.ours && !info.cancelled && !inPlan.has(id)) {
      await calendarApi(token, "DELETE", `${eventsPath}/${encodeURIComponent(id)}`);
    }
  }
  return events.length;
}
