// PortFlow Plain HTML/CSS/JS loader (design-preserving DOM adapter)
// Preserves existing layout, typography, colors, animations, and unrelated sections.
(function initPortFlowProjects() {
  function safeHttps(raw) {
    if (typeof raw !== 'string') return null;
    try {
      var parsed = new URL(raw.trim());
      return parsed.protocol === 'https:' ? parsed.toString() : null;
    } catch {
      return null;
    }
  }

  function createEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (typeof text === 'string') el.textContent = text;
    return el;
  }

  function attachEditorialTilt(card) {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var raf = 0;
    card.addEventListener('pointermove', function (e) {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        var r = card.getBoundingClientRect();
        card.style.setProperty('--ry', (((e.clientX - r.left) / r.width - 0.5) * 5) + 'deg');
        card.style.setProperty('--rx', (((e.clientY - r.top) / r.height - 0.5) * -4) + 'deg');
      });
    });
    card.addEventListener('pointerleave', function () {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  }

  function renderEditorialCard(project, index) {
    var wrapper = createEl('div', 'rv in');
    var card = createEl('article', 'pc');

    var header = createEl('div', 'th');
    var kindLabel = project.featured ? 'Featured' : (project.language || 'Project');
    header.appendChild(createEl('span', '', kindLabel));
    header.appendChild(createEl('em', 'it', String(index + 1).padStart(2, '0')));
    card.appendChild(header);

    var thumbUrl = safeHttps(project.thumbnailUrl || project.gifUrl);
    if (thumbUrl) {
      var img = document.createElement('img');
      img.src = thumbUrl;
      img.alt = (project.customTitle || project.repoName) + ' preview';
      img.loading = 'lazy';
      img.style.width = '100%';
      img.style.borderRadius = '8px';
      card.appendChild(img);
    }

    var body = createEl('div', 'pb');
    body.appendChild(createEl('h3', '', project.customTitle || project.repoName));

    var descText = project.customDescription || project.description || '';
    if (descText) {
      body.appendChild(createEl('p', '', descText));
    }

    var techs = Array.isArray(project.technologies) ? project.technologies : [];
    if (techs.length > 0) {
      var chips = createEl('div', 'chips');
      techs.forEach(function (tech) {
        chips.appendChild(createEl('span', '', String(tech)));
      });
      body.appendChild(chips);
    }

    var links = createEl('div', 'pf-card-links');
    var repoUrl = safeHttps(project.htmlUrl);
    if (repoUrl) {
      var repoLink = createEl('a', 'view', 'View on GitHub');
      repoLink.href = repoUrl;
      repoLink.target = '_blank';
      repoLink.rel = 'noopener noreferrer';
      links.appendChild(repoLink);
    }

    var demoUrl = safeHttps(project.homepage);
    if (demoUrl) {
      var demoLink = createEl('a', 'view', 'Live demo');
      demoLink.href = demoUrl;
      demoLink.target = '_blank';
      demoLink.rel = 'noopener noreferrer';
      links.appendChild(demoLink);
    }

    body.appendChild(links);
    card.appendChild(body);
    attachEditorialTilt(card);
    wrapper.appendChild(card);
    return wrapper;
  }

  function renderStandardCard(project) {
    var card = createEl('article', 'portflow-project-card');
    card.appendChild(createEl('h3', '', project.customTitle || project.repoName));
    var descText = project.customDescription || project.description || '';
    if (descText) card.appendChild(createEl('p', '', descText));

    var techs = Array.isArray(project.technologies) ? project.technologies : [];
    if (techs.length > 0) {
      var list = createEl('ul', 'portflow-tech-list');
      techs.forEach(function (t) {
        list.appendChild(createEl('li', '', String(t)));
      });
      card.appendChild(list);
    }

    var actions = createEl('div', 'portflow-card-actions');
    var repoUrl = safeHttps(project.htmlUrl);
    if (repoUrl) {
      var ghLink = createEl('a', '', 'GitHub');
      ghLink.href = repoUrl;
      ghLink.target = '_blank';
      ghLink.rel = 'noopener noreferrer';
      actions.appendChild(ghLink);
    }
    var demoUrl = safeHttps(project.homepage);
    if (demoUrl) {
      var demoLink = createEl('a', '', 'Live demo');
      demoLink.href = demoUrl;
      demoLink.target = '_blank';
      demoLink.rel = 'noopener noreferrer';
      actions.appendChild(demoLink);
    }
    card.appendChild(actions);
    return card;
  }

  var container =
    document.querySelector('[data-portflow-projects]') ||
    document.querySelector('#work .proj');
  if (!container) return;

  var dataSrc = container.getAttribute('data-portflow-src') || './projects.json';
  var isEditorial = container.classList.contains('proj');

  fetch(dataSrc)
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (doc) {
      if (!doc || !Array.isArray(doc.projects)) return;
      var visible = doc.projects
        .filter(function (p) { return p && p.visible !== false && (!p.destinations || p.destinations.portfolio !== false); })
        .sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      if (visible.length === 0) return;

      var fragment = document.createDocumentFragment();
      visible.forEach(function (project, idx) {
        fragment.appendChild(
          isEditorial ? renderEditorialCard(project, idx) : renderStandardCard(project),
        );
      });
      container.replaceChildren(fragment);
    })
    .catch(function () {
      // Preserve existing fallback HTML cards silently when projects.json is unavailable
    });
})();
