'use strict';
// Only navigation animates. Ordinary renders (sync, forms, search) stay still.
function officeNavigation(navigate) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let origin, flight;
  function stop() {
    flight?.effect.target.remove();
    flight?.cancel();
    flight = null;
  }
  reduced.addEventListener('change', stop);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing &&
        !document.fullscreenElement && document.querySelector('.closeup')) {
      navigate('desk');
    }
  });

  return function transition(tool, trigger, renderPage) {
    if (tool === 'desk') {
      const note = document.querySelector('#note');
      if (note && note.value !== note.defaultValue &&
          !confirm('Wrócić do biura i porzucić zmiany w polu notatki?')) return;
    }
    stop();
    const photo = document.querySelector('#office-photo');
    const target = document.querySelector('.office-target[data-go="'+tool+'"]');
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
        const zoom = Math.min(4, frame.width / box.width);
        const transform = 'translate('+(innerWidth/2-x)+'px,'+(innerHeight/2-y)+'px) scale('+zoom+')';
        flight = layer.animate([
          {transform:'none',opacity:1},
          {transform,opacity:0}
        ], {duration:460,easing:'cubic-bezier(.35,0,.2,1)'});
        flight.onfinish = () => {
          layer.remove();
          if (flight?.effect.target === layer) flight = null;
        };
      }
    }
    renderPage();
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
  };
}
