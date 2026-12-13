const OWN_NAME = 'Feiyu Du';

const escapeHTML = (value = '') => String(value).replace(/[&<>'"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const authorHTML = authors => authors.map(name => name === OWN_NAME ? `<strong>${escapeHTML(name)}</strong>` : escapeHTML(name)).join(', ');
const statusClass = status => status === 'Under Review' ? 'under-review' : '';
const linksHTML = links => Object.entries(links || {}).map(([label, url]) => `<a href="${escapeHTML(url)}" target="_blank" rel="noopener">${escapeHTML(label)}</a>`).join('');

async function getJSON(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
}

function renderPublications(publications, filter = 'all') {
  // Preserve the curated 2026 order, including submissions with future target years.
  const currentWorkOrder = [
    'msiu-bench-2026',
    'ttm-2026',
    'physics-2026',
    'representation-reuse-2026',
    'feature-interactions-2027',
    'calibration-2027'
  ];
  const matching = publications.filter(item => filter === 'all' || item.category === filter);
  const currentWork = currentWorkOrder
    .map(id => matching.find(item => item.id === id))
    .filter(Boolean);
  const groups = new Map();
  if (currentWork.length) groups.set(2026, currentWork);
  for (const item of matching) {
    if (currentWorkOrder.includes(item.id)) continue;
    if (!groups.has(item.year)) groups.set(item.year, []);
    groups.get(item.year).push(item);
  }
  const publicationHTML = item => {
    const project = item.featured && item.links?.Project;
    const imageAlt = item.imageAlt || (!item.image || item.image.includes('paper-placeholder') ? 'Paper figure pending' : 'Figure from ' + item.title);
    const venue = item.status === 'Under Review' ? '' : item.venue;
    return `
        <article id="${escapeHTML(item.id)}" class="publication ${item.status === 'Under Review' ? 'is-under-review' : ''}">
          ${project
            ? `<a class="publication-image" href="${escapeHTML(project)}" target="_blank" rel="noopener noreferrer" aria-label="Open project page: ${escapeHTML(item.title)}">`
            : '<div class="publication-image">'}<img src="${escapeHTML(item.image || 'assets/images/publications/paper-placeholder.svg')}" alt="${escapeHTML(imageAlt)}" width="480" height="300" loading="lazy">${project ? '</a>' : '</div>'}
          <div class="publication-content">
            <h3>${project
              ? `<a class="publication-title-link" href="${escapeHTML(project)}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.title)}</a>`
              : escapeHTML(item.title)}</h3>
            <p class="authors">${authorHTML(item.authors)}</p>
            <p class="venue">${venue ? `<span>${escapeHTML(venue)}</span>` : ''}<span class="status ${statusClass(item.status)}">${escapeHTML(item.status)}</span></p>
            ${item.description ? `<p class="description">${escapeHTML(item.description)}</p>` : ''}
            ${Object.keys(item.links || {}).length ? `<div class="paper-links">${linksHTML(item.links)}</div>` : ''}
          </div>
        </article>`;
  };
  const years = [...groups.keys()].sort((a, b) => b - a);
  const html = years.map(year => `
      <section class="year-group" aria-labelledby="year-${year}">
      <h3 id="year-${year}">${year}</h3>
      <div>${groups.get(year).map(publicationHTML).join('')}</div>
      </section>`).join('');
  document.querySelector('#publication-list').innerHTML = html || '<p>No publications in this category.</p>';
}

async function initPublications() {
  try {
    const publications = await getJSON('data/publications.json');
    renderPublications(publications);
    document.querySelectorAll('.filter').forEach(button => button.addEventListener('click', () => {
      document.querySelectorAll('.filter').forEach(item => { item.classList.remove('active'); item.setAttribute('aria-pressed', 'false'); });
      button.classList.add('active'); button.setAttribute('aria-pressed', 'true');
      renderPublications(publications, button.dataset.filter);
    }));
    // The list loads asynchronously, so a direct link may arrive before its target.
    if (publications.some(item => '#' + item.id === location.hash)) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    // Restore the full list before following a news link hidden by a topic filter.
    document.querySelector('#news-list').addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      if (link && !document.getElementById(link.hash.slice(1))) {
        document.querySelector('.filter[data-filter="all"]').click();
      }
    });
  } catch (error) {
    document.querySelector('#publication-list').innerHTML = '<p>Publication data could not be loaded.</p>';
  }
}

function newsHTML({text, venue, links = []}) {
  const format = part => venue
    ? escapeHTML(part).replace(escapeHTML(venue), match => `<strong>${match}</strong>`)
    : escapeHTML(part);
  let html = '';
  let cursor = 0;
  for (const {text: label, url} of links) {
    const start = text.indexOf(label, cursor);
    if (start < 0 || !/^(https:\/\/|#)/.test(url)) continue;
    const target = url.startsWith('#') ? '' : ' target="_blank" rel="noopener noreferrer"';
    html += format(text.slice(cursor, start));
    html += `<a href="${escapeHTML(url)}"${target}>${escapeHTML(label)}</a>`;
    cursor = start + label.length;
  }
  return html + format(text.slice(cursor));
}

async function initNews() {
  const list = document.querySelector('#news-list');
  try {
    const news = await getJSON('data/news.json?v=news-venues');
    list.innerHTML = news.map(item => {
      const label = item.date.replace(/^([A-Z][a-z]{2}) /, '$1. ');
      return `<p class="news-item"><strong class="news-date">[${escapeHTML(label)}]</strong> ${newsHTML(item)}</p>`;
    }).join('');
  } catch (error) { list.innerHTML = '<p>News data could not be loaded.</p>'; }
}

function initUI() {
  const portrait = document.querySelector('.portrait img');
  portrait.addEventListener('error', () => { portrait.closest('.portrait').classList.add('placeholder'); portrait.src = portrait.dataset.fallback; }, { once: true });
  const toggle = document.querySelector('.nav-toggle'); const links = document.querySelector('#nav-links');
  toggle.addEventListener('click', () => { const open = links.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(open)); });
  links.addEventListener('click', () => { links.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); });
}

initUI(); initNews(); initPublications();
