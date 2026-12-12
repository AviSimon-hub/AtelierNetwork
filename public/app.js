////// app.js & home page and organizations list.

///// Everything is inside this function so none of its names (API_BASE, render, ...)

// clash with webpages.js, which loads on the same page.

(function () {

    'use strict';



    //// home page



    /////// ---------- server address ----------

    ///// If the page is served by our own server (port 8080), use relative URLs.

    //// Otherwise (Live Server, opening the file directly, etc.) send requests to the server.
    
    //// Keep this check the same as the one in webpages.js.

    const SERVER_URL = "http://localhost:8080";

    const API_BASE =

        window.location.protocol.startsWith("http") && window.location.port === "8080"

            ? ""

            : SERVER_URL;



    const homePage = document.getElementById("homePage");

    const orgPage = document.getElementById("orgPage");

    const siteHeader = document.getElementById("siteHeader");

    const orgNavLink = document.querySelector('.main-nav a[data-nav="organizations"]');

    const searchTypeMenu = document.getElementById("orgSearchType");



    function showPage() {

        const onOrgs = window.location.hash === "#organizations";

        homePage.hidden = onOrgs;

        orgPage.hidden = !onOrgs;

        siteHeader.classList.toggle("has-search", onOrgs);

        orgNavLink.classList.toggle("active", onOrgs);



        if (onOrgs) {

            // the organizations page header dropdown always starts on "organizations"

            searchTypeMenu.value = "organizations";

            // load the list again every time the page opens, so new organizations show up

            orgs.reload();

        }

        document.title = onOrgs ? "Organizations | Atelier Network" : "Atelier Network";

        window.scrollTo(0, 0);

    }



    window.addEventListener("hashchange", showPage);



    const form = document.getElementById("searchForm");

    const homeSearchType = document.getElementById("homeSearchType");



    form.addEventListener("submit", function (event) {

        event.preventDefault();



        // creators and jobs searches are handled by webpages.js

        if (homeSearchType.value !== "organizations") return;



        // "organizations" opens the organizations page with the keyword already searched.

        // Changing the hash runs showPage(), which reloads the list.

        const keywords = document.getElementById("keywords").value.trim();

        orgs.search(keywords, []);

        window.location.hash = "#organizations";

    });



    //////// organization page

    const orgs = (function () {



        // Trey's routes in 370Server.cpp

        const ORG_LIST_ROUTE = "/api/getids/orgs";              // -> { "ids": ["id1", "id2", ...] }

        const ORG_PROFILE_ROUTE = "/api/getprofilepublic/orgs/"; // + id

        // values a brand-new account gets in /api/createaccount (not real data)

        const PLACEHOLDER_DESCRIPTION = "add description...";

        const PLACEHOLDER_LOCATION = "no location";

        const PLACEHOLDER_TAG = /^default_tag\d+$/;



        // filled in by loadOrganizations()

        let organizations = [];

        let loading = true;     // true only until the first load finishes

        let loadError = "";

        let loadCount = 0;      // used to ignore an older load that finishes after a newer one



        const state = { keyword: "", tags: [], findTag: "" };



        const orgList = document.getElementById("orgList");

        const resultsCount = document.getElementById("orgResultsCount");

        const searchForm = document.getElementById("orgSearchForm");

        const searchType = document.getElementById("orgSearchType");

        const searchInput = document.getElementById("orgSearchInput");

        const tagSelect = document.getElementById("orgTagSelect");

        const findTagInput = document.getElementById("orgFindTag");

        const tagList = document.getElementById("orgTagList");



        // also escapes quotes, so values are safe inside attributes like href="..."

        function escapeHTML(str) {

            return String(str)

                .replace(/&/g, "&amp;")

                .replace(/</g, "&lt;")

                .replace(/>/g, "&gt;")

                .replace(/"/g, "&quot;")

                .replace(/'/g, "&#39;");

        }



        // ---------- loading from the server ----------



        function getJSON(path) {

            return fetch(API_BASE + path).then(res => {

                if (!res.ok) throw new Error(path + " returned " + res.status);

                return res.json();

            });

        }



        // /api/getids/orgs returns { "ids": [...] }

        function idsFromList(data) {

            const list = (data && Array.isArray(data.ids)) ? data.ids : [];

            return list.filter(id => typeof id === "string" && id !== "");

        }



        function cleanDescription(desc) {

            const text = (desc || "").trim();

            const normalized = text.replace(/…$/, "...").toLowerCase();

            return normalized === PLACEHOLDER_DESCRIPTION ? "" : text;

        }



        // ---------- logo: first JPG or PNG in the media list ----------

        // Same rule as profile pictures. The server sends media as

        // [{ slot, file: "m0_123.png", url: "/api/getmedia/orgs/<id>/m0_123.png" }, ...]

        // and also allows .jpeg, .mp3 and .mp4, so those other types are skipped here.



        const LOGO_EXTENSIONS = /\.(jpe?g|png)$/i;



        function logoFromMedia(media) {

            if (!Array.isArray(media)) return "";

            const first = media.find(m => m && LOGO_EXTENSIONS.test(m.file || ""));

            return first && first.url ? API_BASE + first.url : "";

        }



        function cleanLocation(loc) {

            const text = (loc || "").trim();

            return text.toLowerCase() === PLACEHOLDER_LOCATION ? "" : text;

        }



        // the server sends tag1 ... tag5; skip empty ones and the "default_tagN" placeholders

        function tagsFrom(profile) {

            const tags = [];

            for (let i = 1; i <= 5; i++) {

                const t = (profile["tag" + i] || "").trim();

                if (t && !PLACEHOLDER_TAG.test(t) && !tags.includes(t)) tags.push(t);

            }

            return tags;

        }



        // map the server's profile fields onto what the cards use

        function toOrg(profile, id) {

            return {

                id,

                name: (profile.name || "").trim() || "Unnamed organization",

                location: cleanLocation(profile.location),

                description: cleanDescription(profile.description),

                email: (profile.email || "").trim(),

                logo: logoFromMedia(profile.media),   // empty -> initials are shown instead

                tags: tagsFrom(profile),

            };

        }



        // Safe to call again: it builds a fresh list and replaces the old one.

        // While reloading, the old list stays on screen until the new one arrives.

        async function loadOrganizations() {

            const thisLoad = ++loadCount;

            const fresh = [];

            let error = "";



            try {

                const ids = idsFromList(await getJSON(ORG_LIST_ROUTE));

                const profiles = await Promise.allSettled(

                    ids.map(id => getJSON(ORG_PROFILE_ROUTE + encodeURIComponent(id)))

                );



                // one broken profile shouldn't hide all the others

                profiles.forEach((result, i) => {

                    if (result.status === "fulfilled") {

                        fresh.push(toOrg(result.value, ids[i]));

                    } else {

                        console.warn("Could not load organization " + ids[i] + ":", result.reason);

                    }

                });

            } catch (err) {

                console.error("Could not load organizations:", err);

                error = "Couldn't load organizations. Is the server running at " + SERVER_URL + "?";

            }



            // a newer load has started since this one; let that one draw the page

            if (thisLoad !== loadCount) return;



            organizations = fresh;

            loadError = error;

            loading = false;



            // drop a selected tag that no organization has any more

            const allTags = allTagNames();

            state.tags = state.tags.filter(t => allTags.includes(t));



            buildTagOptions();

            syncDropdown();

            render();

        }



        // ---------- tags ----------



        function allTagNames() {

            return [...new Set(organizations.flatMap(o => o.tags))]

                .sort((a, b) => a.localeCompare(b));

        }



        function isActiveTag(tag) {

            return state.tags.length === 1 && state.tags[0] === tag;

        }



        // ---------- cards ----------



        // "Prometheus Interactive" -> "PI", "Variety" -> "VA"

        function initialsFrom(name) {

            const words = name.trim().split(/\s+/).filter(Boolean);

            if (words.length === 0) return "?";

            const letters = words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0];

            return letters.toUpperCase();

        }



        function logoHTML(org) {

            const initials = escapeHTML(initialsFrom(org.name));

            if (org.logo) {

                return '<div class="org-logo" data-initials="' + initials + '">' +

                    '<img src="' + escapeHTML(org.logo) + '" alt="' + escapeHTML(org.name) + ' logo">' +

                    '</div>';

            }

            return '<div class="org-logo org-initials">' + initials + '</div>';

        }



        // tags are real <button>s so they work with a keyboard and screen readers

        function cardTagHTML(tag) {

            const active = isActiveTag(tag);

            return '<button type="button" class="org-tag' + (active ? ' is-active' : '') + '"' +

                ' data-tag="' + escapeHTML(tag) + '"' +

                ' aria-pressed="' + active + '"' +

                ' aria-label="Show organizations tagged ' + escapeHTML(tag) + '">' +

                escapeHTML(tag) + '</button>';

        }



        function orgCardHTML(org) {

            const meta = org.location

                ? '<p class="org-meta">' + escapeHTML(org.location) + '</p>'

                : "";

            const desc = org.description

                ? escapeHTML(org.description)

                : "This organization has not added a description yet.";

            const contact = org.email

                ? '<p class="org-contact">Contact: <a href="mailto:' + escapeHTML(org.email) + '">' +

                escapeHTML(org.email) + '</a></p>'

                : "";

            const tags = org.tags.length

                ? '<div class="org-tags">' + org.tags.map(cardTagHTML).join("") + '</div>'

                : "";



            return '<article class="org-card">' +

                logoHTML(org) +

                '<div class="org-info">' +

                // the organization's profile page is drawn by webpages.js

                '<h2><a href="#/organizations/' + encodeURIComponent(org.id) + '">' + escapeHTML(org.name) + '</a></h2>' +

                meta +

                '<p class="org-desc">' + desc + '</p>' +

                contact +

                tags +

                '</div>' +

                '</article>';

        }



        function attachLogoFallbacks() {

            orgList.querySelectorAll(".org-logo img").forEach(img => {

                img.addEventListener("error", () => {

                    const box = img.parentElement;

                    box.classList.add("org-initials");

                    box.textContent = box.dataset.initials;

                });

            });

        }



        // ---------- sidebar tag list ----------



        function renderTagList() {

            if (loading) {

                tagList.innerHTML = '<li class="org-tag-empty">Loading tags...</li>';

                return;

            }

            if (loadError) {

                tagList.innerHTML = "";

                return;

            }



            const counts = new Map();

            organizations.forEach(o => o.tags.forEach(t => counts.set(t, (counts.get(t) || 0) + 1)));



            const all = allTagNames();

            if (all.length === 0) {

                tagList.innerHTML = '<li class="org-tag-empty">No organizations have tags yet.</li>';

                return;

            }



            const ft = state.findTag.toLowerCase();

            const shown = all.filter(t => !ft || t.toLowerCase().includes(ft));



            const allButton = '<li><button type="button" class="org-tag-option" data-tag=""' +

                ' aria-pressed="' + (state.tags.length === 0) + '">all tags</button></li>';



            const items = shown.map(tag =>

                '<li><button type="button" class="org-tag-option" data-tag="' + escapeHTML(tag) + '"' +

                ' aria-pressed="' + isActiveTag(tag) + '">' +

                '<span>' + escapeHTML(tag) + '</span>' +

                '<span class="org-tag-count" aria-label="' + counts.get(tag) + ' organizations">' +

                counts.get(tag) + '</span>' +

                '</button></li>'

            ).join("");



            const none = shown.length === 0

                ? '<li class="org-tag-empty">No tags match “' + escapeHTML(state.findTag) + '”.</li>'

                : "";



            tagList.innerHTML = allButton + items + none;

        }



        // Redrawing replaces the buttons, so put keyboard focus back on the

        // sidebar button for this tag (or on "all tags") instead of losing it.

        function focusTagButton(tag) {

            const buttons = [...tagList.querySelectorAll(".org-tag-option")];

            const target = buttons.find(b => b.dataset.tag === tag) || buttons[0];

            if (target) target.focus();

        }



        // ---------- filtering ----------



        function getFilteredOrgs() {

            const kw = state.keyword.toLowerCase();

            const ft = state.findTag.toLowerCase();



            return organizations.filter(org => {

                const text = [org.name, org.description, org.location, org.email]

                    .concat(org.tags).join(" ").toLowerCase();



                const matchesKeyword = !kw || text.includes(kw);

                const matchesTags = state.tags.length === 0 || state.tags.some(t => org.tags.includes(t));

                const matchesFindTag = !ft || org.tags.some(t => t.toLowerCase().includes(ft));



                return matchesKeyword && matchesTags && matchesFindTag;

            });

        }



        function render() {

            renderTagList();



            if (loading || loadError) {

                resultsCount.textContent = "";

                orgList.innerHTML = '<div class="org-no-results">' +

                    escapeHTML(loading ? "Loading organizations..." : loadError) + '</div>';

                return;

            }



            const list = getFilteredOrgs();

            resultsCount.textContent = list.length + (list.length === 1 ? " result" : " results");

            orgList.innerHTML = list.length

                ? list.map(orgCardHTML).join("")

                : '<div class="org-no-results">No organizations match your search.</div>';

            attachLogoFallbacks();

        }



        function syncDropdown() {

            tagSelect.value = state.tags.length === 1 ? state.tags[0] : "";

        }



        // rebuilt on every load, so clear the old options first (keep "all tags")

        function buildTagOptions() {

            tagSelect.length = 1;

            allTagNames().forEach(tag => {

                const opt = document.createElement("option");

                opt.value = tag;

                opt.textContent = tag;

                tagSelect.appendChild(opt);

            });

        }



        function chooseTag(tag) {

            // clicking the tag that's already chosen turns the filter off

            state.tags = (!tag || isActiveTag(tag)) ? [] : [tag];

            syncDropdown();

            render();

        }



        // ---------- events ----------



        searchForm.addEventListener("submit", event => {

            event.preventDefault();

            // creators and jobs searches are handled by webpages.js

            if (searchType.value !== "organizations") return;

            state.keyword = searchInput.value.trim();

            state.tags = tagSelect.value ? [tagSelect.value] : [];

            render();

        });



        tagSelect.addEventListener("change", () => {

            state.tags = tagSelect.value ? [tagSelect.value] : [];

            render();

        });



        findTagInput.addEventListener("input", () => {

            state.findTag = findTagInput.value.trim();

            render();

        });



        // tag buttons on the cards

        orgList.addEventListener("click", event => {

            const tagEl = event.target.closest(".org-tag");

            if (!tagEl) return;

            const tag = tagEl.dataset.tag;

            chooseTag(tag);

            focusTagButton(isActiveTag(tag) ? tag : "");

        });



        // tag buttons in the sidebar

        tagList.addEventListener("click", event => {

            const btn = event.target.closest(".org-tag-option");

            if (!btn) return;

            const tag = btn.dataset.tag;

            chooseTag(tag);

            focusTagButton(isActiveTag(tag) ? tag : "");

        });



        render();   // shows "Loading organizations..." until the first load finishes



        return {

            search(keyword, tags) {

                state.keyword = keyword;

                state.tags = tags;

                searchInput.value = keyword;

                syncDropdown();

                render();

            },

            reload: loadOrganizations,

        };

    })();



    // clicking "organizations" while already on that page doesn't change the hash,

    // so reload here too

    orgNavLink.addEventListener("click", () => {

        if (window.location.hash === "#organizations") orgs.reload();

    });



    showPage();   // also does the first load if the page opens on #organizations

})();