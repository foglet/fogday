// Bay Area Mahjong Week: data for fogday.com/mj (also /mahjong).
// Edit this file to add or change venues and weekly events.
// Notes order: format (Open play / Class / Club; say "Open play", not "Drop-in") . instruction . who it's for . extras (food, bring a set) . where inside . schedule quirks . who runs it.
// Leave style out of notes: the dragon tile and tags show it. Cost, frequency and contact have their own fields.
// Venue: n = name, a = address, ll = [lat, lon], w = website (optional), approx = true if the pin is a guess.
// Event: d = weekday (0 Sun ... 6 Sat), v = venue keys, t = the host's own event name if it has one ("" if not; the title is the venue),
//        g = title for a listing with several venues, s/e = start/end in 24h decimals (null = not listed),
//        how = sign-up or contact. Phone numbers and emails go in scrambled as [[base64]] so bots can't read them here;
//              the page shows an Info link and unscrambles on tap. Scramble one in a browser console: btoa('415-555-0100')
//        st = chinese | american | both | unlisted, cost, notes, how (sign-up/contact), url (More info link), urlText (link wording instead of "More info"), urlNote (plain text just before the link), status (e.g. Inactive: small red text after the title), freq (e.g. Monthly; blank = weekly), flag (shown in red: unverified detail).
// Venues. Coordinates are approximate street-address positions.
window.MJ_VENUES = {
  mmNoe:   {n:"Mamahuhu Noe Valley", a:"3991 24th St, San Francisco", ll:[37.7514,-122.4313], w:"https://www.eatmamahuhu.com"},
  mmClem:  {n:"Mamahuhu Clement St", a:"517 Clement St, San Francisco", ll:[37.7827,-122.4650], w:"https://www.eatmamahuhu.com"},
  mmMV:    {n:"Mamahuhu Mill Valley", a:"173 Throckmorton Ave, Mill Valley", ll:[37.9058,-122.5480], w:"https://www.eatmamahuhu.com"},
  mmPA:    {n:"Mamahuhu Palo Alto", a:"855 El Camino Real, Ste 75, Palo Alto (Town & Country Village)", ll:[37.4390,-122.1594], w:"https://www.eatmamahuhu.com"},
  aquatic: {n:"Aquatic Park Senior Center", a:"890 Beach St, San Francisco", ll:[37.8065,-122.4225], w:"https://sequoialiving.org/senior-center/aquatic-park/"},
  pier23:  {n:"Pier 23 Cafe", a:"Pier 23, The Embarcadero, San Francisco", ll:[37.8038,-122.4016], w:"https://www.pier23cafe.com"},
  grape:   {n:"A Grape in the Fog", a:"400 Old County Rd, Pacifica", ll:[37.6105,-122.4943], w:"https://agitf.com"},
  pkm:     {n:"Parkmerced Leasing Center", a:"3711 19th Ave, San Francisco", ll:[37.7178,-122.4745], w:"https://www.parkmerced.com"},
  bapt:    {n:"19th Avenue Baptist Church", a:"1370 19th Ave, San Francisco", ll:[37.7630,-122.4769], w:"http://www.nabcsf.org"},
  udB:     {n:"United Dumplings Bernal", a:"525 Cortland Ave, San Francisco", ll:[37.7390,-122.4166], w:"https://www.uniteddumplings.com"},
  udR:     {n:"United Dumplings Rockridge", a:"6247 College Ave, Oakland", ll:[37.8510,-122.2523], w:"https://www.uniteddumplings.com"},
  paname:  {n:"Paname SF", a:"523 Broadway, San Francisco (North Beach, by Chinatown)", ll:[37.7979,-122.4062], w:"https://www.sfpaname.com"},
  dragon:  {n:"Dragon Well", a:"2142 Chestnut St, San Francisco", ll:[37.8006,-122.4386], w:"https://www.dragonwell.com"},
  mrmj:    {n:"Mr. Mahjong's", a:"260 Kearny St, San Francisco", ll:[37.7911,-122.4038], w:"https://www.mrmahjongs.com"},
  ferry:   {n:"Ferry Building", a:"1 Ferry Building, San Francisco (by Delica)", ll:[37.7955,-122.3937], w:"https://www.ferrybuildingmarketplace.com"},
  beth:    {n:"Congregation Beth Sholom", a:"301 14th Ave, San Francisco", ll:[37.7832,-122.4727], w:"https://www.bethsholomsf.org"},
  aam:     {n:"Asian Art Museum", a:"200 Larkin St, San Francisco", ll:[37.7802,-122.4161], w:"https://asianart.org"},
  goemon:  {n:"Goemon Izakaya", a:"3129 Clement St, San Francisco", ll:[37.7818,-122.4925], w:"https://goemonbar.com"},
  smsc:    {n:"San Mateo Senior Center", a:"2645 Alameda de las Pulgas, San Mateo", ll:[37.5340,-122.3390], w:"https://cityofsanmateo.org/638/Senior-Center"},
  civic:   {n:"Civic Center", a:"UN Plaza area, San Francisco", ll:[37.7793,-122.4128], w:"https://sfciviccenter.org"},
  yuja:    {n:"Yuja Kitchen", a:"396 Harrison St, San Francisco", ll:[37.7866,-122.3912], w:"https://www.yujakitchen.com"},
  dolores: {n:"The Bar on Dolores", a:"1600 Dolores St, San Francisco", ll:[37.7445,-122.4245], w:"https://thebarondolores.com"},
  tabletop:{n:"Tabletop Library", a:"3048 Claremont Ave, Berkeley", ll:[37.8556,-122.2476], w:"https://www.tabletoplibrary.com"},
  third:   {n:"Third Realm", a:"1381 9th Ave, San Francisco (Inner Sunset)", ll:[37.7627,-122.4664], w:"https://www.ourthirdrealm.com"},
  sportsb: {n:"Sports Basement Stonestown", a:"3251 20th Ave, San Francisco", ll:[37.7283,-122.4757], w:"https://www.sportsbasement.com"},
  chisholm:{n:"Shirley Chisholm Village", a:"1360 43rd Ave, San Francisco", ll:[37.7621,-122.5021], w:"https://www.midpen-housing.org/shirley-chisholm-village/"},
  sjwc:    {n:"San Jose Woman's Club", a:"75 S 11th St, San Jose (Tea Room)", ll:[37.3390,-121.8789], w:"https://sjwomansclub.org"},
  boichik: {n:"Boichik Bagels Concord", a:"2980 Treat Blvd, Concord (Oak Grove Plaza)", ll:[37.9283,-122.0279], w:"https://www.boichikbagels.com"},
  stjoseph:{n:"Saint Joseph's Arts Society", a:"1401 Howard St, San Francisco", ll:[37.7738,-122.4148], w:"https://saintjosephsartssociety.com"},
  anina:   {n:"ANINA", a:"482 Hayes St, San Francisco (Hayes Valley)", ll:[37.7769,-122.4244], w:"https://www.aninasf.com"},
  bungalow:{n:"The Bungalow Kitchen Tiburon", a:"5 Main St, Tiburon", ll:[37.8732,-122.4556], w:"https://bungalowkitchen.com/tiburon/"},
};

// Events. Times are 24h decimals; end:null = end time not listed.
window.MJ_EVENTS = [
  {d:1,v:["mmNoe","mmClem","mmMV","mmPA"],g:"Mamahuhu (4 locations)",t:"Mahjong Mondays",s:18,e:21,st:"chinese",notes:"Open play. Beginner lessons. All levels welcome. Same hours at all four locations.",how:"RSVP on Meetup"},
  {d:1,v:["aquatic"],t:"",s:12.5,e:null,st:"chinese",notes:"Open play. Meet in Room 11."},
  {d:1,v:["tabletop"],t:"Mahjong Mondays",s:18.5,e:20.5,st:"chinese",notes:"Class. Taught from scratch. First-time visit is for free. Run by Play Mahjong SF.",freq:"About monthly",url:"https://www.playmahjongsf.com/events"},
  {d:1,v:["sjwc"],t:"Mahjong Group",s:13,e:15,st:"both",notes:"Club. All levels, beginners to experienced. Meets in the Tea Room. Plus bonus sessions.",freq:"1st, 3rd and 5th Mondays",how:"Contact Alexa Dalkey and Robyn Ginsburg Braverman, [[bWFoam9uZ0BzandvbWFuc2NsdWIub3Jn]]"},
  {d:1,v:["pier23"],t:"",s:16,e:19,st:"chinese",notes:"Open play. Free instruction 4–5 pm, then play until 7 pm."},
  {d:2,v:["boichik"],t:"Tile Tuesdays",s:10,e:12,st:"american",notes:"Open play."},
  {d:2,v:["grape"],t:"",s:16,e:20,st:"chinese",notes:"Open play at the wine bar. Bring a set, if you can.",cost:"Free"},
  {d:2,v:["pkm"],t:"",s:12,e:14.5,st:"american",notes:"Open play. All levels welcome.",cost:"Free"},
  {d:2,v:["aquatic"],t:"",s:12.5,e:null,st:"both",notes:"Open play. Meet in Room 11."},
  {d:2,v:["bapt"],t:"",s:17,e:20,st:"chinese",how:"Email Jim Dant, [[bmFiY29mZmljZUBnbWFpbC5jb20=]]"},
  {d:2,v:["udB"],t:"",s:17.5,e:20.5,st:"chinese",notes:"Open play. Instruction on 1st and 3rd Tuesdays. Play Mahjong SF hosts every other week.",how:"Tickets required",url:"https://www.playmahjongsf.com/events"},
  {d:2,v:["paname"],t:"3-Point Hong Kong Mahjong",s:19,e:22,st:"chinese",notes:"No instructors. Handouts. Beginners welcome. Fast, advanced play.",how:"Three Dragon Society on Instagram"},
  {d:2,v:["dragon"],t:"The Mahjong Lair",s:17,e:21,st:"both",notes:"With food.",how:"Sign up online",cost:"$20 cover (per Dragon Well's site)"},
  {d:2,v:["mrmj"],t:"",s:17.5,e:20.5,st:"chinese",notes:"Open play. Instruction on first Tuesdays.",how:"Register online"},
  {d:2,v:["bungalow"],t:"Locals Night: Mahjong & Mingling",s:17,e:20.75,st:"both",notes:"Open play. Arrive anytime. Bring a set, if you can. Free grazing table. Drinks for purchase. Upstairs in the Sunroom.",how:"Instagram: @bungalowkitchentiburon",urlNote:"Limited spots.",urlText:"Must RSVP",url:"https://www.opentable.com/booking/experiences-availability?rid=1221076&restref=1221076&experienceId=883477"},
  {d:3,v:["ferry"],t:"",s:15,e:19,st:"both",notes:"Open play. Instruction for Hong Kong style. All levels welcome. Indoors next to Delica.",cost:"Free"},
  {d:3,v:["beth"],t:"",s:18,e:21,st:"american",notes:"Open play. Open to all players.",how:"Call Nancy, [[NzE0LTQwMy0wMzA1]]"},
  {d:3,v:["stjoseph"],t:"",s:18,e:21,st:"both",notes:"Open play.",freq:"Monthly",how:"Tickets online",url:"https://www.playmahjongsf.com/events"},
  {d:4,v:["aam"],t:"Mahjong and Mocktails",s:17,e:20,st:"chinese",notes:"Open play. Instruction for Hong Kong style.",cost:"Included with museum admission"},
  {d:4,v:["goemon"],t:"",status:"Inactive",s:17,e:21,st:"chinese",notes:"Open play. New night.",cost:"Free",how:"Text with questions, [[NDE1LTYwMS05OTA2]]"},
  {d:4,v:["smsc"],t:"",s:18,e:null,st:"american",notes:"Open play.",cost:"Free",how:"RSVP to Connie, [[Y29ubmlld2hpdGU5MEBnbWFpbC5jb20=]]"},
  {d:5,v:["civic"],t:"",s:14,e:17,st:"chinese",notes:"Outdoor games. Chess too. Near the skate park and farmers market.",cost:"Free"},
  {d:5,v:["udR"],t:"",s:17.5,e:20.5,st:"chinese",notes:"Open play. Instruction on 1st and 3rd Fridays. Play Mahjong SF hosts every other week.",how:"Tickets required",url:"https://www.playmahjongsf.com/events"},
  {d:6,v:["third"],t:"",s:13,e:16,st:"chinese",notes:"Some sessions fall on Sundays.",freq:"Occasional",cost:"$20 ($10 members)",url:"https://www.playmahjongsf.com/events"},
  {d:6,v:["yuja"],t:"Mahjong Saturdays",s:16,e:19,st:"chinese",notes:"Open play. No registration.",cost:"Free"},
  {d:6,v:["dolores"],t:"",s:12,e:16,st:"chinese",notes:"Open play. Bring a set, if you can."},
  {d:6,v:["mrmj"],t:"",s:19.5,e:23.5,st:"chinese",notes:"With drinks and DJs.",url:"https://www.mrmahjongs.com"},
  {d:0,v:["sportsb","bapt","chisholm"],g:"Play Mahjong SF (rotating venues)",t:"Monthly Meet & Learn",s:13.5,e:16.5,st:"chinese",notes:"Lessons and play. Venue rotates between Sports Basement Stonestown, 19th Avenue Baptist Church and Shirley Chisholm Village. Some months fall on Saturday.",freq:"One weekend a month",cost:"Free",url:"https://www.playmahjongsf.com/events"},
  {d:0,v:["aam"],t:"",s:10.5,e:16,st:"chinese",notes:"A lesson, then play all day. In Bogart Court.",freq:"Most Sundays",cost:"Included with museum admission",url:"https://calendar.asianart.org/"},
  {d:0,v:["anina"],t:"",s:16,e:null,st:"american",notes:"Open play. Experienced and newer players welcome."},
];
