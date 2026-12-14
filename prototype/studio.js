// Both layouts use the same application state, controls and simulation.
let optionsVisible = false;

function arrangeStudio() {
  const grid = main.querySelector('.grid');
  const stage = grid.querySelector('.stage');
  const sidebar = grid.querySelector('.stack');
  const options = sidebar.firstElementChild;
  options.id = 'agent-options';
  options.hidden = !optionsVisible;
  grid.classList.add('desk');
  main.querySelector('h1').textContent = 'Voice studio';
  main.querySelector('.heading p').textContent =
    'Research assistant  /  ' + config.voice + '  /  ' + config.model;
  main
    .querySelector('.heading .actions')
    .insertAdjacentHTML(
      'afterbegin',
      btn('configure', 'Configure', 'secondary', 'Settings'),
    );

  const messages = grid.querySelector('.card.segment');
  const promptsPanel = grid.querySelector('.prompts');
  if (messages) {
    messages.classList.remove('segment');
    messages.classList.add('transcript');
    stage.before(messages);
    messages.append(stage.querySelector('.composer'));
    if (file) messages.append(stage.querySelector(':scope > .row'));
  }
  stage.insertAdjacentHTML('beforeend', '<div class="meter"></div>');
  const latest = sidebar.lastElementChild;
  latest.remove();
  const completed = run.done === stepNames.length;
  const paused = run.status === 'Paused';
  const pending = run.status === 'Recovering';
  const cancelled = run.status === 'Cancelled';
  const steps = stepNames
    .map((label, index) => {
      const saved = index < run.done;
      const current = index === run.done && !cancelled;
      const name =
        index === 1 && run.search === false
          ? 'Use local sample data'
          : index === 4 && run.pdf === false
            ? 'Prepare text summary'
            : label;
      return `<li class="${saved ? 'saved' : current ? 'current' : ''}">
      <b>${saved ? icon('check') : index + 1}</b>
      <div>${name}<small>${saved ? 'Checkpoint saved' : current ? run.status + ' · Worker ' + run.worker : cancelled ? 'Cancelled' : 'Waiting'}</small></div>
      ${current ? icon('Playground') : ''}
    </li>`;
    })
    .join('');
  let controls = '';
  if (completed)
    controls = btn('Report', 'Open report', 'primary full', 'file');
  else if (cancelled)
    controls = btn('repeat', 'Run again', 'primary full', 'play');
  else if (pending) controls = tag('Restoring checkpoint', 'warn');
  else
    controls = paused
      ? btn('pause', 'Resume workflow', 'primary full', 'play')
      : btn('advance', 'Finish next step', 'primary', 'check') +
        mini('pause', 'Pause workflow', 'pause');

  sidebar.insertAdjacentHTML(
    'afterbegin',
    `<section class="card monitor">
    <div class="split"><span class="eyebrow">${fresh ? 'Latest workflow' : 'Current workflow'} · #${run.id}</span>${mini('Workflows', 'Open workflow', 'arrow')}</div>
    <h2>${escapeText(run.topic)}</h2>${progress()}
    <ol>${steps}</ol>
    <div class="actions">${controls}</div>
    <div class="split">${btn('Traces', 'Trace', 'link', 'Traces')}${!completed && !cancelled && !pending ? btn('crash', 'Test crash', 'link', 'Failure lab') : ''}</div>
  </section>`,
  );
  if (optionsVisible) sidebar.prepend(options);
  if (messages) {
    const head = promptsPanel.previousElementSibling;
    head.remove();
    promptsPanel.remove();
  }
}

// A deterministic decorative waveform. The browser never opens the microphone.
function drawSpectrum() {
  const canvas = $('.stage canvas');
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = Math.min(window.devicePixelRatio, 2);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  const y = height / 2;
  const hue = ctx.createLinearGradient(0, 0, width, 0);
  ['#345b63', '#3fe2d2', '#bdffe1', '#74dff0', '#7487ff'].forEach(
    (color, index) => hue.addColorStop(index / 4, color),
  );
  const bell = (x, center, spread) => Math.exp(-(((x - center) / spread) ** 2));
  ctx.lineCap = 'round';
  const count = Math.floor(width / 5);
  for (let i = 0; i < count; i++) {
    const x = i / count;
    const envelope =
      0.35 * bell(x, 0.21, 0.075) +
      0.88 * bell(x, 0.405, 0.056) +
      0.45 * bell(x, 0.51, 0.058) +
      0.73 * bell(x, 0.62, 0.053) +
      0.22 * bell(x, 0.79, 0.052);
    const texture = 0.54 + 0.32 * Math.sin(i * 3.9) + 0.14 * Math.cos(i * 0.84);
    const size = 1.5 + y * envelope * texture;
    ctx.strokeStyle = hue;
    ctx.lineWidth = 2.7;
    ctx.shadowColor = '#6bfbd065';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(i * 5 + 2, y - size);
    ctx.lineTo(i * 5 + 2, y + size);
    ctx.stroke();
  }
}
