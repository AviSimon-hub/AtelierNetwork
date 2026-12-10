/* Sections, in order (search for the "=====" lines to jump between them):
   DATA      settings, sample data, accounts
   HELPERS   page state (ui), el(), tags, form helpers
   CREATORS  #/creators search, #/creators/:id profile
   JOBS      #/jobs list, #/jobs/:id pop-up
   ACCOUNT   #/account login, profile, portfolio, manage jobs, settings
   MAIN      router, header search, server check, start-up (keep last) */

/* Server (370Server.cpp) routes that exist right now:
   GET  /api/hello -> { "message": "Hello from C++" }
   GET  /api/getprofilepublic/:type/:id -> one public profile (type "creators" or "orgs")
   GET  /api/getmedia/:type/:id/:file   -> one uploaded media file
   GET  /api/getjobpublic/:id           -> one job listing
   POST /api/createaccount, /api/login, /api/logout -> accounts (JSON)
   POST /api/updateprofile              -> save your profile (form data, not JSON)
   POST /api/createjob, /api/deletejob  -> your job listings (JSON)
   POST /api/add   -> { "sum": ... }   (not used by the site) */


// #############################################################
// ##################      DATA       ##########################
// #############################################################

// data.js — settings, sample data, and accounts.
// Loaded FIRST. Everything here is shared by every page.

/* There are no "list everything" routes yet, so this sample data lives in the
 browser and resets when the page is refreshed. */

// ===================== Settings =====================

/* Where 370Server is. If 370Server sent this page (http://localhost:8080), use relative URLs.
Opened any other way -- straight from a file (file://), VS Code's Live Server (port 5500),
or the VS Code debugger -- talk to the server directly on port 8080 (its CORS allows it). */
const SERVER_PORT = "8080";
const API_BASE = location.protocol.startsWith("http") && location.port === SERVER_PORT
  ? ""
  : `http://localhost:${SERVER_PORT}`;

/* Tags are typed in by users. They're cleaned up (lowercase, extra spaces removed) so
"Digital Art" and "digital  art" count as the same tag. Lists of tags in use are built
from the data (see tagsInUse() in helpers.js). */
const MAX_JOB_TAGS = 3;
const MAX_SERVER_JOBS = 3;                 // the server keeps 3 listings per account
const MAX_TAG_LENGTH = 30;

const LISTING_TYPES = {
  hiring: { label: "Hiring", badge: "badge-orange" },
  "for-hire": { label: "For hire", badge: "badge-green" },
};

const MAX_MEDIA = 6;                       // images + audio tracks per portfolio work
const MAX_SERVER_MEDIA = 6;                // the server keeps 6 files per profile, across the WHOLE portfolio
const MAX_IMAGE_MB = 5;                    // largest image file allowed
const MAX_AUDIO_MB = 20;                   // largest audio file allowed
// Only the file types 370Server accepts for media (.jpg .jpeg .png .mp3), so uploads
// that work here will still work once they're sent to the server.
const IMAGE_TYPES = ["image/jpeg", "image/png"];
const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png"];
const AUDIO_TYPES = ["audio/mpeg", "audio/mp3"];
const AUDIO_EXTENSIONS = ["mp3"];
const MAX_PROFILE_TAGS = 5;
const MIN_PASSWORD = 8;
const AVATAR_COLORS = ["#7442b8", "#0a86c4", "#e8481c", "#4f7f00", "#8a5a44", "#6d597a"];

// ===================== Demo audio =====================
/* The sample musicians need something to play, so this builds short WAV tunes in the browser.
Real tracks come from uploads. (Frequencies are notes in Hz; 0 = a rest.) */
function makeDemoTrack(notes, noteSeconds = 0.32) {
  const rate = 22050;
  const perNote = Math.floor(rate * noteSeconds);
  const samples = new Int16Array(perNote * notes.length);
  notes.forEach((freq, n) => {
    for (let i = 0; i < perNote; i++) {
      const t = i / rate;
      const fade = Math.min(1, i / 300) * Math.max(0, 1 - i / perNote); // soft attack, fade out
      const wave = freq ? Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(4 * Math.PI * freq * t) : 0;
      samples[n * perNote + i] = wave * fade * 9000;
    }
  });
  // 44-byte WAV header + 16-bit mono samples
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (offset, str) => [...str].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVE");
  text(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples.length * 2, true);
  new Int16Array(buffer, 44).set(samples);
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
}

// ===================== Data =====================

const creators = [
  {
    id: "maya-rivera", name: "Maya Rivera", color: "#7442b8",
    location: "San Diego, CA", available: true,
    tags: ["art", "traditional art", "digital art"],
    about: "Illustrator and printmaker working mostly in ink and linocut. Open to editorial and book cover commissions.",
    contactEmail: "maya@example.com",
    works: [
      {
        id: "w1", title: "Harbor at Dusk", tag: "traditional art",
        description: "Gouache study of the harbor at sunset.",
        media: [
          { id: "m1", alt: "Orange and purple sky over boats in a harbor", color: "#f4a261" },
          { id: "m2", alt: "Close-up of brushwork on the water", color: "#e76f51" },
        ],
      },
      {
        id: "w2", title: "Fern Study", tag: "traditional art",
        description: "Botanical ink drawing of a sword fern.",
        media: [{ id: "m3", alt: "Detailed green ink drawing of a fern", color: "#2a9d8f" }],
      },
      {
        id: "w3", title: "City at Night", tag: "digital art",
        description: "Digital painting series of downtown San Diego.",
        media: [
          { id: "m4", alt: "Dark blue city skyline with glowing windows", color: "#264653" },
          { id: "m5", alt: "Street corner lit by a neon sign", color: "#8ab17d" },
          { id: "m6", alt: "Trolley crossing a rainy street", color: "#457b9d" },
        ],
      },
    ],
  },
  {
    id: "jonah-park", name: "Jonah Park", color: "#0a86c4",
    location: "San Diego, CA", available: true,
    tags: ["musician", "producer", "sound engineer"],
    about: "Guitarist and home-studio producer. Available for session work, mixing, and live sound.",
    contactEmail: "jonah@example.com",
    works: [
      {
        id: "w7", title: "Late Night Demos", tag: "producer",
        description: "Two short sketches recorded at home. Demo tracks for this sample site.",
        media: [
          {
            id: "m11", kind: "audio", alt: "Slow, gentle melody rising and falling",
            src: makeDemoTrack([262, 330, 392, 523, 392, 330, 262, 0]),
          },
          {
            id: "m12", kind: "audio", alt: "Bright, bouncy melody that climbs up the scale",
            src: makeDemoTrack([392, 440, 494, 523, 587, 659, 698, 784], 0.22),
          },
        ],
      },
    ],
  },
  {
    id: "priya-nair", name: "Priya Nair", color: "#e8481c",
    location: "Oceanside, CA", available: true,
    tags: ["game developer", "games", "digital art"],
    about: "Indie game developer focused on pixel art and character design.",
    contactEmail: "priya@example.com",
    works: [
      {
        id: "w4", title: "Forest Spirits", tag: "game development",
        description: "Character sheet for an indie game pitch.",
        media: [{ id: "m7", alt: "Three glowing forest creatures in a lineup", color: "#8ab17d" }],
      },
    ],
  },
  {
    id: "luis-ortega", name: "Luis Ortega", color: "#8a5a44",
    location: "Los Angeles, CA", available: false,
    tags: ["drummer", "musician", "music"],
    about: "Touring drummer and percussion teacher. Booked through spring, open to summer dates.",
    contactEmail: "luis@example.com",
    works: [
      {
        id: "w5", title: "Live at the Casbah", tag: "music",
        description: "Photos and clips from a sold-out hometown show.",
        media: [
          { id: "m8", alt: "Drummer on stage under red lights", color: "#9d0208" },
          { id: "m9", alt: "Crowd with raised hands in front of the stage", color: "#e9c46a" },
          {
            id: "m13", kind: "audio", alt: "Short rhythmic riff with a low, punchy melody",
            src: makeDemoTrack([110, 0, 110, 147, 0, 110, 165, 147], 0.18),
          },
        ],
      },
    ],
  },
  {
    id: "hana-sato", name: "Hana Sato", color: "#4f7f00",
    location: "Remote", available: true,
    tags: ["writing"],
    about: "Writer and editor for zines, art books, and exhibition catalogs.",
    contactEmail: "hana@example.com",
    works: [],
  },
  {
    id: "dev-okafor", name: "Dev Okafor", color: "#6d597a",
    location: "San Marcos, CA", available: true,
    tags: ["game development", "games", "art"],
    about: "Game artist making environments and UI for small studios.",
    contactEmail: "dev@example.com",
    works: [
      {
        id: "w6", title: "Desert Level Concepts", tag: "game development",
        description: "Environment concepts for a 2D platformer.",
        media: [{ id: "m10", alt: "Orange sand dunes with floating stone platforms", color: "#f28482" }],
      },
    ],
  },
];

let jobs = [
  {
    id: "j1", listingType: "hiring", title: "Graphics Programmer",
    postedBy: "priya-nair", postedByName: "Priya Nair", location: "Remote", pay: "Exposure",
    description: "Use a custom graphics engine to program sprites and animations for a video game.",
    tags: ["game development", "game developer"], contactEmail: "priya@example.com", postedOn: "2026-11-12",
  },
  {
    id: "j2", listingType: "for-hire", title: "Digital Artist",
    postedBy: "dev-okafor", postedByName: "Dev Okafor", location: "San Marcos, CA", pay: "$20/hour",
    description: "Digital artist for profile images and landscapes.",
    tags: ["digital art", "art"], contactEmail: "dev@example.com", postedOn: "2026-11-12",
  },
  {
    id: "j3", listingType: "for-hire", title: "Muralist accepting public art commissions",
    postedBy: "maya-rivera", postedByName: "Maya Rivera", location: "San Diego, CA", pay: "Project rates",
    description: "Available for site-specific murals, community art projects, and large-scale painted installations.",
    tags: ["art", "traditional art"], contactEmail: "maya@example.com", postedOn: "2026-11-11",
  },
  {
    id: "j4", listingType: "hiring", title: "Live Sound Engineer",
    postedBy: "northside-venue", postedByName: "Northside Venue", location: "Los Angeles, CA", pay: "$28/hour",
    description: "Run sound for weekend shows at a 300-person venue.",
    tags: ["sound engineer", "music"], contactEmail: "hiring@northside.example", postedOn: "2026-11-09",
  },
  {
    id: "j5", listingType: "hiring", title: "Session Drummer",
    postedBy: "jonah-park", postedByName: "Jonah Park", location: "New York, NY", pay: "$150/session",
    description: "Looking for a drummer for three recording sessions in January.",
    tags: ["drummer", "music"], contactEmail: "jonah@example.com", postedOn: "2026-11-05",
  },
  {
    id: "j6", listingType: "for-hire", title: "Exhibition copy and catalog editing",
    postedBy: "hana-sato", postedByName: "Hana Sato", location: "Remote", pay: "$40/hour",
    description: "Editing for artist statements, wall text, and exhibition catalogs.",
    tags: ["writing"], contactEmail: "hana@example.com", postedOn: "2026-11-02",
  },
];

// Organizations (account type "organization"). Each has a public page at #/organizations/:id
const organizations = [
  {
    id: "northside-venue", name: "Northside Venue", color: "#0a86c4", location: "Los Angeles, CA",
    about: "300-person music venue booking local and touring acts.", contactEmail: "hiring@northside.example",
  },
];

// ===================== Accounts (server) =====================
/* Logging in, creating accounts, logging out and saving your profile go through the server:
     POST /api/createaccount  { type, name, email, password }      -> 201 { ok }
     POST /api/login          { type, id, password }               -> { ok, id }
     POST /api/logout                                              -> { ok }
     POST /api/updateprofile  form data: name, description, location, tag0 ... tag4 -> 201 { ok }
   "type" is "creators" or "orgs". The server hashes passwords; the browser never stores them.

   Your username (id) is your public name in lowercase letters and numbers only, the same
   rule the server uses: "John Test" -> "johntest".

   The sample creators and organizations below can be browsed but not logged into,
   because they only exist in this file, not on the server. */

let currentUserId = null;      // username of whoever is logged in (null = logged out)
let currentAccountInfo = null; // { type: "creator" | "organization", profileId, email }

const currentAccount = () => currentAccountInfo;
const serverTypeFor = (type) => (type === "creator" ? "creators" : "orgs");

// The creator or organization record for a profile id
function findProfile(id) {
  return creators.find((c) => c.id === id) || organizations.find((o) => o.id === id) || null;
}

// Address of anyone's public profile (creator or organization)
function profileHref(id) {
  if (creators.some((c) => c.id === id)) return `#/creators/${encodeURIComponent(id)}`;
  if (organizations.some((o) => o.id === id)) return `#/organizations/${encodeURIComponent(id)}`;
  return null;
}

// Same rule as the server's createaccount: keep ASCII letters and digits, lowercase
function accountIdFromName(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Sends JSON to the server. Returns { ok, status, data }.
// Throws a friendly error if the server can't be reached at all.
async function postJson(path, body = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the server. Is 370Server running?");
  }
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

// The server allows one login at a time. If it still thinks someone is logged in
// (for example after this page was refreshed), log that session out and try once more.
async function postWithFreshSession(path, body) {
  let result = await postJson(path, body);
  if (!result.ok && /logged in already|already logged in/i.test(result.data.error || "")) {
    await postJson("/api/logout");
    result = await postJson(path, body);
  }
  return result;
}

// ===================== Portfolio files on the server =====================
// The server keeps up to 6 files per profile (images and MP3s) and nothing else about them.
// Titles, tags, descriptions and alt text stay in this browser only, so:
//   - files this browser already knows keep their title and description
//   - files it doesn't know (after a refresh, or on another computer) each become a
//     work called "Image 1", "Track 1"... with a note that no description was saved
function mergeServerMedia(profile) {
  if (!Array.isArray(profile.works) || !Array.isArray(profile.serverMedia)) return;
  const onServer = new Map(profile.serverMedia.map((m) => [m.file, m]));

  // Update or drop files this browser knows about
  profile.works = profile.works.filter((work) => {
    const hadServerFiles = work.media.some((m) => m.file);
    work.media = work.media.filter((m) => !m.file || onServer.has(m.file));
    work.media.forEach((m) => {
      if (m.file) Object.assign(m, { slot: onServer.get(m.file).slot, src: onServer.get(m.file).src });
    });
    return !(hadServerFiles && work.media.length === 0); // all its files are gone
  });

  // Files no work holds yet: one work each
  const known = new Set(profile.works.flatMap((w) => w.media.map((m) => m.file).filter(Boolean)));
  let images = 0;
  let tracks = 0;
  profile.serverMedia.forEach((m) => {
    if (known.has(m.file)) return;
    const audio = m.kind === "audio";
    const title = audio ? `Track ${++tracks}` : `Image ${++images}`;
    profile.works.push({
      id: `srv-${m.file}`,
      title,
      tag: "",
      description: "",
      media: [{
        id: newMediaId(), kind: m.kind, src: m.src, slot: m.slot, file: m.file,
        alt: `${title} from ${profile.name || "this creator"}'s portfolio. No description was saved.`,
      }],
    });
  });
}

// Uploads new files and/or removes files (by slot) in one request.
// The server's updateprofile route rewrites the whole profile, so the current name,
// description, location and tags are sent along unchanged.
// Returns { problem } on failure, or { added } = the new files' { slot, file, src } in upload order.
async function saveMediaToServer(profile, { upload = [], removeSlots = [] }) {
  const tags = [...(profile.tags || []).slice(0, MAX_PROFILE_TAGS)];
  while (tags.length < MAX_PROFILE_TAGS) tags.push("");

  const body = new FormData();
  body.append("name", oneLine(profile.name));
  body.append("description", oneLine(profile.about));
  body.append("location", oneLine(profile.location));
  tags.forEach((t, i) => body.append(`tag${i}`, oneLine(t)));
  removeSlots.forEach((slot) => body.append(`deleteMedia${slot}`, "1"));
  upload.forEach((file) => body.append("media", file, file.name));

  const before = new Set((profile.serverMedia || []).map((m) => m.file));
  const { ok, status, data } = await postForm("/api/updateprofile", body);
  if (!ok) {
    if (/not logged in/i.test(data.error || "")) return { problem: "not-logged-in" };
    return { problem: data.error || `The server couldn't save your files (error ${status}).` };
  }

  // Ask the server what it now has. It puts uploads in the lowest free slots, in order,
  // so the new files sorted by slot line up with the files we sent.
  const fresh = await fetchPublicProfile("creators", profile.id);
  profile.serverMedia = fresh.serverMedia;
  const added = fresh.serverMedia.filter((m) => !before.has(m.file)).sort((a, b) => a.slot - b.slot);
  return { added };
}

// Puts a profile from the server into the creators or organizations list
function storeProfile(type, id, fromServer) {
  const list = type === "creator" ? creators : organizations;
  let profile = list.find((p) => p.id === id);
  if (!profile) {
    profile = { id, color: AVATAR_COLORS[list.length % AVATAR_COLORS.length], location: "", photo: null };
    if (type === "creator") Object.assign(profile, { available: true, works: [] });
    list.push(profile);
  }
  Object.assign(profile, fromServer);
  mergeServerMedia(profile);
  profileLoads[`${type === "creator" ? "creators" : "organizations"}/${id}`] = "done";
  return profile;
}

// After logging in or creating an account: remember who it is and load their profile
async function startSession(type, id) {
  const fromServer = await fetchPublicProfile(serverTypeFor(type), id);
  const profile = storeProfile(type, id, fromServer);
  await loadJobsFromServer(profile.jobIds); // your listings, for Manage jobs
  currentUserId = id;
  currentAccountInfo = { type, profileId: id, email: profile.contactEmail };
  rememberLogin(type, id);
}

// Returns "" on success, or a message to show
async function logIn(type, id, password) {
  const { ok, status, data } = await postWithFreshSession("/api/login", { type: serverTypeFor(type), id, password });
  if (!ok) {
    if (status === 401) return "That username and password don't match an account.";
    return data.error || `The server couldn't log you in (error ${status}).`;
  }
  try {
    await startSession(type, data.id || id);
  } catch {
    return "You're logged in, but your profile couldn't be loaded from the server.";
  }
  return "";
}

// Returns "" on success, or { field: message } problems
async function createAccount({ type, name, email, password }) {
  const id = accountIdFromName(name);
  // The server would overwrite an account with the same username, so check first
  try {
    await fetchPublicProfile(serverTypeFor(type), id);
    return { name: `The username “${id}” is already taken. Add something to your name to make it different.` };
  } catch {
    // not found = the name is free
  }
  const { ok, status, data } = await postWithFreshSession("/api/createaccount", {
    type: serverTypeFor(type), name: name.trim(), email: email.trim(), password,
  });
  if (!ok) return { form: data.error || `The server couldn't create the account (error ${status}).` };
  try {
    await startSession(type, id);
  } catch {
    return { form: "Your account was created, but your profile couldn't be loaded. Try logging in." };
  }
  return "";
}

async function logOut() {
  try {
    await postJson("/api/logout");
  } catch {
    // Server unreachable: still log out here
  }
  currentUserId = null;
  currentAccountInfo = null;
  rememberLogin(null);
  ui.editingJobId = null;
  ui.jobDraft = null;
  ui.jobErrors = {};
  ui.confirmDeleteJobId = null;
  ui.editingWorkId = null;
  ui.workDraft = null;
  ui.workErrors = {};
  ui.notice = "";
}

// Sends form data (FormData) to the server. Returns { ok, status, data }.
// Don't set a Content-Type header here: the browser adds the right one by itself.
async function postForm(path, formData) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { method: "POST", body: formData });
  } catch {
    throw new Error("Can't reach the server. Is 370Server running?");
  }
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

// The server saves each profile field on its own line of a text file, so a line break
// inside a field would break the file. Turn line breaks into spaces before sending.
const oneLine = (text) => String(text || "").replace(/\s*[\r\n]+\s*/g, " ").trim();

// Saves name, description, location and tags. Returns "" on success, or a message.
async function saveProfileToServer({ name, about, location, tags }) {
  const padded = [...tags.slice(0, MAX_PROFILE_TAGS)];
  while (padded.length < MAX_PROFILE_TAGS) padded.push(""); // the server expects exactly 5

  const body = new FormData();
  body.append("name", oneLine(name));
  body.append("description", oneLine(about));
  body.append("location", oneLine(location)); // left out = the server would erase it
  padded.forEach((t, i) => body.append(`tag${i}`, oneLine(t)));

  const { ok, status, data } = await postForm("/api/updateprofile", body);
  if (ok) return "";
  if (/not logged in/i.test(data.error || "")) return "not-logged-in";
  return data.error || `The server couldn't save your profile (error ${status}).`;
}

// Keeps you logged in when the page is refreshed (this browser tab only)
function rememberLogin(type, id) {
  try {
    if (type) sessionStorage.setItem("atelierLogin", JSON.stringify({ type, id }));
    else sessionStorage.removeItem("atelierLogin");
  } catch {
    // storage blocked: you'll just need to log in again after a refresh
  }
}

async function restoreLogin() {
  let saved = null;
  try {
    saved = JSON.parse(sessionStorage.getItem("atelierLogin") || "null");
  } catch {
    return;
  }
  if (!saved) return;
  try {
    await startSession(saved.type, saved.id);
  } catch {
    rememberLogin(null);
  }
  render();
}


// #############################################################
// ###################   HELPERS    ############################
// #############################################################

/* helpers.js — page state (ui) and helper functions every page uses:
el() for building HTML safely, breadcrumbs, filter buttons, image/audio checks,
and form fields. Loaded second. */

// ===================== Page state =====================
// Anything that changes what's on screen lives here. Change it, then call render().

const ui = {
  // Creator search
  creatorQuery: "",
  creatorTag: "All",
  tagFilterText: "",
  // Creator profile
  openWorkId: null,
  editingWorkId: null,
  confirmDeleteWorkId: null,
  // Jobs
  jobQuery: "",
  jobTag: "All",
  jobLocation: "All",
  locationFilterText: "",
  // Login / account
  authTab: "login",     // "login" or "create"
  authErrors: {},
  authDraft: {},
  notice: "",           // one-time success message shown on the next page drawn
  profileErrors: {},
  profileDraft: null,   // unsaved Edit Profile values after a failed save
  workDraft: null,
  workErrors: {},
  passwordErrors: {},
  editingJobId: null,   // null = posting a new job
  jobDraft: null,       // form values kept between renders
  jobErrors: {},
  confirmDeleteJobId: null,
};

const EMPTY_JOB = {
  listingType: "hiring", title: "", location: "", pay: "", description: "", tags: [],
};

// ===================== Small helpers =====================

/* el("p", { className: "muted" }, "Hello") builds <p class="muted">Hello</p>.
 Text is always added with textContent, so user input can never inject HTML. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on")) node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === "className") node.className = value;
    else if (key === "style") Object.assign(node.style, value);
    else if (key in node && typeof value !== "string") node[key] = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

const plural = (n, word) => `${n} ${n === 1 ? word : word + "s"}`;
const initials = (name) => name.split(" ").map((part) => part[0]).join("");

// "2026-11-12" -> "11/12/2026"
function formatDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return ""; // no date (e.g. jobs from the server)
  const [y, m, d] = iso.split("-");
  return `${m}/${d}/${y}`;
}

function breadcrumb(...crumbs) {
  const items = [el("a", { href: "#home" }, "home")];  // app.js's home page
  crumbs.forEach((c) => {
    items.push(" › ");
    items.push(c.href ? el("a", { href: c.href }, c.label) : el("span", { "aria-current": "page" }, c.label));
  });
  return el("nav", { className: "breadcrumb", "aria-label": "Breadcrumb" }, items);
}

function resultsBar(title, count, extra) {
  return el("div", { className: "results-bar" },
    el("h1", { tabindex: "-1" }, title),
    el("p", { className: "results-count", "aria-live": "polite" }, count),
    extra
  );
}

// A sidebar filter button. aria-pressed tells screen readers which one is selected.
function filterButton(label, selected, onClick, count) {
  return el("li", {},
    el("button", { type: "button", className: "filter-btn", "aria-pressed": String(selected), onClick },
      el("span", {}, label),
      count !== undefined && el("span", { className: "count-badge", "aria-label": `${count} results` }, count)
    )
  );
}

/* Profile photo if the creator uploaded one, otherwise a colored square with initials.
alt="" because the person's name is always written right next to it. */
function avatarBox(creator, className) {
  if (creator.photo) {
    return el("div", { className },
      el("img", { src: creator.photo, alt: "", className: "avatar-img" })
    );
  }
  return el("div", { className, style: { background: creator.color }, "aria-hidden": "true" }, initials(creator.name));
}

/* ----- Image and audio uploads -----
Portfolio files are sent to the server when a work is saved (see saveMediaToServer).
The profile photo still stays only in this browser tab (the server has nowhere to keep it).
URL.createObjectURL gives the <img> a temporary address for the chosen file.
Works out whether a file is an image or audio (by type, or by extension when the browser
doesn't report a type), and checks its size. Returns { kind, error }. */
function checkMediaFile(file, allowAudio = true) {
  const ext = file.name.split(".").pop().toLowerCase();
  const isImage = IMAGE_TYPES.includes(file.type) || (!file.type && IMAGE_EXTENSIONS.includes(ext));
  const isAudioFile = allowAudio &&
    (AUDIO_TYPES.includes(file.type) || ((!file.type || file.type.startsWith("audio/")) && AUDIO_EXTENSIONS.includes(ext)));

  if (isImage) {
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) return { error: `“${file.name}” is larger than ${MAX_IMAGE_MB} MB.` };
    return { kind: "image" };
  }
  if (isAudioFile) {
    if (file.size > MAX_AUDIO_MB * 1024 * 1024) return { error: `“${file.name}” is larger than ${MAX_AUDIO_MB} MB.` };
    return { kind: "audio" };
  }
  return {
    error: allowAudio
      ? `“${file.name}” isn't a JPG or PNG image or an MP3 audio file.`
      : `“${file.name}” isn't a JPG or PNG image.`,
  };
}

const isAudio = (m) => m.kind === "audio";
const imagesOf = (work) => work.media.filter((m) => !isAudio(m));
const tracksOf = (work) => work.media.filter(isAudio);

// "3 images · 2 tracks"
function mediaSummary(media) {
  const images = media.filter((m) => !isAudio(m)).length;
  const tracks = media.filter(isAudio).length;
  return [images && plural(images, "image"), tracks && plural(tracks, "track")].filter(Boolean).join(" · ") || "no files";
}

// A work's cover is its first image; audio-only works get a music tile
function coverFor(work) {
  return imagesOf(work)[0] || { kind: "audio", alt: `${work.title}: ${mediaSummary(work.media)}` };
}

const newMediaId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function mediaThumb(media, className) {
  if (media && isAudio(media)) {
    return el("div", { className: `media audio-tile ${className}`, role: "img", "aria-label": `Audio: ${media.alt}` },
      el("span", { className: "audio-note", "aria-hidden": "true" }, "♪"),
      el("span", { className: "audio-bars", "aria-hidden": "true" }, el("i"), el("i"), el("i"), el("i"), el("i"))
    );
  }
  // Real uploads will have a src URL; sample data uses a color block.
  if (media.src) return el("img", { className: `media ${className}`, src: media.src, alt: media.alt });
  return el("div", {
    className: `media ${className}`,
    style: { background: media.color },
    role: "img",
    "aria-label": media.alt,
  });
}

// ===================== Form helpers =====================

const isEmail = (value) => /^\S+@\S+\.\S+$/.test(value.trim());

// Labeled input / textarea with hint + error message, linked for screen readers.
function formField({ label, id, name, value = "", type = "text", error, hint, multiline, placeholder, autocomplete, rows = "4", list }) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const props = {
    id, name, placeholder, autocomplete, list,
    "aria-invalid": error ? "true" : "false",
    "aria-describedby": describedBy,
  };
  return el("div", { className: "field" },
    el("label", { for: id, className: "caps-label" }, label),
    multiline ? el("textarea", { ...props, rows }, value) : el("input", { ...props, type, value }),
    hint && el("p", { id: `${id}-hint`, className: "hint" }, hint),
    error && el("p", { id: `${id}-error`, className: "error" }, error)
  );
}

// Eye icon for the show/hide password button
function eyeIcon() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "22");
  svg.setAttribute("height", "22");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const outline = document.createElementNS(ns, "path");
  outline.setAttribute("d", "M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12z");
  const pupil = document.createElementNS(ns, "circle");
  pupil.setAttribute("cx", "12");
  pupil.setAttribute("cy", "12");
  pupil.setAttribute("r", "3.2");
  for (const shape of [outline, pupil]) {
    shape.setAttribute("fill", "none");
    shape.setAttribute("stroke", "currentColor");
    shape.setAttribute("stroke-width", "1.8");
    svg.append(shape);
  }
  return svg;
}

// Password input with a show/hide button inside it
function passwordField({ label, id, name, error, hint, autocomplete }) {
  const wrapper = formField({ label, id, name, type: "password", error, hint, autocomplete });
  const input = wrapper.querySelector("input");
  const toggle = el("button", {
    type: "button",
    className: "pw-toggle",
    "aria-label": `Show ${label.toLowerCase()}`,
    "aria-pressed": "false",
    onClick: () => {
      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      toggle.setAttribute("aria-pressed", String(!showing));
      toggle.setAttribute("aria-label", `${showing ? "Show" : "Hide"} ${label.toLowerCase()}`);
    },
  }, eyeIcon());
  const box = el("div", { className: "pw-box" });
  input.replaceWith(box);
  box.append(input, toggle);
  return wrapper;
}

// Shows the errors, then moves focus to the first field that has one
function focusFirstError(errors, idFor) {
  const first = Object.keys(errors)[0];
  if (!first) return;
  const target = document.getElementById(idFor(first)) || document.querySelector(`[name="${first}"]`);
  if (target) target.focus();
}

function noticeBanner() {
  if (!ui.notice) return null;
  const banner = el("p", { className: "notice", role: "status" }, ui.notice);
  ui.notice = ""; // show it once
  return banner;
}


// ===================== Tags =====================

// Cleans up a typed tag. Returns { tag } or { error }.
function normalizeTag(raw) {
  const tag = String(raw).replace(/^#+/, "").replace(/\s+/g, " ").trim().toLowerCase();
  if (!tag) return { error: "" };
  if (tag.length > MAX_TAG_LENGTH) return { error: `Tags can be up to ${MAX_TAG_LENGTH} characters.` };
  if (!/^[\p{L}\p{N}][\p{L}\p{N} &'+./-]*$/u.test(tag)) {
    return { error: `“${tag}” can only use letters, numbers, spaces and & ' + . / -` };
  }
  return { tag };
}

// Every distinct tag currently used, A–Z.
//   which: "creators" (profile tags), "jobs" (job tags), or "all" (also portfolio work tags)
function tagsInUse(which = "all") {
  const found = new Set();
  if (which !== "jobs") creators.forEach((c) => c.tags.forEach((t) => found.add(t)));
  if (which !== "creators") jobs.forEach((j) => j.tags.forEach((t) => found.add(t)));
  if (which === "all") creators.forEach((c) => c.works.forEach((w) => w.tag && found.add(w.tag)));
  return [...found].sort((a, b) => a.localeCompare(b));
}

// One shared <datalist> of existing tags, so typing offers matching suggestions
function tagSuggestions() {
  let list = document.getElementById("tag-suggestions");
  if (!list) {
    list = el("datalist", { id: "tag-suggestions" });
    document.body.append(list);
  }
  list.replaceChildren(...tagsInUse("all").map((t) => el("option", { value: t })));
  return "tag-suggestions";
}

// Tag entry box: type a tag, press Enter (or a comma) or "Add". Each tag shows as a chip
// with a remove button. Chosen tags are sent with the form as hidden inputs named "tags".
// It updates itself in place, so other unsaved fields in the form aren't lost.
// Forms should call addPendingTags(form) before reading FormData, so a tag that was
// typed but not added yet still gets saved.
function tagInput({ id, label, tags = [], max, error, hint }) {
  let chosen = [...tags];
  const chips = el("ul", { className: "tag-chips", "aria-label": `${label}: chosen tags` });
  const status = el("p", { className: "hint", role: "status" });
  const errorText = el("p", { id: `${id}-error`, className: "error" }, error || "");
  const input = el("input", {
    id,
    type: "text",
    list: tagSuggestions(),
    autocomplete: "off",
    placeholder: "Type a tag, then press Enter",
    "aria-describedby": `${id}-hint ${id}-error`,
    "aria-invalid": error ? "true" : "false",
    onKeydown: (e) => {
      if (e.key === "Enter" || e.key === ",") {
        e.preventDefault(); // Enter adds the tag instead of submitting the form
        addFrom(input.value);
      }
    },
  });

  function draw() {
    chips.replaceChildren(
      ...chosen.map((t) =>
        el("li", { className: "tag-chip" },
          el("span", {}, t),
          el("input", { type: "hidden", name: "tags", value: t }),
          el("button", {
            type: "button",
            className: "tag-remove",
            "aria-label": `Remove tag ${t}`,
            onClick: () => {
              chosen = chosen.filter((x) => x !== t);
              draw();
              status.textContent = `Removed ${t}.`;
              input.focus();
            },
          }, "×")
        )
      )
    );
    chips.hidden = chosen.length === 0;
    const full = chosen.length >= max;
    input.disabled = full;
    addButton.disabled = full;
    input.placeholder = full ? `Maximum of ${max} tags` : "Type a tag, then press Enter";
  }

  // Adds one or more comma-separated tags; returns false if something was rejected
  function addFrom(raw, quiet = false) {
    const parts = String(raw).split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) return true;
    const added = [];
    const problems = [];
    for (const part of parts) {
      const { tag, error: problem } = normalizeTag(part);
      if (problem) { problems.push(problem); continue; }
      if (chosen.includes(tag)) { problems.push(`“${tag}” is already added.`); continue; }
      if (chosen.length >= max) { problems.push(`You can add up to ${max} tags.`); break; }
      chosen.push(tag);
      added.push(tag);
    }
    input.value = "";
    draw();
    errorText.textContent = problems.join(" ");
    input.setAttribute("aria-invalid", problems.length ? "true" : "false");
    if (added.length && !quiet) status.textContent = `Added ${added.join(", ")}. ${chosen.length} of ${max} tags.`;
    if (!input.disabled && !quiet) input.focus();
    return problems.length === 0;
  }

  const addButton = el("button", {
    type: "button",
    className: "btn btn-outline tag-add",
    onClick: () => addFrom(input.value),
  }, "Add");

  const wrapper = el("div", { className: "field tag-input" },
    el("label", { for: id, className: "caps-label" }, `${label} (up to ${max})`),
    chips,
    el("div", { className: "tag-entry" }, input, addButton),
    el("p", { id: `${id}-hint`, className: "hint" },
      hint || "Make up your own, or pick one people already use as you type. Press Enter or comma to add."
    ),
    status,
    errorText
  );
  wrapper.addPending = () => addFrom(input.value, true);
  draw();
  return wrapper;
}

function addPendingTags(form) {
  form.querySelectorAll(".tag-input").forEach((box) => box.addPending());
}


// #############################################################
// ######################   CREATORS   #########################
// #############################################################

// creators.js — Creators pages.
//   #/creators          creator search (sidebar tag filter + results)
//   #/creators/:id      creator profile (about, tags, portfolio, image viewer)

// ===================== Creator search page =====================

function searchCreators() {
  const query = ui.creatorQuery.toLowerCase();
  return creators.filter((c) => {
    const matchesTag = ui.creatorTag === "All" || c.tags.includes(ui.creatorTag);
    const text = [c.name, c.location, c.about, ...c.tags].join(" ").toLowerCase();
    return matchesTag && (query === "" || text.includes(query));
  });
}

function renderCreatorSearchPage() {
  const found = searchCreators();

  // Sidebar: "find a tag" box narrows the tag list without redrawing the whole page
  const allTags = tagsInUse("creators");
  const tagList = el("ul", { className: "filter-list scroll-tall" });
  function updateTagList() {
    const text = ui.tagFilterText.trim().toLowerCase();
    const matches = allTags.filter((t) => t.includes(text));
    tagList.replaceChildren(
      filterButton("all tags", ui.creatorTag === "All", () => {
        ui.creatorTag = "All";
        render();
      }),
      ...matches.map((t) =>
        filterButton(t, ui.creatorTag === t, () => {
          ui.creatorTag = t;
          render();
        }, creators.filter((c) => c.tags.includes(t)).length)
      ),
      ...(matches.length === 0 ? [el("li", { className: "empty-filter" }, "No tags match.")] : [])
    );
  }
  updateTagList();

  const sidebar = el("aside", { className: "sidebar", "aria-labelledby": "filter-title" },
    el("h2", { id: "filter-title", className: "sidebar-title" }, "filter by tag"),
    el("div", { className: "sidebar-section" },
      el("label", { className: "sidebar-label", for: "find-tag" }, "Find a tag"),
      el("input", {
        id: "find-tag",
        className: "sidebar-input",
        type: "search",
        placeholder: "try “music” or “art”",
        value: ui.tagFilterText,
        onInput: (e) => {
          ui.tagFilterText = e.target.value;
          updateTagList();
        },
      })
    ),
    tagList
  );

  const searchNote = (ui.creatorQuery || ui.creatorTag !== "All") && el("p", { className: "no-results" },
    "Showing creators",
    ui.creatorQuery && ` matching “${ui.creatorQuery}”`,
    ui.creatorTag !== "All" && ` in ${ui.creatorTag}`,
    ". ",
    el("button", {
      type: "button",
      className: "btn btn-small btn-outline",
      onClick: () => {
        ui.creatorQuery = "";
        ui.creatorTag = "All";
        render();
      },
    }, "clear search")
  );

  const results = el("section", { className: "results", "aria-labelledby": "results-title" },
    resultsBar("creators", plural(found.length, "result")),
    searchNote,
    found.length === 0
      ? el("p", { className: "no-results" }, "No creators match your search.")
      : el("ul", { className: "creator-grid" }, found.map(renderCreatorCard))
  );
  results.querySelector("h1").id = "results-title";

  return el("div", {},
    breadcrumb({ label: "creators" }),
    el("div", { className: "layout" }, sidebar, results)
  );
}

function renderCreatorCard(creator) {
  return el("li", {},
    el("a", { className: "creator-card", href: `#/creators/${encodeURIComponent(creator.id)}` },
      el("div", { className: "creator-card-inner" },
        avatarBox(creator, "creator-photo"),
        el("div", { className: "creator-card-text" },
          el("h2", { className: "creator-card-name" }, creator.name),
          el("p", { className: "creator-roles" }, creator.tags.join(" · ")),
          el("p", { className: "creator-location" }, creator.location),
          creator.available && el("span", { className: "badge badge-green" }, "Available")
        )
      )
    )
  );
}

// ===================== Loading profiles from the server =====================
// Uses the server route GET /api/getprofilepublic/:type/:id   (type is "creators" or "orgs")
// which returns { id, name, email, description, tags: [...] }  (older version: tag1..tag5)

// Asks the server for one public profile and turns it into the shape this site uses.
async function fetchPublicProfile(type, id) {
  const url = `${API_BASE}/api/getprofilepublic/${encodeURIComponent(type)}/${encodeURIComponent(id)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Server answered ${res.status}`);
  const data = await res.json();

  // The server reads tags from fixed lines of the profile file, so when someone has fewer
  // than 5 tags it also sends the "/endtags" marker and whatever comes after it (like media
  // file names). Keep tags in order and stop at the first marker.
  // Tags are user-entered, so there can be any number. If the server sends them as an
  // array ("tags": [...]) use that; otherwise fall back to the older tag1..tag5 fields.
  const sent = Array.isArray(data.tags) ? data.tags : [data.tag1, data.tag2, data.tag3, data.tag4, data.tag5];
  const tags = [];
  for (const t of sent) {
    if (typeof t !== "string" || t.startsWith("/") || t.endsWith("/")) break;
    if (/^default_tag\d+$/.test(t.trim())) continue; // placeholders the server gives new accounts
    if (t.trim()) tags.push(t.trim());
  }
  const description = data.description === "add description..." ? "" : data.description; // new-account placeholder

  const profile = {
    // id comes from the address we asked for, not data.id, so a typo in the file can't mix up profiles
    name: data.name,
    contactEmail: data.email,
    about: description,
    tags,
  };
  // Only use the server's location if it sent one ("no location" is the new-account placeholder)
  if (typeof data.location === "string") {
    profile.location = data.location === "no location" ? "" : data.location;
  }
  // Ids of this person's job listings (the server keeps up to 3: job1..job3, "" = empty slot)
  profile.jobIds = [data.job1, data.job2, data.job3].filter((j) => typeof j === "string" && j.trim());
  // Uploaded files: [{ slot, file, url }]. The server keeps only the files, no titles or descriptions.
  profile.serverMedia = (Array.isArray(data.media) ? data.media : []).map((m) => ({
    slot: m.slot,
    file: m.file,
    src: `${API_BASE}${m.url}`,
    kind: /\.(mp3|mp4)$/i.test(m.file) ? "audio" : "image",
  }));
  return profile;
}

// Remembers which profiles have been asked for: "loading", "done" or "failed"
const profileLoads = {};

// Starts loading a profile once. When the answer arrives, the server's details are saved
// into the creators or organizations list and the page is drawn again.
//   kind: "creators" or "organizations" (the site's page names)
function loadProfileFromServer(kind, id) {
  const key = `${kind}/${id}`;
  if (profileLoads[key]) return; // already asked
  profileLoads[key] = "loading";

  const list = kind === "creators" ? creators : organizations;
  const serverType = kind === "creators" ? "creators" : "orgs";

  fetchPublicProfile(serverType, id)
    .then((fromServer) => {
      let profile = list.find((p) => p.id === id);
      if (!profile) {
        // New to this browser: start with the extras the server doesn't send yet
        profile = { id, color: AVATAR_COLORS[list.length % AVATAR_COLORS.length], location: "" };
        if (kind === "creators") Object.assign(profile, { available: false, works: [] });
        list.push(profile);
      }
      if (kind !== "creators") delete fromServer.tags; // organization pages don't show tags
      Object.assign(profile, fromServer);
      mergeServerMedia(profile);
      profileLoads[key] = "done";
      // Their listings show on their profile page, so fetch those too
      loadJobsFromServer(profile.jobIds).then((added) => {
        const r = getRoute();
        if (added && r.section === kind && r.id === id) render();
      });
    })
    .catch((err) => {
      console.warn(`Couldn't load ${kind} "${id}" from the server:`, err);
      profileLoads[key] = "failed";
    })
    .finally(() => {
      // Redraw only if they're still looking at this profile
      const route = getRoute();
      if (route.section === kind && route.id === id) render();
    });
}

// Shown while a profile the browser doesn't know yet is loading
function profileLoadingPage(kind) {
  return el("div", {},
    breadcrumb({ label: kind, href: `#/${kind}` }, { label: "loading" }),
    el("div", { className: "placeholder" }, el("p", { role: "status" }, "Loading profile…"))
  );
}

// ===================== Creator profile page =====================

function renderCreatorPage(creatorId) {
  loadProfileFromServer("creators", creatorId); // get the latest details (only asks once)
  const creator = creators.find((c) => c.id === creatorId);
  if (!creator && profileLoads[`creators/${creatorId}`] === "loading") return profileLoadingPage("creators");
  if (!creator) {
    return el("div", {},
      breadcrumb({ label: "creators", href: "#/creators" }, { label: "not found" }),
      el("div", { className: "placeholder" }, el("p", { role: "alert" }, "Creator not found."))
    );
  }

  const isOwner = creator.id === currentUserId;
  const openWork = creator.works.find((w) => w.id === ui.openWorkId);

  return el("div", {},
    breadcrumb({ label: "creators", href: "#/creators" }, { label: creator.name }),
    el("article", { className: "profile", "aria-labelledby": "profile-name" },
      el("div", { className: "profile-head" },
        avatarBox(creator, "profile-photo"),
        el("div", {},
          el("p", { className: "profile-kicker" }, "Creator profile"),
          el("div", { className: "profile-name-row" },
            el("h1", { id: "profile-name" }, creator.name),
            creator.available && el("span", { className: "badge badge-green" }, "Available for work")
          ),
          el("p", { className: "profile-location" }, creator.location),
          isOwner && el("p", {}, el("a", { href: "#/account/profile" }, "Edit your profile"))
        )
      ),

      el("section", { className: "profile-section" },
        el("h2", {}, "about"),
        el("p", {}, creator.about),
        // Contact field replaced messaging
        el("p", {},
          el("strong", {}, "Contact: "),
          el("a", { href: `mailto:${creator.contactEmail}` }, creator.contactEmail)
        )
      ),

      el("section", { className: "profile-section" },
        el("h2", {}, "skills and tags"),
        el("ul", { className: "chips" },
          creator.tags.map((t) => el("li", { className: "chip" }, t))
        )
      ),

      el("section", { className: "profile-section" },
        el("h2", {}, "portfolio"),
        isOwner && el("p", {}, el("a", { href: "#/account/portfolio" }, "Add or edit portfolio work")),
        creator.works.length === 0
          ? el("p", { className: "work-meta" }, "No portfolio media added yet.")
          : el("ul", { className: "portfolio-grid" }, creator.works.map((w) => renderWorkCard(w))),
        openWork && renderWorkDetail(openWork)
      ),

      profileListingsSection(creator.id)
    )
  );
}

function renderWorkCard(work) {
  return el("li", { className: "work-card" },
    el("button", {
      id: `work-open-${work.id}`,
      className: "work-open",
      "aria-label": `Open ${work.title} (${mediaSummary(work.media)})`,
      onClick: () => {
        ui.openWorkId = work.id;
        render();
        document.getElementById("work-detail-title").focus();
      },
    }, mediaThumb(coverFor(work), "work-cover")),
    el("div", { className: "work-body" },
      el("h3", {}, work.title),
      el("p", { className: "work-meta" }, `${work.tag} · ${mediaSummary(work.media)}`)
    )
  );
}

// All of a work's images, shown whole (not cropped) so artwork isn't cut off.
// Clicking an image opens it full size.
function renderWorkDetail(work) {
  return el("section", { className: "work-detail", "aria-labelledby": "work-detail-title" },
    el("div", { className: "work-detail-head" },
      el("h3", { id: "work-detail-title", tabindex: "-1" }, work.title),
      el("button", {
        className: "btn btn-small btn-outline",
        onClick: () => {
          const id = work.id;
          ui.openWorkId = null;
          render();
          document.getElementById(`work-open-${id}`).focus();
        },
      }, "Close")
    ),
    el("p", { className: "work-meta" }, work.tag),
    work.description && el("p", {}, work.description),
    tracksOf(work).length > 0 && el("ol", { className: "track-list", "aria-label": "Audio tracks" },
      tracksOf(work).map((m, i) =>
        el("li", { className: "track" },
          el("span", { className: "track-num", "aria-hidden": "true" }, i + 1),
          el("div", { className: "track-body" },
            el("p", { className: "track-desc", id: `track-${m.id}` }, m.alt),
            el("audio", { controls: true, preload: "metadata", src: m.src, "aria-describedby": `track-${m.id}` })
          )
        )
      )
    ),
    imagesOf(work).length > 0 && el("ul", { className: "media-grid" },
      imagesOf(work).map((m, i, images) =>
        el("li", {},
          el("button", {
            type: "button",
            className: "media-open",
            "aria-label": `View image ${i + 1} of ${images.length} full size: ${m.alt}`,
            onClick: () => openImageViewer(work, i),
          }, mediaThumb(m, "media-large"))
        )
      )
    )
  );
}

// Full-size image viewer with previous / next. Esc or Close shuts it.
function openImageViewer(work, startIndex) {
  const images = imagesOf(work);
  let index = startIndex;
  const frame = el("div", { className: "viewer-frame" });
  const caption = el("p", { className: "viewer-caption", "aria-live": "polite" });
  const prev = el("button", { type: "button", className: "btn btn-outline", onClick: () => show(index - 1) }, "‹ Previous");
  const next = el("button", { type: "button", className: "btn btn-outline", onClick: () => show(index + 1) }, "Next ›");

  function show(i) {
    index = (i + images.length) % images.length;
    const m = images[index];
    frame.replaceChildren(
      m.src
        ? el("img", { src: m.src, alt: m.alt, className: "viewer-img" })
        : el("div", { className: "viewer-img viewer-placeholder", style: { background: m.color }, role: "img", "aria-label": m.alt })
    );
    caption.textContent = `${index + 1} of ${images.length}: ${m.alt}`;
  }

  const dialog = el("dialog", { className: "viewer", "aria-label": `${work.title} images` },
    el("div", { className: "viewer-bar" },
      el("h2", { className: "viewer-title" }, work.title),
      el("button", { type: "button", className: "job-dialog-close", "aria-label": "Close", onClick: () => dialog.close() }, "×")
    ),
    frame,
    caption,
    images.length > 1 && el("div", { className: "viewer-nav" }, prev, next)
  );
  dialog.addEventListener("keydown", (e) => {
    if (images.length < 2) return;
    if (e.key === "ArrowLeft") show(index - 1);
    if (e.key === "ArrowRight") show(index + 1);
  });
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => dialog.remove());

  show(index);
  document.body.append(dialog);
  dialog.showModal();
}


// #############################################################
// ####################      JOBS       ########################
// #############################################################

// jobs.js — Jobs page.
//   #/jobs              job listings (location + tag filters)
//   #/jobs/:id          same page with one job opened in a pop-up

// ===================== Job listings on profiles =====================
// Used by both the creator page and the organization page.

// The poster's own job listings, shown on their public profile
function profileListingsSection(profileId) {
  const theirJobs = jobs
    .filter((j) => j.postedBy === profileId)
    .sort((a, b) => b.postedOn.localeCompare(a.postedOn));
  return el("section", { className: "profile-section" },
    el("h2", {}, "job listings"),
    theirJobs.length === 0
      ? el("p", { className: "work-meta" }, "No job listings right now.")
      : el("ul", { className: "my-listings" },
          theirJobs.map((job) => {
            const type = LISTING_TYPES[job.listingType];
            return el("li", { className: "my-listing" },
              el("div", {},
                el("a", { className: "my-listing-title", href: `#/jobs/${encodeURIComponent(job.id)}` }, job.title),
                el("p", { className: "my-listing-meta" },
                  [type.label, job.location, job.pay].filter(Boolean).join(" · "),
                  formatDate(job.postedOn) && " · Posted ",
                  formatDate(job.postedOn) && el("time", { datetime: job.postedOn }, formatDate(job.postedOn))
                )
              ),
              el("span", { className: `badge ${type.badge}` }, type.label)
            );
          })
        )
  );
}

// ===================== Organization profile page =====================
//   #/organizations/:id

function renderOrganizationPage(orgId) {
  loadProfileFromServer("organizations", orgId); // get the latest details (only asks once)
  const org = organizations.find((o) => o.id === orgId);
  if (!org && profileLoads[`organizations/${orgId}`] === "loading") return profileLoadingPage("organizations");
  if (!org) {
    return el("div", {},
      breadcrumb({ label: "organizations", href: "#organizations" }, { label: "not found" }),
      el("div", { className: "placeholder" }, el("p", { role: "alert" }, "Organization not found."))
    );
  }
  const isOwner = org.id === currentUserId;

  return el("div", {},
    breadcrumb({ label: "organizations", href: "#organizations" }, { label: org.name }),
    el("article", { className: "profile", "aria-labelledby": "profile-name" },
      el("div", { className: "profile-head" },
        avatarBox(org, "profile-photo"),
        el("div", {},
          el("p", { className: "profile-kicker" }, "Organization profile"),
          el("div", { className: "profile-name-row" }, el("h1", { id: "profile-name" }, org.name)),
          el("p", { className: "profile-location" }, org.location),
          isOwner && el("p", {}, el("a", { href: "#/account/profile" }, "Edit your profile"))
        )
      ),
      el("section", { className: "profile-section" },
        el("h2", {}, "about"),
        el("p", {}, org.about || "No description yet."),
        el("p", {},
          el("strong", {}, "Contact: "),
          el("a", { href: `mailto:${org.contactEmail}` }, org.contactEmail)
        )
      ),
      profileListingsSection(org.id)
    )
  );
}

// ===================== Jobs page =====================

function filterJobs() {
  const query = ui.jobQuery.toLowerCase();
  return jobs
    .filter((job) => {
      const text = [job.title, posterName(job), job.location, job.description, ...job.tags].join(" ").toLowerCase();
      return (ui.jobTag === "All" || job.tags.includes(ui.jobTag))
        && (ui.jobLocation === "All" || job.location === ui.jobLocation)
        && (query === "" || text.includes(query));
    })
    .sort((a, b) => b.postedOn.localeCompare(a.postedOn));
}

function renderJobsPage() {
  const found = filterJobs();
  const locations = [...new Set(jobs.map((j) => j.location))].sort();
  const usedTags = tagsInUse("jobs");

  // "Type a place" narrows the location list without redrawing the whole page
  const locationList = el("ul", { className: "filter-list scroll" });
  function updateLocationList() {
    const text = ui.locationFilterText.trim().toLowerCase();
    const matches = locations.filter((loc) => loc.toLowerCase().includes(text));
    locationList.replaceChildren(
      ...matches.map((loc) =>
        filterButton(loc, ui.jobLocation === loc, () => {
          ui.jobLocation = ui.jobLocation === loc ? "All" : loc; // click again to clear
          render();
        })
      ),
      ...(matches.length === 0 ? [el("li", { className: "empty-filter" }, "No places match.")] : [])
    );
  }
  updateLocationList();

  const sidebar = el("aside", { className: "sidebar", "aria-labelledby": "filter-title" },
    el("h2", { id: "filter-title", className: "sidebar-title" }, "filter jobs"),
    el("ul", { className: "filter-list" },
      filterButton("all jobs", ui.jobLocation === "All" && ui.jobTag === "All" && !ui.jobQuery, () => {
        ui.jobLocation = "All";
        ui.jobTag = "All";
        ui.jobQuery = "";
        render();
      })
    ),

    el("h3", { className: "sidebar-heading" },
      "Location", el("span", { className: "count-badge", "aria-label": `${locations.length} places` }, locations.length)
    ),
    el("div", { className: "sidebar-section" },
      el("label", { className: "sidebar-label", for: "type-place" }, "Type a place"),
      el("input", {
        id: "type-place",
        className: "sidebar-input",
        type: "search",
        value: ui.locationFilterText,
        onInput: (e) => {
          ui.locationFilterText = e.target.value;
          updateLocationList();
        },
      })
    ),
    locationList,

    el("h3", { className: "sidebar-heading" },
      "Listing tag", el("span", { className: "count-badge", "aria-label": `${usedTags.length} tags` }, usedTags.length)
    ),
    el("ul", { className: "filter-list" },
      usedTags.map((t) =>
        filterButton(t, ui.jobTag === t, () => {
          ui.jobTag = ui.jobTag === t ? "All" : t;
          render();
        }, jobs.filter((j) => j.tags.includes(t)).length)
      )
    )
  );

  // Posting and editing listings happens in My Account → Manage Jobs
  const postButton = el("a", { className: "btn btn-orange", href: "#/account/jobs" }, "post a listing");

  const results = el("section", { className: "results", "aria-labelledby": "results-title" },
    resultsBar("jobs", plural(found.length, "result"), postButton),
    found.length === 0
      ? el("p", { className: "no-results" }, "No jobs match these filters.")
      : el("ul", { className: "job-list" }, found.map(renderJobRow))
  );
  results.querySelector("h1").id = "results-title";

  return el("div", {},
    breadcrumb({ label: "jobs" }),
    el("div", { className: "layout" }, sidebar, results)
  );
}

function renderJobRow(job) {
  const type = LISTING_TYPES[job.listingType];
  const isOwner = job.postedBy === currentUserId;

  return el("li", {
    className: "job-row",
    // Clicking anywhere on the post opens it, except on its own links and buttons
    onClick: (e) => {
      if (e.target.closest("a, button, input, label, form")) return;
      location.hash = `#/jobs/${encodeURIComponent(job.id)}`;
    },
  },
    el("div", {},
      el("span", { className: `badge ${type.badge}` }, type.label),
      el("p", { className: "job-date" }, el("time", { datetime: job.postedOn }, formatDate(job.postedOn)))
    ),
    el("div", {},
      el("h2", { className: "job-title" },
        // A real button so keyboard and screen reader users can open the post too
        el("button", {
          type: "button",
          id: `job-open-${job.id}`,
          className: "job-open",
          onClick: () => { location.hash = `#/jobs/${encodeURIComponent(job.id)}`; },
        }, job.title)
      ),
      jobMeta(job),
      el("p", { className: "job-desc" }, job.description),
      el("ul", { className: "chips", "aria-label": "Tags" },
        el("li", { className: "chip" }, type.label.toLowerCase()),
        job.tags.map((t) => el("li", { className: "chip" }, t))
      ),
      el("div", { className: "button-row" },
        el("a", { className: "btn btn-small", href: contactLink(job) }, "Contact by email"),
        isOwner && el("a", { className: "btn btn-small btn-outline", href: "#/account/jobs" }, "Manage your listing")
      )
    )
  );
}

// Poster's current name and contact email, taken from their profile.
// Every job is posted from an account, so every poster has a profile.
function posterName(job) {
  const profile = findProfile(job.postedBy);
  return profile ? profile.name : job.postedByName;
}

function contactLink(job) {
  const profile = findProfile(job.postedBy);
  const email = profile ? profile.contactEmail : job.contactEmail;
  return `mailto:${email}?subject=${encodeURIComponent("Re: " + job.title)}`;
}

// "Name · Location · Pay", where the name links to the poster's profile
function jobMeta(job, className = "job-meta") {
  const href = profileHref(job.postedBy);
  const name = href
    ? el("a", { href, className: "poster-link" }, posterName(job))
    : posterName(job); // only if a profile was somehow removed
  const rest = [job.location, job.pay].filter(Boolean);
  return el("p", { className }, name, ...rest.map((part) => ` · ${part}`));
}

// Enlarged view of one job post, shown in a <dialog> pop-up.
// showModal() handles the dark backdrop, Esc to close, and keeping keyboard focus inside.
function openJobDialog(jobId) {
  const job = jobs.find((j) => j.id === jobId);
  if (!job) return;

  const type = LISTING_TYPES[job.listingType];

  const dialog = el("dialog", { id: "job-dialog", className: "job-dialog", "aria-labelledby": "job-dialog-title" },
    el("div", { className: "job-dialog-bar" },
      el("span", { className: `badge ${type.badge}` }, type.label),
      formatDate(job.postedOn) && el("span", { className: "job-dialog-date" },
        "Posted ", el("time", { datetime: job.postedOn }, formatDate(job.postedOn))
      ),
      el("button", {
        type: "button",
        className: "job-dialog-close",
        "aria-label": "Close",
        onClick: () => dialog.close(),
      }, "×")
    ),
    el("div", { className: "job-dialog-body" },
      el("h2", { id: "job-dialog-title" }, job.title),
      jobMeta(job, "job-dialog-meta"),
      el("p", { className: "job-dialog-desc" }, job.description),
      el("ul", { className: "chips", "aria-label": "Tags" },
        el("li", { className: "chip" }, type.label.toLowerCase()),
        job.tags.map((t) => el("li", { className: "chip" }, t))
      ),
      el("div", { className: "button-row" },
        el("a", { className: "btn", href: contactLink(job) }, "Contact by email"),
        el("button", { type: "button", className: "btn btn-outline", onClick: () => dialog.close() }, "Close")
      )
    )
  );

  // Closing (×, Close, Esc, or clicking the dark backdrop) goes back to #/jobs
  dialog.addEventListener("close", () => {
    if (getRoute().section === "jobs" && getRoute().id === job.id) location.hash = "#/jobs";
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close(); // the click landed on the backdrop, not the content
  });

  document.body.append(dialog);
  dialog.showModal();
}


// #############################################################
// #####################    ACCOUNT    #########################
// #############################################################

// account.js — My Account.
//   #/account             login / create account (or Edit Profile when logged in)
//   #/account/profile     edit profile + profile photo
//   #/account/portfolio   add/edit portfolio work (images + audio)   [creators only]
//   #/account/jobs        post, edit, remove job listings
//   #/account/settings    account info + change password

// ===================== My Account =====================
//   #/account             login / create account (or Edit Profile when logged in)
//   #/account/profile     edit profile
//   #/account/jobs        manage jobs (post, edit, remove listings)
//   #/account/settings    account info + change password

const ACCOUNT_TABS = [
  { id: "profile", label: "Edit Profile", color: "var(--blue)" },
  { id: "portfolio", label: "Portfolio", color: "#f4b400", creatorOnly: true },
  { id: "jobs", label: "Manage Jobs", color: "#7ab800" },
  { id: "settings", label: "Settings", color: "var(--purple)" },
];

function renderAccountPage(sub) {
  const account = currentAccount();
  if (!account) return renderAuthPage();
  if (!findProfile(account.profileId)) {
    return el("div", { className: "placeholder" }, el("p", { role: "status" }, "Loading your account…"));
  }

  const tabs = ACCOUNT_TABS.filter((t) => !t.creatorOnly || account.type === "creator");
  const tab = tabs.find((t) => t.id === sub) ? sub : "profile";
  const profile = findProfile(account.profileId);

  let content;
  if (tab === "profile") content = renderEditProfile(account, profile);
  else if (tab === "portfolio") content = renderManagePortfolio(profile);
  else if (tab === "jobs") content = renderManageJobs(profile);
  else content = renderSettings(account);

  return el("div", { className: "account" },
    el("div", { className: "account-head" },
      el("div", {},
        el("p", { className: "kicker" }, "My account"),
        el("h1", { className: "account-name" }, profile.name)
      ),
      el("div", { className: "account-actions" },
        el("a", { className: "account-link", href: profileHref(profile.id) }, "view public profile"),
        el("span", { className: "type-badge" }, account.type),
        el("button", {
          type: "button",
          className: "btn btn-outline",
          onClick: async (e) => {
            e.currentTarget.disabled = true;
            await logOut();
            ui.authTab = "login";
            ui.notice = "You've been logged out.";
            if (location.hash === "#/account") render();
            else location.hash = "#/account";
          },
        }, "Log out")
      )
    ),
    el("div", { className: "account-layout" },
      el("nav", { className: "account-nav", "aria-label": "Account sections" },
        el("ul", {},
          tabs.map((t) =>
            el("li", {},
              el("a", {
                href: `#/account/${t.id}`,
                style: { borderLeftColor: t.color },
                "aria-current": t.id === tab ? "page" : undefined,
              }, t.label)
            )
          )
        )
      ),
      el("section", { className: "account-panel", "aria-labelledby": "panel-title" }, content)
    )
  );
}

// ----- Login / create account -----

function renderAuthPage() {
  const isLogin = ui.authTab === "login";

  function selectTab(tab) {
    ui.authTab = tab;
    ui.authErrors = {};
    ui.authDraft = {};
    render();
    document.getElementById(`tab-${tab}`).focus();
  }

  // Tabs: click, or use Left/Right arrow keys
  const tabs = el("div", {
    className: "auth-tabs",
    role: "tablist",
    "aria-label": "Log in or create an account",
    onKeydown: (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") selectTab(isLogin ? "create" : "login");
    },
  },
    ["login", "create"].map((t) =>
      el("button", {
        type: "button",
        id: `tab-${t}`,
        role: "tab",
        "aria-selected": String(ui.authTab === t),
        "aria-controls": "auth-panel",
        tabindex: ui.authTab === t ? "0" : "-1",
        className: "auth-tab",
        onClick: () => selectTab(t),
      }, t === "login" ? "Existing user" : "Create account")
    )
  );

  return el("div", { className: "auth" },
    el("section", { className: "auth-intro", "aria-labelledby": "auth-intro-title" },
      el("p", { className: "kicker kicker-green" }, "Member access"),
      el("h1", { id: "auth-intro-title" }, "Your creative work has a home here."),
      el("p", {}, "Sign in to update your public profile and publish opportunities across Atelier Network."),
      el("div", { className: "auth-bars", "aria-hidden": "true" }, el("i"), el("i"), el("i"))
    ),
    el("section", { className: "auth-card" },
      tabs,
      el("div", { id: "auth-panel", role: "tabpanel", "aria-labelledby": `tab-${ui.authTab}` },
        noticeBanner(),
        isLogin ? renderLoginForm() : renderCreateForm()
      )
    )
  );
}

function afterSignIn() {
  ui.authErrors = {};
  ui.authDraft = {};
  // Stay on the account page they asked for (e.g. Manage Jobs), otherwise go to Edit Profile
  if (getRoute().id) render();
  else location.hash = "#/account/profile";
  document.getElementById("app").focus({ preventScroll: true });
}

// Disables a form's submit button while waiting for the server
function setBusy(form, busy, busyText) {
  const button = form.querySelector('button[type="submit"]');
  if (!button) return;
  if (busy) {
    button.dataset.label = button.textContent;
    button.textContent = busyText;
  } else if (button.dataset.label) {
    button.textContent = button.dataset.label;
  }
  button.disabled = busy;
}

function accountTypeChoice(idPrefix, chosen) {
  return el("fieldset", { className: "field" },
    el("legend", { className: "caps-label" }, "Account type"),
    el("div", { className: "option-row" },
      el("label", {}, el("input", { type: "radio", name: "type", value: "creator", checked: chosen !== "organization" }), "Creator"),
      el("label", {}, el("input", { type: "radio", name: "type", value: "organization", checked: chosen === "organization" }), "Organization")
    )
  );
}

function renderLoginForm() {
  const errors = ui.authErrors;
  const form = el("form", {
    className: "auth-form",
    noValidate: true,
    onSubmit: async (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const type = data.get("type");
      const typed = data.get("username");
      const id = accountIdFromName(typed); // "John Test" also works and becomes "johntest"
      const password = data.get("password");
      ui.authDraft = { type, username: typed };

      const found = {};
      if (!id) found.username = "Enter your username.";
      if (!password) found.password = "Enter your password.";
      if (Object.keys(found).length === 0) {
        setBusy(form, true, "Logging in…");
        try {
          const problem = await logIn(type, id, password);
          if (problem) found.form = problem;
        } catch (err) {
          found.form = err.message;
        }
        setBusy(form, false);
      }
      ui.authErrors = found;

      if (Object.keys(found).length > 0) {
        render();
        if (found.form) document.getElementById("login-password").focus();
        else focusFirstError(found, (k) => `login-${k}`);
        return;
      }
      afterSignIn();
    },
  },
    el("h2", { className: "auth-title" }, "Welcome back"),
    el("p", { className: "auth-sub" }, "Log in with your member credentials."),
    errors.form && el("p", { className: "error-banner", role: "alert" }, errors.form),
    accountTypeChoice("login", ui.authDraft.type),
    formField({
      label: "Username", id: "login-username", name: "username", value: ui.authDraft.username,
      error: errors.username, autocomplete: "username",
      hint: "Your public name in lowercase with no spaces. “John Test” is johntest.",
    }),
    passwordField({ label: "Password", id: "login-password", name: "password", error: errors.password, autocomplete: "current-password" }),
    el("button", { type: "submit", className: "btn-block btn-block-orange" }, "Log in")
  );
  return form;
}

function renderCreateForm() {
  const errors = ui.authErrors;
  const draft = ui.authDraft;

  const typeCard = (value, title, text) =>
    el("label", { className: "type-card" },
      el("input", { type: "radio", name: "type", value, checked: draft.type === value }),
      el("span", {}, el("strong", {}, title), el("span", { className: "type-card-text" }, text))
    );

  const form = el("form", {
    className: "auth-form",
    noValidate: true,
    onSubmit: async (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const values = {
        type: data.get("type") || "",
        name: data.get("name"),
        email: data.get("email"),
        password: data.get("password"),
      };
      ui.authDraft = { type: values.type, name: values.name, email: values.email };

      const found = {};
      if (!values.type) found.type = "Choose Creator or Organization.";
      if (!values.name.trim()) found.name = "Enter the name people will see.";
      else if (!accountIdFromName(values.name)) found.name = "Your name needs at least one letter or number (A–Z, 0–9).";
      if (!isEmail(values.email)) found.email = "Enter a valid email address.";
      if (values.password.length < MIN_PASSWORD) found.password = `Use at least ${MIN_PASSWORD} characters.`;

      if (Object.keys(found).length === 0) {
        setBusy(form, true, "Creating account…");
        try {
          const problems = await createAccount(values);
          if (problems) Object.assign(found, problems);
        } catch (err) {
          found.form = err.message;
        }
        setBusy(form, false);
      }
      ui.authErrors = found;

      if (Object.keys(found).length > 0) {
        render();
        if (found.form) document.querySelector(".auth-form button[type=submit]").focus();
        else focusFirstError(found, (k) => `create-${k}`);
        return;
      }
      ui.notice = `Welcome to Atelier! Your username is ${currentUserId}. You'll use it to log in.`;
      afterSignIn();
    },
  },
    el("h2", { className: "auth-title" }, "Join Atelier"),
    el("p", { className: "auth-sub" }, "Choose the account type that best represents you."),
    errors.form && el("p", { className: "error-banner", role: "alert" }, errors.form),
    el("fieldset", {
      className: "type-cards",
      "aria-describedby": errors.type ? "create-type-error" : undefined,
    },
      el("legend", { className: "visually-hidden" }, "Account type"),
      typeCard("creator", "Creator", "Show your practice and availability."),
      typeCard("organization", "Organization", "Post roles and represent your team.")
    ),
    errors.type && el("p", { id: "create-type-error", className: "error" }, errors.type),
    formField({
      label: "Public name", id: "create-name", name: "name", value: draft.name, error: errors.name, autocomplete: "name",
      hint: "Your username will be this name in lowercase with no spaces or symbols.",
    }),
    formField({ label: "Email", id: "create-email", name: "email", type: "email", value: draft.email, error: errors.email, autocomplete: "email" }),
    passwordField({
      label: "Password", id: "create-password", name: "password", error: errors.password,
      hint: `${MIN_PASSWORD} characters minimum`, autocomplete: "new-password",
    }),
    el("button", { type: "submit", className: "btn-block btn-block-green" }, "Create account")
  );
  return form;
}

// ----- Edit profile -----

function renderEditProfile(account, profile) {
  const errors = ui.profileErrors;
  const isCreator = account.type === "creator";
  // After a failed save, show what they typed instead of the saved profile
  const shown = ui.profileDraft || profile;

  const form = el("form", {
    className: "stack-form",
    noValidate: true,
    onSubmit: async (e) => {
      e.preventDefault();
      addPendingTags(form);
      const data = new FormData(form);
      const values = {
        name: data.get("name").trim(),
        location: data.get("location").trim(),
        about: data.get("about").trim(),
      };
      const extra = isCreator ? { tags: data.getAll("tags"), available: data.get("available") === "yes" } : {};

      const found = {};
      if (!values.name) found.name = "Enter the name people will see.";

      if (Object.keys(found).length === 0) {
        setBusy(form, true, "Saving…");
        try {
          // Organizations don't edit tags here, so send the ones they already have
          const problem = await saveProfileToServer({
            name: values.name, about: values.about, location: values.location,
            tags: isCreator ? extra.tags : profile.tags || [],
          });
          if (problem === "not-logged-in") {
            await logOut();
            ui.authTab = "login";
            ui.notice = "The server logged you out (it may have restarted). Please log in again.";
            render();
            return;
          }
          if (problem) found.form = problem;
        } catch (err) {
          found.form = err.message;
        }
        setBusy(form, false);
      }
      ui.profileErrors = found;

      if (Object.keys(found).length > 0) {
        ui.profileDraft = { ...profile, ...values, ...extra };
        render();
        if (found.form) document.getElementById("profile-name").focus();
        else focusFirstError(found, (k) => `profile-${k}`);
        return;
      }

      Object.assign(profile, values, extra);
      ui.profileDraft = null;
      ui.notice = "Profile saved.";
      render();
      document.getElementById("panel-title").focus();
    },
  },
    errors.form && el("p", { className: "error-banner", role: "alert" }, errors.form),
    formField({ label: "Public name", id: "profile-name", name: "name", value: shown.name, error: errors.name, autocomplete: "name" }),
    el("div", { className: "form-grid" },
      formField({
        label: "Location", id: "profile-location", name: "location", value: shown.location, placeholder: "City, State or Remote",
      }),
      el("div", { className: "field" },
        el("span", { className: "caps-label" }, "Contact email"),
        el("p", { className: "readonly-value" }, profile.contactEmail),
        el("p", { className: "hint" }, "Your account email, shown on your profile. Changing it isn't available yet.")
      )
    ),
    formField({ label: "About", id: "profile-about", name: "about", value: shown.about, multiline: true, rows: "5" }),

    isCreator && el("label", { className: "check-row" },
      el("input", { type: "checkbox", name: "available", value: "yes", checked: shown.available }),
      "Available for work (saved in this browser only for now)"
    ),

    isCreator && tagInput({
      id: "profile-tags",
      label: "Skills and tags",
      tags: shown.tags,
      max: MAX_PROFILE_TAGS,
      hint: "Describe what you do, like “illustration” or “sound engineer”. Press Enter or comma to add each one.",
    }),

    el("div", {}, el("button", { type: "submit", className: "btn-solid btn-solid-blue" }, "Save profile"))
  );

  return el("div", {},
    el("h2", { id: "panel-title", className: "panel-title", tabindex: "-1" }, "Edit profile"),
    el("p", { className: "panel-sub" },
      isCreator
        ? "These details shape your public creator profile. Name, about and tags are saved to the server."
        : "These details appear on your profile and job listings. Name and about are saved to the server."
    ),
    noticeBanner(),
    renderPhotoUploader(profile, isCreator ? "Profile photo" : "Logo or photo"),
    form
  );
}


// ----- Profile photo -----
// Updates the preview in place (no full redraw) so unsaved text in the form below isn't lost.
function renderPhotoUploader(profile, heading = "Profile photo") {
  const preview = el("div", { className: "photo-preview" });
  const status = el("p", { className: "hint", role: "status" });
  const error = el("p", { id: "photo-error", className: "error", role: "alert" });
  const removeBtn = el("button", {
    type: "button",
    className: "btn btn-small btn-danger",
    onClick: () => {
      profile.photo = null;
      update("Photo removed.");
      fileInput.focus();
    },
  }, "Remove photo");

  const fileInput = el("input", {
    id: "photo-file",
    type: "file",
    accept: IMAGE_TYPES.join(","),
    className: "file-input",
    "aria-describedby": "photo-hint photo-error",
    onChange: (e) => {
      const file = e.target.files[0];
      e.target.value = ""; // lets the same file be chosen again later
      if (!file) return;
      const problem = checkMediaFile(file, false).error || "";
      error.textContent = problem;
      if (problem) return;
      profile.photo = URL.createObjectURL(file);
      update("Photo updated. It now shows on your public profile.");
    },
  });

  function update(message) {
    preview.replaceChildren(avatarBox(profile, "photo-preview-box"));
    removeBtn.hidden = !profile.photo;
    status.textContent = message || "";
    error.textContent = "";
  }
  update("");

  return el("section", { className: "photo-uploader", "aria-labelledby": "photo-heading" },
    el("h3", { id: "photo-heading", className: "caps-label" }, heading),
    el("div", { className: "photo-row" },
      preview,
      el("div", { className: "photo-controls" },
        el("label", { for: "photo-file", className: "btn btn-outline file-label" },
          "Choose photo", fileInput
        ),
        removeBtn,
        el("p", { id: "photo-hint", className: "hint" }, `JPG or PNG, up to ${MAX_IMAGE_MB} MB. A square photo looks best. Saved in this browser only for now.`),
        status,
        error
      )
    )
  );
}

// The server logged us out (for example it restarted): send them to log in again
async function serverLoggedOut() {
  await logOut();
  ui.authTab = "login";
  ui.notice = "The server logged you out (it may have restarted). Please log in again.";
  render();
}

// ----- Portfolio -----

function emptyWorkDraft() {
  return { title: "", tag: "", description: "", media: [] };
}

// Copies what's typed in the work form into ui.workDraft so a redraw doesn't lose it
function syncWorkDraft() {
  const form = document.getElementById("work-form");
  if (!form) return;
  const data = new FormData(form);
  ui.workDraft.title = data.get("title");
  ui.workDraft.tag = data.get("tag");
  ui.workDraft.description = data.get("description");
  ui.workDraft.media.forEach((m) => {
    const altInput = document.getElementById(`alt-${m.id}`);
    if (altInput) m.alt = altInput.value;
  });
}

// After an image is added, moved or removed: keep only the errors that still apply
function refreshWorkErrors() {
  const stillWrong = validateWork(ui.workDraft);
  const kept = {};
  for (const key of Object.keys(ui.workErrors)) {
    if (key !== "upload" && stillWrong[key]) kept[key] = stillWrong[key];
  }
  ui.workErrors = kept;
}

function validateWork(draft) {
  const errors = {};
  if (!draft.title.trim()) errors.title = "Give this work a title.";
  const { tag, error: tagProblem } = normalizeTag(draft.tag || "");
  if (!tag) errors.tag = tagProblem || "Add a tag, like “painting” or “demo”.";
  if (draft.media.length === 0) errors.media = "Add at least one image or audio track.";
  draft.media.forEach((m) => {
    if (!m.alt.trim()) {
      errors[`alt-${m.id}`] = isAudio(m)
        ? "Describe this track for people who can't hear it."
        : "Describe this image for people who can't see it.";
    }
  });
  return errors;
}

function renderManagePortfolio(profile) {
  if (!ui.workDraft) ui.workDraft = emptyWorkDraft();
  const draft = ui.workDraft;
  const errors = ui.workErrors;
  const isEditing = Boolean(ui.editingWorkId);
  // Files the rest of the portfolio already uses (the server's 6 are shared by every work)
  const usedElsewhere = profile.works
    .filter((w) => w.id !== ui.editingWorkId)
    .reduce((n, w) => n + w.media.length, 0);
  const roomLeft = Math.max(0, Math.min(MAX_MEDIA, MAX_SERVER_MEDIA - usedElsewhere) - draft.media.length);

  function resetWorkForm() {
    ui.editingWorkId = null;
    ui.workDraft = emptyWorkDraft();
    ui.workErrors = {};
  }

  // ----- Files in the draft (images and audio) -----
  const coverIndex = draft.media.findIndex((m) => !isAudio(m));
  const mediaRows = draft.media.map((m, i) => {
    const altError = errors[`alt-${m.id}`];
    const audio = isAudio(m);
    // Number images and tracks separately: "Image 2", "Track 1"
    const number = draft.media.slice(0, i + 1).filter((x) => isAudio(x) === audio).length;
    const name = audio ? `Track ${number}` : `Image ${number}`;

    return el("li", { className: "upload-row" },
      mediaThumb(m, "upload-thumb"),
      el("div", { className: "field upload-alt" },
        el("label", { for: `alt-${m.id}`, className: "caps-label" },
          audio ? `${name} description` : `${name} description (alt text)`
        ),
        el("input", {
          id: `alt-${m.id}`,
          value: m.alt,
          placeholder: audio
            ? "e.g. Acoustic guitar instrumental, slow and warm"
            : "e.g. Ink drawing of a fern on cream paper",
          "aria-invalid": altError ? "true" : "false",
          "aria-describedby": altError ? `alt-${m.id}-error` : undefined,
        }),
        altError && el("p", { id: `alt-${m.id}-error`, className: "error" }, altError),
        audio && el("audio", { controls: true, preload: "metadata", src: m.src, className: "upload-audio", "aria-label": `Preview ${name}` })
      ),
      el("div", { className: "upload-actions" },
        !audio && i !== coverIndex && el("button", {
          type: "button",
          className: "btn btn-small btn-outline",
          "aria-label": `Make ${name.toLowerCase()} the cover`,
          onClick: () => {
            syncWorkDraft();
            draft.media.splice(i, 1);
            draft.media.splice(coverIndex, 0, m); // goes ahead of the other images
            refreshWorkErrors();
            render();
            document.getElementById(`alt-${m.id}`).focus();
          },
        }, "Make cover"),
        !audio && i === coverIndex && el("span", { className: "cover-tag" }, "Cover"),
        el("button", {
          type: "button",
          className: "btn btn-small btn-danger",
          "aria-label": `Remove ${name.toLowerCase()}`,
          onClick: () => {
            syncWorkDraft();
            draft.media.splice(i, 1);
            refreshWorkErrors();
            render();
            const fileInput = document.getElementById("work-files");
            (fileInput || document.getElementById("work-title")).focus();
          },
        }, "Remove")
      )
    );
  });

  const fileInput = el("input", {
    id: "work-files",
    type: "file",
    accept: [...IMAGE_TYPES, ...AUDIO_TYPES, ...AUDIO_EXTENSIONS.map((x) => "." + x)].join(","),
    multiple: true,
    className: "file-input",
    "aria-describedby": "work-files-hint" + (errors.media ? " work-media-error" : ""),
    onChange: (e) => {
      syncWorkDraft();
      const files = [...e.target.files];
      e.target.value = "";
      const problems = [];
      const added = [];
      let room = roomLeft;
      for (const file of files) {
        if (room <= 0) {
          problems.push(
            `Your portfolio can hold ${MAX_SERVER_MEDIA} files in total (and ${MAX_MEDIA} per work), so some weren't added.`
          );
          break;
        }
        const { kind, error } = checkMediaFile(file);
        if (error) { problems.push(error); continue; }
        room--;
        // upload = the chosen file, sent to the server when the work is saved
        const media = { id: newMediaId(), kind, src: URL.createObjectURL(file), alt: "", upload: file };
        draft.media.push(media);
        added.push(media);
      }
      refreshWorkErrors();
      if (problems.length) ui.workErrors.upload = problems.join(" ");
      render();
      // Jump to the first new image's description so it gets filled in
      const target = added.length ? document.getElementById(`alt-${added[0].id}`) : document.getElementById("work-files");
      if (target) target.focus();
    },
  });

  const form = el("form", {
    id: "work-form",
    className: "job-form-box",
    noValidate: true,
    "aria-labelledby": "work-form-title",
    onSubmit: async (e) => {
      e.preventDefault();
      syncWorkDraft();
      draft.title = draft.title.trim();
      draft.description = draft.description.trim();
      ui.workErrors = validateWork(draft);

      if (Object.keys(ui.workErrors).length > 0) {
        render();
        const first = Object.keys(ui.workErrors)[0];
        const target = first === "media" ? document.getElementById("work-files")
          : document.getElementById(first === "title" ? "work-title" : first);
        if (target) target.focus();
        return;
      }

      // Send new files to the server, and remove files taken out of this work
      const oldWork = isEditing ? profile.works.find((w) => w.id === ui.editingWorkId) : null;
      const keptFiles = new Set(draft.media.map((m) => m.file).filter(Boolean));
      const removeSlots = oldWork
        ? oldWork.media.filter((m) => m.file && !keptFiles.has(m.file)).map((m) => m.slot)
        : [];
      const newMedia = draft.media.filter((m) => m.upload);
      if (newMedia.length || removeSlots.length) {
        setBusy(form, true, "Saving…");
        let result;
        try {
          result = await saveMediaToServer(profile, { upload: newMedia.map((m) => m.upload), removeSlots });
        } catch (err) {
          result = { problem: err.message };
        }
        setBusy(form, false);
        if (result.problem === "not-logged-in") { await serverLoggedOut(); return; }
        if (result.problem) {
          ui.workErrors = { form: result.problem };
          render();
          document.querySelector("#work-form .error-banner").focus();
          return;
        }
        newMedia.forEach((m, i) => {
          const stored = result.added[i];
          if (!stored) return;
          URL.revokeObjectURL(m.src);
          Object.assign(m, { slot: stored.slot, file: stored.file, src: stored.src });
          delete m.upload;
        });
      }

      const saved = {
        title: draft.title,
        tag: normalizeTag(draft.tag).tag,
        description: draft.description,
        media: draft.media.slice(0, MAX_MEDIA).map((m) => ({ ...m, alt: m.alt.trim() })),
      };
      if (isEditing) {
        Object.assign(profile.works.find((w) => w.id === ui.editingWorkId), saved);
        ui.notice = `“${saved.title}” was updated.`;
      } else {
        profile.works.unshift({ id: `w${Date.now().toString(36)}`, ...saved });
        ui.notice = `“${saved.title}” was added to your portfolio.`;
      }
      resetWorkForm();
      render();
      document.getElementById("panel-title").focus();
    },
  },
    el("h3", { id: "work-form-title", className: "form-box-title" }, isEditing ? "Edit work" : "Add a work"),
    errors.form && el("p", { className: "error-banner", role: "alert", tabindex: "-1" }, errors.form),
    el("div", { className: "form-grid" },
      formField({ label: "Title", id: "work-title", name: "title", value: draft.title, error: errors.title }),
      formField({
        label: "Tag", id: "work-tag", name: "tag", value: draft.tag, error: errors.tag,
        list: tagSuggestions(), placeholder: "e.g. painting", hint: "One word or short phrase.",
      })
    ),
    formField({ label: "Description (optional)", id: "work-description", name: "description", value: draft.description, multiline: true, rows: "3" }),

    el("fieldset", { className: "field upload-box" },
      el("legend", { className: "caps-label" }, `Images and audio (${draft.media.length} of ${MAX_MEDIA})`),
      draft.media.length > 0 && el("ul", { className: "upload-list" }, mediaRows),
      roomLeft > 0
        ? el("div", { className: "upload-drop" },
            el("label", { for: "work-files", className: "btn btn-outline file-label" },
              draft.media.length ? "Add more files" : "Choose images or audio", fileInput
            ),
            el("p", { id: "work-files-hint", className: "hint" },
              `You can add ${plural(roomLeft, "more file")}. Images: JPG or PNG up to ${MAX_IMAGE_MB} MB. ` +
              `Audio: MP3 up to ${MAX_AUDIO_MB} MB. Tracks play in the order shown.`
            )
          )
        : el("p", { className: "hint" }, draft.media.length >= MAX_MEDIA
            ? `This work has the maximum of ${MAX_MEDIA} files.`
            : `Your portfolio is full (${MAX_SERVER_MEDIA} files in total). Remove a file from another work to add more here.`),
      errors.media && el("p", { id: "work-media-error", className: "error" }, errors.media),
      errors.upload && el("p", { className: "error", role: "alert" }, errors.upload)
    ),

    el("div", { className: "button-row" },
      el("button", { type: "submit", className: "btn-solid btn-solid-blue" }, isEditing ? "Save changes" : "Add to portfolio"),
      isEditing && el("button", {
        type: "button",
        className: "btn btn-outline",
        onClick: () => { resetWorkForm(); render(); document.getElementById("work-title").focus(); },
      }, "Cancel editing")
    )
  );

  // ----- Existing works -----
  const works = el("ul", { className: "my-listings" },
    profile.works.map((work) => {
      const confirming = ui.confirmDeleteWorkId === work.id;
      return el("li", { className: "my-listing" },
        el("div", { className: "my-work" },
          mediaThumb(coverFor(work), "my-work-thumb"),
          el("div", {},
            el("p", { className: "my-listing-title" }, work.title),
            el("p", { className: "my-listing-meta" }, `${work.tag} · ${mediaSummary(work.media)}`)
          )
        ),
        confirming
          ? el("div", { className: "confirm", role: "alert" },
              el("p", {}, `Delete “${work.title}” and its images? This can’t be undone.`),
              el("div", { className: "button-row" },
                el("button", {
                  type: "button",
                  className: "btn btn-small btn-danger",
                  onClick: async (e) => {
                    const button = e.currentTarget;
                    const removeSlots = work.media.filter((m) => m.file).map((m) => m.slot);
                    if (removeSlots.length) {
                      button.disabled = true;
                      button.textContent = "Deleting…";
                      let result;
                      try {
                        result = await saveMediaToServer(profile, { removeSlots });
                      } catch (err) {
                        result = { problem: err.message };
                      }
                      if (result.problem === "not-logged-in") { await serverLoggedOut(); return; }
                      if (result.problem) {
                        ui.confirmDeleteWorkId = null;
                        ui.notice = `“${work.title}” couldn't be deleted: ${result.problem}`;
                        render();
                        document.getElementById("panel-title").focus();
                        return;
                      }
                    }
                    profile.works = profile.works.filter((w) => w.id !== work.id);
                    if (ui.editingWorkId === work.id) resetWorkForm();
                    ui.confirmDeleteWorkId = null;
                    ui.notice = `“${work.title}” was deleted.`;
                    render();
                    document.getElementById("panel-title").focus();
                  },
                }, "Yes, delete"),
                el("button", {
                  type: "button",
                  className: "btn btn-small btn-outline",
                  onClick: () => { ui.confirmDeleteWorkId = null; render(); },
                }, "Cancel")
              )
            )
          : el("div", { className: "my-listing-actions" },
              el("button", {
                type: "button",
                className: "btn-line",
                "aria-label": `Edit ${work.title}`,
                onClick: () => {
                  ui.editingWorkId = work.id;
                  ui.workDraft = { ...work, media: work.media.map((m) => ({ ...m })) };
                  ui.workErrors = {};
                  ui.confirmDeleteWorkId = null;
                  render();
                  document.getElementById("work-title").focus();
                },
              }, "Edit"),
              el("button", {
                type: "button",
                className: "btn-line btn-line-danger",
                "aria-label": `Delete ${work.title}`,
                onClick: () => { ui.confirmDeleteWorkId = work.id; render(); },
              }, "Delete")
            )
      );
    })
  );

  return el("div", {},
    el("h2", { id: "panel-title", className: "panel-title", tabindex: "-1" }, "Portfolio"),
    el("p", { className: "panel-sub" },
      `Show your work: up to ${MAX_SERVER_MEDIA} images and audio tracks in total, saved on the server. ` +
      "Titles, tags and descriptions are only kept in this browser for now, so after a refresh " +
      "or on another computer your files show as “Image 1”, “Track 1” and so on."
    ),
    noticeBanner(),
    form,
    el("h3", { className: "section-heading section-heading-yellow" }, `Your work (${profile.works.length}) · ${profile.works.reduce((n, w) => n + w.media.length, 0)} of ${MAX_SERVER_MEDIA} files used`),
    profile.works.length === 0 ? el("p", { className: "muted-text" }, "Nothing in your portfolio yet.") : works
  );
}

// ----- Manage jobs -----

function validateJob(job) {
  const errors = {};
  if (!job.title.trim()) errors.title = "Title is required.";
  if (!job.location.trim()) errors.location = "Location is required.";
  if (!job.description.trim()) errors.description = "Description is required.";
  if (job.tags.length === 0) errors.tags = "Add at least one tag.";
  if (job.tags.length > MAX_JOB_TAGS) errors.tags = `Use up to ${MAX_JOB_TAGS} tags.`;
  return errors;
}

function renderManageJobs(profile) {
  if (!ui.jobDraft) ui.jobDraft = { ...EMPTY_JOB, tags: [] };
  const draft = ui.jobDraft;
  const errors = ui.jobErrors;
  const isEditing = Boolean(ui.editingJobId);
  const myJobs = jobs
    .filter((j) => j.postedBy === profile.id)
    .sort((a, b) => b.postedOn.localeCompare(a.postedOn));

  function resetForm() {
    ui.editingJobId = null;
    ui.jobDraft = { ...EMPTY_JOB, tags: [] };
    ui.jobErrors = {};
  }

  const form = el("form", {
    className: "job-form-box",
    noValidate: true,
    "aria-labelledby": "job-form-title",
    onSubmit: async (e) => {
      e.preventDefault();
      addPendingTags(form);
      const data = new FormData(form);
      const values = {
        listingType: data.get("listingType"),
        title: data.get("title").trim(),
        location: data.get("location").trim(),
        pay: data.get("pay").trim(),
        description: data.get("description").trim(),
        tags: data.getAll("tags"),
      };
      ui.jobDraft = values;
      ui.jobErrors = validateJob(values);

      const oldJob = isEditing ? jobs.find((j) => j.id === ui.editingJobId) : null;
      const newId = jobIdFromTitle(values.title);
      if (!ui.jobErrors.title && !newId) {
        ui.jobErrors.title = "The title needs at least one letter or number.";
      }
      if (!isEditing && myJobs.length >= MAX_SERVER_JOBS) {
        ui.jobErrors.form = `You can have up to ${MAX_SERVER_JOBS} listings at a time. Remove one first.`;
      }

      if (Object.keys(ui.jobErrors).length === 0) {
        setBusy(form, true, "Saving…");
        try {
          // The listing's id comes from its title, so a title someone else used can't be reused
          if ((!oldJob || oldJob.id !== newId) && await jobIdTaken(newId)) {
            ui.jobErrors.title = "A listing with this title already exists. Change the title a little.";
          } else {
            // There's no "edit" route, so editing = remove the old listing, then post the new one
            let problem = oldJob ? await deleteJobOnServer(oldJob.id) : "";
            if (!problem) {
              problem = await createJobOnServer(values);
              if (problem && oldJob) await createJobOnServer(oldJob); // put the old one back
            }
            if (problem === "not-logged-in") { await serverLoggedOut(); return; }
            if (problem) ui.jobErrors.form = problem;
          }
        } catch (err) {
          ui.jobErrors.form = err.message;
        }
        setBusy(form, false);
      }

      if (Object.keys(ui.jobErrors).length > 0) {
        render();
        if (ui.jobErrors.form) document.querySelector(".job-form-box .error-banner").focus();
        else focusFirstError(ui.jobErrors, (k) => `job-${k}`); // "tags" -> #job-tags
        return;
      }

      const saved = {
        ...values,
        id: newId,
        postedBy: profile.id,
        postedByName: profile.name,
        contactEmail: profile.contactEmail,
        postedOn: oldJob ? oldJob.postedOn : new Date().toLocaleDateString("en-CA"), // YYYY-MM-DD
      };
      jobs = jobs.filter((j) => j.id !== newId && (!oldJob || j.id !== oldJob.id));
      jobs.push(saved);
      profile.jobIds = myJobs.map((j) => j.id).filter((id) => !oldJob || id !== oldJob.id).concat(newId);
      ui.notice = oldJob ? `“${values.title}” was updated.` : `“${values.title}” is now live on the jobs page.`;
      resetForm();
      render();
      document.getElementById("panel-title").focus();
    },
  },
    errors.form && el("p", { className: "error-banner", role: "alert", tabindex: "-1" }, errors.form),
    el("h3", { id: "job-form-title", className: "visually-hidden" }, isEditing ? "Edit listing" : "New listing"),
    isEditing && el("p", { className: "editing-note" }, "Editing: ", el("strong", {}, draft.title || "listing")),
    el("div", { className: "form-grid" },
      el("div", { className: "field" },
        el("label", { for: "job-listingType", className: "caps-label" }, "Listing type"),
        el("select", { id: "job-listingType", name: "listingType" },
          Object.entries(LISTING_TYPES).map(([value, t]) =>
            el("option", { value, selected: draft.listingType === value }, t.label)
          )
        )
      ),
      formField({
        label: "Title", id: "job-title", name: "title", value: draft.title, error: errors.title,
        hint: isEditing ? "Changing the title also changes the listing's web address." : undefined,
      })
    ),
    el("div", { className: "form-grid" },
      formField({ label: "Location", id: "job-location", name: "location", value: draft.location, error: errors.location, placeholder: "City, State or Remote" }),
      formField({ label: "Compensation (optional)", id: "job-pay", name: "pay", value: draft.pay, placeholder: "$25/hour" })
    ),
    tagInput({ id: "job-tags", label: "Tags", tags: draft.tags, max: MAX_JOB_TAGS, error: errors.tags }),
    formField({ label: "Description", id: "job-description", name: "description", value: draft.description, error: errors.description, multiline: true, rows: "6" }),
    el("div", { className: "button-row" },
      el("button", { type: "submit", className: "btn-solid btn-solid-orange" }, isEditing ? "Save changes" : "Save listing"),
      isEditing && el("button", {
        type: "button",
        className: "btn btn-outline",
        onClick: () => { resetForm(); render(); document.getElementById("job-title").focus(); },
      }, "Cancel editing")
    )
  );

  const listings = el("ul", { className: "my-listings" },
    myJobs.map((job) => {
      const confirming = ui.confirmDeleteJobId === job.id;
      return el("li", { className: "my-listing" },
        el("div", {},
          el("a", { className: "my-listing-title", href: `#/jobs/${encodeURIComponent(job.id)}` }, job.title),
          el("p", { className: "my-listing-meta" }, `${LISTING_TYPES[job.listingType].label} · ${job.location}`)
        ),
        confirming
          ? el("div", { className: "confirm", role: "alert" },
              el("p", {}, `Remove “${job.title}”? This can’t be undone.`),
              el("div", { className: "button-row" },
                el("button", {
                  type: "button",
                  className: "btn btn-small btn-danger",
                  onClick: async (e) => {
                    const button = e.currentTarget;
                    button.disabled = true;
                    button.textContent = "Removing…";
                    let problem;
                    try {
                      problem = await deleteJobOnServer(job.id);
                    } catch (err) {
                      problem = err.message;
                    }
                    if (problem === "not-logged-in") { await serverLoggedOut(); return; }
                    ui.confirmDeleteJobId = null;
                    if (problem) {
                      ui.notice = `“${job.title}” couldn't be removed: ${problem}`;
                    } else {
                      jobs = jobs.filter((j) => j.id !== job.id);
                      profile.jobIds = (profile.jobIds || []).filter((id) => id !== job.id);
                      if (ui.editingJobId === job.id) resetForm();
                      ui.notice = `“${job.title}” was removed.`;
                    }
                    render();
                    document.getElementById("panel-title").focus();
                  },
                }, "Yes, remove"),
                el("button", {
                  type: "button",
                  className: "btn btn-small btn-outline",
                  onClick: () => { ui.confirmDeleteJobId = null; render(); },
                }, "Cancel")
              )
            )
          : el("div", { className: "my-listing-actions" },
              el("button", {
                type: "button",
                className: "btn-line",
                "aria-label": `Edit ${job.title}`,
                onClick: () => {
                  ui.editingJobId = job.id;
                  ui.jobDraft = { ...job, tags: [...job.tags] };
                  ui.jobErrors = {};
                  ui.confirmDeleteJobId = null;
                  render();
                  document.getElementById("job-title").focus();
                },
              }, "Edit"),
              el("button", {
                type: "button",
                className: "btn-line btn-line-danger",
                "aria-label": `Remove ${job.title}`,
                onClick: () => { ui.confirmDeleteJobId = job.id; render(); },
              }, "Remove")
            )
      );
    })
  );

  return el("div", {},
    el("h2", { id: "panel-title", className: "panel-title", tabindex: "-1" }, "Manage jobs"),
    el("p", { className: "panel-sub" },
      "Publish an opportunity on the jobs page, or update one you've posted. " +
      `You can have up to ${MAX_SERVER_JOBS} listings at a time.`
    ),
    noticeBanner(),
    form,
    el("h3", { className: "section-heading section-heading-orange" }, `Your listings (${myJobs.length} of ${MAX_SERVER_JOBS})`),
    myJobs.length === 0 ? el("p", { className: "muted-text" }, "You haven't posted any listings yet.") : listings
  );
}

// ----- Settings -----

function renderSettings(account) {
  return el("div", {},
    el("h2", { id: "panel-title", className: "panel-title", tabindex: "-1" }, "Settings"),
    el("p", { className: "panel-sub" }, "Security and account information."),
    noticeBanner(),
    el("dl", { className: "info-grid info-grid-3" },
      el("div", {}, el("dt", {}, "Username"), el("dd", {}, account.profileId)),
      el("div", {}, el("dt", {}, "Email"), el("dd", {}, account.email)),
      el("div", {}, el("dt", {}, "Account type"), el("dd", {}, account.type === "creator" ? "Creator" : "Organization"))
    ),
    el("h3", { className: "section-heading section-heading-purple" }, "Change password"),
    // The server has no change-password route yet. When it does, put the form back here.
    el("p", { className: "muted-text" }, "Changing your password isn't available yet.")
  );
}


// #############################################################
// #####################     MAIN       ########################
// #############################################################

// main.js — the router, header search, server check, and start-up.
// Loaded LAST, after every page file.
//
// To add a page:
//   1. Make a new file (e.g. js/organizations.js) with a function that returns the page,
//      like renderOrganizationsPage().
//   2. Add a <script> tag for it in index.html, above main.js.
//   3. Add one line to render() below so its URL (e.g. #/organizations) calls it.

// ===================== Router =====================

// ===================== Sharing the page with the home page (app.js) =====================
// index.html holds two front ends:
//   app.js      (other front-end coder)  #home or no hash = home search page, #organizations = organization list
//   webpages.js (this file)              every address that starts with "#/", drawn inside <main id="app">
// app.js must load BEFORE this file, so its hashchange code runs first and this file can tidy up after it.
// This file never edits app.js; it only shows/hides the pages and links into the shared header.

const homePageEl = () => document.getElementById("homePage");  // app.js home page
const orgPageEl = () => document.getElementById("orgPage");    // app.js organization list
const sharedHeader = () => document.getElementById("siteHeader");

// Point the shared header's creators / jobs / my account links at this file's pages.
// (organizations stays on app.js's own page.)
function linkSharedNav() {
  const targets = { creators: "#/creators", jobs: "#/jobs", account: "#/account" };
  for (const [nav, href] of Object.entries(targets)) {
    const link = document.querySelector(`.main-nav a[data-nav="${nav}"]`);
    if (link) link.setAttribute("href", href);
  }
}

// ===================== Router =====================

// Only addresses that start with "#/" belong to this file. Anything else is app.js's.
function getRoute() {
  if (!location.hash.startsWith("#/")) return { section: null, id: null };
  const parts = location.hash.slice(2).split("/");
  return { section: parts[0] || null, id: parts[1] ? decodeURIComponent(parts[1]) : null };
}

function render() {
  // Remember which control had focus so keyboard users don't lose their place
  const focusedId = document.activeElement && document.activeElement.id;
  const route = getRoute();
  const app = document.getElementById("app");

  // Remove an old job pop-up before drawing (removing it does not count as "closing" it)
  const oldDialog = document.getElementById("job-dialog");
  if (oldDialog) oldDialog.remove();

  // "#/organizations" (no id) means the organization list, which is app.js's page
  if (route.section === "organizations" && !route.id) {
    location.replace("#organizations");
    return;
  }

  const mine = route.section !== null;
  app.hidden = !mine;
  document.body.classList.toggle("atelier-app-page", mine);

  // Shared nav highlight: on app.js's pages only clear this file's links (app.js handles organizations)
  document.querySelectorAll(".main-nav a[data-nav]").forEach((link) => {
    if (!mine && link.dataset.nav === "organizations") return;
    const current = mine && link.dataset.nav === route.section;
    link.classList.toggle("active", current);
    if (current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  if (!mine) {
    app.replaceChildren();
    restoreSharedHeaderSearch();
    return; // app.js shows its own page
  }

  // Hide app.js's pages while one of these is showing
  if (homePageEl()) homePageEl().hidden = true;
  if (orgPageEl()) orgPageEl().hidden = true;
  // Show the shared header search on the search pages
  if (sharedHeader()) sharedHeader().classList.toggle("has-search", route.section === "creators" || route.section === "jobs");

  let page;
  if (route.section === "creators" && route.id) page = renderCreatorPage(route.id);
  else if (route.section === "creators") page = renderCreatorSearchPage();
  else if (route.section === "jobs") page = renderJobsPage();
  else if (route.section === "organizations") page = renderOrganizationPage(route.id);
  else if (route.section === "account") page = renderAccountPage(route.id);
  else page = renderPlaceholder("page not found");

  app.replaceChildren(page);

  if (route.section === "jobs" && route.id) {
    if (jobs.some((j) => j.id === route.id)) openJobDialog(route.id);
    else loadJobFromServer(route.id); // not in the browser yet: ask the server, then open it
  }

  syncHeaderSearch(route.section);

  const header = sharedHeader();
  const focused = focusedId && document.getElementById(focusedId);
  if (focused && !(header && header.contains(focused))) focused.focus();
}

let lastRoute = getRoute();

window.addEventListener("hashchange", () => {
  const route = getRoute();
  const before = lastRoute;
  lastRoute = route;

  // Opening or closing a job pop-up keeps you where you were on the jobs list
  const jobPopupOnly = before.section === "jobs" && route.section === "jobs";
  if (jobPopupOnly) {
    render();
    if (before.id && !route.id) {
      // Pop-up closed: put focus back on the job that was opened
      const opener = document.getElementById(`job-open-${before.id}`);
      if (opener) opener.focus();
    }
    return;
  }

  ui.openWorkId = null;
  ui.editingWorkId = null;
  ui.confirmDeleteWorkId = null;
  ui.profileErrors = {};
  ui.profileDraft = null;
  ui.passwordErrors = {};
  ui.workDraft = null;
  ui.workErrors = {};
  ui.confirmDeleteJobId = null;
  if (route.section) window.scrollTo(0, 0);
  render();
  if (route.section) document.getElementById("app").focus({ preventScroll: true }); // screen readers start at the new page
});

// ===================== Searches from app.js's forms =====================
// These listen to the forms app.js draws, without changing app.js.

// Header search: app.js handles "organizations". For creators or jobs it would send people
// back to the home page, so this catches those first and opens the results page instead.
function setupSharedHeaderSearch() {
  document.addEventListener("submit", (e) => {
    if (!e.target || e.target.id !== "orgSearchForm") return;
    const type = document.getElementById("orgSearchType").value;
    if (type === "organizations") {
      // app.js filters its list; make sure that list is the page being shown
      if (location.hash !== "#organizations") location.hash = "#organizations";
      return;
    }
    e.preventDefault();
    e.stopPropagation(); // app.js's handler doesn't run for creators / jobs
    const keyword = document.getElementById("orgSearchInput").value.trim();
    const tag = document.getElementById("orgTagSelect").value || "All";
    openResults(type, keyword, tag ? [tag] : []);
  }, true); // "true" = runs before app.js's own listener on the form
}

// Home page search (app.js's form): creators or jobs open this file's results pages.
// app.js still handles organizations itself.
// The home page has one "search in" dropdown (id="homeSearchType"): creators, organizations or jobs.
function setupHomeSearch() {
  const homeForm = document.getElementById("searchForm");
  if (!homeForm) return;
  homeForm.addEventListener("submit", () => {
    const typeSelect = document.getElementById("homeSearchType");
    const target = typeSelect ? typeSelect.value : "";
    if (target !== "creators" && target !== "jobs") return; // app.js handles organizations
    const keyword = document.getElementById("keywords").value.trim();
    openResults(target, keyword, []); // the home page has no tag choices
  });
}

// Fills in the search for the creators or jobs page and goes there.
// These pages filter by one tag at a time, so only the first ticked tag is used.
function openResults(section, keyword, tags) {
  const tag = tags.length ? tags[0] : "All";
  if (section === "jobs") {
    ui.jobQuery = keyword;
    ui.jobTag = tag;
    ui.jobLocation = "All";
  } else {
    ui.creatorQuery = keyword;
    ui.creatorTag = tag;
  }
  const target = `#/${section}`;
  if (location.hash === target) render();
  else location.hash = target;
}

// Keep the shared header search showing what this page is filtered by.
// What app.js had typed there is saved first and put back on app.js's pages.
let savedOrgSearch = null;

function syncHeaderSearch(section) {
  if (section !== "creators" && section !== "jobs") return;
  const typeSelect = document.getElementById("orgSearchType");
  const input = document.getElementById("orgSearchInput");
  if (!typeSelect || !input) return;
  if (!savedOrgSearch) savedOrgSearch = { type: typeSelect.value, text: input.value };
  typeSelect.value = section;
  input.value = section === "jobs" ? ui.jobQuery : ui.creatorQuery;
}

function restoreSharedHeaderSearch() {
  if (!savedOrgSearch) return;
  const typeSelect = document.getElementById("orgSearchType");
  const input = document.getElementById("orgSearchInput");
  if (typeSelect) typeSelect.value = "organizations"; // app.js's search is for organizations
  if (input) input.value = savedOrgSearch.text;
  savedOrgSearch = null;
}

// ===================== Loading jobs from the server =====================
// Uses GET /api/getjobpublic/:id, which returns
//   { id, type, header, accountname, accountid, compensation, location, description, tag1, tag2, tag3 }
// There's no "list all jobs" route yet, so a server job opens by its address, e.g. #/jobs/testjob

const jobLoads = {};

async function fetchPublicJob(id) {
  const res = await fetch(`${API_BASE}/api/getjobpublic/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`Server answered ${res.status}`);
  const data = await res.json();

  // Same tag handling as profiles: use a "tags" array if sent, otherwise tag1..tag3 up to the first marker
  const sent = Array.isArray(data.tags) ? data.tags : [data.tag1, data.tag2, data.tag3];
  const tags = [];
  for (const t of sent) {
    if (typeof t !== "string" || t.startsWith("/") || t.endsWith("/")) break;
    if (t.trim()) tags.push(t.trim().toLowerCase());
  }
  const forHire = /for.?hire/i.test(data.type || "");

  return {
    id,
    listingType: forHire ? "for-hire" : "hiring",
    title: data.header,
    postedBy: data.accountid,
    postedByName: data.accountname,
    pay: data.compensation,
    location: data.location,
    description: data.description,
    tags,
    contactEmail: "",
    postedOn: "", // the job file doesn't have a date yet
  };
}

// Loads several jobs (skipping ones already here) and waits for them.
// Resolves to how many were added. A job that can't be loaded is skipped.
async function loadJobsFromServer(ids = []) {
  const missing = ids.filter((id) => id && !jobs.some((j) => j.id === id));
  const results = await Promise.all(missing.map((id) =>
    fetchPublicJob(id).then((job) => {
      if (!jobs.some((j) => j.id === id)) jobs.push(job);
      jobLoads[id] = "done";
      return 1;
    }).catch((err) => {
      console.warn(`Couldn't load job "${id}" from the server:`, err);
      return 0;
    })
  ));
  return results.reduce((a, b) => a + b, 0);
}

// The server names a job's file after its title: ASCII letters and digits, lowercase.
// "Seeking Testers!" -> "seekingtesters". Same rule as createjob in 370Server.cpp.
function jobIdFromTitle(title) {
  return String(title).toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Is this job id already used on the server? (true / false)
async function jobIdTaken(id) {
  try {
    await fetchPublicJob(id);
    return true;
  } catch {
    return false;
  }
}

// Sends one listing to the server. Returns "" on success, or a message.
async function createJobOnServer(values) {
  const tags = [...values.tags.slice(0, MAX_JOB_TAGS)];
  while (tags.length < MAX_JOB_TAGS) tags.push(""); // the server expects tag0..tag2
  const body = {
    type: values.listingType,               // "hiring" or "for-hire"
    header: oneLine(values.title),
    compensation: oneLine(values.pay),
    location: oneLine(values.location),
    description: oneLine(values.description),
  };
  tags.forEach((t, i) => { body[`tag${i}`] = oneLine(t); });
  const { ok, status, data } = await postJson("/api/createjob", body);
  if (ok) return "";
  if (/not logged in/i.test(data.error || "")) return "not-logged-in";
  if (/no available job slots/i.test(data.error || "")) return `You can have up to ${MAX_SERVER_JOBS} listings at a time. Remove one first.`;
  return data.error || `The server couldn't save the listing (error ${status}).`;
}

// Removes one listing from the server. Returns "" on success (or if it was already gone), or a message.
async function deleteJobOnServer(jobId) {
  const { ok, status, data } = await postJson("/api/deletejob", { jobId });
  if (ok) return "";
  if (/not logged in/i.test(data.error || "")) return "not-logged-in";
  if (/missing/i.test(data.error || "")) return ""; // the file is already gone
  return data.error || `The server couldn't remove the listing (error ${status}).`;
}

function loadJobFromServer(id) {
  if (jobLoads[id]) return;
  jobLoads[id] = "loading";
  fetchPublicJob(id)
    .then((job) => {
      if (!jobs.some((j) => j.id === id)) jobs.push(job);
      jobLoads[id] = "done";
      loadPosterFromServer(job.postedBy); // so the poster's name can link to their profile
    })
    .catch((err) => {
      console.warn(`Couldn't load job "${id}" from the server:`, err);
      jobLoads[id] = "failed";
    })
    .finally(() => {
      const route = getRoute();
      if (route.section === "jobs" && route.id === id) render();
    });
}

// A job only says the poster's id, not whether they're a creator or an organization,
// so try creators first, then organizations.
function loadPosterFromServer(id) {
  if (!id || findProfile(id)) return;
  fetchPublicProfile("creators", id)
    .then((p) => ({ kind: "creators", p }))
    .catch(() => fetchPublicProfile("orgs", id).then((p) => ({ kind: "organizations", p })))
    .then(({ kind, p }) => {
      if (findProfile(id)) return;
      const list = kind === "creators" ? creators : organizations;
      const profile = { id, color: AVATAR_COLORS[list.length % AVATAR_COLORS.length], location: "", ...p };
      if (kind === "creators") Object.assign(profile, { available: false, works: [] });
      else delete profile.tags;
      mergeServerMedia(profile);
      list.push(profile);
      profileLoads[`${kind}/${id}`] = "done";
      if (getRoute().section === "jobs") render();
    })
    .catch(() => console.warn(`Couldn't find a profile for "${id}" on the server.`));
}

// ===================== Placeholder pages =====================

function renderPlaceholder(title) {
  return el("div", {},
    breadcrumb({ label: title }),
    el("div", { className: "placeholder" },
      el("h1", {}, title),
      el("p", {}, "This page hasn't been built yet.")
    )
  );
}

// ===================== Server status (GET /api/hello) =====================

async function checkServer() {
  const status = document.getElementById("server-status");
  if (!status) return;
  try {
    const response = await fetch(`${API_BASE}/api/hello`);
    if (!response.ok) throw new Error();
    const data = await response.json();
    status.textContent = `Server: ${data.message}`;
    status.className = "server-status ok";
  } catch {
    status.textContent = "Can't reach the server. Is 370Server running?";
    status.className = "server-status down";
  }
}

// ===================== Start =====================
// No address = app.js's home page, so this file doesn't redirect anywhere.

linkSharedNav();
setupSharedHeaderSearch();
setupHomeSearch();
render();
checkServer();
restoreLogin(); // stay logged in after a refresh
