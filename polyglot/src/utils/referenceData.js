// Grammar cheat sheets per language
export const GRAMMAR = {
  ja: {
    title: 'Japanese Grammar',
    sections: [
      {
        title: 'Particles',
        items: [
          { term: 'は (wa)', desc: 'Topic marker — marks what the sentence is about', ex: '私は学生です (I am a student)' },
          { term: 'が (ga)', desc: 'Subject marker — marks the grammatical subject', ex: '雨が降る (Rain falls)' },
          { term: 'を (wo)', desc: 'Object marker — marks the direct object', ex: '本を読む (Read a book)' },
          { term: 'に (ni)', desc: 'Direction/time/indirect object marker', ex: '学校に行く (Go to school)' },
          { term: 'で (de)', desc: 'Location of action / means', ex: '図書館で勉強する (Study at the library)' },
          { term: 'の (no)', desc: 'Possessive / modifier', ex: '私の本 (My book)' },
          { term: 'と (to)', desc: 'And / with / quotation', ex: '犬と猫 (Dog and cat)' },
          { term: 'も (mo)', desc: 'Also / too', ex: '私も行く (I also go)' },
        ],
      },
      {
        title: 'Verb Conjugation (Group 1 -u verbs)',
        items: [
          { term: 'Dictionary form', desc: '書く (kaku) — to write', ex: 'Base form' },
          { term: 'Masu form', desc: '書きます (kakimasu)', ex: 'Polite present' },
          { term: 'Te form', desc: '書いて (kaite)', ex: 'Connecting / request' },
          { term: 'Nai form', desc: '書かない (kakanai)', ex: 'Negative' },
          { term: 'Ta form', desc: '書いた (kaita)', ex: 'Past tense' },
        ],
      },
      {
        title: 'Common Patterns',
        items: [
          { term: '〜たい', desc: 'Want to do ~', ex: '食べたい (I want to eat)' },
          { term: '〜てください', desc: 'Please do ~', ex: '見てください (Please look)' },
          { term: '〜ている', desc: 'Currently doing ~ / state', ex: '食べている (I am eating)' },
          { term: '〜ことができる', desc: 'Can do ~', ex: '泳ぐことができる (I can swim)' },
        ],
      },
    ],
  },
  ko: {
    title: 'Korean Grammar',
    sections: [
      {
        title: 'Particles',
        items: [
          { term: '은/는 (eun/neun)', desc: 'Topic marker', ex: '저는 학생입니다 (I am a student)' },
          { term: '이/가 (i/ga)', desc: 'Subject marker', ex: '비가 옵니다 (Rain comes)' },
          { term: '을/를 (eul/reul)', desc: 'Object marker', ex: '책을 읽다 (Read a book)' },
          { term: '에 (e)', desc: 'Location / time', ex: '학교에 가다 (Go to school)' },
          { term: '에서 (eseo)', desc: 'Location of action', ex: '도서관에서 공부하다 (Study at library)' },
          { term: '의 (ui)', desc: 'Possessive', ex: '나의 책 (My book)' },
        ],
      },
      {
        title: 'Speech Levels',
        items: [
          { term: '합쇼체 (Formal)', desc: '-습니다/-ㅂ니다', ex: '감사합니다 (Thank you)' },
          { term: '해요체 (Polite)', desc: '-아요/-어요', ex: '가요 (I go)' },
          { term: '해체 (Casual)', desc: '-아/-어', ex: '가 (Go)' },
          { term: '해라체 (Plain)', desc: '-다/-ㄴ다', ex: '간다 (Goes)' },
        ],
      },
    ],
  },
  zh: {
    title: 'Chinese Grammar',
    sections: [
      {
        title: 'Sentence Structure',
        items: [
          { term: 'SVO Order', desc: 'Subject + Verb + Object', ex: '我吃饭 (I eat rice)' },
          { term: '的 (de)', desc: 'Possessive / modifier particle', ex: '我的书 (my book)' },
          { term: '了 (le)', desc: 'Completed action / change of state', ex: '我吃了 (I ate)' },
          { term: '过 (guò)', desc: 'Past experience', ex: '我去过中国 (I have been to China)' },
          { term: '在 (zài)', desc: 'Progressive marker / at', ex: '我在吃饭 (I am eating)' },
        ],
      },
      {
        title: 'Measure Words',
        items: [
          { term: '个 (gè)', desc: 'General measure word', ex: '一个人 (one person)' },
          { term: '本 (běn)', desc: 'Books, volumes', ex: '一本书 (one book)' },
          { term: '只 (zhī)', desc: 'Small animals', ex: '一只猫 (one cat)' },
          { term: '杯 (bēi)', desc: 'Cups, glasses', ex: '一杯水 (one cup of water)' },
          { term: '张 (zhāng)', desc: 'Flat objects', ex: '一张纸 (one piece of paper)' },
        ],
      },
    ],
  },
  de: {
    title: 'German Grammar',
    sections: [
      {
        title: 'Articles & Cases',
        items: [
          { term: 'Nominativ', desc: 'der/die/das (the) — subject', ex: 'Der Mann liest (The man reads)' },
          { term: 'Akkusativ', desc: 'den/die/das — direct object', ex: 'Ich sehe den Mann (I see the man)' },
          { term: 'Dativ', desc: 'dem/der/dem — indirect object', ex: 'Ich gebe dem Mann (I give to the man)' },
          { term: 'Genitiv', desc: 'des/der/des — possession', ex: 'Das Buch des Mannes (The man\'s book)' },
        ],
      },
      {
        title: 'Verb Position',
        items: [
          { term: 'V2 Rule', desc: 'Verb always in 2nd position in statements', ex: 'Heute gehe ich (Today I go)' },
          { term: 'Modal + Infinitive', desc: 'Modal verb 2nd, infinitive at end', ex: 'Ich kann schwimmen (I can swim)' },
          { term: 'Subordinate clause', desc: 'Verb moves to end', ex: '...weil ich müde bin (...because I am tired)' },
        ],
      },
    ],
  },
  es: {
    title: 'Spanish Grammar',
    sections: [
      {
        title: 'Verb Conjugation (Present)',
        items: [
          { term: '-ar verbs (hablar)', desc: 'hablo, hablas, habla, hablamos, habláis, hablan', ex: 'Yo hablo español' },
          { term: '-er verbs (comer)', desc: 'como, comes, come, comemos, coméis, comen', ex: 'Ella come pan' },
          { term: '-ir verbs (vivir)', desc: 'vivo, vives, vive, vivimos, vivís, viven', ex: 'Nosotros vivimos aquí' },
        ],
      },
      {
        title: 'Ser vs Estar',
        items: [
          { term: 'Ser', desc: 'Identity, origin, characteristics, time', ex: 'Soy estudiante (I am a student)' },
          { term: 'Estar', desc: 'Location, condition, emotion, progressive', ex: 'Estoy cansado (I am tired)' },
        ],
      },
    ],
  },
  fr: {
    title: 'French Grammar',
    sections: [
      {
        title: 'Articles',
        items: [
          { term: 'le/la/les', desc: 'Definite articles (the)', ex: 'le livre (the book)' },
          { term: 'un/une/des', desc: 'Indefinite articles (a, some)', ex: 'un chat (a cat)' },
          { term: 'du/de la/des', desc: 'Partitive articles (some)', ex: 'du pain (some bread)' },
        ],
      },
      {
        title: 'Verb Groups (Present)',
        items: [
          { term: '-er (parler)', desc: 'parle, parles, parle, parlons, parlez, parlent', ex: 'Je parle français' },
          { term: '-ir (finir)', desc: 'finis, finis, finit, finissons, finissez, finissent', ex: 'Je finis le travail' },
          { term: '-re (vendre)', desc: 'vends, vends, vend, vendons, vendez, vendent', ex: 'Il vend des fleurs' },
        ],
      },
    ],
  },
  it: {
    title: 'Italian Grammar',
    sections: [
      {
        title: 'Articles',
        items: [
          { term: 'il/lo/la/i/gli/le', desc: 'Definite articles', ex: 'il libro (the book)' },
          { term: 'un/uno/una', desc: 'Indefinite articles', ex: 'un gatto (a cat)' },
        ],
      },
      {
        title: 'Verb Conjugation (Present)',
        items: [
          { term: '-are (parlare)', desc: 'parlo, parli, parla, parliamo, parlate, parlano', ex: 'Io parlo italiano' },
          { term: '-ere (leggere)', desc: 'leggo, leggi, legge, leggiamo, leggete, leggono', ex: 'Lei legge un libro' },
          { term: '-ire (dormire)', desc: 'dormo, dormi, dorme, dormiamo, dormite, dormono', ex: 'Lui dorme bene' },
        ],
      },
    ],
  },
  pt: {
    title: 'Portuguese Grammar',
    sections: [
      {
        title: 'Verb Conjugation (Present)',
        items: [
          { term: '-ar (falar)', desc: 'falo, falas, fala, falamos, falais, falam', ex: 'Eu falo português' },
          { term: '-er (comer)', desc: 'como, comes, come, comemos, comeis, comem', ex: 'Ela come pão' },
          { term: '-ir (partir)', desc: 'parto, partes, parte, partimos, partis, partem', ex: 'Nós partimos amanhã' },
        ],
      },
      {
        title: 'Ser vs Estar',
        items: [
          { term: 'Ser', desc: 'Permanent states, identity', ex: 'Eu sou brasileiro' },
          { term: 'Estar', desc: 'Temporary states, location', ex: 'Eu estou cansado' },
        ],
      },
    ],
  },
  ru: {
    title: 'Russian Grammar',
    sections: [
      {
        title: 'Cases',
        items: [
          { term: 'Именительный (Nom.)', desc: 'Subject — кто? что?', ex: 'Мальчик читает (The boy reads)' },
          { term: 'Родительный (Gen.)', desc: 'Possession — кого? чего?', ex: 'Книга мальчика (The boy\'s book)' },
          { term: 'Дательный (Dat.)', desc: 'Indirect object — кому? чему?', ex: 'Дай мальчику (Give to the boy)' },
          { term: 'Винительный (Acc.)', desc: 'Direct object — кого? что?', ex: 'Я вижу мальчика (I see the boy)' },
          { term: 'Творительный (Instr.)', desc: 'Instrument/with — кем? чем?', ex: 'С мальчиком (With the boy)' },
          { term: 'Предложный (Prep.)', desc: 'Location/about — о ком? о чём?', ex: 'О мальчике (About the boy)' },
        ],
      },
      {
        title: 'Verb Aspects',
        items: [
          { term: 'Несовершенный (Imperfective)', desc: 'Ongoing/repeated action', ex: 'Я читал (I was reading)' },
          { term: 'Совершенный (Perfective)', desc: 'Completed action', ex: 'Я прочитал (I read/finished reading)' },
        ],
      },
    ],
  },
  ar: {
    title: 'Arabic Grammar',
    sections: [
      {
        title: 'Root System',
        items: [
          { term: 'ك-ت-ب (k-t-b)', desc: 'Root for writing', ex: 'كتاب (book), كاتب (writer), مكتبة (library)' },
          { term: 'د-ر-س (d-r-s)', desc: 'Root for studying', ex: 'درس (lesson), مدرسة (school), مدرس (teacher)' },
        ],
      },
      {
        title: 'Pronouns & Agreement',
        items: [
          { term: 'أنا (ana)', desc: 'I', ex: 'أنا طالب (I am a student)' },
          { term: 'أنت/أنتِ (anta/anti)', desc: 'You (m/f)', ex: 'أنت كبير (You are big)' },
          { term: 'هو/هي (huwa/hiya)', desc: 'He/She', ex: 'هو معلم (He is a teacher)' },
        ],
      },
    ],
  },
};

// Cultural notes per language
export const CULTURE = {
  ja: [
    { title: 'Keigo (Politeness Levels)', text: 'Japanese has three main politeness levels: 丁寧語 (teineigo/polite), 尊敬語 (sonkeigo/honorific for others), and 謙譲語 (kenjōgo/humble for self). Using the wrong level can be a social faux pas.' },
    { title: 'Counting Systems', text: 'Japanese uses different counter words (助数詞) depending on what you\'re counting: 匹 for small animals, 冊 for books, 本 for long objects, 枚 for flat things.' },
    { title: 'Seasonal Greetings', text: 'Japanese greetings often reference seasons. 暑中見舞い (shochū mimai) in summer and 年賀状 (nengajō) for New Year are essential cultural practices.' },
    { title: 'Silence as Communication', text: 'In Japanese culture, silence (沈黙/chinmoku) can communicate agreement, disagreement, or contemplation. "Reading the air" (空気を読む/kūki wo yomu) is a valued social skill.' },
  ],
  ko: [
    { title: 'Speech Levels (존댓말/반말)', text: 'Korean has 7 speech levels. Using 반말 (banmal/casual) with someone older is considered very rude. Age hierarchy strongly influences which level you should use.' },
    { title: 'Age & Hierarchy', text: 'Koreans use birth year to determine social hierarchy. 형/오빠 (hyung/oppa), 누나/언니 (nuna/eonni) are used for older peers. Even a 1-year gap matters.' },
    { title: 'Konglish (콩글리시)', text: 'Many English words are adapted into Korean with different meanings: 핸드폰 (handphone = cellphone), 아이쇼핑 (eye shopping = window shopping).' },
  ],
  zh: [
    { title: 'Tones Matter', text: 'Mandarin has 4 tones + neutral. 妈 (mā, mother), 麻 (má, hemp), 马 (mǎ, horse), 骂 (mà, scold) — same sound, completely different meanings.' },
    { title: 'Simplified vs Traditional', text: '简体字 (simplified) is used in mainland China, while 繁體字 (traditional) is used in Taiwan, Hong Kong, and Macau. 学/學, 国/國, 书/書.' },
    { title: 'Number Symbolism', text: '8 (八/bā) sounds like 发 (fā/prosper) and is lucky. 4 (四/sì) sounds like 死 (sǐ/death) and is avoided. Many buildings skip the 4th floor.' },
  ],
  es: [
    { title: 'Tú vs Usted', text: 'Tú is informal (friends, family, peers). Usted is formal (strangers, elders, authority). In Latin America, some countries use vos instead of tú.' },
    { title: 'Regional Variation', text: 'Spanish varies hugely by region: Spain uses vosotros, Latin America uses ustedes. Vocabulary differs too: coche/carro/auto (car), ordenador/computadora (computer).' },
  ],
  fr: [
    { title: 'Tu vs Vous', text: 'Tu is singular informal, vous is singular formal OR plural. Using tu with a stranger can be seen as disrespectful. The act of switching is called "tutoiement".' },
    { title: 'Liaison', text: 'In spoken French, final consonants link to the next vowel: les amis → "lez-ami", un homme → "un-nomm". This changes how words sound in context.' },
  ],
  de: [
    { title: 'Du vs Sie', text: 'Du is informal, Sie (capitalized) is formal. Offering to switch to du (duzen) is a significant social gesture, usually initiated by the older/higher-status person.' },
    { title: 'Compound Words', text: 'German creates compounds freely: Handschuh (hand+shoe = glove), Kühlschrank (cool+cabinet = refrigerator), Staubsauger (dust+sucker = vacuum cleaner).' },
  ],
  it: [
    { title: 'Tu vs Lei', text: 'Tu is informal, Lei (from "she") is the formal "you". Italians switch to tu more readily than French or Germans, especially among younger people.' },
    { title: 'Gestures', text: 'Italian has a rich system of hand gestures that complement speech. The "pinched fingers" gesture can mean "What do you want?" or express frustration.' },
  ],
  pt: [
    { title: 'Brazilian vs European', text: 'Brazilian Portuguese uses "você" (you) constantly, while European Portuguese prefers "tu" with different verb forms. Pronunciation differs significantly too.' },
    { title: 'Diminutives', text: 'Portuguese loves diminutives (-inho/-inha): cafezinho (little coffee), obrigadinho (little thanks). They express affection, not just smallness.' },
  ],
  ru: [
    { title: 'Ты vs Вы', text: 'Ты (ty) is informal singular, Вы (Vy, capitalized) is formal/plural. Switching to ты is called "тыканье" and requires mutual agreement or closeness.' },
    { title: 'Patronymics', text: 'Russians have three names: first name + patronymic (father\'s name + -ович/-овна) + surname. Using first name + patronymic is the standard polite address.' },
  ],
  ar: [
    { title: 'Diglossia', text: 'Arabic has a "high" form (Modern Standard Arabic/فصحى) used in media and writing, and local dialects (عامية) used in daily speech. They can differ significantly.' },
    { title: 'Right-to-Left', text: 'Arabic is written right to left. Numbers, however, are written left to right within the text. This creates a bidirectional text flow.' },
  ],
};

// Cognates across Romance languages
export const COGNATES = [
  { en: 'family', es: 'familia', fr: 'famille', it: 'famiglia', pt: 'família', root: 'Latin: familia' },
  { en: 'music', es: 'música', fr: 'musique', it: 'musica', pt: 'música', root: 'Greek: mousikē' },
  { en: 'telephone', es: 'teléfono', fr: 'téléphone', it: 'telefono', pt: 'telefone', root: 'Greek: tēle + phōnē' },
  { en: 'important', es: 'importante', fr: 'important', it: 'importante', pt: 'importante', root: 'Latin: importare' },
  { en: 'animal', es: 'animal', fr: 'animal', it: 'animale', pt: 'animal', root: 'Latin: animalis' },
  { en: 'hospital', es: 'hospital', fr: 'hôpital', it: 'ospedale', pt: 'hospital', root: 'Latin: hospitale' },
  { en: 'university', es: 'universidad', fr: 'université', it: 'università', pt: 'universidade', root: 'Latin: universitas' },
  { en: 'color', es: 'color', fr: 'couleur', it: 'colore', pt: 'cor', root: 'Latin: color' },
  { en: 'nation', es: 'nación', fr: 'nation', it: 'nazione', pt: 'nação', root: 'Latin: natio' },
  { en: 'flower', es: 'flor', fr: 'fleur', it: 'fiore', pt: 'flor', root: 'Latin: flos' },
  { en: 'night', es: 'noche', fr: 'nuit', it: 'notte', pt: 'noite', root: 'Latin: nox/noctis' },
  { en: 'water', de: 'Wasser', root: 'Proto-Germanic: watōr' },
  { en: 'house', de: 'Haus', root: 'Proto-Germanic: hūsą' },
  { en: 'book', de: 'Buch', root: 'Proto-Germanic: bōkō' },
];

// False friends
export const FALSE_FRIENDS = [
  { word: 'actual', langs: { en: 'real, current', es: 'current (not "actual")', fr: 'current', de: 'current', it: 'current' }, note: 'In most European languages, "actual" means "current", not "real"' },
  { word: 'embarrassed', langs: { en: 'ashamed', es: 'embarazada = pregnant!' }, note: '"Embarazada" in Spanish means pregnant, not embarrassed' },
  { word: 'gift', langs: { en: 'present', de: 'Gift = poison!' }, note: 'The German word "Gift" means poison, not a present' },
  { word: 'sensible', langs: { en: 'practical', es: 'sensible = sensitive', fr: 'sensible = sensitive' }, note: '"Sensible" in Romance languages means sensitive, not practical' },
  { word: 'bras', langs: { en: 'undergarment', fr: 'bras = arm' }, note: 'French "bras" means arm' },
  { word: 'coin', langs: { en: 'money piece', fr: 'coin = corner' }, note: 'French "coin" means corner, not a monetary coin' },
  { word: 'preservative', langs: { en: 'food additive', fr: 'préservatif = condom', es: 'preservativo = condom' }, note: 'In French and Spanish, this word means condom' },
  { word: 'fabric', langs: { en: 'cloth material', es: 'fábrica = factory', fr: 'fabrique = factory', it: 'fabbrica = factory' }, note: 'In Romance languages, "fabrica/fabrique" means factory' },
  { word: 'library', langs: { en: 'book lending place', es: 'librería = bookstore', fr: 'librairie = bookstore', it: 'libreria = bookstore' }, note: 'In Romance languages, this cognate means bookstore, not library' },
  { word: 'pain', langs: { en: 'suffering', fr: 'pain = bread' }, note: 'French "pain" means bread' },
];

// Kanji bridge — same characters across JP/KR/ZH
export const KANJI_BRIDGE = [
  { char: '山', ja: 'やま (yama) — mountain', zh: 'shān — mountain', ko: '산 (san) — mountain', same: true },
  { char: '水', ja: 'みず (mizu) — water', zh: 'shuǐ — water', ko: '수 (su) — water', same: true },
  { char: '火', ja: 'ひ (hi) — fire', zh: 'huǒ — fire', ko: '화 (hwa) — fire', same: true },
  { char: '人', ja: 'ひと (hito) — person', zh: 'rén — person', ko: '인 (in) — person', same: true },
  { char: '大', ja: 'おおきい (ōkii) — big', zh: 'dà — big', ko: '대 (dae) — big', same: true },
  { char: '学', ja: 'がく (gaku) — study', zh: 'xué — study', ko: '학 (hak) — study', same: true },
  { char: '手紙', ja: 'てがみ (tegami) — letter', zh: 'shǒuzhǐ — toilet paper!', ko: '', same: false, note: 'Same characters, very different meanings!' },
  { char: '勉強', ja: 'べんきょう (benkyō) — study', zh: 'miǎnqiǎng — reluctant', ko: '면강 (myeon-gang) — forcing', same: false, note: 'Study in Japanese, but reluctance in Chinese!' },
  { char: '丈夫', ja: 'じょうぶ (jōbu) — sturdy', zh: 'zhàngfu — husband', ko: '장부 (jangbu) — ledger', same: false, note: 'Three completely different meanings!' },
  { char: '走', ja: 'はしる (hashiru) — run', zh: 'zǒu — walk', ko: '주 (ju) — run', same: false, note: 'Run in Japanese, but walk in Chinese!' },
  { char: '汽車', ja: 'きしゃ (kisha) — steam train', zh: 'qìchē — car/automobile', ko: '기차 (gicha) — train', same: false, note: 'Different vehicles across languages!' },
  { char: '新聞', ja: 'しんぶん (shinbun) — newspaper', zh: 'xīnwén — news', ko: '신문 (sinmun) — newspaper', same: false, note: 'News vs newspaper' },
];

// Etymology data
export const ETYMOLOGY = [
  { word: 'tsunami', origin: 'Japanese 津波 (tsu=harbor + nami=wave)', langs: ['en', 'ja'] },
  { word: 'karate', origin: 'Japanese 空手 (kara=empty + te=hand)', langs: ['en', 'ja'] },
  { word: 'kindergarten', origin: 'German Kinder (children) + Garten (garden)', langs: ['en', 'de'] },
  { word: 'wanderlust', origin: 'German wandern (to hike) + Lust (desire)', langs: ['en', 'de'] },
  { word: 'café', origin: 'French, from Turkish kahve, from Arabic قهوة (qahwa)', langs: ['en', 'fr', 'ar'] },
  { word: 'algorithm', origin: 'From al-Khwārizmī (الخوارزمي), Persian mathematician', langs: ['en', 'ar'] },
  { word: 'algebra', origin: 'Arabic الجبر (al-jabr = reunion of broken parts)', langs: ['en', 'ar'] },
  { word: 'sofa', origin: 'Arabic صفة (ṣuffa = bench)', langs: ['en', 'ar'] },
  { word: 'piano', origin: 'Italian pianoforte (soft-loud), describing its dynamic range', langs: ['en', 'it'] },
  { word: 'fiasco', origin: 'Italian fiasco (bottle/flask), theatrical slang for a failed performance', langs: ['en', 'it'] },
  { word: 'saudade', origin: 'Portuguese — deep longing for something absent, considered untranslatable', langs: ['pt'] },
  { word: 'schadenfreude', origin: 'German Schaden (damage) + Freude (joy) — pleasure from others\' misfortune', langs: ['en', 'de'] },
  { word: 'kimchi', origin: 'Korean 김치, from 침채 (chimchae = soaked vegetables)', langs: ['en', 'ko'] },
  { word: 'tofu', origin: 'Chinese 豆腐 (dòufu = bean curd), via Japanese 豆腐 (tōfu)', langs: ['en', 'zh', 'ja'] },
  { word: 'typhoon', origin: 'From Chinese 大風 (dàfēng=big wind) or Arabic طوفان (ṭūfān=flood)', langs: ['en', 'zh', 'ar'] },
];
