const colors = {
  jade: "#b9cdb2", moss: "#d4dcab", blue: "#bdcfe1", plum: "#d6afbd",
  gold: "#edce8c", peach: "#eac0a7", clay: "#a74b50", ink: "#57425e",
  sea: "#345b67", pine: "#3c624e", rust: "#9c5139", wine: "#793550",
  sand: "#e9daca"
};
const dark = new Set(["clay", "ink", "sea", "pine", "rust", "wine"]);
const year = (value) => value < 0 ? `${-value} BC` : value === 0 ? "1 AD" : `${value} AD`;
const dateRange = (start, end) => (start < 0) === (end < 0)
  ? `${Math.abs(start)}–${year(end)}` : `${year(start)} – ${year(end)}`;

const rulers = [];
function add(id, name, start, end, color, options = {}) {
  rulers.push({ id, name, start, end, color, ...options });
}
function track(id, name, start, end, color, left, width, options = {}) {
  add(id, name, start, end, color, { left, width, ...options });
}

add("zhou", "Zhou dynasty", -1046, -256, "sand", {
  approximate: true, capitals: ["Fenghao (1046–771 BC)", "Wangcheng (771–510 BC, 314–256 BC)", "Chengzhou (510–314 BC)"]
});
add("spring", "Spring and Autumn Period", -770, -481, "sand", { banner: true });
track("chu", "Chu", -770, -223, "jade", 0, 21, { approximate: true, top: -743 });
track("qi", "Qi", -770, -221, "blue", 21, 19, { approximate: true, top: -743 });
track("qin-state", "Qin", -770, -221, "plum", 40, 19, { approximate: true, top: -743 });
track("jin-state", "Jin", -770, -376, "gold", 59, 23, {
  top: -743, bottom: -403, dates: "Spring and Autumn period – 376 BC",
  notes: ["Jin was centered in present-day Shanxi. In 403 BC, the Zhou king formally recognized Han, Zhao and Wei, the three states that emerged from the partition of Jin. The remnant of Jin was extinguished in 376 BC."]
});
track("yan", "Yan", -770, -222, "peach", 82, 18, {
  top: -743, dates: "Spring and Autumn period – 222 BC",
  notes: ["Yan was a separate northeastern state with territory in present-day Hebei and Liaoning. It coexisted with Jin and later with Han, Zhao and Wei."]
});
add("warring", "Warring States Period", -475, -221, "sand", { banner: true });
track("jin-remnant", "Jin remnant", -403, -376, "gold", 59, 4, { duplicate: true, detailsId: "jin-state" });
track("han-state", "Han 韓", -403, -230, "peach", 63, 6.4, { notes: ["One of the three states formed from Jin and formally recognized in 403 BC."] });
track("zhao-state", "Zhao 趙", -403, -222, "blue", 69.4, 6.3, { notes: ["One of the three states formed from Jin and formally recognized in 403 BC."] });
track("wei-state", "Wei 魏", -403, -225, "moss", 75.7, 6.3, { notes: ["One of the three states formed from Jin and formally recognized in 403 BC."] });
add("qin", "Qin dynasty", -221, -206, "ink", { capitals: ["Xianyang"] });
add("western-han", "Han dynasty · Western", -202, 9, "clay", { capitals: ["Chang’an (202 BC – 9 AD)"] });
add("xin", "Xin dynasty", 9, 23, "ink", { capitals: ["Chang’an"] });
add("eastern-han", "Han dynasty · Eastern", 23, 220, "clay", {
  capitals: ["Luoyang (23–190 AD)", "Chang’an (190–195 AD)", "Luoyang (195–196 AD)", "Xuchang (196–220 AD)"]
});
track("wei", "Wei", 220, 266, "moss", 0, 33);
track("shu-han", "Shu Han", 221, 263, "ink", 33, 33);
track("wu", "Wu", 222, 280, "sand", 66, 34);
track("jin", "Jin dynasty", 266, 420, "pine", 0, 42, {
  capitals: ["Luoyang (266–311 AD)", "Chang’an (311–316 AD)", "Jiankang (316–420 AD)"]
});
track("liu-song", "Liu Song", 420, 479, "pine", 0, 42, { capitals: ["Jiankang"] });
track("northern-wei-continuation", "Northern Wei", 439, 535, "rust", 42, 58, {
  duplicate: true, detailsId: "northern-wei"
});
const sixteenStatesStart = rulers.length;
add("cheng-han", "Cheng Han", 304, 347, "gold");
add("han-zhao", "Han Zhao", 304, 329, "sea", {
  notes: ["Han Zhao was renamed Zhao in 319 and is also known as Former Zhao. It was one of the earliest regimes of the Sixteen States era (304–439)."]
});
add("former-liang", "Former Liang", 301, 376, "peach");
add("former-yan", "Former Yan", 337, 370, "rust");
add("later-zhao", "Later Zhao", 319, 351, "blue");
add("ran-wei", "Ran Wei", 350, 352, "clay");
add("duan-qi", "Duan Qi", 350, 356, "ink");
add("former-qin", "Former Qin 前秦", 351, 394, "jade", {
  notes: ["Founded by the Di, Former Qin briefly unified northern China. After its defeat at the Fei River in 383, imperial control fractured. Later Qin, Western Qin, Western Yan, Later Yan, Later Liang, Later Qiuchi and Northern Wei emerged or reasserted power in the breakup."]
});
add("later-qin", "Later Qin", 384, 417, "sand");
add("western-yan", "Western Yan", 384, 394, "gold");
add("later-yan", "Later Yan", 384, 407, "rust");
add("western-qin", "Western Qin", 385, 400, "peach", {
  dates: "385–400 AD and 409–431 AD",
  notes: ["Later Qin took over Western Qin in 400. Qifu Qiangui (乞伏乾歸) restored it in 409 after fleeing Later Qin’s court.", "Tuyuhun overran much of Western Qin’s remaining territory. In 431, its last ruler, Qifu Mumo, surrendered to Hu Xia. Tuyuhun captured Hu Xia’s ruler later that year."]
});
add("western-qin-restored", "Western Qin restored", 409, 431, "peach", {
  duplicate: true, detailsId: "western-qin"
});
add("later-liang-sixteen", "Later Liang", 386, 403, "moss", { notes: ["Based in present-day Gansu."] });
add("northern-wei", "Northern Wei", 386, 439, "rust", {
  dates: "386–534/535 AD",
  capitals: ["Shengle (386–398 AD)", "Pingcheng (398–493 AD)", "Luoyang (493–534 AD)"],
  notes: ["Northern Wei unified northern China in 439, ending the Sixteen States era and establishing the first of the Northern Dynasties. It split into Eastern Wei in 534 and Western Wei in 535."]
});
add("later-qiuchi", "Later Qiuchi", 385, 443, "blue");
add("northern-liang", "Northern Liang", 397, 439, "sea", { notes: ["Based in the Hexi Corridor in present-day Gansu."] });
add("southern-liang", "Southern Liang", 397, 414, "gold", { notes: ["Held territory in present-day Gansu and Qinghai."] });
add("southern-yan", "Southern Yan", 398, 410, "gold");
add("western-liang", "Western Liang", 400, 421, "plum", { notes: ["Based in the western Hexi Corridor in present-day Gansu."] });
add("northern-yan", "Northern Yan", 407, 436, "jade", { notes: ["Based in present-day Liaoning."] });
add("hu-xia", "Hu Xia", 407, 431, "clay", {
  notes: ["Based in the Ordos region of present-day Inner Mongolia and northern Shaanxi."]
});
fitLanes(rulers.slice(sixteenStatesStart), 42, 58);
track("southern-qi", "Southern Qi", 479, 502, "jade", 0, 50, { capitals: ["Jiankang"] });
track("liang", "Liang dynasty", 502, 557, "gold", 0, 50, {
  capitals: ["Jiankang (502–552 AD)", "Jiangling (552–555 AD)", "Jiankang (555–557 AD)"]
});
track("western-wei", "Western Wei", 535, 557, "peach", 50, 25);
track("eastern-wei", "Eastern Wei", 534, 550, "plum", 75, 25);
track("northern-zhou", "Northern Zhou", 557, 581, "pine", 50, 25);
track("northern-qi", "Northern Qi", 550, 577, "plum", 75, 25);
track("chen", "Chen dynasty", 557, 589, "gold", 0, 50);
add("sui", "Sui dynasty", 581, 618, "ink", { top: 589, capitals: ["Daxing (581–605 AD)", "Luoyang (605/618 AD, as shown in the reference)"] });
add("tang", "Tang dynasty", 618, 907, "sea", { capitals: ["Luoyang", "Chang’an"] });
add("wu-zhou", "Wu Zhou", 690, 705, "blue");
track("liao", "Liao dynasty", 916, 1125, "pine", 0, 19, {
  capitals: ["Shangjing"],
  notes: ["Abaoji rose to tribal leadership by 901 and became head of the Khitan state in 907. The chart uses 916, when he assumed the imperial title, as the dynastic starting point."]
});
track("song", "Song dynasty", 960, 1279, "wine", 19, 81, {
  textStart: 979,
  capitals: ["Bianjing (960–1127 AD)", "Jiangning (1129–1138 AD)", "Lin’an (1138–1276 AD)"]
});
const fiveDynastiesStart = rulers.length;
add("later-liang", "Later Liang", 907, 923, "sand", {
  notes: ["In 907, Later Liang replaced Tang and began the Five Dynasties and Ten Kingdoms period (907–979)."]
});
add("later-tang", "Later Tang", 923, 936, "peach");
add("later-jin", "Later Jin", 936, 947, "gold");
add("later-han", "Later Han", 947, 951, "clay");
add("later-zhou", "Later Zhou", 951, 960, "wine");
add("yang-wu", "Yang Wu", 907, 937, "ink");
add("southern-tang", "Southern Tang", 937, 976, "sea");
add("wuyue", "Wuyue", 907, 978, "rust");
add("former-shu", "Former Shu", 907, 925, "blue");
add("later-shu", "Later Shu", 934, 965, "plum");
add("ma-chu", "Chu", 907, 951, "peach");
add("min", "Min", 909, 945, "jade");
add("nanping", "Nanping", 924, 963, "sand", { notes: ["Also known as Jingnan."] });
add("southern-han", "Southern Han", 917, 971, "moss");
add("northern-han", "Northern Han", 951, 979, "clay", {
  notes: ["Liu Chong established Northern Han after the fall of Later Han. The regime carried on Later Han’s dynastic claim from Shanxi. Its conquest by Song in 979 ends the period in this chart."]
});
add("qi-five", "Qi (Fengxiang)", 907, 924, "plum", { notes: ["A regional regime outside the traditional list of Ten Kingdoms."] });
add("yan-five", "Yan (Youzhou)", 911, 913, "clay", { notes: ["A regional regime outside the traditional list of Ten Kingdoms."] });
add("yin-five", "Yin", 943, 945, "blue", { notes: ["A breakaway from Min outside the traditional list of Ten Kingdoms."] });
fitLanes(rulers.slice(fiveDynastiesStart), 19, 81);
track("gold-jin", "Great Jin", 1115, 1234, "gold", 0, 19, {
  notes: ["The chart uses 1115, when the Jurchen leader Aguda proclaimed himself emperor and established the Jin dynasty."],
  capitals: ["Huining Prefecture (1115–1153 AD)", "Zhongdu (1153–1214 AD)", "Kaifeng (1214–1232 AD)", "Guidefu (1232–1234 AD)"]
});
add("yuan", "Yuan dynasty", 1271, 1368, "jade", {
  capitals: ["Khanbaliq (Beijing)", "Shangdu (summer capital)"],
  notes: ["The Mongol Empire dates to 1206. Kublai Khan took the title of Great Khan in 1260 and proclaimed the dynastic name Great Yuan in 1271, the date used here."]
});
add("ming", "Ming dynasty", 1368, 1644, "gold", { capitals: ["Nanjing (1368–1644 AD)", "Beijing (1403–1644 AD)"] });
add("qing", "Great Qing", 1636, 1912, "wine", {
  textStart: 1644,
  capitals: ["Mukden (Shenyang, 1636–1644 AD)", "Peking (Beijing, 1644–1912 AD)"],
  notes: ["Nurhaci began his rise in 1583 and proclaimed himself khan of Later Jin in 1616. The chart uses 1636, when Huang Taiji assumed the imperial title and named the dynasty Qing. Some chronologies use 1644, when Qing forces took Beijing."]
});
track("ming-overlap", "Ming dynasty", 1636, 1644, "gold", 0, 68, { duplicate: true, detailsId: "ming" });

function fitLanes(records, left, width) {
  const laneEnds = [];
  for (const record of [...records].sort((first, second) => first.start - second.start)) {
    let lane = laneEnds.findIndex(end => end <= record.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = record.end;
    record.lane = lane;
  }
  const laneWidth = width / laneEnds.length;
  for (const record of records) {
    record.left = left + record.lane * laneWidth;
    record.width = laneWidth;
  }
}

const beginning = -1046;
const ending = 1912;
const height = 2700;
const position = (value) => (value - beginning) / (ending - beginning) * height;
const label = (record) => record.dates ?? `${record.approximate ? "c. " : ""}${dateRange(record.start, record.end)}`;
const blocks = document.querySelector("#blocks");
const details = document.querySelector("#details");
const entries = document.querySelector("#entries");
const ruler = document.querySelector("#ruler");
const byId = new Map(rulers.map(record => [record.id, record]));
const buttons = new Map();
let lastTrigger;

function select(record, trigger) {
  lastTrigger = trigger;
  for (const [id, button] of buttons) {
    button.setAttribute("aria-pressed", String((byId.get(id).detailsId ?? id) === record.id));
  }

  const close = document.createElement("button");
  close.type = "button";
  close.className = "close-details";
  close.textContent = "×";
  close.setAttribute("aria-label", "Close dynasty details");
  close.addEventListener("click", closeDetails);

  const title = document.createElement("h3");
  title.textContent = record.name;
  const dates = document.createElement("p");
  dates.className = "detail-dates";
  dates.textContent = label(record);
  details.replaceChildren(close, title, dates);
  if (document.getElementById(`reigns-${record.id}`)) {
    const reignLink = document.createElement("a");
    reignLink.className = "reign-link";
    reignLink.href = `#reigns-${record.id}`;
    reignLink.textContent = "View imperial reigns";
    reignLink.addEventListener("click", () => details.classList.remove("mobile-details"));
    details.append(reignLink);
  }
  if (record.capitals?.length) {
    const capitals = document.createElement("dl");
    capitals.className = "capitals";
    const heading = document.createElement("dt");
    heading.textContent = record.capitals.length === 1 ? "CAPITAL" : "CAPITALS";
    capitals.append(heading);
    for (const city of record.capitals) {
      const item = document.createElement("dd");
      item.textContent = city;
      capitals.append(item);
    }
    details.append(capitals);
  }
  for (const note of record.notes ?? []) {
    const paragraph = document.createElement("p");
    paragraph.className = "detail-note";
    paragraph.textContent = note;
    details.append(paragraph);
  }
  details.classList.toggle("mobile-details", Boolean(trigger));
}

function closeDetails() {
  details.classList.remove("mobile-details");
  lastTrigger?.focus({ preventScroll: true });
}

for (const record of rulers) {
  const button = document.createElement("button");
  const top = position(record.top ?? record.start);
  const blockHeight = record.banner ? 23 : Math.max(7, position(record.bottom ?? record.end) - top);
  const narrow = (record.width ?? 100) <= 17;
  button.type = "button";
  button.id = record.id;
  button.className = "block";
  button.classList.toggle("compact", blockHeight < 49 || narrow);
  button.classList.toggle("micro", blockHeight < 22);
  button.classList.toggle("period", Boolean(record.banner));
  button.style.top = `${top}px`;
  button.style.height = `${blockHeight}px`;
  button.style.left = `${record.left ?? 0}%`;
  button.style.width = `${record.width ?? 100}%`;
  if (record.textStart) {
    button.style.paddingTop = `${10 + position(record.textStart) - top}px`;
  }
  if (record.banner) button.style.zIndex = "2";
  button.style.setProperty("--fill", colors[record.color]);
  if (dark.has(record.color)) button.style.setProperty("--block-ink", "#fff8ee");
  button.setAttribute("aria-label", `${record.name}, ${label(record)}`);
  button.title = `${record.name} · ${label(record)}`;
  const name = document.createElement("strong");
  name.textContent = record.name;
  button.append(name);
  if (!record.banner && blockHeight >= 49 && !narrow) {
    const dates = document.createElement("small");
    dates.textContent = label(record);
    button.append(dates);
  }
  button.addEventListener("click", () => select(byId.get(record.detailsId) ?? record, button));
  buttons.set(record.id, button);
  blocks.append(button);
}

for (const record of [...rulers].sort((first, second) => first.start - second.start)) {
  if (record.duplicate) continue;
  const entry = document.createElement("button");
  entry.type = "button";
  entry.textContent = record.name;
  const dates = document.createElement("small");
  dates.textContent = label(record);
  entry.append(dates);
  entry.addEventListener("click", () => {
    buttons.get(record.id).scrollIntoView({ block: "center" });
    select(record, entry);
  });
  entries.append(entry);
}

const ticks = [beginning];
for (let value = -1000; value <= 1900; value += 50) {
  if (value !== 1900) ticks.push(value);
}
ticks.push(ending);
for (const value of ticks) {
  const tick = document.createElement("span");
  tick.className = "tick";
  tick.style.top = `${position(value)}px`;
  tick.textContent = year(value);
  ruler.append(tick);
}

const jumps = document.querySelector(".jumps");
for (const [id, name] of [
  ["zhou", "Zhou"], ["jin-state", "Jin & Yan"], ["qin", "Qin & Han"], ["wei", "Three Kingdoms"],
  ["han-zhao", "Sixteen States"], ["sui", "Sui & Tang"], ["later-liang", "Five Dynasties & Ten Kingdoms"], ["song", "Song & Yuan"], ["ming", "Ming & Qing"]
]) {
  const link = document.createElement("a");
  link.href = `#${id}`;
  link.textContent = name;
  link.addEventListener("click", () => select(byId.get(id)));
  jumps.append(link);
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && details.classList.contains("mobile-details")) closeDetails();
});
select(byId.get(location.hash.slice(1)) ?? byId.get("zhou"));
