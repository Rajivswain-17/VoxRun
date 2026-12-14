const $ = (selector) => document.querySelector(selector);
const paths = {
  Playground: 'M3 10v4M7 6v12M12 3v18M17 7v10M21 10v4',
  Workflows: 'M3 4h6v6H3zM15 14h6v6h-6zM9 7h6q3 0 3 3v4M6 10v4q0 3 3 3h6',
  History: 'M3 11a9 9 0 1 1 2 7M3 4v7h6M12 7v5l3 2',
  Memory: 'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
  Traces: 'M2 12h5l3-9 4 18 3-9h5',
  Evaluations: 'M4 3v17h17M9 15v-4M14 15V5M19 15V8',
  'Failure lab': 'M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 14h8',
  Settings:
    'M4 7h4m4 0h8M4 17h9m4 0h3M8 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  mic: 'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3',
  send: 'M12 20V4M5 11l7-7 7 7',
  arrow: 'M6 18 18 6M6 6h12v12',
  right: 'm9 6 6 6-6 6',
  attach:
    'M21 10 11 20A6 6 0 0 1 3 12L13 2a4 4 0 0 1 6 6L9 18a2 2 0 0 1-3-3l9-9',
  globe: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18',
  file: 'M6 2h8l5 5v15H5V2h1M14 2v6h5M9 12h6M9 16h5',
  check: 'm5 12 4 4L20 5',
  close: 'm6 6 12 12M6 18 18 6',
  menu: 'M3 6h18M3 12h18M3 18h18',
  mail: 'M3 5h18v14H3zM3 5l9 8 9-8',
  plus: 'M12 5v14M5 12h14',
  sound: 'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  search: 'M3 10a7 7 0 1 0 14 0 7 7 0 0 0-14 0M15 15l6 6',
  stop: 'M6 6h12v12H6z',
  play: 'M7 4l13 8-13 8z',
  pause: 'M8 5v14M16 5v14',
  shield: 'M12 2l8 4v6q0 6-8 10-8-4-8-10V6zM8 12l3 3 5-6',
};
const icon = (name) =>
  name
    ? '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      paths[name] +
      '"/></svg>'
    : '';
const escapeText = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const btn = (action, label, style = 'secondary', symbol = '') =>
  `<button type="button" class="${style}" data-action="${action}">${icon(symbol)}${escapeText(label)}</button>`;
const mini = (action, label, symbol) =>
  `<button type="button" data-action="${action}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`;
const symbol = (name) => '<span class="symbol">' + icon(name) + '</span>';
const tag = (label, style = '') =>
  '<span class="tag ' + style + '">' + escapeText(label) + '</span>';
const heading = (name, desc, buttons = '') =>
  `<div class="heading split"><div><h1>${escapeText(name)}</h1><p>${escapeText(desc)}</p></div><div class="actions">${buttons}</div></div>`;
const select = (key, label, list) =>
  `<label class="field">${label}<select data-key="${key}">${list.map((x) => '<option ' + (config[key] === x ? 'selected' : '') + '>' + x + '</option>').join('')}</select></label>`;
const toggle = (key, label, name) =>
  `<div class="setting"><div class="row">${icon(name)}${label}</div><button role="switch" class="switch" aria-label="${label}" aria-checked="${config[key]}" data-action="toggle:${key}"><i></i></button></div>`;
const main = $('main'),
  dialog = $('dialog');
const prompts = [
  'Find voice AI startups hiring in India',
  'Compare two research reports',
  'Build a 7-day interview plan',
];
const workspace = ['Playground', 'Workflows', 'History', 'Memory'];
const developer = ['Traces', 'Evaluations', 'Failure lab'];
const pages = [...workspace, ...developer, 'Settings', 'Report'];
const config = {
  voice: 'Mira · ElevenLabs',
  language: 'English (India)',
  model: 'GPT-4.1 mini',
  interrupt: true,
  memory: true,
  search: true,
  pdf: true,
  approval: 'Ask every time',
  cost: '$0.10',
  retention: '7 days',
  redact: true,
};
const stepNames = [
  'Plan the research',
  'Collect sources',
  'Extract findings',
  'Compare results',
  'Prepare report',
];
const memories = [
  'Prefer remote roles based in India',
  'Focus on TypeScript and Node.js',
];
let page = 'Playground',
  voice = 'idle',
  draft = '',
  file = '',
  playing = false,
  cursor = 0,
  interval,
  speechTimer,
  noticeTimer;
let dataset = [
  'Interrupt mid-sentence',
  'Switch from Hindi to English',
  'Resume after a worker crash',
  'Request approval before email',
];
const faults = [
  'Worker crash',
  'API timeout',
  'Voice provider outage',
  'Connection lost',
];
let evaluation = 'ready',
  comparison = 'Prompt v2',
  fault = 'Worker crash';
let nextId = 42;
function makeRun(topic, done = 0) {
  const run = {
    id: nextId++,
    topic,
    done,
    status: done === 5 ? 'Completed' : 'Running',
    worker: 'A',
    events: [],
    messages: [],
    revision: 1,
    delivery: 'Unsent',
    file: '',
    priority: 'Normal',
  };
  run.events.push('Request accepted', 'Worker A claimed the job');
  for (let i = 0; i < done; i++) run.events.push(stepNames[i] + ' · saved');
  return run;
}
const runs = [
  makeRun(prompts[0], 3),
  makeRun('Compare speech recognition providers', 5),
];
runs[0].status = 'Paused';
let run = runs[0];
function log(message) {
  run.events.push(message);
}
function notify(message) {
  $('#notice').textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($('#notice').textContent = ''), 3700);
}
function modal(title, content) {
  $('#modal').innerHTML =
    '<div class="split"><h2>' +
    title +
    '</h2>' +
    mini('close', 'Close', 'close') +
    '</div>' +
    content;
  dialog.showModal();
}
function navigate(target) {
  document.body.classList.remove('open');
  dialog.close();
  clearInterval(interval);
  playing = false;
  if (
    page === 'Playground' &&
    target !== 'Playground' &&
    !['idle', 'offline'].includes(voice)
  )
    disconnect();
  page = target;
  if (page === 'Traces') cursor = 0;
  if (location.hash !== '#' + encodeURIComponent(page))
    history.pushState(null, '', '#' + encodeURIComponent(page));
  render();
  window.scrollTo(0, 0);
}
function navigation() {
  const group = (title, list) =>
    '<div class="eyebrow">' +
    title +
    '</div>' +
    list.map((n) => btn(n, n, n === page ? 'active' : '', n)).join('');
  $('#nav').innerHTML =
    group('Workspace', workspace) + group('Developer', developer);
  $('#crumb').innerHTML =
    '<span>' +
    (developer.includes(page) ? 'Developer' : 'Workspace') +
    '</span>' +
    icon('right') +
    page;
  $('#prefs').innerHTML = icon('Settings') + 'Settings';
  $('#prefs').className = page === 'Settings' ? 'active' : '';
  $('#reset').innerHTML = icon('History');
  $('#menu').innerHTML = icon('menu');
  document.title = page + ' · VoxRun';
}
function playground() {
  const titles = {
    idle: 'How can I help you?',
    listening: 'Listening…',
    speaking: 'Vox is speaking',
    connected: 'Voice session active',
    offline: 'Session disconnected',
  };
  const hints = {
    idle: 'Start a voice session or type a message below.',
    listening: 'Simulating a spoken request in ' + config.language,
    speaking: '“I’ll compare the results and prepare a report.”',
    connected: 'Change your request or open the workflow.',
    offline: 'Your saved progress is still available.',
  };
  const controls =
    voice === 'idle'
      ? btn('voice', 'Start voice session', 'dark', 'mic')
      : voice === 'offline'
        ? btn('reconnect', 'Reconnect', 'dark', 'mic')
        : btn(
            voice === 'speaking' ? 'interrupt' : 'speak',
            voice === 'speaking' ? 'Interrupt' : 'Speak again',
            'dark',
            'mic',
          ) + btn('disconnect', 'Disconnect', 'secondary', 'stop');
  const messages = fresh
    ? ''
    : run.messages
        .map(
          ([who, text]) =>
            `<div class="bubble ${who === 'You' ? 'user' : ''}"><small>${who}</small>${escapeText(text)}</div>`,
        )
        .join('');
  return (
    heading(
      'Playground',
      'Talk to your research agent and follow its work.',
      btn('new', 'New session', 'secondary', 'plus'),
    ) +
    `
  <div class="grid"><div>
    <section class="stage ${['speaking', 'listening'].includes(voice) ? 'talking' : ''}">
      <canvas aria-hidden="true"></canvas><div class="ripple"></div>
      <div class="stageTop"><span class="tag"><i class="dot"></i>${voice === 'idle' ? 'Ready' : voice === 'offline' ? 'Offline' : 'In session'}</span>
      <div class="row">${icon('globe')}${escapeText(config.language)}</div></div>
      <div class="center" aria-live="polite"><h2>${titles[voice]}</h2><p>${hints[voice]}</p>
      <div class="actions" style="justify-content:center">${controls}</div></div>
      <form class="composer">${mini('attach', 'Attach a sample document', 'attach')}<input aria-label="Message" autocomplete="off" placeholder="Message VoxRun…" value="${escapeText(draft)}"><button class="primary" aria-label="Send message">${icon('send')}</button></form>
      ${file ? '<div class="row">' + icon('file') + escapeText(file) + mini('removeFile', 'Remove attachment', 'close') + '</div>' : ''}
    </section>
    ${messages ? '<div class="card segment"><div class="split"><h2>Conversation</h2>' + btn('Workflows', 'View workflow', 'link', 'arrow') + '</div>' + messages + '<div class="actions">' + btn('revise', 'Change request') + btn('Traces', 'Trace') + '</div></div>' : ''}
    <div class="segment split"><h2>Try a prompt</h2></div>
    <div class="prompts">${prompts.map((text, i) => `<button class="prompt" data-action="prompt:${i}"><span class="split">${symbol(['globe', 'file', 'Evaluations'][i])}${icon('arrow')}</span>${text}</button>`).join('')}</div>
  </div>
  <div class="stack"><section class="card">
    <div class="split"><h2>Agent settings</h2>${icon('Settings')}</div>
    ${select('voice', 'Voice', ['Mira · ElevenLabs', 'Arjun · Azure', 'Nora · ElevenLabs'])}
    ${select('language', 'Language', ['English (India)', 'Hindi', 'Hindi + English'])}
    ${select('model', 'Model', ['GPT-4.1 mini', 'GPT-4o mini', 'Gemini Flash'])}
    <hr><h3>Capabilities</h3>
    ${toggle('search', 'Web search', 'globe')}${toggle('pdf', 'Report generation', 'file')}${toggle('interrupt', 'Allow interruptions', 'mic')}${toggle('memory', 'Long-term memory', 'Memory')}
    <hr><div class="split"><div class="row">${icon('shield')}Approvals</div>${btn('Settings', 'Manage', 'link', 'right')}</div>
    </section>
    <div class="card"><div class="split"><h3>Latest workflow</h3>${tag(run.status)}</div><div style="margin-top:10px;overflow-wrap:anywhere">${escapeText(run.topic)}</div>${progress()}${btn('Workflows', 'View workflow', 'link', 'arrow')}</div></div></div>`
  );
}
function progress() {
  return `<div class="track"><span style="width:${run.done * 20}%"></span></div><small>${run.done} of 5 steps saved · Run #${run.id}</small>`;
}
function workflow() {
  const done = run.status === 'Completed',
    running = run.status === 'Running';
  const controls = done
    ? btn('Report', 'View report', 'primary', 'file')
    : run.status === 'Cancelled'
      ? btn('repeat', 'Run again', 'primary', 'play')
      : run.status === 'Recovering'
        ? tag('Restoring checkpoint', 'warn')
        : (running
            ? btn('advance', 'Finish next step', 'primary', 'check')
            : '') +
          btn(
            'pause',
            running ? 'Pause' : 'Resume',
            running ? 'secondary' : 'primary',
            running ? 'pause' : 'play',
          ) +
          btn('cancel', 'Cancel', 'danger');
  return (
    heading(
      'Workflows',
      'Manage the current research run.',
      btn('History', 'All runs', 'secondary', 'History'),
    ) +
    `<div class="grid"><div class="stack"><section class="card">
    <div class="split"><span class="eyebrow">Run #${run.id} · Revision ${run.revision}</span>${tag(run.status, done ? 'ok' : '')}</div>
    <h2 style="margin-top:14px">${escapeText(run.topic)}</h2>
    ${run.file ? '<small>Attachment · ' + escapeText(run.file) + '</small>' : ''}
    ${progress()}<hr><div class="actions">${controls}</div></section>
    <section class="card"><h2>Execution plan</h2>
    ${stepNames
      .map((name, i) => {
        const state =
          i < run.done
            ? 'Saved'
            : run.status === 'Cancelled'
              ? 'Cancelled'
              : i > run.done
                ? 'Waiting'
                : run.status;
        return `<div class="item"><div class="row">${symbol(i < run.done ? 'check' : ['Workflows', 'globe', 'search', 'Evaluations', 'file'][i])}<div>${i === 1 && !run.search && run.search !== undefined ? 'Use local sample data' : i === 4 && run.pdf === false ? 'Prepare text summary' : name}<small>${i < run.done ? 'Checkpoint ' + (i + 1) : i === run.done && !done ? 'Worker ' + run.worker : 'Depends on step ' + i}</small></div></div>${tag(state, i < run.done ? 'ok' : '')}</div>`;
      })
      .join('')}</section></div>
    <div class="stack"><section class="card"><h2>Run controls</h2>
    ${!done && run.status !== 'Cancelled' && run.status !== 'Recovering' ? select('priority', 'Priority', ['Normal', 'High', 'Low']).replace('data-key', 'data-run') + '<hr>' + btn('revise', 'Edit instructions', 'secondary full', 'Settings') + btn('crash', 'Simulate worker crash', 'danger full', 'Failure lab') : ''}
    ${btn('Traces', 'Inspect trace', 'link full', 'Traces')}</section>
    <section class="card"><h2>Activity</h2>${events(run.events.length - 1, 4)}</section></div></div>`
  );
}
function events(last, count) {
  return run.events
    .slice(Math.max(0, last - count + 1), last + 1)
    .map(
      (text, i) =>
        `<div class="log ${i === Math.min(count, last + 1) - 1 ? 'live' : ''}"><time>Event ${Math.max(0, last - count + 1) + i + 1}</time>${escapeText(text)}</div>`,
    )
    .join('');
}

function historyPage() {
  return (
    heading(
      'History',
      'Open a saved run or return to its conversation.',
      btn('new', 'New session', 'primary', 'plus'),
    ) +
    '<div class="card">' +
    runs
      .map(
        (r) =>
          `<div class="item"><div class="row">${symbol('Workflows')}<div><h3>${escapeText(r.topic)}</h3><small>#${r.id} · ${r.done}/5 steps · ${r.priority} priority</small></div></div><div class="actions">${tag(r.status)}${btn('open:' + r.id, 'Open')}${btn('chat:' + r.id, 'Chat', 'link')}</div></div>`,
      )
      .join('') +
    '</div>'
  );
}
function memory() {
  return (
    heading(
      'Memory',
      'Manage preferences for future conversations.',
      btn('remember', 'Add memory', 'primary', 'plus'),
    ) +
    '<div class="card">' +
    toggle('memory', 'Use long-term memory', 'Memory') +
    '<hr>' +
    (memories
      .map(
        (m, i) =>
          '<div class="item"><div>' +
          escapeText(m) +
          '</div><div class="actions">' +
          btn('edit:' + i, 'Edit') +
          btn('delete:' + i, 'Forget', 'danger') +
          '</div></div>',
      )
      .join('') || '<p>No saved preferences.</p>') +
    '</div>'
  );
}
function settings() {
  return (
    heading(
      'Settings',
      'Control tool access and data retention in this demo.',
    ) +
    `
   <div class="grid"><section class="card"><h2>Tool permissions</h2>${toggle('search', 'Web search', 'globe')}${toggle('pdf', 'Report generation', 'file')}
   ${select('approval', 'Email delivery', ['Ask every time', 'Never allow'])}
   ${select('cost', 'Spending limit per run', ['$0.05', '$0.10', '$0.25'])}<hr><p>New runs use these preferences. Simulated requests spend no credits.</p></section>
   <section class="card"><h2>Privacy</h2>${toggle('memory', 'Long-term memory', 'Memory')}${toggle('redact', 'Redact trace text', 'shield')}
   ${select('retention', 'Recording retention', ['Never record', '7 days', '30 days'])}<hr><small>This demo captures no microphone audio. Changes last until reload.</small></section></div>`
  );
}
function traces() {
  const fields = [
    ['Speech recognition', 146],
    ['First model token', 318],
    ['Speech synthesis', 182],
    ['Audio playback', 68],
  ];
  return (
    heading(
      'Traces',
      'Run #' + run.id + ' · ' + run.topic,
      btn('History', 'Change run', 'secondary', 'History'),
    ) +
    `
  <div class="grid"><section class="card"><div class="split"><h2>Event replay</h2>${tag('Simulated')}</div>
    <div class="row segment">${btn('play', playing ? 'Pause' : 'Play', 'primary', playing ? 'pause' : 'play')}
    <input style="accent-color:#6745da;min-width:20px;flex:1" type="range" min="0" max="${run.events.length - 1}" value="${cursor}" aria-label="Event number" id="seek">
    <small>${cursor + 1}/${run.events.length}</small></div>
    ${events(cursor, 8)}<hr>${btn('Workflows', 'Open workflow', 'link', 'arrow')}</section>
    <section class="card"><h2>Sample voice turn</h2><div class="stat">714 ms</div><small>End of speech to first audio</small>
    ${fields.map(([name, n]) => '<div class="split segment">' + name + '<small>' + n + ' ms</small></div><div class="track"><span style="width:' + n / 3.18 + '%"></span></div>').join('')}
    <hr><small>Sample input</small>${config.redact ? '[Redacted]' : escapeText(run.topic)}
    </section></div>`
  );
}
function lab() {
  const cases = faults;
  const effect = [
    'Worker B loads saved steps and retries the interrupted step.',
    'Two retries use increasing delays before the step succeeds.',
    'Audio switches to the backup voice provider.',
    'The conversation reconnects while the research continues.',
  ];
  return (
    heading(
      'Failure lab',
      'Test recovery on a copy of a workflow. All events are simulated.',
    ) +
    '<div class="grid"><section class="card"><h2>Choose a failure</h2>' +
    cases
      .map(
        (c, i) =>
          '<div class="item"><div class="row">' +
          symbol('Failure lab') +
          '<div><h3>' +
          c +
          '</h3><p>' +
          effect[i] +
          '</p></div></div>' +
          btn(
            'fault:' + i,
            fault === c ? 'Selected' : 'Select',
            fault === c ? 'active' : 'secondary',
          ) +
          '</div>',
      )
      .join('') +
    '</section>' +
    '<section class="card"><h2>Test setup</h2><p class="segment">' +
    escapeText(run.topic) +
    '</p><small>After checkpoint 3 · ' +
    fault +
    '</small><hr>' +
    btn('simulate', 'Run simulation', 'primary full', 'play') +
    '</section></div>'
  );
}
function evaluations() {
  const finished = evaluation === 'done';
  return (
    heading(
      'Evaluations',
      'Compare versions on the same set of simulated conversations.',
      btn('import', 'Load JSON cases', 'secondary', 'file'),
    ) +
    `
   <div class="grid"><div class="stack"><section class="card"><div class="split"><h2>Conversation tests</h2>${tag(dataset.length + ' cases')}</div>
   ${dataset.map((t, i) => '<div class="item"><div class="row">' + symbol('mic') + escapeText(t) + '</div>' + tag(finished ? (i === 1 && comparison === 'Model B' ? 'Failed' : 'Passed') : evaluation === 'busy' ? 'Running' : 'Ready', finished ? (i === 1 && comparison === 'Model B' ? 'warn' : 'ok') : '') + '</div>').join('')}</section>
   ${finished ? '<div class="card"><h2>Simulated comparison</h2><div class="item">Metric <strong>Baseline → ' + comparison + '</strong></div><div class="item">Passed <strong>' + Math.max(0, dataset.length - 1) + ' → ' + (dataset.length - Number(comparison === 'Model B' && dataset.length > 1)) + '</strong></div><div class="item">P95 latency <strong>1,320 → ' + (comparison === 'Model B' ? '760' : '980') + ' ms</strong></div><div class="item">Cost per run <strong>$0.04 → $0.03</strong></div>' + btn('export', 'Export sample results', 'link', 'file') + '</div>' : ''}</div>
   <section class="card"><h2>Experiment</h2><label class="field">Compare baseline with<select id="compare"><option>Prompt v2</option><option ${comparison === 'Model B' ? 'selected' : ''}>Model B</option></select></label>
   <hr><p>Preview sample results without calling a live model.</p><br>${btn('evaluate', evaluation === 'busy' ? 'Running…' : 'Run evaluation', 'primary full', 'play')}<hr><small>Import a JSON array of up to 20 test names. Example: ["Pause", "Interrupt"]</small></section></div>`
  );
}
function findings() {
  const sample =
    run.topic === prompts[2]
      ? [
          'Days 1–3 · Review fundamentals',
          'Practice asynchronous code and SQL joins',
          'Days 4–7 · Mock interviews',
          'Explain a failed job and its recovery plan',
          'Study schedule',
          'Interview checklist',
        ]
      : run.topic === prompts[1] || run.topic.includes('providers')
        ? [
            'Report A · Streaming',
            'Prioritizes time to first audio',
            'Report B · Reliability',
            'Prioritizes recovery after disconnects',
            'Streaming benchmark',
            'Resilience benchmark',
          ]
        : [
            'Aster Voice · Remote',
            'TypeScript, Node.js and speech pipelines',
            'Meridian Labs · Hyderabad',
            'Real-time media and backend systems',
            'Aster Voice careers',
            'Meridian Labs role description',
          ];
  return (
    '<h3>Findings</h3><div class="item">' +
    sample[0] +
    '<p>' +
    sample[1] +
    ' [1]</p></div><div class="item">' +
    sample[2] +
    '<p>' +
    sample[3] +
    ' [2]</p></div><hr><h3>Sample sources</h3><p>[1] ' +
    sample[4] +
    '<br>[2] ' +
    sample[5] +
    '</p>'
  );
}
function report() {
  if (run.done !== 5) return workflow();
  return (
    heading(
      'Research report',
      'Run #' + run.id + ' · Illustrative content',
      btn('print', 'Print / Save PDF', 'primary', 'file'),
    ) +
    '<div class="grid"><div class="card">' +
    tag('Sample report') +
    '<h2 class="segment">' +
    escapeText(run.topic) +
    '</h2><p>This preview uses fictional results to demonstrate a finished report.</p><hr>' +
    findings() +
    '</div><div class="card"><h2>Delivery</h2><p class="segment">' +
    run.delivery +
    '</p>' +
    btn('email', 'Request email delivery', 'secondary full', 'mail') +
    btn('Traces', 'View trace', 'link full', 'Traces') +
    '</div></div>'
  );
}
const views = {
  Playground: playground,
  Workflows: workflow,
  History: historyPage,
  Memory: memory,
  Settings: settings,
  Traces: traces,
  Evaluations: evaluations,
  'Failure lab': lab,
  Report: report,
};
let observer;
let layout =
  document.body.dataset.layout ||
  (document.body.classList.contains('coral')
    ? 'coral'
    : document.body.classList.contains('studio')
      ? 'studio'
      : 'classic');
$('#layout').onchange = (event) => {
  layout = event.target.value;
  render();
};
function render() {
  observer?.disconnect();
  document.body.classList.toggle('studio', layout !== 'classic');
  const forest = layout === 'forest' || layout === 'sand';
  const floatingCards = layout === 'coral' || forest;
  document.body.classList.toggle('coral', floatingCards);
  document.body.classList.toggle('forest', forest);
  document.body.classList.toggle('sand', layout === 'sand');
  $('#layout').value = layout;
  navigation();
  main.classList.remove('coral-home');
  main.innerHTML = views[page]();
  if (page === 'Workflows' && $('[data-run]'))
    $('[data-run]').value = run.priority;
  if (page === 'Playground') {
    if (layout === 'studio') arrangeStudio();
    if (floatingCards) arrangeCoral();
    observer = new ResizeObserver(
      {
        classic: drawVoice,
        studio: drawSpectrum,
        coral: drawCoral,
        forest: drawForest,
        sand: drawForest,
      }[layout],
    );
    observer.observe($('.stage'));
  }
}

// Draw the voice visual locally so the prototype opens offline.
function drawVoice() {
  const canvas = $('canvas');
  if (!canvas) return;
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    scale = Math.min(devicePixelRatio, 2);
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const cx = w / 2,
    cy =
      $('.center').offsetTop +
      parseFloat(getComputedStyle($('.center')).paddingTop) / 2;
  const radius = Math.min(84, w * 0.2, cy * 0.5);
  const ripple = $('.ripple');
  ripple.style.top = cy + 'px';
  ripple.style.width = radius * 2.2 + 'px';
  for (let i = 0; i < 54; i++) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const t = x / w,
        f = i / 53;
      const y =
        cy +
        Math.cos(t * 10 + f * 3) * Math.sin(t * 6.28 + f) * 33 +
        Math.sin(t * 14 - f * 3) * 24 +
        f * 25 -
        15;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(130,96,240,.105)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  drawVoiceOrb(ctx, cx, cy, radius);
}

function drawVoiceOrb(ctx, cx, cy, radius) {
  ctx.translate(cx, cy);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.42);
  glow.addColorStop(0.6, '#8666ff55');
  glow.addColorStop(1, '#9688ff00');
  ctx.fillStyle = glow;
  ctx.fillRect(-150, -150, 300, 300);
  ctx.scale(radius / 90, radius / 90);
  for (const size of [96, 103]) {
    ctx.beginPath();
    ctx.arc(0, 0, size, 0, Math.PI * 2);
    ctx.strokeStyle = '#a99df655';
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 90, 0, Math.PI * 2);
  ctx.clip();
  const shade = ctx.createRadialGradient(-34, -48, 3, 0, 0, 102);
  ['#f8edff', '#b0bfff', '#7864ff', '#5635cb', '#c4abff'].forEach((color, i) =>
    shade.addColorStop(i / 4, color),
  );
  ctx.fillStyle = shade;
  ctx.fillRect(-90, -90, 180, 180);
  for (let i = 0; i < 150; i++) {
    const f = i / 150;
    ctx.beginPath();
    ctx.moveTo(-100, 60 - 120 * f);
    ctx.bezierCurveTo(
      -45,
      -100 + 120 * f,
      15,
      155 - 250 * f,
      100,
      -40 + 42 * f,
    );
    ctx.strokeStyle =
      'rgba(255,245,255,' + (0.07 + 0.3 * Math.pow(Math.cos(f * 6), 4)) + ')';
    ctx.stroke();
  }
  const lens = ctx.createRadialGradient(0, 0, 40, 0, 0, 90);
  lens.addColorStop(0, '#331eb400');
  lens.addColorStop(0.8, '#cccaff20');
  lens.addColorStop(1, '#fff8ff95');
  ctx.fillStyle = lens;
  ctx.fillRect(-90, -90, 180, 180);
  ctx.fillStyle = layout === 'sand' ? '#122b20' : 'white';
  [10, 23, 36, 21, 44, 31, 17, 9].forEach((n, i) => {
    const length = voice === 'speaking' ? n * 1.5 : n;
    ctx.beginPath();
    ctx.roundRect(i * 8 - 30, -length / 2, 4.5, length, 3);
    ctx.fill();
  });
}

function create(topic) {
  fresh = false;
  run = makeRun(topic);
  Object.assign(run, {
    file,
    search: config.search,
    pdf: config.pdf,
    model: config.model,
  });
  runs.unshift(run);
  run.messages.push(
    ['You', topic],
    ['Vox', 'I started run #' + run.id + '. Follow the steps in Workflows.'],
  );
  draft = file = '';
}
function send(text) {
  if (!text.trim() && !file) return notify('Type a request or choose a prompt');
  clearTimeout(speechTimer);
  if (voice !== 'idle') voice = 'connected';
  const question = text.trim() || 'Analyze ' + file;
  if (fresh || file || ['Completed', 'Cancelled'].includes(run.status)) {
    create(question);
  } else {
    run.messages.push(
      ['You', question],
      [
        'Vox',
        run.done +
          ' of 5 steps saved. Use Change request to revise the research.',
      ],
    );
    log('Progress question answered');
  }
  draft = '';
  render();
  notify('Run #' + run.id + ' · Open Workflows to step through the simulation');
}
function disconnect() {
  clearTimeout(speechTimer);
  voice = 'offline';
  if (!fresh) log('Voice connection closed · progress retained');
}
function speak() {
  if (voice === 'listening') return;
  clearTimeout(speechTimer);
  voice = 'listening';
  render();
  speechTimer = setTimeout(() => {
    if (fresh) create(draft || prompts[0]);
    else run.messages.push(['You', 'Give me a progress update.']);
    log('Voice turn · ' + config.language + ' · ' + config.voice);
    run.messages.push(['Vox', run.done + ' of 5 steps saved.']);
    voice = 'speaking';
    render();
    speechTimer = setTimeout(() => {
      voice = 'connected';
      render();
    }, 6500);
  }, 1300);
}
function recover(target, kind) {
  if (
    target.done === 5 ||
    target.status === 'Recovering' ||
    target.status === 'Cancelled'
  )
    return;
  target.status = 'Recovering';
  target.events.push(kind + ' · step ' + (target.done + 1) + ' interrupted');
  navigate('Workflows');
  setTimeout(() => {
    if (kind === 'Worker crash')
      target.worker = target.worker === 'A' ? 'B' : 'A';
    const message = {
      'Worker crash': 'Worker ' + target.worker + ' took over',
      'API timeout': 'Retry after 2s and 4s · simulated',
      'Voice provider outage': 'Backup voice selected',
      'Connection lost': 'Conversation reconnected',
    }[kind];
    target.events.push(message, 'Reused ' + target.done + ' saved steps');
    target.status = 'Running';
    target.events.push('Retrying step ' + (target.done + 1));
    if (run === target && page === 'Workflows') render();
    notify(
      'Run #' + target.id + ' recovered · ' + target.done + ' steps preserved',
    );
  }, 2200);
}
function editDialog(title, value, callback) {
  modal(
    title,
    '<form id="edit"><input class="input" aria-label="New value" maxlength="500" required><button class="primary">Save changes</button></form>',
  );
  $('#edit input').value = value;
  $('#edit').onsubmit = (e) => {
    e.preventDefault();
    const text = $('#edit input').value.trim();
    if (!text) return;
    dialog.close();
    callback(text);
    render();
  };
}
function revise() {
  if (['Recovering', 'Completed', 'Cancelled'].includes(run.status))
    return notify('Start a new run or wait for recovery.');
  editDialog('Edit research instructions', run.topic, (text) => {
    if (text === run.topic) return;
    run.topic = text;
    run.revision++;
    run.done = 0;
    run.messages.push(
      ['You', text],
      ['Vox', 'I’ll recheck the sources against the new instructions.'],
    );
    log('Revision ' + run.revision + ' · replan and recheck sources');
    notify('New instructions saved · research restarts at planning');
  });
}
function replay() {
  if (playing) {
    clearInterval(interval);
    playing = false;
    render();
    return;
  }
  if (cursor >= run.events.length - 1) cursor = 0;
  playing = true;
  render();
  interval = setInterval(() => {
    cursor++;
    if (cursor >= run.events.length - 1) {
      playing = false;
      clearInterval(interval);
    }
    render();
  }, 900);
}
function beginNew() {
  fresh = true;
  clearTimeout(speechTimer);
  voice = 'idle';
  draft = file = '';
  navigate('Playground');
  $('.composer input').focus();
}

let fresh = true;
const actions = {
  configure: () => {
    const panel = $('#agent-options');
    panel.hidden = !panel.hidden;
    optionsVisible = !panel.hidden;
    if (!panel.hidden) panel.scrollIntoView({ block: 'nearest' });
  },
  menu: () => document.body.classList.toggle('open'),
  info: () =>
    modal(
      'Demo mode',
      '<p>Explore VoxRun with sample conversations and research. Voice playback, provider calls, email and failures are simulated. No microphone or API credits are used.</p><p>Use Finish next step in Workflows to control progress. Reloading clears your changes.</p>' +
        btn('close', 'Got it', 'primary'),
    ),
  close: () => dialog.close(),
  reset: () =>
    modal(
      'Reset demo?',
      '<p>Clear this preview’s changes and restore the sample runs.</p>' +
        btn('confirmReset', 'Reset demo', 'primary'),
    ),
  confirmReset: () => {
    history.replaceState(null, '', '#Playground');
    location.reload();
  },
  new: beginNew,
  prompt: (i) => {
    draft = prompts[i];
    $('.composer input').value = draft;
    $('.composer input').focus();
  },
  toggle: (key) => {
    config[key] = !config[key];
    render();
  },
  voice: speak,
  speak,
  disconnect: () => {
    disconnect();
    render();
  },
  reconnect: () => {
    if (fresh) return speak();
    voice = 'connected';
    log('Session restored');
    render();
    notify('Restored run #' + run.id);
  },
  interrupt: () => {
    if (!config.interrupt)
      return notify('Interruptions are off in Agent settings');
    clearTimeout(speechTimer);
    voice = 'connected';
    log('Playback interrupted · buffered audio cleared');
    run.messages.push(['You', 'Wait, change the requirements.']);
    render();
    revise();
  },
  attach: () => $('#upload').click(),
  removeFile: () => {
    file = '';
    render();
  },
  open: (id) => {
    run = runs.find((r) => r.id === Number(id));
    fresh = false;
    voice = 'idle';
    navigate('Workflows');
  },
  chat: (id) => {
    run = runs.find((r) => r.id === Number(id));
    fresh = false;
    voice = 'connected';
    draft = file = '';
    navigate('Playground');
  },
  advance: () => {
    if (run.status !== 'Running') return notify('Resume the workflow first');
    log(stepNames[run.done] + ' · saved');
    run.done++;
    if (run.done === 5) {
      run.status = 'Completed';
      log('Result ready');
    }
    render();
  },
  pause: () => {
    run.status = run.status === 'Paused' ? 'Running' : 'Paused';
    log(run.status);
    render();
  },
  cancel: () =>
    modal(
      'Cancel this run?',
      '<p>Keep the saved steps in History and stop future steps.</p>' +
        btn('confirmCancel', 'Cancel run', 'danger'),
    ),
  confirmCancel: () => {
    dialog.close();
    run.status = 'Cancelled';
    log('Cancelled');
    render();
  },
  repeat: () => {
    create(run.topic);
    render();
  },
  revise,
  crash: () => recover(run, 'Worker crash'),
  remember: () =>
    editDialog('Add a preference', '', (text) => memories.push(text)),
  edit: (i) =>
    editDialog('Edit preference', memories[i], (text) => (memories[i] = text)),
  delete: (i) => {
    memories.splice(i, 1);
    render();
  },
  play: replay,
  fault: (i) => {
    fault = faults[i];
    render();
  },
  simulate: () => {
    run = makeRun(run.topic, 3);
    runs.unshift(run);
    fresh = false;
    recover(run, fault);
  },
  import: () => $('#dataset').click(),
  evaluate: () => {
    if (evaluation === 'busy') return;
    evaluation = 'busy';
    render();
    setTimeout(() => {
      evaluation = 'done';
      if (page === 'Evaluations') render();
    }, 1100);
  },
  export: () => {
    const a = document.createElement('a');
    const results = dataset.map((name, i) => ({
      name,
      baseline: i !== 1 && dataset.length > 1,
      candidate: !(i === 1 && comparison === 'Model B'),
    }));
    a.href = URL.createObjectURL(
      new Blob(
        [JSON.stringify({ simulation: true, comparison, results }, null, 2)],
        { type: 'application/json' },
      ),
    );
    a.download = 'voxrun-sample-results.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  print: () => window.print(),
  email: () => {
    if (config.approval === 'Never allow')
      return notify('Email delivery is disabled in Settings');
    if (run.delivery === 'Sent in simulation')
      return notify('Already sent in this simulation');
    run.delivery = 'Pending approval';
    log('Email approval requested');
    render();
    modal(
      'Approve email delivery?',
      '<p>Send the sample report to rajiv@example.com? This action is simulated.</p><div class="actions">' +
        btn('approve', 'Approve', 'primary') +
        btn('reject', 'Reject') +
        '</div>',
    );
  },
  approve: () => {
    dialog.close();
    run.delivery = 'Sent in simulation';
    log(run.delivery);
    render();
  },
  reject: () => {
    dialog.close();
    run.delivery = 'Rejected';
    log('Delivery rejected');
    render();
  },
};
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const [action, index] = button.dataset.action.split(':');
  if (pages.includes(action)) navigate(action);
  else actions[action](index);
});
document.addEventListener('submit', (event) => {
  if (!event.target.matches('.composer')) return;
  event.preventDefault();
  send($('.composer input').value);
});
document.addEventListener('input', (e) => {
  if (e.target.matches('.composer input')) draft = e.target.value;
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.key) {
    config[el.dataset.key] = el.value;
    render();
  }
  if (el.dataset.run) {
    run.priority = el.value;
    log('Priority changed to ' + el.value);
    render();
  }
  if (el.id === 'compare') {
    comparison = el.value;
    evaluation = 'ready';
    render();
  }
  if (el.id === 'seek') {
    clearInterval(interval);
    playing = false;
    cursor = Number(el.value);
    render();
  }
});
$('#upload').onchange = (e) => {
  if (!e.target.files.length) return;
  file = e.target.files[0].name;
  e.target.value = '';
  render();
  notify('Filename only · no upload');
};
$('#dataset').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 30000) throw Error();
    const data = JSON.parse(await file.text());
    if (
      !Array.isArray(data) ||
      !data.length ||
      data.length > 20 ||
      data.some((s) => typeof s !== 'string' || !s.trim() || s.length > 160)
    )
      throw Error();
    dataset = data;
    evaluation = 'ready';
    render();
  } catch {
    notify('Choose a JSON array of 1–20 short test names');
  }
};
function route() {
  const target = pages.find(
    (name) => '#' + encodeURIComponent(name) === location.hash,
  );
  navigate(target || 'Playground');
}
window.addEventListener('popstate', route);
route();
