'use strict';
// Deterministic game traffic. Road geometry is supplied by OSRM, not by the fictional clock.
const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function traffic(epoch,minute){
 const parts=Object.fromEntries(fmt.formatToParts(epoch+minute*60000).map(p=>[p.type,p.value]));
 const h=Number(parts.hour)+Number(parts.minute)/60, weekend=['Sat','Sun'].includes(parts.weekday);
 const points=weekend?[[0,1],[6,1],[10,1.15],[13,1.27],[17,1.22],[21,1.04],[24,1]]:[[0,1],[5,1],[7.5,1.65],[9,1.45],[11,1.18],[13,1.25],[15.5,1.78],[17,1.65],[19,1.2],[22,1],[24,1]];
 for(let i=1;i<points.length;i++){const [x,y]=points[i-1],[u,v]=points[i];if(h<=u)return Math.round((y+(v-y)*(h-x)/(u-x))*100)/100;}
 return 1;
}
function estimate(a,b,epoch,minute,road){
 if(a.id===b.id)return {minutes:0,km:0,factor:1,source:'same'};
 const air=Math.hypot((a.lat-b.lat)*111,(a.lng-b.lng)*65);
 const km=road?road.meters/1000:air*1.42;
 const free=road?road.seconds/60:km*60/35;
 const factor=traffic(epoch,minute);
 return {minutes:Math.max(3,Math.ceil(3+free*factor)),km:Math.round(km*10)/10,factor,source:road?'osrm':'estimate'};
}
function validRoad(r){return r&&Number.isInteger(r.seconds)&&r.seconds>0&&r.seconds<=21600&&Number.isInteger(r.meters)&&r.meters>0&&r.meters<=350000;}
module.exports={traffic,estimate,validRoad};
