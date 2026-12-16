'use strict';

function officeTools(view) {
  const digital = view.mode==='solo' || view.role==='B';
  return Object.entries(officeScenes)
    .filter(([,scene])=>digital || !scene.digital)
    .map(([go,{title,hit:[x,y,w,h]}])=>({go,label:title,x,y,w,h}));
}

const detailWidth = 1672, detailHeight = 941;

function sceneHTML(tool, content) {
  const {file,label,surface,area:[x,y,w,h]} = officeScenes[tool];
  const photo = 'assets/'+file;
  // Crop only the margins. The interactive surface stays within the viewport.
  const maxWidth = 96*detailWidth/(2*Math.max(detailWidth/2-x,x+w-detailWidth/2));
  const maxHeight = 97*detailWidth/(2*Math.max(detailHeight/2-y,y+h-detailHeight/2));
  return `<section class="closeup closeup-${tool}" style="--photo:url('${file}');--limit-x:${maxWidth}cqw;--limit-y:${maxHeight}cqh">
    <div class="scene-photo ${surface}-scene" style="--paper-offset:${50-100*x/detailWidth}%">
      <img src="${photo}" width="${detailWidth}" height="${detailHeight}" alt="">
      <div class="surface ${surface}-display" role="region" aria-label="${label}" tabindex="0"
           style="left:${100*x/detailWidth}%;top:${100*y/detailHeight}%;width:${100*w/detailWidth}%;height:${100*h/detailHeight}%">
        <div class="surface-content">${content}
          <div id="status" role="status" class="status"></div>
        </div>
      </div>
    </div>
  </section>`;
}

function monitorHTML() {
  return `<div class="monitor-work">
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
        </div>`;
}

// Match the moving object in both shots. Desk objects foreshorten heavily in
// the wide shot, so keep its scale uniform while the incoming view levels out.
function trackScene(layer, frame, tool) {
  const scene = document.querySelector('.scene-photo');
  const surface = scene.querySelector('.surface');
  const end = surface.getBoundingClientRect();
  const {source:[x,y,w,h]} = officeScenes[tool];
  const rect = scene.getBoundingClientRect();
  const sx = frame.width/1536, sy = frame.height/1024;
  const dx = end.left + end.width/2 - (frame.left + (x+w/2)*sx);
  const dy = end.top + end.height/2 - (frame.top + (y+h/2)*sy);
  const zx = end.width/(w*sx), zy = end.height/(h*sy);
  layer.style.transformOrigin = `${(x+w/2)*sx}px ${(y+h/2)*sy}px`;
  scene.style.transformOrigin = `${end.left+end.width/2-rect.left}px ${end.top+end.height/2-rect.top}px`;
  const timing = {duration:840,easing:'cubic-bezier(.42,0,.2,1)'};
  const move = (a,b,i,j) => `translate(${a}px,${b}px) scale(${i},${j})`;
  const rest = move(0,0,1,1);
  const frontal = tool==='camera' || tool==='pins';
  const zoom = Math.sqrt(zx*zy);
  scene.animate([{transform:move(-dx,-dy,1/zx,1/zy)},{transform:rest}],timing);
  surface.animate([{opacity:0},{opacity:0,offset:.77},{opacity:1}],timing);
  return layer.animate([
    {transform:rest,opacity:1},
    {opacity:1,offset:frontal ? .55 : .31},
    {opacity:0,offset:.94},
    {transform:move(dx,dy,frontal?zx:zoom,frontal?zy:zoom),opacity:0}
  ],timing);
}

function officeNavigation(navigate) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let origin, flight, loading;
  const pending = new Map();

  // Share in-flight requests. A failed asset can be retried on the next click.
  function preload(tool) {
    if (!Object.hasOwn(officeScenes,tool)) return;
    if (!pending.has(tool)) {
      const photo = new Image();
      photo.src = 'assets/'+officeScenes[tool].file;
      pending.set(tool,photo.decode().then(()=>photo,()=>{
        pending.delete(tool);
        return null;
      }));
    }
    return pending.get(tool);
  }

  function stop() {
    loading = null;
    document.querySelectorAll('.scene-photo, .surface').forEach(el => {
      for (const animation of el.getAnimations()) animation.cancel();
    });
    flight?.effect.target.remove();
    flight?.cancel();
    flight = null;
  }
  reduced.addEventListener('change', ()=>{ if (flight) stop() });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || document.fullscreenElement) return;
    if (loading) {
      loading = null;
      document.querySelector('#status').textContent = '';
    } else if (document.querySelector('.closeup')) navigate('desk');
  });

  async function transition(tool, trigger, renderPage) {
    stop();
    const note = document.querySelector('#note');
    if (tool === 'board' && note) {
      note.focus();
      return;
    }
    if (tool !== 'desk') {
      const request = loading = {};
      const status = document.querySelector('#status');
      const timer = setTimeout(()=>{
        if (loading===request) status.textContent='Wczytywanie zbliżenia…';
      },180);
      const photo = await preload(tool);
      clearTimeout(timer);
      if (loading !== request) return;
      loading = null;
      status.textContent = '';
      if (!photo) {
        status.textContent = tool==='camera' ? 'Nie udało się wczytać zdjęcia monitora. Spróbuj ponownie.' :
          'Nie udało się wczytać zbliżenia. Spróbuj ponownie.';
        return;
      }
    }
    if (note && note.value !== note.defaultValue &&
        !confirm('Porzucić niezapisane zmiany w notatniku i przejść dalej?')) return;

    const photo = document.querySelector('#office-photo');
    let layer, frame;
    if (photo && tool !== 'desk') {
      origin = {y:scrollY, tool, list:!!trigger?.dataset.access};
      if (!reduced.matches && photo.naturalWidth && photo.animate) {
        frame = photo.getBoundingClientRect();
        layer = photo.cloneNode();
        layer.removeAttribute('id');
        layer.className = 'office-flight';
        layer.alt = '';
        Object.assign(layer.style, {
          left:frame.left+'px', top:frame.top+'px', width:frame.width+'px', height:frame.height+'px'
        });
        document.body.append(layer);
      }
    }
    renderPage();
    if (layer) {
      flight = trackScene(layer, frame, tool);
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
      document.querySelector('.surface')?.focus({preventScroll:true});
    }
  }
  return {transition,preload};
}
