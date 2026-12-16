'use strict';
// Pixel coordinates of the active glass in the two photographs, excluding the bezel.
const monitor = {
  source: {x:616, y:426, width:350, height:200},
  photo: 'assets/monitor.png', width:1672, height:941,
  glass: {x:197, y:73, width:1276, height:716}
};

function monitorHTML(header) {
  const {photo,width,height,glass} = monitor;
  const bounds = `left:${100*glass.x/width}%;top:${100*glass.y/height}%;width:${100*glass.width/width}%;height:${100*glass.height/height}%`;
  return `<section class="closeup closeup-camera">
    <div class="monitor-scene">
      <img src="${photo}" width="${width}" height="${height}" alt="Laptop na biurku w pracowni">
      <div class="monitor-display" style="${bounds}" role="region" aria-label="Ekran laptopa" tabindex="0">
        ${header}
        <div class="monitor-work">
          <div class="monitor-view">
            <h2>Pracownia obrazu</h2>
            <div class="screen" id="screen">
              <canvas id="cam" width="640" height="360"></canvas>
              <video id="clip" playsinline controls muted hidden></video>
              <button class="hotspot" id="hotspot" hidden aria-label="Zbadaj przedmiot na obrazie"></button>
            </div>
            <div class="camlabel" id="camlabel">KAMERA T-01 / zapis testowy</div>
            <p id="camera-result" class="notice" role="status" hidden></p>
          </div>
          <div class="monitor-controls">
            <div class="meta">Źródło obrazu</div>
            <button class="primary" id="generate">Wygeneruj klip testowy</button>
            <button id="fallback">Odtwórz bez pliku</button>
            <div class="meta">Analiza</div>
            <button id="cam-zoom" aria-pressed="false">Powiększenie</button>
            <button id="cam-mono" aria-pressed="false">Tryb monochromatyczny</button>
            <button id="cam-still">Stopklatka</button>
            <small>Rekonstrukcja syntetyczna do ćwiczeń</small>
          </div>
        </div>
        <div id="status" role="status" class="status"></div>
      </div>
    </div>
  </section>`;
}

// Both shots track the same screen rectangle throughout the dissolve.
function trackMonitor(layer, frame) {
  const scene = document.querySelector('.monitor-scene');
  const end = scene.querySelector('.monitor-display').getBoundingClientRect();
  const start = monitor.source;
  const sx = frame.width / 1536, sy = frame.height / 1024;
  const dx = end.left - (frame.left + start.x*sx);
  const dy = end.top - (frame.top + start.y*sy);
  const zx = end.width / (start.width*sx), zy = end.height / (start.height*sy);
  layer.style.transformOrigin = `${start.x*sx}px ${start.y*sy}px`;
  scene.style.transformOrigin = `${100*monitor.glass.x/monitor.width}% ${100*monitor.glass.y/monitor.height}%`;
  const timing = {duration:840,easing:'cubic-bezier(.42,0,.2,1)'};
  const move = (x,y,w,h) => `translate(${x}px,${y}px) scale(${w},${h})`;
  const rest = move(0,0,1,1);
  scene.animate([{transform:move(-dx,-dy,1/zx,1/zy)},{transform:rest}],timing);
  scene.querySelector('.monitor-display').animate([{opacity:0},{opacity:0,offset:.78},{opacity:1}],timing);
  return layer.animate([
    {transform:rest,opacity:1},
    {opacity:1,offset:.55},
    {opacity:0,offset:.97},
    {transform:move(dx,dy,zx,zy),opacity:0}
  ],timing);
}

// Only navigation animates. Ordinary renders (sync, forms, search) stay still.
function officeNavigation(navigate) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let origin, flight, loading;
  const detail = new Image();
  function preload() {
    if (!detail.src) detail.src = monitor.photo;
  }
  function stop() {
    loading = null;
    document.querySelectorAll('.monitor-scene, .monitor-display').forEach(el => {
      for (const animation of el.getAnimations()) animation.cancel();
    });
    flight?.effect.target.remove();
    flight?.cancel();
    flight = null;
  }
  reduced.addEventListener('change', stop);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing &&
        !document.fullscreenElement && (loading || document.querySelector('.closeup'))) {
      if (loading) {
        loading = null;
        document.querySelector('#status').textContent = '';
      } else navigate('desk');
    }
  });

  function transition(tool, trigger, renderPage) {
    const note = document.querySelector('#note');
    if (tool === 'board' && note) {
      note.focus();
      return;
    }
    if (note && note.value !== note.defaultValue &&
        !confirm('Porzucić niezapisane zmiany w notatniku i przejść dalej?')) return;
    stop();
    const photo = document.querySelector('#office-photo');
    const target = document.querySelector('.office-target[data-go="'+tool+'"]');
    if (tool === 'camera' && photo && !detail.naturalWidth) {
      preload();
      const request = loading = {};
      document.querySelector('#status').textContent = 'Wczytywanie zbliżenia…';
      detail.decode().then(() => {
        if (loading === request && photo.isConnected) navigate(tool, trigger);
      }).catch(() => {
        if (loading !== request || !photo.isConnected) return;
        detail.removeAttribute('src');
        document.querySelector('#status').textContent = 'Nie udało się wczytać zdjęcia monitora. Spróbuj ponownie.';
      });
      return;
    }
    let from;
    if (photo && target) {
      origin = {y:scrollY, tool, list:!!trigger?.dataset.access};
      if (!reduced.matches && photo.naturalWidth && photo.animate) {
        const frame = photo.getBoundingClientRect();
        const box = target.getBoundingClientRect();
        const x = box.left + box.width/2, y = box.top + box.height/2;
        const layer = photo.cloneNode();
        layer.removeAttribute('id');
        layer.className = 'office-flight';
        layer.alt = '';
        Object.assign(layer.style, {
          left:frame.left+'px', top:frame.top+'px', width:frame.width+'px', height:frame.height+'px',
          transformOrigin:(x-frame.left)+'px '+(y-frame.top)+'px'
        });
        document.body.append(layer);
        from = {layer,frame,x,y,box};
      }
    }
    renderPage();
    if (from) {
      const {layer,frame,x,y,box} = from;
      if (tool === 'camera') {
        flight = trackMonitor(layer, frame);
      } else {
        const zoom = Math.min(4, frame.width / box.width);
        const transform = 'translate('+(innerWidth/2-x)+'px,'+(innerHeight/2-y)+'px) scale('+zoom+')';
        flight = layer.animate([
          {transform:'none',opacity:1},
          {transform,opacity:0}
        ], {duration:460,easing:'cubic-bezier(.35,0,.2,1)'});
      }
      flight.onfinish = () => {
        layer.remove();
        if (flight?.effect.target === layer) flight = null;
      };
    }
    if (tool === 'desk' && origin) {
      scrollTo(0,origin.y);
      const shortcut = document.querySelector('[data-access="'+origin.tool+'"]');
      const hotspot = document.querySelector('.office-target[data-go="'+origin.tool+'"]');
      (origin.list && shortcut?.offsetWidth ? shortcut : hotspot)?.focus({preventScroll:true});
      origin = null;
    } else {
      scrollTo(0,0);
      const title = document.querySelector('.closeup h2');
      if (title) {
        title.tabIndex = -1;
        title.focus({preventScroll:true});
      }
    }
  }
  return {transition,preload};
}
