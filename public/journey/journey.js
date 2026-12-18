(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const video = $('journey-video');
  const videoBg = $('journey-video-bg');
  const studio = $('studio');
  const seek = $('seek');
  const phoneMedia = window.matchMedia(
    '(max-width: 640px) and (min-height: 501px), (max-height: 500px) and (pointer: coarse)'
  );
  let chapters = [];
  let chapterButtons = [];
  let copy = {};
  let durationSeconds = 0;
  let initialized = false;
  let started = false;
  let active = -1;
  let soundEnabled = true;
  let animation = 0;
  let pendingSeek = null;

  const copyText = (key) => copy[key] ?? '';
  const template = (value, values) =>
    String(value ?? '').replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
  const total = () => (Number.isFinite(video.duration) && video.duration > 0 ? video.duration : durationSeconds);

  function setupBackgroundVideo() {
    if (!videoBg || !phoneMedia.matches) return;
    if (!videoBg.getAttribute('src')) {
      const source = video.getAttribute('src');
      if (!source) return;
      videoBg.muted = true;
      videoBg.preload = 'auto';
      videoBg.setAttribute('src', source);
      videoBg.load();
    }
  }

  function syncBackgroundVideo(force = false) {
    if (!videoBg) return;
    if (!phoneMedia.matches || !videoBg.getAttribute('src')) {
      if (!videoBg.paused) videoBg.pause();
      return;
    }
    const target = video.currentTime || 0;
    if (force || Math.abs(videoBg.currentTime - target) > 0.2) {
      try {
        videoBg.currentTime = target;
      } catch {}
    }
    if (video.playbackRate && videoBg.playbackRate !== video.playbackRate) {
      videoBg.playbackRate = video.playbackRate;
    }
    if (!video.paused && !video.ended) {
      if (videoBg.paused) videoBg.play().catch(() => {});
    } else if (!videoBg.paused) {
      videoBg.pause();
    }
  }
  const timecode = (time) => {
    const frames = Math.floor(Math.max(0, time) * 24);
    return [Math.floor(frames / 86400), Math.floor(frames / 1440) % 60, Math.floor(frames / 24) % 60, frames % 24]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
  };

  function applyCopy() {
    document.querySelectorAll('[data-journey-copy]').forEach((element) => {
      element.textContent = copyText(element.dataset.journeyCopy);
    });
    document.querySelectorAll('[data-journey-label]').forEach((element) => {
      element.setAttribute('aria-label', copyText(element.dataset.journeyLabel));
    });
    document.querySelectorAll('[data-journey-title]').forEach((element) => {
      element.setAttribute('title', copyText(element.dataset.journeyTitle));
    });
    document.querySelectorAll('[data-journey-alt]').forEach((element) => {
      element.setAttribute('alt', copyText(element.dataset.journeyAlt));
    });
  }

  function applyMeta(meta) {
    if (!meta) return;
    document.title = meta.title ?? '';
    const set = (selector, value) => {
      if (value === undefined || value === null) return;
      const element = document.querySelector(selector);
      if (element) element.setAttribute('content', value);
    };
    set('meta[name="description"]', meta.description);
    set('meta[property="og:title"]', meta.ogTitle);
    set('meta[property="og:description"]', meta.ogDescription);
    set('meta[name="theme-color"]', meta.themeColor);
  }

  function renderTimeRuler() {
    const ruler = $('time-ruler');
    ruler.replaceChildren();
    const last = Math.max(0, Math.floor(durationSeconds / 5) * 5);
    for (let seconds = 0; seconds <= last; seconds += 5) {
      const mark = document.createElement('span');
      mark.textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
      ruler.append(mark);
    }
  }

  function renderChapters() {
    const timeline = $('chapter-timeline');
    const titleTrack = $('title-track');
    timeline.replaceChildren();
    titleTrack.replaceChildren();
    chapters.forEach((chapter, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.index = String(index);
      button.textContent = chapter.timelineLabel;
      button.title = chapter.name + (chapter.development ? copyText('chapter.timelineTitleSuffix') : '');
      button.setAttribute(
        'aria-label',
        template(copyText('chapter.ariaTemplate'), { number: index + 1, name: chapter.name })
      );
      button.addEventListener('click', () => seekTo(Number(chapter.start) + 0.01));
      timeline.append(button);

      const marker = document.createElement('span');
      marker.textContent = copyText('transport.titleTrack');
      titleTrack.append(marker);
    });
    chapterButtons = [...timeline.querySelectorAll('button')];
  }

  function fullscreenState() {
    $('fullscreen').setAttribute(
      'aria-label',
      document.fullscreenElement
        ? copyText('transport.exitFullscreenLabel')
        : copyText('transport.fullscreenLabel')
    );
  }

  function soundState() {
    const muted = !soundEnabled;
    video.muted = muted;
    video.volume = 0.85;
    $('sound-toggle').setAttribute('aria-pressed', String(soundEnabled));
    $('sound-toggle').setAttribute(
      'aria-label',
      soundEnabled ? copyText('transport.soundOnLabel') : copyText('transport.soundOffLabel')
    );
    $('mute-toggle').setAttribute('aria-pressed', String(muted));
    $('mute-toggle').setAttribute(
      'aria-label',
      muted ? copyText('transport.unmuteLabel') : copyText('transport.muteLabel')
    );
    $('mute-toggle').setAttribute(
      'title',
      muted ? copyText('transport.unmuteTitle') : copyText('transport.muteTitle')
    );
  }

  function setChapter(index) {
    if (index === active) return;
    active = index;
    const chapter = chapters[index];
    if (!chapter) return;
    const number = String(index + 1).padStart(2, '0');
    const name = String(chapter.name ?? '').toUpperCase();
    $('chapter-number').textContent = template(copyText('transport.sceneTemplate'), { number, name });
    $('chapter-title').textContent = chapter.name;
    $('chapter-description').textContent = chapter.description;
    $('chapter-keywords').textContent = chapter.keywords;
    $('chapter-development').hidden = !chapter.development;
    $('chapter-link').href = chapter.href;
    $('chapter-link').textContent = chapter.link + copyText('chapter.linkSuffix');
    $('chapter-live').textContent = template(copyText('chapter.liveTemplate'), {
      number,
      total: chapters.length,
      name: chapter.name,
    });
    $('transport-scene').textContent = template(copyText('transport.sceneTemplate'), { number, name });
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
    seek.setAttribute(
      'aria-valuetext',
      template(copyText('transport.seekValueTemplate'), {
        seconds: Math.floor(now),
        total: Math.round(duration),
      })
    );
    $('time-display').textContent = timecode(now);
    $('playhead').style.setProperty('--progress', `${Math.min(100, (now / duration) * 100)}%`);
    if (started) {
      let index = 0;
      chapters.forEach((chapter, i) => {
        if (now >= Number(chapter.start)) index = i;
      });
      setChapter(index);
    }
    syncBackgroundVideo();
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
    video.play().catch(() => {
      $('player-loading').hidden = true;
      playback();
    });
  }

  function togglePlay() {
    if (video.paused) play();
    else video.pause();
  }

  function playback() {
    const playing = !video.paused && !video.ended;
    studio.classList.toggle('is-playing', playing);
    $('play-toggle').textContent = playing
      ? copyText('transport.pauseGlyph')
      : copyText('transport.playGlyph');
    $('play-toggle').setAttribute(
      'aria-label',
      playing ? copyText('transport.pauseLabel') : copyText('transport.playLabel')
    );
    cancelAnimationFrame(animation);
    if (playing) animation = requestAnimationFrame(tick);
    syncBackgroundVideo(true);
  }

  function tick() {
    sync();
    if (!video.paused) animation = requestAnimationFrame(tick);
  }

  function seekTo(value) {
    const time = Math.max(0, Math.min(total(), value));
    showFilm();
    if (video.readyState) video.currentTime = time;
    else pendingSeek = time;
    sync();
  }

  function returnToColdOpen() {
    video.pause();
    started = false;
    active = -1;
    pendingSeek = null;
    if (video.readyState) video.currentTime = 0;
    studio.classList.remove('film-started');
    $('opening-copy').hidden = false;
    $('chapter-copy').hidden = true;
    $('transport-scene').textContent = copyText('transport.coldOpenScene');
    chapterButtons.forEach((button) => button.removeAttribute('aria-current'));
    sync();
    playback();
    soundEnabled = true;
    soundState();
    $('film-start').focus({ preventScroll: true });
  }

  function bindControls() {
    $('return-entry').addEventListener('click', returnToColdOpen);
    $('sound-toggle').addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      soundState();
    });
    $('mute-toggle').addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      soundState();
    });
    $('film-start').addEventListener('click', () => {
      play();
      $('play-toggle').focus();
    });
    $('play-toggle').addEventListener('click', togglePlay);
    $('restart').addEventListener('click', () => {
      seekTo(0);
      play();
    });
    $('fullscreen').addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else studio.requestFullscreen?.().catch(() => {});
    });
    document.addEventListener('fullscreenchange', fullscreenState);
    seek.addEventListener('input', () => seekTo(Number(seek.value)));
    $('stage').addEventListener('click', (event) => {
      if (!event.target.closest('a,button')) togglePlay();
    });
    document.addEventListener('keydown', (event) => {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.target.matches('input,textarea,select,[contenteditable]')
      ) return;
      const key = event.key.toLowerCase();
      if (['arrowleft', 'arrowright'].includes(key)) {
        event.preventDefault();
        video.pause();
        seekTo(video.currentTime + (key === 'arrowleft' ? -5 : 5));
      } else if (key === ' ' && !event.target.closest('button,a')) {
        event.preventDefault();
        togglePlay();
      } else if (key === 'm') {
        event.preventDefault();
        $('sound-toggle').click();
      } else if (key === 'f') {
        event.preventDefault();
        $('fullscreen').click();
      } else if (key === 'escape' && !document.fullscreenElement) {
        returnToColdOpen();
      }
    });
    video.addEventListener('loadedmetadata', () => {
      if (pendingSeek !== null) {
        video.currentTime = pendingSeek;
        pendingSeek = null;
      }
      sync();
    });
    ['timeupdate', 'seeking', 'seeked', 'durationchange'].forEach((name) => video.addEventListener(name, sync));
    ['play', 'pause', 'ended'].forEach((name) => video.addEventListener(name, playback));
    ['playing', 'canplay'].forEach((name) =>
      video.addEventListener(name, () => {
        $('player-loading').hidden = true;
        $('player-error').hidden = true;
      })
    );
    video.addEventListener('waiting', () => {
      if (!video.paused) $('player-loading').hidden = false;
    });
    video.addEventListener('error', () => {
      $('player-loading').hidden = true;
      $('player-error').hidden = false;
    });
  }

  function init(data) {
    chapters = Array.isArray(data.chapters) ? data.chapters : [];
    copy = data.copy ?? {};
    const seconds = Number(data.meta?.durationSeconds);
    if (!Number.isFinite(seconds) || seconds <= 0) {
      throw new Error('Journey duration is missing from the database.');
    }
    durationSeconds = seconds;
    applyMeta(data.meta);
    applyCopy();
    renderTimeRuler();
    renderChapters();
    setupBackgroundVideo();
    phoneMedia.addEventListener?.('change', () => {
      setupBackgroundVideo();
      syncBackgroundVideo(true);
    });
    videoBg?.addEventListener('loadedmetadata', () => syncBackgroundVideo(true));
    fullscreenState();
    soundState();
    $('transport-scene').textContent = copyText('transport.coldOpenScene');
    bindControls();
    initialized = true;
    studio.removeAttribute('aria-busy');
    playback();
    sync();
  }

  async function boot() {
    studio.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch('/api/journey', {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`Journey content request failed (${response.status})`);
      init(await response.json());
    } catch (error) {
      studio.removeAttribute('aria-busy');
      // Recovery controls must stay usable even when database copy is unavailable.
      $('player-error-title').textContent = 'Journey content could not load. Please try again.';
      $('retry').textContent = 'Try again';
      $('player-error-link').textContent = 'View portfolio';
      $('player-error').hidden = false;
      console.error(error);
    }
  }

  $('retry').addEventListener('click', () => {
    $('player-error').hidden = true;
    if (!initialized) {
      boot();
      return;
    }
    video.load();
    play();
  });

  boot();
})();
