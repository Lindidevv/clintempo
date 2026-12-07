export const demoDay = '2026-12-05';

export const visits = [
  { id: '1042', patientId: 'DM-0281', name: 'Arta Berisha', birth: '14.09.1987', time: '09:20', type: 'Vizitë e parë', reason: 'Ndjesi bllokimi në veshin e djathtë', allergy: 'Penicilinë (e raportuar)', history: [['12.10.2026', 'Kontroll ORL', 'Vizitë e mëparshme për simptoma nazale.']], seed: { complaint: 'Ndjesi bllokimi në veshin e djathtë prej tri ditësh.' } },
  { id: '1043', patientId: 'DM-0315', name: 'Luan Krasniqi', birth: '23.04.1975', time: '09:40', type: 'Kontroll', reason: 'Kontroll i dëgjimit', allergy: 'Pa të dhëna', history: [] },
  { id: '1044', patientId: 'DM-0522', name: 'Hana Gashi', birth: '18.03.1994', time: '10:00', type: 'Vizitë e parë', reason: 'Bllokim i hundës', allergy: 'Pa të dhëna', history: [] },
  { id: '1045', patientId: 'DM-0176', name: 'Erion Shala', birth: '02.11.1984', time: '10:20', type: 'Kontroll', reason: 'Kontroll ORL', allergy: 'Pa të dhëna', history: [] },
  { id: '1046', patientId: 'DM-0634', name: 'Nora Dervishi', birth: '09.05.1990', time: '10:40', type: 'Vizitë e parë', reason: 'Ngjirje e zërit', allergy: 'Pa të dhëna', history: [] },
];

export const groups = [
  ['veshet', 'Veshët', 'Otoskopia dhe provat e dëgjimit'],
  ['audiometria', 'Audiometria', 'Pragjet tonale dhe audiometria e të folurit'],
  ['timpanometria', 'Timpanometria', 'Timpanogrami dhe reflekset'],
  ['hunda', 'Hunda', 'Rinoskopia dhe endoskopia nazale'],
  ['fyti', 'Fyti dhe qafa', 'Faringu, laringu dhe qafa'],
  ['vestibulari', 'Vestibulari', 'Gjetjet dhe manovrat vestibulare'],
  ['procedurat', 'Procedurat', 'Procedurat gjatë vizitës'],
];

export const examSections = [
  ['ankesat', 'Ankesat dhe kohëzgjatja'],
  ['veshet', 'Veshët (otoskopia, diapazonët)'],
  ['hunda', 'Hunda'],
  ['endoskopia', 'Endoskopia nazale (Lund–Kennedy)'],
  ['fyti', 'Goja, faringu dhe tonsilat'],
  ['faringjiti', 'Faringjiti: Centor / McIsaac'],
  ['laringu', 'Laringu dhe zëri'],
  ['qafa', 'Qafa, gjëndrat e pështymës dhe nervi facial'],
  ['audiometria', 'Audiometria tonale'],
  ['timpanometria', 'Timpanometria'],
  ['vestibulari', 'Vestibulari dhe marramendja'],
  ['pyetesoret', 'Pyetësorët (vetëm pikët)'],
  ['gjumi', 'Gërhitja dhe apnea e gjumit'],
  ['skriningu', 'Skriningu i dëgjimit dhe adenoidet'],
  ['procedurat', 'Procedura në ordinancë'],
  ['fotot', 'Fotot e endoskopisë / otoskopisë'],
  ['pajisjet', 'Aparatet, operacionet dhe episodet e pacientit'],
];

export const earOptions = {
  canal: ['I pastër', 'Cerumen', 'Tapë cerumeni', 'Edemë / otit i jashtëm', 'Sekrecion', 'Kërpudha (otomikozë)', 'Trup i huaj', 'Ekzostozë / stenozë', 'Kavitet operator'],
  membrane: ['Normale', 'E skuqur', 'E fryrë (bombuar)', 'E retraktuar', 'Efuzion pas membranës', 'Perforim', 'Perforim me sekrecion', 'Tub ventilimi në vend', 'Retraksion i thellë / kolesteatomë', 'Timpanosklerozë', 'Membranë atrofike / neomembranë', 'Nuk shihet'],
  rinne: ['Pozitiv (ajri > kocka)', 'Negativ (kocka > ajri)'],
  whisper: ['E dëgjon', 'Nuk e dëgjon'],
  location: ['Qendror', 'Margjinal', 'Atikal (pars flaccida)', 'Subtotal', 'Total'],
  weber: ['Në mes', 'Lateralizohet djathtas', 'Lateralizohet majtas'],
};

export const earFields = [
  ['canal', 'Kanali', 'Kanali i djathtë', 'Kanali i majtë'],
  ['membrane', 'Membrana timpanike', 'Membrana e djathtë', 'Membrana e majtë'],
  ['perforation', 'Shënime për perforimin', 'Shënime për perforimin djathtas', 'Shënime për perforimin majtas'],
  ['rinne', 'Rinne', 'Rinne djathtas', 'Rinne majtas'],
  ['whisper', 'Zëri i pëshpëritur', 'Zëri i pëshpëritur djathtas', 'Zëri i pëshpëritur majtas'],
];
const yesNo = ['Po', 'Jo'];
const binaryTest = ['Negativ', 'Pozitiv'];
const sided = ['Djathtas', 'Majtas', 'Bilateral'];
const screening = ['Kalon (PASS)', 'Nuk kalon (REFER)'];
const nps = ['0 – pa polipe', '1 – në meatusin e mesëm', '2 – poshtë konkës së mesme', '3 – deri te konka e poshtme', '4 – mbushin kavitetin'];
const vocalFold = ['Lëvizshmëri normale', 'Parezë', 'Paralizë (e fiksuar)'];
const dixHallpike = ['Negativ', 'Pozitiv (nistagmus rrotullues, gjeotropik)', 'Atipik / pa nistagmus tipik'];
const lundKennedy = [
  ['polyp', 'Polipet', ['0 – mungojnë', '1 – në meatusin e mesëm', '2 – përtej meatusit të mesëm']],
  ['edema', 'Edema', ['0 – mungon', '1 – e lehtë', '2 – e rëndë']],
  ['discharge', 'Sekrecioni', ['0 – mungon', '1 – e hollë, e pastër', '2 – e trashë, purulente']],
];

export const examFields = {
  timpanometria: [
    ['jerger', 'Tipi (Jerger)', ['A', 'As', 'Ad', 'B', 'C']], ['pressure', 'Presioni i majës (daPa)', 'text'],
    ['compliance', 'Pranueshmëria (mL)', 'text'], ['ecv', 'Vëllimi i kanalit (mL)', 'text'],
    ['reflexes', 'Reflekset stapediale', ['Të pranishme', 'Mungojnë', 'Të rritura (pragu i lartë)']],
  ],
  ankesat: [
    ['sudden', 'Rënie e papritur e dëgjimit (< 72 orë)', yesNo], ['suddenDays', 'Rënia e dëgjimit filloi para (ditësh)', 'text'],
    ['tinnitus', 'Tinitus', ['Jo', 'Djathtas', 'Majtas', 'Bilateral / në kokë', 'Pulsativ']],
    ['omeWeeks', 'Efuzioni në veshin e mesëm zgjat (javë)', 'text'], ['sinusDays', 'Simptomat e sinuseve zgjasin (ditë)', 'text'],
    ['sinusWorse', 'Përkeqësim pas përmirësimit fillestar', yesNo],
    ['sinusSevere', 'Temperaturë ≥ 39 °C dhe sekrecion purulent ≥ 3 ditë në fillim', yesNo],
    ['hoarseWeeks', 'Ngjirja e zërit zgjat (javë)', 'text'], ['massWeeks', 'Gunga në qafë zgjat (javë)', 'text'],
    ['dysphagia', 'Disfagi / dhimbje në gëlltitje që përparon', yesNo],
  ],
  hunda: [
    ['noseNote', 'Rinoskopia / endoskopia: përshkrim'],
    ['septum', 'Septumi', ['Në mes', 'Deviacion djathtas', 'Deviacion majtas', 'Deviacion në formë S', 'Krestë / spinë', 'Perforim i septumit']],
    ['turbinates', 'Konkat', ['Normale', 'Hipertrofi e konkave të poshtme', 'Konka bulosa', 'Mukozë e zbehtë, edematoze', 'Mukozë e skuqur']],
    ['mucosa', 'Mukoza', ['Rozë, normale', 'E skuqur', 'E zbehtë / livide (alergjike)', 'E thatë, me kore', 'Atrofike']],
    ['nasalDischarge', 'Sekrecioni', ['Pa sekrecion', 'Seroz', 'Mukoz', 'Purulent', 'Me gjak', 'Në rrjedhën posteriore']],
    ['npsRight', 'Polipet djathtas (NPS)', nps], ['npsLeft', 'Polipet majtas (NPS)', nps],
    ['epistaxis', 'Gjakderdhja', ['Pa gjakderdhje', 'Anterior djathtas (Little)', 'Anterior majtas (Little)', 'Posterior', 'Difuz']],
  ],
  endoskopia: ['djathtas', 'majtas'].flatMap((side) => lundKennedy.map(([key, label, options]) => [`lk-${key}-${side}`, label + ' ' + side, options])),
  fyti: [
    ['pharynx', 'Goja dhe faringu: përshkrim'],
    ['tonsils', 'Madhësia e tonsilave (Brodsky)', ['0 – të hequra', '1 – brenda harqeve (< 25%)', '2 – 25–50% e orofaringut', '3 – 50–75%', '4 – > 75% ("puthen")']],
    ['tonsilLook', 'Pamja e tonsilave', ['Pa ndryshime', 'Të skuqura', 'Me eksudat / pllaka', 'Kripte me detritus', 'Fryrje peritonsilare, uvula e devijuar', 'Asimetri e tonsilave', 'Ulcerë / lezion']],
  ],
  faringjiti: [
    ['centorExudate', 'Eksudat ose ënjtje e tonsilave', yesNo], ['centorNodes', 'Limfonoduj cervikalë anteriorë të dhimbshëm / të ënjtur', yesNo],
    ['centorFever', 'Temperaturë > 38 °C (e matur ose në anamnezë)', yesNo], ['centorNoCough', 'Pa kollë', yesNo],
    ['strep', 'Testi i shpejtë strep A', [...binaryTest, 'Nuk u bë']],
  ],
  laringu: [
    ['larynx', 'Laringoskopia: përshkrim'], ['larynxMethod', 'Metoda', ['Indirekte (pasqyrë)', 'Fleksibile (fibroskop)', 'Rigjide (70° / 90°)', 'Videostroboskopi']],
    ['vocalRight', 'Korda vokale djathtas', vocalFold], ['vocalLeft', 'Korda vokale majtas', vocalFold],
    ['vocalLesion', 'Lezioni', ['Pa lezione', 'Nodule', 'Polip', 'Cistë', 'Edemë Reinke', 'Granulomë', 'Leukoplaki', 'Papillomë', 'Lezion i dyshimtë për malinjitet']],
    ['rfs', 'RFS – shenjat endoskopike të refluksit (0–26)', 'text'],
  ],
  qafa: [
    ['neck', 'Qafa: përshkrim'],
    ['neckNodes', 'Limfonodujt', ['Pa limfonoduj të palpueshëm', 'Limfonoduj të vegjël, reaktivë', 'Limfonodul i dyshimtë (> 1,5 cm, i fortë, i fiksuar)', 'Masë tjetër në qafë']],
    ['neckLevels', 'Nivelet e prekura të qafës', 'text'],
    ['salivary', 'Gjëndrat e pështymës', ['Pa ndryshime', 'Parotida e zmadhuar', 'Submandibularja e zmadhuar', 'Gur / sekrecion purulent nga duktusi', 'Masë në gjëndër']],
    ['facial', 'Nervi facial (House-Brackmann)', ['I – funksion normal', 'II – disfunksion i lehtë', 'III – i moderuar (mbyll syrin me përpjekje)', 'IV – mesatarisht i rëndë (s’e mbyll syrin plotësisht)', 'V – i rëndë (lëvizje mezi të dukshme)', 'VI – paralizë e plotë']],
    ['facialSide', 'Ana e parezës faciale', sided],
  ],
  vestibulari: [
    ['vertType', 'Lloji i marramendjes', ['Episodike, nga pozicioni (sekonda)', 'Episodike, spontane (minuta–orë)', 'E vazhdueshme akute (> 24 orë)', 'Kronike / jo-rrotulluese']],
    ['nystagmus', 'Nistagmusi spontan / i shikimit', ['Pa nistagmus spontan', 'Horizontal, rreh djathtas', 'Horizontal, rreh majtas', 'Ndryshon drejtim sipas shikimit', 'Vertikal / torsional i pastër']],
    ['hit', 'Testi i impulsit të kokës (HIT)', ['Normal (pa sakadë)', 'Sakadë korrigjuese djathtas', 'Sakadë korrigjuese majtas', 'I pakryer']],
    ['skew', 'Testi i mbulimit (skew)', binaryTest], ['dixRight', 'Dix-Hallpike djathtas', dixHallpike], ['dixLeft', 'Dix-Hallpike majtas', dixHallpike],
    ['roll', 'Testi i rrotullimit në shpinë (supine roll)', ['Negativ', 'Pozitiv gjeotropik', 'Pozitiv apogjeotropik']], ['romberg', 'Romberg', binaryTest],
    ['vestibular', 'Vestibulari: shënim'],
  ],
  pyetesoret: [
    ['SNOT-22', 'SNOT-22 (0–110)', 'text'], ['NOSE', 'NOSE (0–100)', 'text'], ['THI', 'THI – tinitusi (0–100)', 'text'],
    ['DHI', 'DHI – marramendja (0–100)', 'text'], ['VHI-10', 'VHI-10 – zëri (0–40)', 'text'], ['RSI', 'RSI – refluksi (0–45)', 'text'],
    ['osa18', 'OSA-18 – fëmijët (18–126)', 'text'],
  ],
  gjumi: [
    ['epworth', 'Epworth (0–24)', 'text'], ['stopbang', 'STOP-Bang (0–8)', 'text'],
    ['friedman', 'Pozicioni i gjuhës (Friedman / Mallampati i modifikuar)', ['I – uvula dhe tonsilat shihen plotësisht', 'IIa – uvula shihet pjesërisht', 'IIb – shihet qiellza e butë, jo uvula', 'III – shihet vetëm qiellza e butë', 'IV – shihet vetëm qiellza e fortë']],
    ['ahi', 'AHI nga poligrafia / polisomnografia (/orë)', 'text'],
  ],
  skriningu: [
    ['oaeRight', 'OAE AD', screening], ['oaeLeft', 'OAE AS', screening],
    ['aabrRight', 'AABR / ABR AD', screening], ['aabrLeft', 'AABR / ABR AS', screening],
    ['jcih', 'Faktorë rreziku për humbje dëgjimi (JCIH)', yesNo], ['jcihNote', 'Faktorët e rrezikut'],
    ['adenoids', 'Adenoidet (endoskopi / RTG)', ['< 25% e koanave', '25–50%', '50–75%', '> 75% (obstruktive)']],
  ],
  procedurat: [
    ['procedure', 'Procedura', ['Lavazh i veshit', 'Mikroaspirim i veshit', 'Heqje e trupit të huaj', 'Kauterizim i hundës (nitrat argjendi)', 'Kauterizim elektrik i hundës', 'Tamponadë anteriore', 'Tamponadë posteriore', 'Heqje e tamponit', 'Drenim i abscesit peritonsilar', 'Drenim i hematomës / abscesit të veshit', 'Manovra Epley', 'Manovra Lempert (BBQ)', 'Injeksion intratimpanik', 'Miringotomi / paracentezë', 'Biopsi', 'Tjetër']],
    ['procedureSide', 'Ana', sided], ['procedureNotes', 'Procedura: hollësi'], ['packOut', 'Heqja e tamponit', 'text'],
  ],
  pajisjet: [['devices', 'Aparatet e dëgjimit, tubat dhe operacionet'], ['patientEpisodes', 'Episodet e pacientit']],
};

export const frequencies = [125, 250, 500, 1000, 2000, 3000, 4000, 6000, 8000];
export const boneFrequencies = [250, 500, 1000, 2000, 3000, 4000];
export const audioTypes = [['air', 'Ajër'], ['bone', 'Kockë']];
export const speechFields = [['srt', 'SRT (dB HL)'], ['speech', 'Dallueshmëria e të folurit (%)'], ['masking', 'Maskimi / shënime']];
export const audioContextFields = [
  ['audioReliability', 'Besueshmëria e testit', ['E mirë', 'Mesatare', 'E dobët']],
  ['audioNoise', 'Ekspozim ndaj zhurmës', ['Jo', 'Po, në punë', 'Po, jashtë punës']],
  ['audioNoiseBaseline', 'Audiometria për punë në zhurmë', ['Audiogrami bazë', 'Kontroll periodik']],
  ['audioConclusion', 'Konkluzioni i audiometrisë'],
];

const bothSides = ['Djathtas', 'Majtas', 'Të dyja anët'];
export const entHistoryForms = [
  {
    key: 'device', title: 'Aparatet', action: 'Shto aparatin',
    fields: [
      ['kind', 'Lloji', ['Aparat dëgjimi', 'Implant koklear', 'Aparat me përçim kockor (BAHA)', 'Tub ventilimi (timpanostomi)', 'Protezë zëri / kanulë trakeostomie', 'Tjetër']],
      ['side', 'Ana', ['Të dyja anët', 'Majtas', 'Djathtas']], ['date', 'Nga data', 'date'], ['model', 'Modeli', 'text'],
      ['next', 'Kontrolli i radhës', 'date'],
    ],
  },
  {
    key: 'operation', title: 'Operacionet dhe protokollet', action: 'Ruaj operacionin',
    fields: [
      ['kind', 'Operacioni', ['Tonsilektomi', 'Adenoidektomi', 'Adenotonsilektomi', 'Tuba ventilimi (timpanostomi)', 'Septoplastikë', 'Reduktim i konkave', 'FESS (kirurgji endoskopike e sinuseve)', 'Timpanoplastikë / miringoplastikë', 'Mastoidektomi', 'Stapedotomi', 'Mikrolaringoskopi', 'Rinoplastikë / septorinoplastikë', 'Kirurgji e qafës / gjëndrave', 'Tjetër']],
      ['side', 'Ana', bothSides], ['date', 'Data', 'date'], ['place', 'Vendi (kur u bë jashtë)', 'text'],
      ['next', 'Kontrolli i radhës', 'date'], ['inClinic', 'U operua në këtë klinikë (protokolli)', 'checkbox'],
      ['surgeon', 'Kirurgu', 'text'], ['anesthetic', 'Anestezia', 'text'],
      ['bleeding', 'Hemorragjia (tonsilektomia)', ['Pa hemorragji', 'Primare (< 24 orë)', 'Sekondare, pa ndërhyrje', 'Sekondare, me kthim në sallë']],
      ['indication', 'Indikacioni', 'textarea'], ['findings', 'Gjetjet intraoperative', 'textarea'],
      ['technique', 'Teknika dhe hapat', 'textarea'], ['complications', 'Komplikimet', 'textarea'],
      ['histology', 'Histopatologjia', 'text'], ['note', 'Shënim', 'text'],
    ],
  },
  {
    key: 'episode', title: 'Episodet', action: 'Shto episodin',
    fields: [
      ['kind', 'Lloji i episodit', ['Tonsilit / faringjit', 'Otit medial akut', 'Sinusit akut']],
      ['date', 'Data', 'date'], ['side', 'Ana (otiti)', bothSides], ['fever', '> 38,3 °C', 'checkbox'],
      ['exudate', 'Eksudat', 'checkbox'], ['nodes', 'Limfonoduj', 'checkbox'], ['strep', 'Strep A +', 'checkbox'],
      ['antibiotic', 'Antibiotik', 'checkbox'], ['effusion', 'Efuzion në kontroll', 'checkbox'], ['note', 'Shënim', 'text'],
    ],
  },
];

// Small demonstration subset. The clinician selects and verifies the entry.
export const codes = [
  ['H61.2', 'Dyll i impaktuar në vesh'], ['H60.9', 'Otit i jashtëm, i paspecifikuar'],
  ['H66.9', 'Otit i mesëm, i paspecifikuar'], ['H91.9', 'Humbje dëgjimi, e paspecifikuar'],
  ['H93.1', 'Tinitus'], ['J30.4', 'Rinit alergjik, i paspecifikuar'],
  ['J32.9', 'Sinusit kronik, i paspecifikuar'], ['J02.9', 'Faringjit akut, i paspecifikuar'],
  ['R04.0', 'Epistaksë'], ['R42', 'Marramendje'], ['R49.0', 'Disfoni'],
];
export const reportTypes = [
  ['orl', 'Raporti ORL'],
  ['audio', 'Raporti i audiometrisë'],
  ['tymp', 'Timpanogrami'],
  ['udhezimi', 'Udhëzimi'],
  ['terapia', 'Përmbledhja e terapisë'],
  ['vertetim', 'Vërtetim ORL'],
];
