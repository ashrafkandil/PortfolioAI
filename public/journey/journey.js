(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const video = $('journey-video');
  const studio = $('studio');
  const entry = $('entry');
  const seek = $('seek');
  const chapters = [
    { start: 0, name: 'Foundations', description: 'My foundations are in relational data, Delphi and SQL Server — early client-server systems where dependable software first took shape.', keywords: 'Delphi · SQL Server · Relational data', href: '/portfolio/#/about', link: 'Read the full story' },
    { start: 7.7, name: 'Engineering at Scale', description: 'I build enterprise platforms in C# and .NET — long-lived systems where reliability, integration and maintainability matter most.', keywords: 'C# · .NET · Integration · Architecture', href: '/portfolio/#/experience', link: 'See the enterprise record' },
    { start: 15.4, name: 'Inside Capital Markets', description: "From Citi’s FUSION futures platform to RBC Capital Markets commodity-data systems, I work where accuracy is non-negotiable.", keywords: 'Futures · Clearing · Commodity data · Risk', href: '/portfolio/#/projects', link: 'Explore capital-markets platforms' },
    { start: 23.1, name: 'The Architect', description: 'I refactor legacy systems, shape architecture and mentor engineers — helping complex platforms stay understandable and keep evolving.', keywords: 'Modernization · Architecture · Mentorship', href: '/portfolio/#/about', link: 'See how I work' },
    { start: 30.8, name: 'The AI Evolution', description: 'Building on 30+ years of systems thinking, I create retrieval-grounded assistants, agents and orchestration that connect models to real data.', keywords: 'RAG · Agents · Orchestration · Applied AI', href: '/portfolio/#/personal', link: 'See applied AI work' },
    { start: 38.5, name: 'Building the Future', description: 'I’m building IntelliKnowledge for evidence-grounded document Q&A with citations, MarketMind AI for commodity market intelligence, and IntelliQuery for governed natural-language database analytics.', keywords: 'IntelliKnowledge · MarketMind AI · IntelliQuery', href: 'https://github.com/ashrafkandil?tab=repositories', link: 'View these projects on GitHub', development: true },
    { start: 46.2, name: 'The Next Chapter', description: 'I’m open to conversations about AI engineering, platform architecture and intelligent products. Let’s talk about what comes next.', keywords: 'Resume · Projects · Contact', href: '/portfolio/#/resume', link: 'View resume' },
  ];
  const chapterButtons = [...document.querySelectorAll('.chapter-timeline button')];
  let started = false;
  let active = -1;
  let soundEnabled = false;
  let animation = 0;
  let pendingSeek = null;
  let entryTrigger = $('enter-silent');
  const total = () => Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 54;
  const timecode = (time) => {
    const frames = Math.floor(Math.max(0, time) * 24);
    return [Math.floor(frames / 86400), Math.floor(frames / 1440) % 60, Math.floor(frames / 24) % 60, frames % 24].map(n => String(n).padStart(2, '0')).join(':');
  };
  function soundState() {
    video.muted = !soundEnabled;
    video.volume = 0.85;
    $('sound-toggle').setAttribute('aria-pressed', String(soundEnabled));
    $('sound-toggle').setAttribute('aria-label', soundEnabled ? 'Turn sound off' : 'Turn sound on');
  }
  function setChapter(index) {
    if (index === active) return;
    active = index;
    const chapter = chapters[index];
    const number = String(index + 1).padStart(2, '0');
    $('chapter-number').textContent = `SC ${number} · ${chapter.name.toUpperCase()}`;
    $('chapter-title').textContent = chapter.name;
    $('chapter-description').textContent = chapter.description;
    $('chapter-keywords').textContent = chapter.keywords;
    $('chapter-development').hidden = !chapter.development;
    $('chapter-link').href = chapter.href;
    $('chapter-link').textContent = chapter.link + ' ↗';
    $('chapter-live').textContent = `Chapter ${number} of 7: ${chapter.name}`;
    $('transport-scene').textContent = `SC ${number} · ${chapter.name.toUpperCase()}`;
    chapterButtons.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
  }
  function sync() {
    const duration = total();
    const now = pendingSeek ?? Math.min(video.currentTime || 0, duration);
    seek.max = String(duration);
    seek.value = String(now);
    seek.setAttribute('aria-valuetext', `${Math.floor(now)} seconds of ${Math.round(duration)} seconds`);
    $('time-display').textContent = timecode(now);
    $('playhead').style.setProperty('--progress', `${Math.min(100, now / duration * 100)}%`);
    if (started) {
      let index = 0;
      chapters.forEach((chapter, i) => { if (now >= chapter.start) index = i; });
      setChapter(index);
    }
  }
  function showFilm() {
    started = true;
    studio.classList.add('film-started');
    $('opening-copy').hidden = true;
    $('chapter-copy').hidden = false;
    sync();
  }
  function play() {
    showFilm();
    if (video.ended) video.currentTime = 0;
    video.play().catch(() => { $('player-loading').hidden = true; playback(); });
  }
  function togglePlay() {
    if (video.paused) play();
    else video.pause();
  }
  function playback() {
    const playing = !video.paused && !video.ended;
    studio.classList.toggle('is-playing', playing);
    $('play-toggle').textContent = playing ? 'Ⅱ' : '▶';
    $('play-toggle').setAttribute('aria-label', playing ? 'Pause the film' : 'Play the film');
    cancelAnimationFrame(animation);
    if (playing) animation = requestAnimationFrame(tick);
  }
  function tick() {
    sync();
    if (!video.paused && !studio.hidden) animation = requestAnimationFrame(tick);
  }
  function seekTo(value) {
    const time = Math.max(0, Math.min(total(), value));
    showFilm();
    if (video.readyState) video.currentTime = time;
    else pendingSeek = time;
    sync();
  }
  function enter(withSound, trigger) {
    entryTrigger = trigger;
    soundEnabled = withSound;
    soundState();
    entry.hidden = true;
    studio.hidden = false;
    $('film-start').focus({ preventScroll: true });
  }
  function returnToEntry() {
    video.pause();
    started = false;
    active = -1;
    pendingSeek = null;
    if (video.readyState) video.currentTime = 0;
    studio.classList.remove('film-started');
    $('opening-copy').hidden = false;
    $('chapter-copy').hidden = true;
    $('transport-scene').textContent = 'SC 00 · COLD OPEN';
    chapterButtons.forEach(button => button.removeAttribute('aria-current'));
    sync(); playback();
    soundEnabled = false;
    soundState();
    studio.hidden = true;
    entry.hidden = false;
    entryTrigger.focus();
  }
  function loadProgress() {
    let buffered = 0;
    for (let i = 0; i < video.buffered.length; i++) buffered += video.buffered.end(i) - video.buffered.start(i);
    const percent = Math.min(100, Math.round(buffered / total() * 100));
    $('load-progress').value = percent;
    $('load-percent').textContent = `${percent}%`;
    $('load-label').textContent = percent === 100 ? 'READY TO PLAY' : 'LOADING FILM';
    $('media-online').textContent = `7 CHAPTERS · ${Math.round(total())} SECONDS`;
  }
  $('enter-sound').addEventListener('click', event => enter(true, event.currentTarget));
  $('enter-silent').addEventListener('click', event => enter(false, event.currentTarget));
  $('return-entry').addEventListener('click', returnToEntry);
  $('sound-toggle').addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundState();
  });
  $('film-start').addEventListener('click', () => { play(); $('play-toggle').focus(); });
  $('play-toggle').addEventListener('click', togglePlay);
  $('restart').addEventListener('click', () => { seekTo(0); play(); });
  $('fullscreen').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else studio.requestFullscreen?.().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => $('fullscreen').setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen'));
  seek.addEventListener('input', () => seekTo(Number(seek.value)));
  chapterButtons.forEach((button, i) => {
    button.setAttribute('aria-label', `Chapter ${i + 1}: ${chapters[i].name}`);
    button.addEventListener('click', () => { seekTo(chapters[i].start + 0.01); });
  });
  $('stage').addEventListener('click', event => { if (!event.target.closest('a,button')) togglePlay(); });
  document.addEventListener('keydown', event => {
    if (studio.hidden || event.ctrlKey || event.metaKey || event.altKey || event.target.matches('input,textarea,select,[contenteditable]')) return;
    const key = event.key.toLowerCase();
    if (['arrowleft','arrowright'].includes(key)) {
      event.preventDefault(); video.pause(); seekTo(video.currentTime + (key === 'arrowleft' ? -5 : 5));
    } else if (key === ' ' && !event.target.closest('button,a')) { event.preventDefault(); togglePlay(); }
    else if (key === 'm') { event.preventDefault(); $('sound-toggle').click(); }
    else if (key === 'f') { event.preventDefault(); $('fullscreen').click(); }
    else if (key === 'escape' && !document.fullscreenElement) returnToEntry();
  });
  video.addEventListener('loadedmetadata', () => {
    if (pendingSeek !== null) { video.currentTime = pendingSeek; pendingSeek = null; }
    sync(); loadProgress();
  });
  ['progress','loadeddata','canplaythrough'].forEach(name => video.addEventListener(name, loadProgress));
  ['timeupdate','seeking','seeked','durationchange'].forEach(name => video.addEventListener(name, sync));
  ['play','pause','ended'].forEach(name => video.addEventListener(name, playback));
  ['playing','canplay'].forEach(name => video.addEventListener(name, () => { $('player-loading').hidden = true; $('player-error').hidden = true; }));
  video.addEventListener('waiting', () => { if (!video.paused) $('player-loading').hidden = false; });
  video.addEventListener('error', () => {
    $('player-loading').hidden = true;
    $('player-error').hidden = false;
    $('load-label').textContent = 'FILM UNAVAILABLE';
    $('media-online').textContent = 'ENTER TO RETRY · OR EXPLORE THE PORTFOLIO';
  });
  $('retry').addEventListener('click', () => { $('player-error').hidden = true; video.load(); play(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); });
  window.addEventListener('pagehide', () => { video.pause(); });
  soundState(); sync(); loadProgress();
  const requestedEntry = new URLSearchParams(location.search).get('enter');
  if (requestedEntry === 'sound' || requestedEntry === 'silent') {
    enter(requestedEntry === 'sound', requestedEntry === 'sound' ? $('enter-sound') : $('enter-silent'));
    history.replaceState(null, '', location.pathname + location.hash);
  }
})();
