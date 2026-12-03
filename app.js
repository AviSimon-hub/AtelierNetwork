//// home page
'use strict';

const homePage = document.getElementById("homePage");
const orgPage = document.getElementById("orgPage");
const siteHeader = document.getElementById("siteHeader");
const orgNavLink = document.querySelector('.main-nav a[data-nav="organizations"]');

function showPage() {
    const onOrgs = window.location.hash === "#organizations";
    homePage.hidden = onOrgs;
    orgPage.hidden = !onOrgs;
    siteHeader.classList.toggle("has-search", onOrgs);
    orgNavLink.classList.toggle("active", onOrgs);
    document.title = onOrgs ? "Organizations | Atelier Network" : "Atelier Network";
    window.scrollTo(0, 0);
}

window.addEventListener("hashchange", showPage);

const form = document.getElementById("searchForm");
const results = document.getElementById("results");

form.addEventListener("submit", function (event) {
    event.preventDefault();

    const keywords = document.getElementById("keywords").value.trim();
    const types = [...document.querySelectorAll('input[name="type"]:checked')].map(box => box.value);
    const tags = [...document.querySelectorAll('input[name="tag"]:checked')].map(box => box.value);

    if (types.length === 0) {
        results.textContent = "Please choose at least one: creators, jobs, or organizations.";
        return;
    }
    if (types.length === 1 && types[0] === "organizations") {
        orgs.search(keywords, tags);
        window.location.hash = "#organizations";
        return;
    }

    let message = "Searching " + types.join(", ");
    if (keywords) message += ' for "' + keywords + '"';
    if (tags.length) message += " with tags: " + tags.join(", ");
    results.textContent = message + " ...";
});
//////// organization page
const orgs = (function () {

    const organizations = [
        {
            name: "Variety Gaming",
            initials: "VA",
            logo: "",
            categories: ["game development"],
            location: "Oceanside, CA",
            description: "",
            tags: ["game development"],
            filterGroup: "type",
            url: "#",
        },
        {
            name: "Prometheus Interactive",
            initials: "PI",
            logo: "prometheus-logo.png",
            categories: ["game studio", "video game"],
            location: "San Diego, CA",
            description: "Game studio focusing on fun!",
            tags: ["game studio", "video game", "software"],
            filterGroup: "other",
            url: "#",
        },
    ];

    const state = { keyword: "", tags: [], findTag: "", group: "all" };

    const orgList = document.getElementById("orgList");
    const resultsCount = document.getElementById("orgResultsCount");
    const searchForm = document.getElementById("orgSearchForm");
    const searchType = document.getElementById("orgSearchType");
    const searchInput = document.getElementById("orgSearchInput");
    const tagSelect = document.getElementById("orgTagSelect");
    const findTagInput = document.getElementById("orgFindTag");
    const filterItems = document.querySelectorAll(".org-filter-item");

    function escapeHTML(str) {
        const div = document.createElement("div");
        div.textContent = str;
        return div.innerHTML;
    }

    function logoHTML(org) {
        if (org.logo) {
            return '<div class="org-logo" data-initials="' + escapeHTML(org.initials) + '">' +
                '<img src="' + escapeHTML(org.logo) + '" alt="' + escapeHTML(org.name) + ' logo">' +
                '</div>';
        }
        return '<div class="org-logo org-initials">' + escapeHTML(org.initials) + '</div>';
    }

    function orgCardHTML(org) {
        const meta = org.categories.concat(org.location).map(escapeHTML).join(" · ");
        const desc = org.description
            ? escapeHTML(org.description)
            : "This organization has not added a description yet.";
        const tags = org.tags
            .map(t => '<span class="org-tag" data-tag="' + escapeHTML(t) + '">' + escapeHTML(t) + '</span>')
            .join("");

        return '<article class="org-card">' +
            logoHTML(org) +
            '<div class="org-info">' +
            '<h2><a href="' + escapeHTML(org.url) + '">' + escapeHTML(org.name) + '</a></h2>' +
            '<p class="org-meta">' + meta + '</p>' +
            '<p class="org-desc">' + desc + '</p>' +
            '<div class="org-tags">' + tags + '</div>' +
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

    function getFilteredOrgs() {
        const kw = state.keyword.toLowerCase();
        const ft = state.findTag.toLowerCase();

        return organizations.filter(org => {
            const text = [org.name, org.description, org.location]
                .concat(org.categories, org.tags).join(" ").toLowerCase();

            const matchesKeyword = !kw || text.includes(kw);
            const matchesTags = state.tags.length === 0 || state.tags.some(t => org.tags.includes(t));
            const matchesFindTag = !ft || org.tags.some(t => t.toLowerCase().includes(ft));
            const matchesGroup = state.group === "all" || org.filterGroup === state.group;

            return matchesKeyword && matchesTags && matchesFindTag && matchesGroup;
});
}

    function render() {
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
    [...new Set(organizations.flatMap(o => o.tags))].sort().forEach(tag => {
        const opt = document.createElement("option");
        opt.value = tag;
        opt.textContent = tag;
        tagSelect.appendChild(opt);
    });

    searchForm.addEventListener("submit", event => {
        event.preventDefault();
        if (searchType.value !== "organizations") {
            window.location.hash = "#home";
            return;
        }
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

    filterItems.forEach(item => {
        item.addEventListener("click", () => {
            filterItems.forEach(i => i.classList.remove("active"));
            item.classList.add("active");
            state.group = item.dataset.filter;
            render();
        });
    });

    orgList.addEventListener("click", event => {
        const tagEl = event.target.closest(".org-tag");
        if (!tagEl) return;
        state.tags = [tagEl.dataset.tag];
        syncDropdown();
        render();
    });
    render();
    return {
        search(keyword, tags) {
            state.keyword = keyword;
            state.tags = tags;
            searchInput.value = keyword;
            syncDropdown();
            render();
},
};
})();
showPage();