// Builds the static site into ../dist from the workshop material in this repo.
// Needs pdftoppm and pdftotext (poppler), and zip, on the PATH.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import hljs from 'highlight.js';
import MarkdownIt from 'markdown-it';
import { full as emoji } from 'markdown-it-emoji';
import sharp from 'sharp';

const run = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const REPO = 'https://github.com/hasauino/ros_workshop';
const COURSE = 'https://github.com/a2s-institute/foundations_course';
const ORIGINAL = `${COURSE}/tree/96548c90c127fa6b1dd61288a423f6832180a625/content/ros`;
const HISTORY = `${COURSE}/commits/master/content/ros?author=hasauino`;

const SESSIONS = [
  {
    dir: '01_introduction',
    slug: 'introduction',
    node: '/introduction',
    title: 'Introduction to ROS',
    date: 'September 2019',
    summary:
      'What ROS is and is not, why it exists, and the ideas everything else builds on: packages, nodes, the master, topics, services, actions, parameters, and bags.',
    deck: 'introduction',
    pages: [{ file: 'bashrc.md', slug: 'bashrc', title: 'What is .bashrc?', summary: 'What the file does and when it runs.' }],
    more: { title: 'Extra' },
  },
  {
    dir: '02_nodes_topics_messages',
    slug: 'nodes-topics-messages',
    node: '/nodes_topics_messages',
    title: 'Nodes, Topics, and Messages',
    date: 'September 2019',
    summary:
      'Create a package, write publishers and subscribers in Python, start them with launch files, then handle names, parameters, and custom messages. The homework puts it together on an occupancy grid map.',
    deck: 'nodes_topics_messages',
    docs: [
      { file: 'README.md', id: 'practical', title: 'Practical part' },
      { file: 'exercises.md', id: 'exercises', title: 'Exercises' },
    ],
    pages: [
      {
        file: 'home_work/occupancy_grid_maps.md',
        slug: 'occupancy-grid-maps',
        title: 'Occupancy grid maps',
        summary: 'Read this first: what the cells mean and how a map is stored in memory.',
      },
      {
        file: 'home_work/README.md',
        slug: 'homework',
        title: 'Homework: query an occupancy grid map',
        summary: 'The assignment, with a map to load in map_server and Rviz.',
        pkg: 'home_work',
      },
      {
        file: 'home_work_solution/README.md',
        slug: 'homework-solution',
        title: 'Homework solution',
        summary: 'The idea, a demo, and the full package. Try it yourself first.',
        pkg: 'home_work_solution',
      },
    ],
    more: {
      title: 'Homework: occupancy grid maps',
      intro:
        'Robots often store their surroundings as an occupancy grid. Write a node that takes a map and a point picked in Rviz, and says whether that spot is free, occupied, or unknown. It uses everything from this session: subscribers, a custom message, parameters, and a launch file.',
      image: { src: 'home_work/figures/occupancy_grid.png', alt: 'A living room seen from above, divided into a grid, then drawn as black occupied cells and white free cells' },
    },
    extra: 'homework on occupancy grid maps',
  },
  {
    dir: '03_services',
    slug: 'services',
    node: '/services',
    title: 'Services',
    date: 'March 2020',
    summary:
      'Request and reply between nodes: call the turtlesim services, write a client and a server, and define your own service files.',
    deck: 'services',
    docs: [{ file: 'README.md', id: 'exercises', title: 'Exercises' }],
  },
  {
    dir: '04_actions',
    slug: 'actions',
    node: '/actions',
    title: 'Actions',
    date: 'March 2020',
    summary:
      'Long-running tasks that report progress and can be cancelled. Build an action server that drives the turtle to a goal pose.',
    deck: 'actions',
    docs: [{ file: 'README.md', id: 'exercises', title: 'Exercises' }],
  },
  {
    dir: '05_project_preparation',
    slug: 'project-preparation',
    node: '/project_preparation',
    title: 'Project Preparation',
    date: 'March 2020',
    summary:
      'The tools you need before starting a project: logging, RViz, installing packages, and a KUKA youBot simulated in Gazebo. Then two projects that make it drive.',
    docs: [{ file: 'README.md', id: 'guide', title: 'Guide' }],
    pages: [
      {
        file: 'project_1/README.md',
        slug: 'project-1',
        title: 'Project 1: drive to a point',
        summary: 'An action server that drives the youBot to a goal with a proportional controller.',
        pkg: 'project_1',
      },
      {
        file: 'project_2/README.md',
        slug: 'project-2',
        title: 'Project 2: follow a path',
        summary: 'The same controller, extended to follow a sequence of points.',
        pkg: 'project_2',
      },
    ],
    more: { title: 'Projects', intro: 'Two projects for the simulated youBot, each with a sample solution.' },
    extra: '2 projects with solutions',
  },
];

const esc = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) =>
  s.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');

function highlight(code, lang) {
  const language = hljs.getLanguage(lang) ? lang : 'plaintext';
  return hljs.highlight(code, { language }).value;
}

/** Where each source Markdown file ends up, so links between them keep working. */
const mdRoutes = new Map();
for (const s of SESSIONS) {
  for (const d of s.docs ?? []) mdRoutes.set(`${s.dir}/${d.file}`, `${s.slug}/#${d.id}`);
  for (const p of s.pages ?? []) mdRoutes.set(`${s.dir}/${p.file}`, `${s.slug}/${p.slug}/`);
}

const assets = new Map(); // repo-relative source -> site-relative output

/** Rewrite a link found in `srcFile` to a site path relative to `base`. */
function rewrite(href, srcFile, base, idPrefix) {
  if (/^[a-z]+:/i.test(href)) return href;
  if (href.startsWith('#')) return `#${idPrefix}${href.slice(1)}`;
  const target = path.posix.normalize(path.posix.join(path.posix.dirname(srcFile), href));
  if (mdRoutes.has(target)) return base + mdRoutes.get(target);
  const script = target.match(/\/scripts\/(.+)$/);
  if (script) return `#file-${slugify(script[1].replace(/\./g, '-'))}`;
  const session = SESSIONS.find((s) => target.startsWith(`${s.dir}/`));
  const out = `${session.slug}/assets/${target.slice(session.dir.length + 1).replace('presentation/figures/', '')}`;
  assets.set(target, out);
  return base + out;
}

function renderMarkdown(source, { srcFile, base, idPrefix = '', shift = 0, dropTitle = true }) {
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    highlight: (code, lang) => highlight(code, lang || 'plaintext'),
  }).use(emoji);
  const used = new Map();
  const headings = [];

  md.core.ruler.push('site', (state) => {
    const { tokens } = state;
    if (dropTitle && tokens[0]?.type === 'heading_open' && tokens[0].tag === 'h1') tokens.splice(0, 3);
    tokens.forEach((t, i) => {
      if (t.type === 'heading_open') {
        if (t.tag === 'h1' && dropTitle && !shift) t.tag = 'h2'; // the page already has its h1
        const text = tokens[i + 1].children.filter((c) => c.content).map((c) => c.content).join('');
        let id = idPrefix + slugify(text);
        const n = used.get(id) ?? 0;
        used.set(id, n + 1);
        if (n) id += `-${n}`;
        t.attrSet('id', id);
        const level = Math.min(6, Number(t.tag[1]) + shift);
        t.tag = `h${level}`;
        tokens[i + 2].tag = t.tag;
        headings.push({ id, text: text.replace(/[:?]+$/, ''), level });
      }
      for (const c of t.children ?? []) {
        if (c.type === 'link_open') c.attrSet('href', rewrite(c.attrGet('href'), srcFile, base, idPrefix));
        if (c.type === 'image') {
          c.attrSet('src', rewrite(c.attrGet('src'), srcFile, base, idPrefix));
          c.attrSet('loading', 'lazy');
        }
      }
    });
  });

  let html = md.render(source);
  html = html
    .replace(/<img src="(?!https?:|\.\.?\/|[^"]*\/assets\/)([^"]+)"/g, (_, src) =>
      `<img loading="lazy" src="${rewrite(src, srcFile, base, idPrefix)}"`)
    .replace(/<li>(<p>)?\[([ x])\] /g, (_, p, x) =>
      `<li class="task">${p ?? ''}<input type="checkbox" disabled${x === 'x' ? ' checked' : ''}> `)
    .replace(/<table>/g, '<div class="table-scroll"><table>')
    .replace(/<\/table>/g, '</table></div>');
  return { html, headings };
}

function layout({ title, description, base, body, crumbs = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<link rel="icon" type="image/svg+xml" href="${base}favicon.svg">
<link rel="stylesheet" href="${base}style.css">
</head>
<body>
<header class="site-header">
<a class="brand" href="${base || './'}">ROS Workshop</a>
<nav><a href="https://hassan.umari.dev/">Hassan Umari</a><a href="${REPO}">GitHub</a></nav>
</header>
<main class="wrap">
${crumbs}${body}
</main>
<footer class="site-footer"><p>Written by <a href="https://hassan.umari.dev/">Hassan Umari</a>. <a href="${base}#about">About this material</a></p></footer>
</body>
</html>
`;
}

async function buildDeck(s) {
  const pdf = path.join(ROOT, s.dir, 'presentation', `${s.deck}.pdf`);
  const out = path.join(DIST, s.slug, 'slides');
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'slides-'));
  await fs.mkdir(out, { recursive: true });
  const [, text] = await Promise.all([
    run('pdftoppm', ['-r', '240', '-png', pdf, path.join(tmp, 'p')]),
    run('pdftotext', ['-layout', pdf, '-'], { maxBuffer: 1 << 24 }),
    fs.copyFile(pdf, path.join(DIST, s.slug, `${s.deck}.pdf`)),
  ]);
  const texts = text.stdout.split('\f');
  const images = (await fs.readdir(tmp)).sort();
  await Promise.all(
    images.map((f, i) =>
      sharp(path.join(tmp, f)).webp({ quality: 82 }).toFile(path.join(out, `${i + 1}.webp`))),
  );
  await fs.rm(tmp, { recursive: true });
  s.slides = images.map((_, i) => (texts[i] ?? '').replace(/\s+/g, ' ').trim());
}

function deckHtml(s) {
  const n = s.slides.length;
  return `<section id="slides">
<div class="section-head"><h2>Slides</h2><a href="${s.deck}.pdf">Download PDF</a></div>
<div class="deck" data-count="${n}" tabindex="0" role="group" aria-label="${esc(s.title)} slides">
<div class="stage"><img src="slides/1.webp" width="1210" height="907" alt="Slide 1: ${esc(s.slides[0])}"></div>
<div class="controls" hidden>
<button type="button" data-go="prev" aria-label="Previous slide">←</button>
<input type="range" min="1" max="${n}" value="1" aria-label="Slide number">
<output>1 / ${n}</output>
<button type="button" data-go="next" aria-label="Next slide">→</button>
<button type="button" data-go="full">Full screen</button>
</div>
<script type="application/json">${JSON.stringify(s.slides).replace(/</g, '\\u003c')}</script>
</div>
</section>`;
}

/** Collapsible listing of the code in `srcDir` (a session folder or a ROS package). */
async function codeHtml(srcDir) {
  const groups = [];
  for (const [dir, label] of [['scripts', 'Scripts'], ['launch', 'Launch files'], ['msg', 'Messages'], ['action', 'Actions']]) {
    const full = path.join(ROOT, srcDir, dir);
    const files = (await fs.readdir(full).catch(() => [])).filter((f) => /\.(py|launch|msg|action)$/.test(f)).sort();
    if (!files.length) continue;
    const items = await Promise.all(files.map(async (f) => {
      const code = await fs.readFile(path.join(full, f), 'utf8');
      return `<details class="file" id="file-${slugify(f.replace(/\./g, '-'))}"><summary>${esc(f)}</summary>
<pre><code class="hljs">${highlight(code.trimEnd(), { '.py': 'python', '.launch': 'xml' }[path.extname(f)])}</code></pre>
<p class="file-link"><a href="${REPO}/blob/main/${srcDir}/${dir}/${f}">View on GitHub</a></p></details>`;
    }));
    groups.push(`<h3>${label}</h3>\n${items.join('\n')}`);
  }
  return groups.length ? `<section id="code"><div class="section-head"><h2>Code</h2></div>\n${groups.join('\n')}</section>` : '';
}

async function write(rel, html) {
  const file = path.join(DIST, rel);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, html);
}

async function buildSession(s, i) {
  const base = '../';
  const parts = [];
  const toc = [];
  if (s.deck) {
    parts.push(deckHtml(s));
    toc.push(['slides', 'Slides']);
  }
  for (const d of s.docs ?? []) {
    const srcFile = `${s.dir}/${d.file}`;
    const source = await fs.readFile(path.join(ROOT, srcFile), 'utf8');
    // Exercise files use h1 per task, so push everything one level down.
    const minLevel = Math.min(...[...source.matchAll(/^(#+) /gm)].slice(1).map((m) => m[1].length));
    const { html } = renderMarkdown(source, { srcFile, base, idPrefix: `${d.id}-`, shift: 3 - minLevel });
    parts.push(`<section id="${d.id}" class="prose"><div class="section-head"><h2>${d.title}</h2></div>\n${html}</section>`);
    toc.push([d.id, d.title]);
  }
  for (const p of s.pages ?? []) {
    const srcFile = `${s.dir}/${p.file}`;
    const { html } = renderMarkdown(await fs.readFile(path.join(ROOT, srcFile), 'utf8'), { srcFile, base: '../../', shift: 0 });
    if (p.pkg) {
      const zip = path.join(DIST, s.slug, p.slug, `${p.pkg}.zip`);
      await fs.mkdir(path.dirname(zip), { recursive: true });
      await run('zip', ['-qrX', zip, p.pkg, '-x', '*.DS_Store'], { cwd: path.join(ROOT, s.dir) });
    }
    await write(`${s.slug}/${p.slug}/index.html`, layout({
      title: `${p.title} | ROS Workshop`,
      description: `${p.title}. Part of the ${s.title} session of the ROS workshop.`,
      base: '../../',
      crumbs: `<p class="crumbs"><a href="../">← ${esc(s.title)}</a></p>\n`,
      body: `<h1>${esc(p.title)}</h1>
${p.pkg ? `<p><a class="button" href="${p.pkg}.zip">Download the package</a></p>\n` : ''}<div class="prose">${html}</div>
${p.pkg ? await codeHtml(`${s.dir}/${p.pkg}`) : ''}
<script src="../../deck.js" defer></script>`,
    }));
  }
  if (s.pages) {
    const { title, intro, image } = s.more;
    const id = slugify(title.split(':')[0]);
    const img = image && rewrite(image.src, `${s.dir}/README.md`, base, '');
    parts.push(`<section id="${id}"><div class="section-head"><h2>${esc(title)}</h2></div>
${intro ? `<p>${esc(intro)}</p>` : ''}${image ? `<p><img class="figure" src="${img}" alt="${esc(image.alt)}" loading="lazy"></p>` : ''}
<ul class="links">${s.pages.map((p) => `<li><a href="${p.slug}/">${esc(p.title)}</a><span>${esc(p.summary)}</span></li>`).join('')}</ul></section>`);
    toc.push([id, title.split(':')[0]]);
  }
  const code = await codeHtml(s.dir);
  if (code) {
    parts.push(code);
    toc.push(['code', 'Code']);
  }
  const prev = SESSIONS[i - 1];
  const next = SESSIONS[i + 1];
  await write(`${s.slug}/index.html`, layout({
    title: `${s.title} | ROS Workshop`,
    description: s.summary,
    base,
    crumbs: '<p class="crumbs"><a href="../">← All sessions</a></p>\n',
    body: `<header class="session-head"><h1>${esc(s.title)}</h1><p class="lead">${esc(s.summary)}</p>
${toc.length > 1 ? `<nav class="toc" aria-label="On this page">${toc.map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}</nav>` : ''}</header>
${parts.join('\n')}
<nav class="pager" aria-label="Sessions">${prev ? `<a href="../${prev.slug}/">← ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="../${next.slug}/">${esc(next.title)} →</a>` : ''}</nav>
<script src="../deck.js" defer></script>`,
  }));
}

function buildIndex() {
  const list = SESSIONS.map((s) => {
    const extras = [
      s.slides && `${s.slides.length} slides`,
      s.docs?.some((d) => d.id === 'exercises') && 'exercises',
      s.docs?.some((d) => d.id === 'guide') && 'guide',
      s.extra,
    ].filter(Boolean);
    return `<li><a href="${s.slug}/"><span class="node">${s.node}</span>
<span class="session"><strong>${esc(s.title)}</strong><span class="summary">${esc(s.summary)}</span>
<span class="meta">${extras.join(', ')}</span></span></a></li>`;
  }).join('\n');
  return write('index.html', layout({
    title: 'ROS Workshop | Hassan Umari',
    description: 'Slides, exercises, homework, and code from a hands-on ROS workshop by Hassan Umari.',
    base: '',
    body: `<h1>ROS Workshop</h1>
<p class="byline">By <a href="https://hassan.umari.dev/">Hassan Umari</a></p>
<p class="lead">Slides, exercises, homework, and code for a one-week, hands-on introduction to ROS. It starts at “what is ROS?” and ends with a simulated robot in Gazebo.</p>
<section id="about" class="about">
<h2>About this material</h2>
<p>I am the author of this workshop. I wrote the slides, exercises, homework, and code for the Foundations Course, the orientation course at Hochschule Bonn-Rhein-Sieg (H-BRS) university. Its ROS week ran from 23 to 27 September 2019. I added the services, actions, and project sessions for the March 2020 course. I have taught it more than once.</p>
<p>This is my own copy, not an official H-BRS page. Figures from other sources are credited on the slides.</p>
<p class="about-links"><a class="button" href="${ORIGINAL}">Original material</a><a class="button" href="${HISTORY}">My commits in the course repo</a></p>
</section>
<ol class="graph">
${list}
</ol>
<h2>Before you start</h2>
<p>The material was written for ROS Kinetic on Ubuntu 16.04, and the scripts are Python 2. Follow the <a href="http://wiki.ros.org/kinetic/Installation/Ubuntu">ROS installation page</a> and create a catkin workspace. Most exercises use turtlesim, so you don't need a robot.</p>
<p>ROS 1 reached end of life in May 2025. The concepts carry over to ROS 2, but the commands and the Python library are different.</p>
<p><a href="${REPO}">Get everything on GitHub</a>, including the LaTeX sources of the slides.</p>`,
  }));
}

await fs.rm(DIST, { recursive: true, force: true });
await fs.mkdir(DIST, { recursive: true });
await Promise.all(SESSIONS.filter((s) => s.deck).map(buildDeck));
await Promise.all(SESSIONS.map(buildSession));
await buildIndex();
for (const f of ['style.css', 'deck.js', 'favicon.svg']) await fs.copyFile(path.join(import.meta.dirname, f), path.join(DIST, f));
await Promise.all([...assets].map(async ([src, out]) => {
  await fs.mkdir(path.dirname(path.join(DIST, out)), { recursive: true });
  await fs.copyFile(path.join(ROOT, src), path.join(DIST, out));
}));
console.log(`Built ${SESSIONS.length} sessions into ${path.relative(process.cwd(), DIST)}`);
