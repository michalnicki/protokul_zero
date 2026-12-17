'use strict';
// Entirely fictional inhabitants, separate from the authored investigation.
// Catalog locations are public geography only; no real person is represented.
const {createHash}=require('node:crypto');
const hash=x=>createHash('sha256').update(String(x)).digest().readUInt32BE(0);
const first=['Alicja','Anna','Barbara','Beata','Daria','Dorota','Ewa','Gabriela','Hanna','Iga','Joanna','Julia','Karolina','Katarzyna','Lena','Magda','Marta','Natalia','Nina','Oliwia','Patrycja','Renata','Sandra','Sylwia','Weronika','Adam','Adrian','Aleksander','Andrzej','Artur','Bartosz','Daniel','Dawid','Filip','Grzegorz','Jakub','Jan','Kamil','Kacper','Krzysztof','Łukasz','Maciej','Marek','Mateusz','Michał','Oskar','Paweł','Piotr','Rafał','Tomasz'];
const last=['Baran','Bąk','Biel','Borek','Brzoza','Cieślak','Domański','Gajda','Górka','Jabłoński','Kalinowski','Kania','Kłos','Kopeć','Kowal','Krawiec','Kruk','Kubiak','Lis','Maj','Mazur','Michalak','Młynarz','Nowak','Olejnik','Pawlak','Piątek','Pietrzak','Polak','Rogala','Sikora','Sowa','Stachura','Stępień','Szafran','Urban','Wrona','Wróbel','Wysocki','Zając','Zawada'];
const interests=['spacery nad morzem','gotowanie','fotografia analogowa','bieganie','książki','muzyka na żywo','ogrodnictwo','rower','kino','historia miasta','gry planszowe','żeglarstwo','pieczenie','architektura','siatkówka','podróże pociągiem'];
const voices=[
 ['Nie mam dziś za wiele czasu. Za kwadrans muszę odebrać dziecko.','W weekend zwykle uciekam nad wodę. W tygodniu ledwo znajduję chwilę dla siebie.','Nic szczególnego nie zwróciło mojej uwagi. Ludzie przychodzą i wychodzą, jak każdego dnia.'],
 ['Jeśli chodzi o okolicę, mieszkam tu od dawna. Z roku na rok jest coraz więcej ludzi.','Wolę boczne uliczki od zatłoczonych miejsc. Szczególnie w sezonie.','Nie chcę opowiadać plotek. Nie mam żadnych obserwacji, które można rzetelnie potwierdzić.'],
 ['Przepraszam, właśnie kończę rozmowę. Mogę chwilę porozmawiać.','Lubię rano wyjść na spacer, kiedy nie ma jeszcze tłumów.','Nic nietypowego nie rzuciło mi się w oczy. Raczej patrzę, gdzie idę.'],
 ['Dzień dobry. Proszę powiedzieć, w czym rzecz.','Po pracy próbuję odłożyć telefon. Zazwyczaj się nie udaje.','Nie kojarzę tej sytuacji. Byłoby nieuczciwe, gdybym coś dopowiadał.'],
 ['O, dzień dobry. Akurat czekam na znajomych.','Ostatnio znów oglądam stare fotografie miasta. Dużo się pozmieniało.','Mogę powiedzieć tylko za siebie. Nie jestem pewien, co działo się wcześniej.'],
 ['Witam. Mamy chwilę, zanim ruszę dalej.','Najbardziej lubię tu zwykłe dni, bez pośpiechu i imprez.','Nie mam żadnych konkretnych informacji. Przepraszam.'],
 ['Proszę bardzo, ale chyba pomyliliście mnie z kimś innym.','Często jestem w tej części miasta, czasem widuję tych samych ludzi.','Nie pamiętam nic szczególnego. Nie chcę zgadywać.'],
 ['Cześć. Za moment mam autobus, więc raczej krótko.','Komunikacja to temat rzeka. Wieczorem zwykle łatwiej się przemieszczać.','Jestem tutaj tylko przejazdem. Nie mogę pomóc w tej kwestii.'],
 ['Dzień dobry. Potrzebuję chwili świeżego powietrza.','Ostatnio mam tyle spraw na głowie, że nawet nie zaglądam do wiadomości.','Nic ważnego nie zwróciło mojej uwagi. Najczęściej jestem w drodze.'],
 ['Chętnie pomogę, jeżeli będę wiedzieć cokolwiek konkretnego.','W tej dzielnicy można spotkać różne osoby, ale nie znam wszystkich.','Nie znam odpowiedzi. Wolę powiedzieć to wprost.']
];
const scenes=[
 'Ktoś rozkłada ulotki dotyczące sąsiedzkiego wydarzenia. Kilka osób zatrzymuje się na krótką rozmowę.',
 'Przechodnie rozmawiają o opóźnionej komunikacji. Jeden z nich sprawdza godzinę na telefonie.',
 'Dwie osoby zatrzymały się na pogawędkę. Słychać rozmowę o planach na weekend.',
 'Ktoś próbuje ustalić drogę do najbliższego przystanku. Inny przechodzień pokazuje kierunek.',
 'W okolicy zrobiło się na chwilę tłoczniej. Grupa znajomych umawia się na kolejne spotkanie.',
 'Przechodzeń szuka właściciela zgubionego szalika. Pyta kilka osób, czy go rozpoznają.',
 'Mieszkańcy rozmawiają o pogodzie i planach na popołudnie. Po chwili każdy rusza w swoją stronę.',
 'Ktoś robi zdjęcie okolicy. Zatrzymuje się, żeby przepuścić innych przechodniów.',
 'Dwie osoby rozmawiają o zakupach. Jedna z nich śmieje się, że znów zapomniała listy.',
 'Przez kilka minut w okolicy słychać muzykę z telefonu. Grupa spacerowiczów rusza dalej.'
];
function expand(raw,catalog){
 if(!raw?.world?.city||!raw.world.authored||!raw.briefing||!Array.isArray(catalog?.rows))return raw;
 const p=structuredClone(raw),city=p.world.city,ids=new Set(city.places.map(x=>x.id));
 const existing=city.places.slice();
 const names=new Set(existing.map(x=>x.name.toLowerCase()));
 let added=0;
 for(const row of catalog.rows){
  const [id,name,lat,lng,cityName,zone,cat,address]=row;
  if(!/^(?:osm_[nwr]\d+|gtfs_[gw]_\d+|district_\d+)$/.test(id)||ids.has(id)||names.has(name.toLowerCase())||!Number.isFinite(lat)||!Number.isFinite(lng)||lat<54.1||lat>54.8||lng<18||lng>19.2)continue;
  const outdoor=['Park','Ogród','Rekreacja','Punkt widokowy','Marina','Dworzec','Przystanek','Transport','Dzielnica'].includes(cat);
  city.places.push({id,name,lat,lng,city:cityName,address:address||zone,tag:cat,space:'public',open:outdoor?0:8,close:outdoor?24:21,
   description:cat+' · '+zone+(cat==='Dzielnica'?'. Punkt reprezentatywny dzielnicy, nie konkretny adres.':'.')+' Można rozejrzeć się po okolicy i porozmawiać z napotkanymi mieszkańcami.',items:[],ambient:true,outside:outdoor?'b4':'b3',inside:outdoor?'b4':'i1'});
  ids.add(id);added++;
 }
 city.ambientEnabled=true;
 return p;
}
function resident(place,slot){
 const n=hash(place.id+'|'+slot),i=slot===0?n%25:25+n%25;
 const given=first[i],surname=last[Math.floor(n/50)%last.length];
 return {id:'resident_'+place.id+'_'+slot,name:given+' '+surname,area:place.city,interest:interests[hash(place.id+'interest'+slot)%interests.length],voice:hash(place.id+'voice'+slot)%voices.length,slot};
}
function atPlace(place,h,minute,enabled){
 if(!enabled||!['public','street'].includes(place.space)&&!place.ambient||h<6||h>=23)return [];
 const result=[];
 for(let slot=0;slot<2;slot++){
  const r=resident(place,slot);
  const start=(slot?13:7)+hash(r.id)%3,end=start+6+hash(r.id+'end')%3;
  if(h>=start&&h<end)result.push(r);
 }
 return result;
}
function encounter(place,minute,visit){
 if(hash(place.id+'|'+Math.floor(minute/1440)+'|'+visit)%100>=15)return null;
 return scenes[hash(place.id+'scene'+visit)%scenes.length];
}
function answer(r,topic){
 const v=voices[r.voice];
 return topic==='intro'?v[0]:topic==='area'?v[1]:topic==='observe'?v[2]:null;
}
module.exports={expand,resident,atPlace,encounter,answer};
