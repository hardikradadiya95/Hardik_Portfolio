/* global portfolioData */

(() => {
  "use strict";

  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const supportedLanguages = ["en", "de"];
  const supportedThemes = ["dark", "light"];
  const storageGet = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const storageSet = (key, value) => { try { localStorage.setItem(key, value); } catch { /* optional */ } };
  const allowed = (value, options, fallback) => options.includes(value) ? value : fallback;
  const escapeHTML = (value = "") => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[character]));
  const state = {
    language: allowed(storageGet("portfolio-language"), supportedLanguages, "en"),
    theme: allowed(storageGet("portfolio-theme"), supportedThemes, "dark"),
    activeFilter: "all", revealObserver: null, sectionObserver: null, cvRequestId: 0, cvValidity: null,
    immersiveReady: false, canvasFrame: 0, canvasVisible: true,
  };

  const isPublic = (item) => !portfolioData.settings.publicMode || item.isPublic !== false;
  const content = () => portfolioData[state.language];

  function setTheme(theme) {
    state.theme = allowed(theme, supportedThemes, "dark");
    document.documentElement.dataset.theme = state.theme;
    storageSet("portfolio-theme", state.theme);
    const labels = content().labels;
    $("#theme-toggle").setAttribute("aria-label", state.theme === "dark" ? labels.themeToLight : labels.themeToDark);
  }

  function applyStaticTranslations(labels) {
    $$("[data-i18n]").forEach((element) => {
      if (labels[element.dataset.i18n]) element.textContent = labels[element.dataset.i18n];
    });
    $$("[data-i18n-aria]").forEach((element) => {
      if (labels[element.dataset.i18nAria]) element.setAttribute("aria-label", labels[element.dataset.i18nAria]);
    });
    $$("[data-i18n-alt]").forEach((element) => {
      if (labels[element.dataset.i18nAlt]) element.setAttribute("alt", labels[element.dataset.i18nAlt]);
    });
  }

  function renderNavigation(labels) {
    $("#nav-list").innerHTML = portfolioData.navigation.map(([id, labelKey]) => (
      `<li><a href="#${escapeHTML(id)}">${escapeHTML(labels[labelKey])}</a></li>`
    )).join("");
  }

  function hydrateProfileImage() {
    const image = $("#profile-image");
    const fallback = $("#portrait-fallback");
    const source = portfolioData.settings.profileImage;
    image.hidden = true;
    image.classList.remove("is-ready");
    fallback.hidden = false;
    if (!source) return;
    image.onload = () => {
      image.hidden = false;
      image.classList.add("is-ready");
      fallback.hidden = true;
    };
    image.onerror = () => {
      image.hidden = true;
      image.classList.remove("is-ready");
      fallback.hidden = false;
    };
    image.src = source;
  }

  function renderHero(page) {
    const { hero } = page;
    $("#hero-kicker").textContent = hero.kicker;
    $("#hero-name").textContent = hero.name;
    $("#hero-title").textContent = hero.title;
    $("#hero-introduction").textContent = hero.introduction;
    $("#specialty-list").innerHTML = hero.specialties.map((item) => `<li>${escapeHTML(item)}</li>`).join("");
    $("#hero-facts").innerHTML = hero.facts.map(([term, value]) => (
      `<div><dt>${escapeHTML(term)}</dt><dd>${escapeHTML(value)}</dd></div>`
    )).join("");
    $("#portrait-title").textContent = hero.title;
    $("#portrait-location").textContent = hero.location;
    hydrateProfileImage();
  }

  function renderCareerOverview(items, labels) {
    const experienceById = new Map(content().experience.map((item) => [item.id, item]));
    $("#company-overview").innerHTML = items.map((item) => {
      const experience = experienceById.get(item.experienceId);
      const logoPath = experience?.logo || portfolioData.settings.companyLogos?.[experience?.logoKey] || "";
      const logoBackground = experience?.logoBackground || portfolioData.settings.companyLogoBackgrounds?.[experience?.logoKey] || "";
      const logo = renderOrganizationLogo({
        logoPath, logoBackground, name: item.company, initials: item.company.slice(0, 2).toUpperCase(),
        websiteUrl: "", labels, className: "company-overview-card__logo",
      });
      return `
        <a class="company-overview-card reveal" href="#experience-${escapeHTML(item.experienceId)}">
          ${logo}
          <span><strong>${escapeHTML(item.company)}</strong><small>${escapeHTML(item.location)}</small></span>
          <span class="company-overview-card__link">${escapeHTML(labels.viewExperience)}</span>
        </a>`;
    }).join("");
  }

  function renderAbout(paragraphs) {
    $("#about-content").innerHTML = paragraphs.map((paragraph) => `<p>${escapeHTML(paragraph)}</p>`).join("");
  }

  function renderListSection(label, values, listClass = "") {
    if (!values?.length) return "";
    const classAttribute = listClass ? ` class="${listClass}"` : "";
    return `<section class="experience-detail"><h4>${escapeHTML(label)}</h4><ul${classAttribute}>${values.map((value) => `<li>${escapeHTML(value)}</li>`).join("")}</ul></section>`;
  }

  function renderSafeImages(images, altPrefix) {
    if (!images?.length) return "";
    return `<div class="image-strip" aria-label="${escapeHTML(altPrefix)}">${images.map((image, index) => `
      <figure class="safe-image" data-image-wrapper>
        <img loading="lazy" alt="${escapeHTML([altPrefix, index + 1].join(String.fromCharCode(32)))}" data-safe-src="${escapeHTML(image)}">
      </figure>`).join("")}</div>`;
  }

  function renderWebsiteLink(url, labels) {
    if (!url) return "";
    return `<a class="website-link" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">
      <span>${escapeHTML(labels.website)}</span>
      <svg aria-hidden="true" viewBox="0 0 16 16" focusable="false"><path d="M9.5 2.5h4v4M15 2.5 8 9.5M13.5 9.5v3a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3"/></svg>
    </a>`;
  }

  function renderOrganizationName(name, websiteUrl) {
    return websiteUrl
      ? `<a class="organization-name-link" href="${escapeHTML(websiteUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(name)}</a>`
      : escapeHTML(name);
  }

  function renderOrganizationLogo({ logoPath, logoBackground, name, initials, websiteUrl, labels, className }) {
    const backgroundAttribute = logoBackground ? ` data-logo-background="${escapeHTML(logoBackground)}"` : "";
    const attributes = `class="${escapeHTML(className)}" data-image-wrapper data-logo-wrapper${backgroundAttribute}`;
    const imageAlt = websiteUrl ? "" : `${name} logo`;
    const contents = logoPath
      ? `<img loading="lazy" alt="${escapeHTML(imageAlt)}" data-safe-src="${escapeHTML(logoPath)}"><span data-logo-fallback aria-hidden="true">${escapeHTML(initials)}</span>`
      : `<span data-logo-fallback aria-hidden="true">${escapeHTML(initials)}</span>`;
    return websiteUrl
      ? `<a ${attributes} href="${escapeHTML(websiteUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHTML(name + " - " + labels.website)}">${contents}</a>`
      : `<span ${attributes}>${contents}</span>`;
  }

  function renderExperience(items, labels) {
    const publicItems = items.filter(isPublic);
    $("#experience-list").innerHTML = publicItems.map((item, index) => {
      const hasDetail = item.summary || item.responsibilities?.length || item.contributions?.length ||
        item.technologies?.length || item.projectLinks?.length || item.images?.length;
      const logoPath = item.logo || portfolioData.settings.companyLogos?.[item.logoKey] || "";
      const websiteUrl = item.website || portfolioData.settings.companyWebsites?.[item.websiteKey] || "";
      const logo = renderOrganizationLogo({
        logoPath, logoBackground: item.logoBackground || portfolioData.settings.companyLogoBackgrounds?.[item.logoKey], name: item.company,
        initials: item.company.slice(0, 2).toUpperCase(), websiteUrl, labels, className: "experience-logo",
      });
      const employmentMeta = item.dates || item.current
        ? `<div class="experience-card__meta">${item.current ? `<span class="current-position">${escapeHTML(labels.currentPosition)}</span>` : ""}${item.dates ? `<time>${escapeHTML(item.dates)}</time>` : ""}</div>`
        : "";
      const links = item.projectLinks?.length
        ? `<section class="experience-detail"><h4>${escapeHTML(labels.relatedProjects)}</h4><ul class="inline-links">${item.projectLinks.map((link) => `<li><a href="${escapeHTML(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(link.label || labels.viewProject)}</a></li>`).join("")}</ul></section>`
        : "";
      return `
        <li class="experience-item reveal" id="experience-${escapeHTML(item.id)}">
          <span class="timeline-marker" aria-hidden="true">${String(index + 1).padStart(2, "0")}</span>
          <article class="experience-card">
            <header class="experience-card__header">
              ${logo}
              <div><h3>${renderOrganizationName(item.company, websiteUrl)}</h3><p>${escapeHTML(item.location)}</p>${renderWebsiteLink(websiteUrl, labels)}</div>
              ${employmentMeta}
            </header>
            ${item.role ? `<p class="experience-card__role">${escapeHTML(item.role)}</p>` : ""}
            ${item.summary ? `<p class="experience-card__summary">${escapeHTML(item.summary)}</p>` : ""}
            ${hasDetail ? `<div class="experience-card__details">
              ${renderListSection(labels.responsibilities, item.responsibilities)}
              ${renderListSection(labels.contributions, item.contributions)}
              ${renderListSection(labels.technologies, item.technologies, "tag-list")}
              ${links}${renderSafeImages(item.images, labels.projectPhotos)}
            </div>` : ""}
          </article>
        </li>`;
    }).join("");
  }

  function renderSkills(categories) {
    $("#skills-grid").innerHTML = categories.map((category) => `
      <article class="skill-category-card reveal">
        <span class="skill-category-card__icon" aria-hidden="true">${escapeHTML(category.icon)}</span>
        <div><h3>${escapeHTML(category.title)}</h3>
        <ul class="tag-list">${category.items.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul></div>
      </article>`).join("");
  }

  function renderFilters(labels) {
    const names = {
      all: labels.filterAll, hardware: labels.filterHardware, embedded: labels.filterEmbedded,
      testing: labels.filterTesting, automation: labels.filterAutomation, academic: labels.filterAcademic,
    };
    $("#project-filters").innerHTML = portfolioData.projectFilters.map((filter) => `
      <button type="button" class="filter-button${filter === state.activeFilter ? " is-active" : ""}"
        data-filter="${filter}" aria-pressed="${filter === state.activeFilter}">${escapeHTML(names[filter])}</button>`
    ).join("");
  }

  function projectDetail(label, value) {
    if (!value || (Array.isArray(value) && !value.length)) return "";
    const output = Array.isArray(value)
      ? `<ul>${value.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul>`
      : `<p>${escapeHTML(value)}</p>`;
    return `<div class="project-detail"><h4>${escapeHTML(label)}</h4>${output}</div>`;
  }

  function renderProjectCard(project, labels, kind) {
    const categories = [...new Set([...(project.categories || []), kind === "academic" ? "academic" : ""])].filter(Boolean);
    const details = [
      projectDetail(labels.projectObjective, project.objective),
      projectDetail(labels.individualContribution, project.contribution),
      projectDetail(labels.hardwareUsed, project.hardware),
      projectDetail(labels.softwareUsed, project.software),
      projectDetail(labels.implementation, project.implementation),
      projectDetail(labels.validation, project.validation),
      projectDetail(labels.verifiedResults, project.results),
    ].filter(Boolean).join("");
    const repository = project.repository
      ? `<a class="project-repository" href="${escapeHTML(project.repository)}" target="_blank" rel="noopener noreferrer">${escapeHTML(labels.repository)}</a>`
      : "";
    return `
      <article class="project-card reveal" data-project-kind="${kind}" data-categories="${escapeHTML(categories.join(" "))}">
        ${renderSafeImages(project.images, project.title)}
        <div class="project-card__body">
          <p class="project-card__context">${escapeHTML(project.context)}${project.period ? ` <span>${escapeHTML(project.period)}</span>` : ""}</p>
          <h3>${escapeHTML(project.title)}</h3>
          ${project.description ? `<p class="project-card__description">${escapeHTML(project.description)}</p>` : ""}
          ${project.technologies?.length ? `<ul class="tag-list">${project.technologies.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul>` : ""}
          ${project.detailPage ? `<p><a class="project-repository" href="${escapeHTML(project.detailPage)}">${escapeHTML(labels.openCaseStudy || "Open full case study")} →</a></p>` : ""}
          ${details ? `<details><summary><span data-closed="${escapeHTML(labels.viewDetails)}" data-open="${escapeHTML(labels.hideDetails)}">${escapeHTML(labels.viewDetails)}</span></summary>
            <div class="project-card__details">${details}${repository}</div></details>` : repository}
        </div>
      </article>`;
  }

  function renderProjects(professionalProjects, academicProjects, labels) {
    const professional = professionalProjects.filter(isPublic);
    const academic = academicProjects.filter(isPublic);
    $("#professional-projects").innerHTML = professional.map((project) => renderProjectCard(project, labels, "professional")).join("");
    $("#academic-projects-list").innerHTML = academic.map((project) => renderProjectCard(project, labels, "academic")).join("");
    $("#professional-projects-empty").textContent = labels.noPublicProjects;
    $("#academic-projects-empty").textContent = labels.noPublicAcademicProjects;
    $("#professional-projects-empty").hidden = professional.length > 0;
    $("#academic-projects-empty").hidden = academic.length > 0;
  }

  function renderFeaturedProjects(professionalProjects, academicProjects, labels) {
    const featured = [
      ...professionalProjects.filter((project) => isPublic(project) && project.featured === true)
        .map((project) => ({ project, kind: "professional" })),
      ...academicProjects.filter((project) => isPublic(project) && project.featured === true)
        .map((project) => ({ project, kind: "academic" })),
    ].slice(0, portfolioData.settings.featuredProjectLimit || 3);
    const section = $("#featured-projects");
    const grid = $("#featured-projects-list");
    if (!section || !grid) return;
    section.hidden = featured.length === 0;
    grid.innerHTML = featured.map(({ project, kind }) => renderProjectCard(project, labels, kind)).join("");
  }

  function renderThesis(thesis, labels) {
    $("#thesis-title").textContent = thesis.title;
    $("#thesis-university").textContent = thesis.university;
    $("#thesis-introduction").textContent = thesis.introduction;
    $("#thesis-technologies").innerHTML = thesis.technologies.map((item) => `<li>${escapeHTML(item)}</li>`).join("");
    const details = thesis.details.filter(([term, description]) => term && description);
    $("#thesis-expandable").hidden = details.length === 0;
    $("#thesis-details-label").textContent = labels.viewDetails;
    $("#thesis-details").innerHTML = details.map(([term, description]) => (
      `<div><dt>${escapeHTML(term)}</dt><dd>${escapeHTML(description)}</dd></div>`
    )).join("");
  }

  function renderCredentials(selector, items, labels, type) {
    const publicItems = items.filter(isPublic);
    if (!publicItems.length) {
      $(selector).innerHTML = `<p class="credential-empty">${escapeHTML(labels.noCertifications)}</p>`;
      return;
    }
    $(selector).innerHTML = publicItems.map((item) => {
      if (type === "education") {
        const logoPath = item.logo || portfolioData.settings.universityLogos?.[item.logoKey] || "";
        const websiteUrl = item.website || portfolioData.settings.universityWebsites?.[item.websiteKey] || "";
        const logo = renderOrganizationLogo({
          logoPath, logoBackground: item.logoBackground || portfolioData.settings.universityLogoBackgrounds?.[item.logoKey], name: item.university,
          initials: item.university.slice(0, 2).toUpperCase(), websiteUrl, labels, className: "credential-logo",
        });
        return `<article class="credential-card reveal">
          <header class="credential-card__header">${logo}<div><h3>${escapeHTML(item.degree)}</h3>${renderWebsiteLink(websiteUrl, labels)}</div></header><dl>
            <div><dt>${escapeHTML(labels.university)}</dt><dd>${renderOrganizationName(item.university, websiteUrl)}</dd></div>
            ${item.location ? `<div><dt>${escapeHTML(labels.location)}</dt><dd>${escapeHTML(item.location)}</dd></div>` : ""}
            ${item.dates ? `<div><dt>${escapeHTML(labels.studyDates)}</dt><dd>${escapeHTML(item.dates)}</dd></div>` : ""}
            ${item.graduation ? `<div><dt>${escapeHTML(labels.expectedGraduation)}</dt><dd>${escapeHTML(item.graduation)}</dd></div>` : ""}
          </dl></article>`;
      }
      return `<article class="credential-card reveal">
        <h3>${escapeHTML(item.title)}</h3><dl>
          ${item.issuer ? `<div><dt>${escapeHTML(labels.issuingOrganisation)}</dt><dd>${escapeHTML(item.issuer)}</dd></div>` : ""}
          ${item.completed ? `<div><dt>${escapeHTML(labels.completionDate)}</dt><dd>${escapeHTML(item.completed)}</dd></div>` : ""}
        </dl>
        ${item.verificationUrl ? `<a href="${escapeHTML(item.verificationUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(labels.verifyCertificate)}</a>` : ""}
      </article>`;
    }).join("");
  }

  function renderContact(labels) {
    const { email, linkedInUrl } = portfolioData.profile;
    const icon = (path) => `<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"></path></svg>`;
    const emailAction = email
      ? `<a class="button button--primary" href="mailto:${escapeHTML(email)}">${icon("M3 5h18v14H3z M3 6l9 7 9-7")}${escapeHTML(email)}</a>`
      : `<span class="button button--disabled" aria-disabled="true">${escapeHTML(labels.contactEmail)}</span>`;
    const linkedInAction = linkedInUrl
      ? `<a class="button button--secondary" href="${escapeHTML(linkedInUrl)}" target="_blank" rel="noopener noreferrer">${icon("M5 9v10 M5 5v.1 M10 19v-10 M10 13c0-5 9-5 9 0v6")}LinkedIn</a>`
      : `<span class="button button--disabled" aria-disabled="true">${escapeHTML(labels.contactLinkedIn)}</span>`;
    $("#contact-actions").innerHTML = emailAction + linkedInAction;
  }

  async function isValidPdf(path) {
    try {
      const response = await fetch(path, { method: "GET", cache: "no-store" });
      if (!response.ok) return false;
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length < 10) return false;
      const decoder = new TextDecoder();
      const header = decoder.decode(bytes.slice(0, 5));
      const trailer = decoder.decode(bytes.slice(Math.max(0, bytes.length - 2048)));
      return header === "%PDF-" && trailer.includes("%%EOF");
    } catch { return false; }
  }

  async function validateCvFiles() {
    const requestId = ++state.cvRequestId;
    $("#cv-actions").innerHTML = "";
    const paths = portfolioData.settings.cvFiles;
    if (!state.cvValidity) {
      state.cvValidity = Promise.all(["en", "de"].map(async (language) => ({
        language, valid: await isValidPdf(paths[language]),
      })));
    }
    const results = await state.cvValidity;
    if (requestId !== state.cvRequestId) return;
    const labels = content().labels;
    const language = state.language;
    const valid = results.some((result) => result.language === language && result.valid);
    $("#cv-actions").innerHTML = valid
      ? `<a class="button button--secondary" href="${escapeHTML(paths[language])}" download>${escapeHTML(labels.cvDownload)}</a>`
      : "";
  }

  function isBlankLogoImage(image) {
    if (!image.naturalWidth || !image.naturalHeight) return true;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 32;
      canvas.height = 32;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      for (let index = 3; index < pixels.length; index += 4) {
        if (pixels[index] > 8) return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  function hydrateSafeImages() {
    $$("[data-safe-src]").forEach((image) => {
      const wrapper = image.closest("[data-image-wrapper]");
      const fallback = wrapper?.querySelector("[data-logo-fallback]");
      image.onload = () => {
        const isBlankLogo = wrapper?.hasAttribute("data-logo-wrapper") && isBlankLogoImage(image);
        image.hidden = Boolean(isBlankLogo);
        image.classList.toggle("is-ready", !isBlankLogo);
        if (fallback) fallback.hidden = !isBlankLogo;
      };
      image.onerror = () => {
        image.hidden = true;
        image.classList.remove("is-ready");
        if (fallback) fallback.hidden = false;
        if (!wrapper?.hasAttribute("data-logo-wrapper") && wrapper) wrapper.hidden = true;
      };
      image.src = image.dataset.safeSrc;
    });
  }

  function bindDetailLabels() {
    $$("details").forEach((detail) => detail.addEventListener("toggle", () => {
      const text = $("summary span", detail);
      if (text) text.textContent = detail.open ? text.dataset.open : text.dataset.closed;
    }));
  }

  function applyProjectFilter() {
    const labels = content().labels;
    $$(".filter-button").forEach((button) => {
      const active = button.dataset.filter === state.activeFilter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    [
      { grid: $("#professional-projects"), empty: $("#professional-projects-empty"), defaultText: labels.noPublicProjects },
      { grid: $("#academic-projects-list"), empty: $("#academic-projects-empty"), defaultText: labels.noPublicAcademicProjects },
    ].forEach(({ grid, empty, defaultText }) => {
      const cards = $$(".project-card", grid);
      let visible = 0;
      cards.forEach((card) => {
        const show = state.activeFilter === "all" || card.dataset.categories.split(" ").includes(state.activeFilter);
        card.hidden = !show;
        if (show) visible += 1;
      });
      if (cards.length) {
        empty.hidden = visible > 0;
        empty.textContent = visible ? "" : labels.noMatchingProjects;
      } else {
        empty.hidden = false;
        empty.textContent = defaultText;
      }
    });
  }

  function setMenuOpen(open) {
    const labels = content().labels;
    $(".site-header").classList.toggle("menu-open", open);
    $("#menu-toggle").setAttribute("aria-expanded", String(open));
    $("#menu-toggle").setAttribute("aria-label", open ? labels.menuClose : labels.menuOpen);
    $("#menu-toggle-text").textContent = open ? labels.menuClose : labels.menuOpen;
  }

  function setupRevealObserver() {
    if (state.revealObserver) state.revealObserver.disconnect();
    const elements = $$(".reveal");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return;
    }
    state.revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          state.revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    elements.forEach((element) => state.revealObserver.observe(element));
  }

  function setupScrollSpy() {
    if (state.sectionObserver) state.sectionObserver.disconnect();
    const updateActive = (id) => $$("#nav-list a").forEach((link) => {
      const active = link.getAttribute("href") === `#${id}`;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    updateActive("home");
    if (!("IntersectionObserver" in window)) return;
    state.sectionObserver = new IntersectionObserver((entries) => {
      const active = entries.filter((entry) => entry.isIntersecting)
        .sort((first, second) => second.intersectionRatio - first.intersectionRatio)[0];
      if (active) updateActive(active.target.id);
    }, { rootMargin: "-28% 0px -62% 0px", threshold: [0.01, 0.2, 0.5] });
    $$("main section[id]").forEach((section) => state.sectionObserver.observe(section));
  }

  function setupImmersiveEffects() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const desktop = window.matchMedia("(min-width: 60rem)").matches;
    const animateCanvas = !reduced && desktop;
    const canvas = $("#pcb-canvas");
    const hero = $("#home");
    if (canvas && !canvas.dataset.ready) {
      canvas.dataset.ready = "true";
      const context = canvas.getContext("2d", { alpha: true });
      const resize = () => {
        const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.floor(canvas.clientWidth * ratio); canvas.height = Math.floor(canvas.clientHeight * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
      };
      const draw = (time = 0) => {
        if (!canvas.isConnected) return;
        const width = canvas.clientWidth; const height = canvas.clientHeight;
        context.clearRect(0, 0, width, height); context.save();
        const px = parseFloat(getComputedStyle(canvas).getPropertyValue("--parallax-x")) || 0;
        const py = parseFloat(getComputedStyle(canvas).getPropertyValue("--parallax-y")) || 0;
        context.translate(px * 0.4, py * 0.4); context.lineWidth = 1;
        const cyan = getComputedStyle(document.documentElement).getPropertyValue("--blue").trim() || "#22D3EE";
        const green = getComputedStyle(document.documentElement).getPropertyValue("--cyan").trim() || "#34D399";
        for (let row = 0; row < 8; row += 1) {
          const y = 58 + row * (height / 8.4); const offset = (row % 2) * 90;
          context.strokeStyle = row % 3 === 0 ? "rgba(245,158,11,.24)" : "rgba(34,211,238,.17)";
          context.beginPath(); context.moveTo(-20, y); context.lineTo(width * 0.18 + offset, y); context.lineTo(width * 0.22 + offset, y + 24); context.lineTo(width * 0.56, y + 24); context.lineTo(width * 0.61, y - 18); context.lineTo(width + 20, y - 18); context.stroke();
          [width * 0.18 + offset, width * 0.56].forEach((x, index) => { context.fillStyle = index ? green : cyan; context.beginPath(); context.arc(x, index ? y + 24 : y, 2.4, 0, Math.PI * 2); context.fill(); });
        }
        for (let chip = 0; chip < 5; chip += 1) {
          const x = width * (0.12 + chip * 0.2); const y = height * (0.2 + (chip % 2) * 0.45); const size = 34 + (chip % 2) * 12;
          context.strokeStyle = "rgba(52,211,153,.18)"; context.strokeRect(x, y, size, size);
          for (let pin = 0; pin < 4; pin += 1) { context.beginPath(); context.moveTo(x + 7 + pin * 7, y - 8); context.lineTo(x + 7 + pin * 7, y); context.moveTo(x + 7 + pin * 7, y + size); context.lineTo(x + 7 + pin * 7, y + size + 8); context.stroke(); }
        }
        if (animateCanvas && state.canvasVisible) { const pulseX = ((time / 12) % (width + 160)) - 80; context.fillStyle = "rgba(245,158,11,.72)"; context.shadowColor = "rgba(245,158,11,.65)"; context.shadowBlur = 10; context.beginPath(); context.arc(pulseX, height * 0.3, 3, 0, Math.PI * 2); context.fill(); context.shadowBlur = 0; }
        context.restore(); if (animateCanvas && state.canvasVisible) state.canvasFrame = requestAnimationFrame(draw);
      };
      resize(); draw(); window.addEventListener("resize", resize, { passive: true });
      if ("IntersectionObserver" in window) new IntersectionObserver(([entry]) => { state.canvasVisible = entry.isIntersecting; if (state.canvasVisible && animateCanvas) { cancelAnimationFrame(state.canvasFrame); state.canvasFrame = requestAnimationFrame(draw); } }, { threshold: 0.05 }).observe(hero);
    }
    if (state.immersiveReady) return;
    state.immersiveReady = true;
    const updateScroll = () => document.documentElement.style.setProperty("--scroll-progress", `${window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)}`);
    window.addEventListener("scroll", updateScroll, { passive: true }); updateScroll();
    if (desktop && !reduced) {
      window.addEventListener("pointermove", (event) => {
        const x = (event.clientX / window.innerWidth - 0.5) * 2; const y = (event.clientY / window.innerHeight - 0.5) * 2;
        document.documentElement.style.setProperty("--pointer-x", `${x * 14}px`); document.documentElement.style.setProperty("--pointer-y", `${y * 10}px`);
        const card = event.target.closest?.(".skill-category-card, .project-card, .credential-card, .company-overview-card, .experience-card, .hero-module");
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--tilt-x", `${((event.clientY - rect.top) / rect.height - 0.5) * -4}deg`); card.style.setProperty("--tilt-y", `${((event.clientX - rect.left) / rect.width - 0.5) * 5}deg`);
        card.style.setProperty("--spot-x", `${event.clientX - rect.left}px`); card.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
      }, { passive: true });
      document.addEventListener("pointerout", (event) => { const card = event.target.closest?.(".skill-category-card, .project-card, .credential-card, .company-overview-card, .experience-card, .hero-module"); if (card && !card.contains(event.relatedTarget)) { card.style.removeProperty("--tilt-x"); card.style.removeProperty("--tilt-y"); } }, { passive: true });
    }
  }

  function render() {
    const page = content();
    const { labels } = page;
    document.documentElement.lang = state.language;
    document.title = page.meta.pageTitle;
    applyStaticTranslations(labels);
    renderNavigation(labels);
    renderHero(page);
    renderCareerOverview(page.careerOverview, labels);
    renderAbout(page.about);
    renderExperience(page.experience, labels);
    renderSkills(page.skillCategories);
    renderFilters(labels);
    renderProjects(page.professionalProjects, page.academicProjects, labels);
    renderFeaturedProjects(page.professionalProjects, page.academicProjects, labels);
    renderThesis(page.thesis, labels);
    renderCredentials("#education-list", page.education, labels, "education");
    renderCredentials("#certifications-list", page.certifications, labels, "certification");
    $("#languages-list").innerHTML = page.languages.map(([language, level]) =>
      `<div><dt>${escapeHTML(language)}</dt><dd>${escapeHTML(level)}</dd></div>`
    ).join("");
    renderContact(labels);
    $$(".lang-btn").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.lang === state.language)));
    hydrateSafeImages();
    bindDetailLabels();
    applyProjectFilter();
    setTheme(state.theme);
    setMenuOpen(false);
    setupRevealObserver();
    setupScrollSpy();
    setupImmersiveEffects();
    validateCvFiles();
  }

  function initializeControls() {
    $("#theme-toggle").addEventListener("click", () => setTheme(state.theme === "dark" ? "light" : "dark"));
    $$(".lang-btn").forEach((button) => button.addEventListener("click", () => {
      state.language = allowed(button.dataset.lang, supportedLanguages, "en");
      storageSet("portfolio-language", state.language);
      render();
    }));
    $("#menu-toggle").addEventListener("click", () => setMenuOpen(!$(".site-header").classList.contains("menu-open")));
    $("#nav-list").addEventListener("click", (event) => { if (event.target.closest("a")) setMenuOpen(false); });
    $("#project-filters").addEventListener("click", (event) => {
      const button = event.target.closest("[data-filter]");
      if (!button) return;
      state.activeFilter = portfolioData.projectFilters.includes(button.dataset.filter) ? button.dataset.filter : "all";
      applyProjectFilter();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && $(".site-header").classList.contains("menu-open")) {
        setMenuOpen(false);
        $("#menu-toggle").focus();
      }
    });
  }

  document.documentElement.classList.add("js");
  setTheme(state.theme);
  render();
  initializeControls();
  $("#current-year").textContent = new Date().getFullYear();
})();
