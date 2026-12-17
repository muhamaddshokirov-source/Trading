import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = fs.readFileSync(path.join(root, 'src/data/exercises.ts'), 'utf8')
const rows = source.split('\n').filter(line => /\bid:'[^']+'/.test(line) && (line.includes("image:'/exercise-media/illustrations/") || line.includes("image:media('illustrations/")))

const poseByExercise = {
  pushup: 'pushup', dbpress: 'benchDumbbell', cablefly: 'cableFly', pullup: 'pullup', lat: 'pulldown',
  shoulder: 'overheadPress', curl: 'curl', triceps: 'tricepsPushdown', lunge: 'lunge', plank: 'plank',
  crunch: 'crunch', legraise: 'legRaise', russian: 'russianTwist', stretch: 'stretch', cardio: 'run',
  incline: 'inclinePress', facepull: 'facePull', dip: 'dip', calf: 'calfRaise', bodysquat: 'bodySquat',
  reverseLunge: 'reverseLunge', superman: 'superman', pikepushup: 'pikePushup', diamondpushup: 'pushup',
  chinup: 'pullup', hipthrust: 'hipThrust', calf: 'calfRaise', deadbug: 'deadBug', legcurl: 'seatedLegCurl',
}

// Compact, original male-athlete illustrations for movements without an exact licensed photo/video.
// Coordinates are the left/right shoulders, elbows, hands, hips, knees and ankles.
const poses = {
  pushup: { head:[145,176], sl:[205,197], sr:[216,216], el:[201,254], er:[229,255], wl:[199,306], wr:[229,307], hl:[338,218], hr:[358,230], kl:[423,232], kr:[438,242], al:[500,249], ar:[513,256], prop:'mat' },
  benchDumbbell: { head:[158,227], sl:[215,214], sr:[229,232], el:[226,166], er:[262,166], wl:[228,126], wr:[267,127], hl:[366,238], hr:[387,246], kl:[433,303], kr:[452,302], al:[491,359], ar:[516,354], prop:'benchDumbbells' },
  cableFly: { head:[317,72], sl:[278,132], sr:[362,132], el:[220,156], er:[420,156], wl:[157,185], wr:[483,185], hl:[294,230], hr:[347,230], kl:[285,314], kr:[359,314], al:[278,389], ar:[367,389], prop:'cable' },
  pullup: { head:[321,139], sl:[282,196], sr:[360,196], el:[252,132], er:[390,132], wl:[239,76], wr:[403,76], hl:[292,265], hr:[350,265], kl:[272,322], kr:[365,322], al:[306,367], ar:[386,365], prop:'pullup' },
  pulldown: { head:[309,87], sl:[271,145], sr:[349,145], el:[241,113], er:[380,113], wl:[225,81], wr:[397,81], hl:[287,222], hr:[344,222], kl:[275,301], kr:[390,301], al:[402,325], ar:[476,325], prop:'pulldown' },
  overheadPress: { head:[319,73], sl:[278,132], sr:[362,132], el:[262,88], er:[378,88], wl:[275,43], wr:[365,43], hl:[293,230], hr:[347,230], kl:[283,313], kr:[359,313], al:[276,389], ar:[367,389], prop:'dumbbellOverhead' },
  curl: { head:[319,73], sl:[278,132], sr:[362,132], el:[260,178], er:[386,169], wl:[264,220], wr:[404,120], hl:[293,230], hr:[347,230], kl:[284,314], kr:[359,314], al:[278,389], ar:[367,389], prop:'dumbbellCurl' },
  tricepsPushdown: { head:[319,73], sl:[278,132], sr:[362,132], el:[287,174], er:[351,174], wl:[300,225], wr:[338,225], hl:[293,230], hr:[347,230], kl:[284,314], kr:[359,314], al:[278,389], ar:[367,389], prop:'cablePushdown' },
  lunge: { head:[315,77], sl:[278,135], sr:[358,135], el:[249,174], er:[386,171], wl:[240,215], wr:[398,212], hl:[293,235], hr:[346,235], kl:[252,310], kr:[408,302], al:[204,382], ar:[449,389], prop:'none' },
  plank: { head:[140,190], sl:[204,210], sr:[218,228], el:[194,273], er:[229,275], wl:[194,315], wr:[230,316], hl:[337,228], hr:[356,237], kl:[422,239], kr:[437,247], al:[498,255], ar:[514,262], prop:'mat' },
  crunch: { head:[156,270], sl:[213,250], sr:[231,265], el:[194,222], er:[248,219], wl:[180,210], wr:[256,205], hl:[355,304], hr:[377,310], kl:[424,255], kr:[445,253], al:[477,234], ar:[500,235], prop:'mat' },
  legRaise: { head:[145,298], sl:[203,281], sr:[222,293], el:[178,324], er:[246,324], wl:[153,345], wr:[267,346], hl:[352,307], hr:[374,310], kl:[422,225], kr:[440,229], al:[463,141], ar:[486,145], prop:'mat' },
  russianTwist: { head:[303,129], sl:[267,184], sr:[339,183], el:[235,205], er:[361,196], wl:[210,205], wr:[386,183], hl:[282,260], hr:[334,260], kl:[237,310], kr:[380,308], al:[179,360], ar:[427,359], prop:'medicineBall' },
  stretch: { head:[319,71], sl:[278,132], sr:[362,132], el:[249,91], er:[393,92], wl:[225,46], wr:[416,44], hl:[293,230], hr:[347,230], kl:[283,314], kr:[359,314], al:[276,389], ar:[367,389], prop:'none' },
  run: { head:[323,87], sl:[282,140], sr:[365,140], el:[248,174], er:[403,167], wl:[225,139], wr:[443,196], hl:[295,231], hr:[349,230], kl:[255,288], kr:[399,286], al:[214,357], ar:[459,354], prop:'treadmill' },
  inclinePress: { head:[157,225], sl:[214,213], sr:[230,230], el:[223,172], er:[269,169], wl:[232,125], wr:[278,124], hl:[368,239], hr:[388,246], kl:[434,300], kr:[452,300], al:[489,359], ar:[517,356], prop:'inclineDumbbells' },
  facePull: { head:[319,73], sl:[278,132], sr:[362,132], el:[247,145], er:[394,145], wl:[287,197], wr:[353,197], hl:[293,230], hr:[347,230], kl:[283,314], kr:[359,314], al:[276,389], ar:[367,389], prop:'facePull' },
  dip: { head:[319,137], sl:[279,194], sr:[361,194], el:[262,239], er:[378,239], wl:[251,292], wr:[390,292], hl:[292,266], hr:[347,266], kl:[273,328], kr:[366,324], al:[300,377], ar:[384,373], prop:'dipBars' },
  calfRaise: { head:[319,73], sl:[278,132], sr:[362,132], el:[249,172], er:[390,172], wl:[236,209], wr:[402,209], hl:[293,230], hr:[347,230], kl:[285,315], kr:[357,315], al:[281,349], ar:[364,349], prop:'step' },
  deadBug: { head:[151,269], sl:[200,262], sr:[219,280], el:[185,218], er:[237,222], wl:[180,159], wr:[247,164], hl:[322,283], hr:[344,297], kl:[343,211], kr:[364,224], al:[423,211], ar:[445,224], prop:'mat' },
  seatedLegCurl: { head:[320,91], sl:[278,145], sr:[362,145], el:[247,183], er:[393,183], wl:[231,208], wr:[409,208], hl:[292,233], hr:[350,235], kl:[396,247], kr:[418,249], al:[357,313], ar:[378,315], prop:'legCurl' },
  bodySquat: { head:[319,100], sl:[278,153], sr:[362,153], el:[249,184], er:[389,184], wl:[234,207], wr:[404,207], hl:[271,251], hr:[365,250], kl:[238,311], kr:[403,310], al:[218,381], ar:[428,381], prop:'none' },
  reverseLunge: { head:[315,78], sl:[278,135], sr:[358,135], el:[248,175], er:[388,174], wl:[238,211], wr:[401,213], hl:[292,235], hr:[346,235], kl:[356,304], kr:[234,307], al:[411,389], ar:[178,381], prop:'none' },
  superman: { head:[143,205], sl:[205,208], sr:[222,221], el:[168,167], er:[191,157], wl:[134,127], wr:[168,112], hl:[337,225], hr:[359,234], kl:[423,205], kr:[439,212], al:[489,174], ar:[513,181], prop:'mat' },
  pikePushup: { head:[302,250], sl:[280,212], sr:[297,200], el:[242,246], er:[263,233], wl:[206,283], wr:[226,271], hl:[355,116], hr:[378,124], kl:[425,178], kr:[444,183], al:[497,234], ar:[515,239], prop:'mat' },
  hipThrust: { head:[166,231], sl:[220,220], sr:[237,236], el:[203,268], er:[254,276], wl:[192,312], wr:[269,317], hl:[350,202], hr:[373,209], kl:[417,271], kr:[439,273], al:[478,338], ar:[505,340], prop:'bench' },
}

const headByPose = Object.fromEntries(Object.entries(poses).map(([name, pose]) => [name, pose.head]))
const poseProps = {
  pushup:'mat', plank:'mat', crunch:'mat', legRaise:'mat', superman:'mat', pikePushup:'mat',
  benchDumbbell:'benchDumbbells', inclinePress:'inclineDumbbells', cableFly:'cable', pullup:'pullup',
  pulldown:'pulldown', overheadPress:'dumbbellOverhead', curl:'dumbbellCurl', tricepsPushdown:'cablePushdown',
  lunge:'none', russianTwist:'medicineBall', stretch:'none', run:'treadmill', facePull:'facePull', dip:'dipBars',
  calfRaise:'step', deadBug:'mat', seatedLegCurl:'legCurl', bodySquat:'none', reverseLunge:'none', hipThrust:'bench',
}

const photoExercises = new Set(['bench','squat','deadlift','lateral','goblet','hammer','row','legpress'])
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const fmt = ([x,y]) => `${x} ${y}`
const stroke = (a,b,color,width) => `<path d="M${fmt(a)} L${fmt(b)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
const limb = (a,b,width,skin) => stroke(a,b,'#111821',width+8) + stroke(a,b,skin,width)
function weights(x,y,scale=1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="#caff66" stroke="#f2ffda" stroke-width="2"><rect x="-27" y="-5" width="54" height="10" rx="4"/><path d="M-24 -16h9v32h-9zM15 -16h9v32h-9z"/><rect x="-32" y="-12" width="8" height="24" rx="3"/><rect x="24" y="-12" width="8" height="24" rx="3"/></g>`
}
function equipment(prop, p) {
  if (prop === 'mat') return '<rect x="92" y="350" width="456" height="13" rx="7" fill="#29323c"/><path d="M115 350v13m420-13v13" stroke="#caff66" stroke-width="3"/>'
  if (prop === 'bench' || prop === 'benchDumbbells' || prop === 'inclineDumbbells') {
    const rotate = prop === 'inclineDumbbells' ? -12 : 0
    return `<g transform="rotate(${rotate} 330 318)"><rect x="184" y="289" width="273" height="24" rx="9" fill="#2c3541"/><path d="M265 313v61m-18 0h40m116-61v61m-20 0h40" stroke="#84909e" stroke-width="9" stroke-linecap="round"/></g>${prop.includes('Dumbbells') ? weights(...p.wl,.75)+weights(...p.wr,.75) : ''}`
  }
  if (prop === 'pullup') return '<path d="M170 55h300" stroke="#e4ebef" stroke-width="11" stroke-linecap="round"/><path d="M194 55v72m252-72v72" stroke="#637181" stroke-width="10"/>'
  if (prop === 'pulldown') return '<path d="M496 62v266m-24-1h52m-29-266h42" stroke="#657585" stroke-width="10"/><path d="M214 62h220M223 62v18m207-18v18" stroke="#e3e9eb" stroke-width="8" stroke-linecap="round"/><path d="M318 63v15" stroke="#caff66" stroke-width="4"/>'
  if (prop === 'cable' || prop === 'cablePushdown' || prop === 'facePull') return '<path d="M69 86v263m502-263v263M69 86h62m440 0h62" stroke="#566371" stroke-width="8"/><path d="M87 95L178 183m375-88-80 88" stroke="#d5dde3" stroke-width="3"/><circle cx="87" cy="96" r="8" fill="#caff66"/><circle cx="553" cy="96" r="8" fill="#caff66"/><path d="M99 338h36m371 0h36" stroke="#647180" stroke-width="10"/>'
  if (prop === 'dumbbellOverhead' || prop === 'dumbbellCurl') return weights(...p.wl,.75)+weights(...p.wr,.75)
  if (prop === 'medicineBall') return '<circle cx="323" cy="206" r="23" fill="#caff66" stroke="#edffd3" stroke-width="4"/><path d="M306 206h34M323 189v34" stroke="#1b251d" stroke-width="3"/>'
  if (prop === 'treadmill') return '<path d="M139 355h369l-44 22H177z" fill="#35404a" stroke="#6c7784" stroke-width="5"/><path d="M202 351l27-117m253 117-30-143m-245 0h244" fill="none" stroke="#667381" stroke-width="9"/><circle cx="202" cy="379" r="9" fill="#caff66"/><circle cx="482" cy="379" r="9" fill="#caff66"/>'
  if (prop === 'dipBars') return '<path d="M223 205v131m194-131v131M220 209h56m138 0h58" stroke="#778491" stroke-width="12" stroke-linecap="round"/><path d="M227 335h48m143 0h48" stroke="#caff66" stroke-width="5"/>'
  if (prop === 'step') return '<rect x="218" y="364" width="204" height="22" rx="6" fill="#29343e" stroke="#caff66" stroke-width="3"/>'
  if (prop === 'legCurl') return '<path d="M194 368h297" stroke="#647180" stroke-width="10" stroke-linecap="round"/><path d="M223 364V207l28-70m-28 70h74m-52-70h68" fill="none" stroke="#74818e" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><rect x="216" y="225" width="132" height="20" rx="8" fill="#2a3540" stroke="#aab5bd" stroke-width="3"/><rect x="236" y="145" width="29" height="91" rx="9" fill="#25303a" stroke="#91a0a9" stroke-width="3"/><path d="M348 244h78v61" fill="none" stroke="#74818e" stroke-width="9"/><rect x="351" y="294" width="91" height="22" rx="11" fill="#caff66" stroke="#f0ffd9" stroke-width="3"/><rect x="456" y="155" width="36" height="145" rx="5" fill="#26323c" stroke="#788591" stroke-width="3"/><path d="M460 177h28m-28 24h28m-28 24h28m-28 24h28m-28 24h28" stroke="#afbbc0" stroke-width="4"/><path d="M475 155V116h-92" fill="none" stroke="#667480" stroke-width="5"/><circle cx="383" cy="116" r="7" fill="#caff66"/>'
  return ''
}
function figure(p, poseName) {
  const skin = '#d7a080'
  const legs = limb(p.hl,p.kl,24,skin) + limb(p.kl,p.al,20,skin) + limb(p.hr,p.kr,24,skin) + limb(p.kr,p.ar,20,skin)
  const arms = limb(p.sl,p.el,19,skin) + limb(p.el,p.wl,15,skin) + limb(p.sr,p.er,19,skin) + limb(p.er,p.wr,15,skin)
  const torso = `<path d="M${fmt(p.sl)} Q${p.sl[0]+14} ${p.sl[1]-20} ${p.sr[0]-12} ${p.sr[1]-5} L${fmt(p.sr)} Q${p.sr[0]+4} ${p.sr[1]+30} ${p.hr[0]} ${p.hr[1]} Q${p.hr[0]-20} ${p.hr[1]+12} ${p.hl[0]} ${p.hl[1]} L${fmt(p.sl)}Z" fill="#26372f" stroke="#caff66" stroke-width="3" stroke-linejoin="round"/>`
  const shorts = `<path d="M${fmt(p.hl)} Q${p.hl[0]+27} ${p.hl[1]+15} ${p.hr[0]} ${p.hr[1]} L${p.hr[0]+7} ${p.kr[1]-21} Q${(p.hl[0]+p.hr[0])/2} ${p.kr[1]-12} ${p.kl[0]-7} ${p.kl[1]-19}Z" fill="#18212a" stroke="#84917e" stroke-width="2"/>`
  const head = p.head || headByPose[poseName] || [319,73]
  const hands = `<circle cx="${p.wl[0]}" cy="${p.wl[1]}" r="10" fill="${skin}"/><circle cx="${p.wr[0]}" cy="${p.wr[1]}" r="10" fill="${skin}"/>`
  const shoes = poseName === 'calfRaise'
    ? `<path d="M${p.al[0]-7} ${p.al[1]+1}Q${p.al[0]-19} ${p.al[1]-6} ${p.al[0]-27} ${p.al[1]+1}L${p.al[0]-24} ${p.al[1]+11}Q${p.al[0]-14} ${p.al[1]+12} ${p.al[0]-6} ${p.al[1]+14}L${p.al[0]+17} ${p.al[1]+15}Q${p.al[0]+17} ${p.al[1]+6} ${p.al[0]+8} ${p.al[1]+3}Z M${p.ar[0]-7} ${p.ar[1]+1}Q${p.ar[0]-19} ${p.ar[1]-6} ${p.ar[0]-27} ${p.ar[1]+1}L${p.ar[0]-24} ${p.ar[1]+11}Q${p.ar[0]-14} ${p.ar[1]+12} ${p.ar[0]-6} ${p.ar[1]+14}L${p.ar[0]+17} ${p.ar[1]+15}Q${p.ar[0]+17} ${p.ar[1]+6} ${p.ar[0]+8} ${p.ar[1]+3}Z" fill="#dce2e4" stroke="#24303a" stroke-width="4"/>`
    : `<path d="M${p.al[0]-7} ${p.al[1]}q-14 4-21 15h44q-1-13-13-15zM${p.ar[0]-7} ${p.ar[1]}q-14 4-21 15h44q-1-13-13-15z" fill="#dce2e4" stroke="#24303a" stroke-width="4"/>`
  const hair = `<path d="M${head[0]-25} ${head[1]+2}q1-34 27-34 27 0 28 27l-11-4-8-11-12 9-13-4-11 17z" fill="#172027"/><path d="M${head[0]+10} ${head[1]+3}q9 6 12 16" fill="none" stroke="#895c49" stroke-width="2"/>`
  return `${legs}${arms}${torso}${shorts}${shoes}<path d="M${head[0]-9} ${head[1]+25}v19m18-19v19" stroke="${skin}" stroke-width="12" stroke-linecap="round"/><circle cx="${head[0]}" cy="${head[1]}" r="27" fill="${skin}" stroke="#101820" stroke-width="4"/>${hair}${hands}<path d="M${p.sl[0]+12} ${p.sl[1]+18}q25 12 43 0" fill="none" stroke="#e5f4bf" stroke-width="3" opacity=".8"/>`
}
function draw(id, exercise) {
  const poseName = poseByExercise[id]
  const p = poses[poseName]
  if (!p) throw new Error(`No male illustration pose for ${id}`)
  const prop = poseProps[poseName] || p.prop
  const art = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" role="img" aria-labelledby="title desc">
<title id="title">Erkak sportchi: ${esc(exercise.en)}</title><desc id="desc">${esc(exercise.en)} mashqini bajarayotgan erkak sportchi illyustratsiyasi.</desc>
<defs><linearGradient id="bg" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#0d1315"/><stop offset=".58" stop-color="#17211c"/><stop offset="1" stop-color="#10151b"/></linearGradient><radialGradient id="glow"><stop stop-color="#b9ff55" stop-opacity=".19"/><stop offset="1" stop-color="#b9ff55" stop-opacity="0"/></radialGradient><pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M36 0H0V36" fill="none" stroke="#d9ffc0" stroke-opacity=".045" stroke-width="1"/></pattern></defs>
<rect width="640" height="420" rx="28" fill="url(#bg)"/><rect width="640" height="420" rx="28" fill="url(#grid)"/><circle cx="516" cy="134" r="185" fill="url(#glow)"/><circle cx="520" cy="134" r="142" fill="none" stroke="#ccff70" stroke-opacity=".09" stroke-width="2"/><circle cx="520" cy="134" r="110" fill="none" stroke="#ccff70" stroke-opacity=".07" stroke-width="2"/>
<rect x="31" y="27" width="118" height="29" rx="14" fill="#c8ff69" fill-opacity=".12" stroke="#c8ff69" stroke-opacity=".42"/><circle cx="48" cy="41.5" r="4" fill="#c8ff69"/><text x="60" y="46" fill="#e4ffb8" font-family="Arial,sans-serif" font-size="10" font-weight="700" letter-spacing="1.4">MOVEMENT</text>
<path d="M65 388h510" stroke="#6b7580" stroke-opacity=".5" stroke-width="2"/><path d="M65 391h510" stroke="#c8ff69" stroke-opacity=".18" stroke-width="1"/>
<g opacity=".92">${equipment(prop,p)}${figure(p,poseName)}</g>
<g transform="translate(536 351)"><circle r="20" fill="#c8ff69" fill-opacity=".12" stroke="#c8ff69" stroke-opacity=".38"/><path d="M-5 -9h10v18H-5zM-12 -5h4v10h-4zm20 0h4v10H8z" fill="#d9ff9b"/></g>
</svg>`
  const file = path.join(root, 'public/exercise-media/illustrations', `${id}.svg`)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, art)
}

for (const row of rows) {
  const id = row.match(/\bid:'([^']+)'/)[1]
  if (photoExercises.has(id)) continue
  const exercise = { en: row.match(/\ben:'([^']+)'/)[1] }
  draw(id, exercise)
}
console.log(`Generated ${rows.filter(row => !photoExercises.has(row.match(/\bid:'([^']+)'/)[1])).length} male exercise illustrations.`)
