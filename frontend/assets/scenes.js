'use strict';
// hit = % of the office frame; source = pixels in office.png;
// area = pixels in the detail photograph. Rectangles are [left, top, width, height].
const officeScenes = {
  docs: {
    title:'Akta sprawy', label:'Otwarta teczka', file:'docs.webp', surface:'paper',
    hit:[0,64,32,25], source:[14,674,426,205], area:[320,189,1134,619]
  },
  camera: {
    title:'Monitoring', label:'Ekran laptopa', file:'monitor.png', surface:'monitor', digital:true,
    hit:[36,40,31,32], source:[616,426,350,200], area:[197,73,1276,716]
  },
  web: {
    title:'Sieć społecznościowa', label:'Ekran telefonu', file:'web.webp', surface:'phone', digital:true,
    hit:[69,70,13,11], source:[1086,726,134,79], area:[640,40,393,846]
  },
  map: {
    title:'Mapa', label:'Rozłożona mapa', file:'map.webp', surface:'paper',
    hit:[72,55,27,14], source:[1120,584,388,101], area:[355,88,850,760]
  },
  pins: {
    title:'Tablica śledcza', label:'Tablica śledcza', file:'pins.webp', surface:'paper',
    hit:[53,2,35,32], source:[841,65,473,258], area:[368,143,935,627]
  },
  board: {
    title:'Notatnik', label:'Kartka notatnika', file:'board.webp', surface:'paper',
    hit:[36,75,31,19], source:[592,776,373,174], area:[309,95,1033,765]
  },
  report: {
    title:'Raport', label:'Rewers odbitki', file:'report.webp', surface:'paper',
    hit:[83,69,17,10], source:[1280,691,199,76], area:[306,129,1057,680]
  }
};

if (typeof module !== 'undefined') module.exports = officeScenes;
