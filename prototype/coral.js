function accentPicker() {
  const picker = document.createElement('div');
  picker.className = 'accents';
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', 'Accent color');
  const label = document.createElement('span');
  picker.append(label);
  function selectAccent(name) {
    document.body.dataset.accent = name;
    label.textContent = name;
    for (const button of picker.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.title === name));
    }
  }
  for (const name of ['Original', 'Apricot', 'Honey', 'Seafoam']) {
    const button = document.createElement('button');
    button.title = name;
    button.setAttribute('aria-label', name);
    button.dataset.accent = name;
    button.onclick = () => selectAccent(name);
    picker.append(button);
  }
  selectAccent(document.body.dataset.accent || 'Apricot');
  return picker;
}

// Reuse the conversation and workflow state across layouts.
function arrangeCoral() {
  const grid = main.querySelector('.grid');
  const stage = grid.querySelector('.stage');
  const options = grid.querySelector('.stack .card');
  const messages = grid.querySelector('.segment.card');
  const prompts = grid.querySelector('.prompts');
  const heading = main.querySelector('.heading');
  const status = stage.querySelector('.stageTop');
  const title = stage.querySelector('.center h2');
  const hint = stage.querySelector('.center p');

  main.classList.add('coral-home');
  options.id = 'agent-options';
  options.hidden = !optionsVisible;
  heading.querySelector('h1').textContent = 'Voice playground';
  heading.querySelector('p').textContent =
    config.voice + '  /  ' + config.model;
  heading
    .querySelector('.actions')
    .insertAdjacentHTML(
      'afterbegin',
      btn('configure', 'Configure', 'secondary', 'Settings'),
    );
  const artwork = document.createElement('div');
  if (layout === 'sand') heading.querySelector('.actions').prepend(accentPicker());
  artwork.className = 'sound-art';
  artwork.append(stage.querySelector('canvas'));
  stage.prepend(artwork);
  if (voice === 'idle' && layout === 'coral') {
    title.innerHTML = 'What should we<br><em>research?</em>';
    hint.textContent =
      'Talk to VoxRun or type a question to get a report with sources.';
  }
  status.insertAdjacentHTML(
    'beforeend',
    '<span class="voice-name">' +
      escapeText(config.voice.split(' · ')[0]) +
      '</span>',
  );
  const cards = document.createElement('div');
  cards.className = 'floating';
  const next =
    run.status === 'Completed'
      ? ['Report', 'Open report', 'file']
      : run.status === 'Cancelled'
        ? ['repeat', 'Run again', 'play']
        : run.status === 'Paused'
          ? ['pause', 'Resume run', 'play']
          : run.status === 'Running'
            ? ['advance', 'Finish next step', 'check']
            : ['Workflows', 'View recovery', 'History'];
  const percent = run.done * 20;
  cards.innerHTML = `
    <button class="float-card latest" data-action="Workflows">
      <span class="split"><span class="row">${icon('Workflows')} Workflow #${run.id}</span>${icon('arrow')}</span>
      <strong>${escapeText(run.topic)}</strong>
      <span class="run-state">${run.status} · Worker ${run.worker}</span>
    </button>
    <button class="float-card gauge" data-action="${next[0]}">
      <span class="split">Steps saved <b>${run.done} / 5</b></span>
      <span class="dial" style="--progress:${percent * 1.8}deg"><strong>${percent}%</strong></span>
      <span class="row">${icon(next[2])}${next[1]}</span>
    </button>
    <button class="float-card sample" data-action="Traces">
      <span class="split"><span class="row">${icon('Traces')} Voice trace</span>${icon('arrow')}</span>
      <strong>714 <small>ms</small></strong>
      <span class="timing">${[146, 318, 182, 68].map((n) => '<i style="flex:' + n + '"></i>').join('')}</span>
      <span>Sample time to first audio</span>
    </button>`;
  const promptTitle = prompts.previousElementSibling;
  grid.replaceWith(stage);
  stage.before(options);
  if (messages) main.append(messages);
  main.append(cards, promptTitle, prompts);
}

// The central controls stay clear while the wave rises towards both edges.
function drawForest() {
  const canvas = $('.sound-art canvas');
  if (!canvas) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = Math.min(2, devicePixelRatio);
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  let seed = 42;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  ctx.fillStyle = '#fff2d6';
  for (let i = 0; i < width * 1.5; i++) {
    const x = random() * width;
    const y = random() * height;
    const edge = Math.abs((2 * x) / width - 1);
    ctx.globalAlpha = random() * edge ** 2 * 0.65;
    ctx.beginPath();
    ctx.arc(x, y, random() + 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  [
    '#c5aaff',
    '#a97aff',
    '#d5bcff',
    '#d5bcff',
    '#a97aff',
    '#e8dcc4',
  ].forEach((color, index) => gradient.addColorStop(index / 5, color));
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 0.9;
  const center = $('.center');
  const space = parseFloat(getComputedStyle(center).paddingTop);
  const cy = center.offsetTop + space / 2;
  const radius = Math.min(space * 0.39, width * 0.21);
  ctx.globalAlpha = 0.24;
  for (let i = 0; i < 48; i++) {
    ctx.beginPath();
    const phase = i / 47;
    for (let x = 0; x <= width; x += 2) {
      const t = x / width;
      const wave =
        Math.sin(t * 23 + phase * 4) * 0.09 +
        Math.sin(t * 10 - phase * 2) * 0.1;
      ctx.lineTo(x, cy + radius * (wave * 3 + (phase - 0.5) * 0.55));
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  drawVoiceOrb(ctx, width / 2, cy, radius);
}

// A wireframe ring with a changing radius gives the voice surface its folded shape.
function drawCoral() {
  const canvas = $('.sound-art canvas');
  if (!canvas) return;
  const ratio = Math.min(devicePixelRatio, 2);
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  ctx.translate(width / 2, height / 2);
  const radius = Math.min(width, height) * 0.335;
  const tau = Math.PI * 2;
  const gradient = ctx.createLinearGradient(-radius, -radius, radius, radius);
  ['#fff4d9', '#ff9780', '#ff594e', '#ffb092', '#fff2de'].forEach((color, i) =>
    gradient.addColorStop(i / 4, color),
  );
  ctx.strokeStyle = gradient;
  for (let band = 0; band < 115; band++) {
    const t = band / 114;
    ctx.beginPath();
    for (let k = 0; k <= 440; k++) {
      const angle = (k * tau) / 440;
      const wave =
        Math.sin(angle * 3 + t * 4.5) + 0.42 * Math.cos(angle * 5 - t * 6);
      const size = radius * (0.65 + 0.42 * t + 0.16 * wave);
      const x =
        size * Math.cos(angle) + 0.06 * radius * Math.sin(angle * 2 + t * 4);
      const y = size * Math.sin(angle);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.lineWidth = 0.65;
    ctx.globalAlpha = 0.25 + 0.45 * Math.pow(Math.cos(t * 9), 4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f4ede0';
  const unit = radius / 105;
  [8, 16, 31, 20, 42, 26, 12, 7].forEach((n, i) => {
    ctx.beginPath();
    ctx.roundRect(
      (i * 8 - 30) * unit,
      (-n * unit) / 2,
      4 * unit,
      n * unit,
      3 * unit,
    );
    ctx.fill();
  });
}
