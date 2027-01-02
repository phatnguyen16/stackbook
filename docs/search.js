/* StackBook search: Vietnamese or English, with or without accents, typos forgiven. Pure functions, no page code.
   stackSearch.hits(list, query) gives a Map of skill -> score, best first. Its .info says how the query was read. */
(() => {
const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
const accented = (v) => String(v ?? '').normalize('NFC').toLowerCase().replace(/c\+\+/g, ' cpp ').replace(/c#/g, ' csharp ').replace(/(^|[\s(,])\.net(?![a-z])/g, '$1 dotnet ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const pad = (v) => ' ' + v + ' ';
const plain = (v) => pad(fold(accented(v)));

// Languages. "dịch tiếng Anh" is about translating: the language only breaks ties, it is not a topic of its own.
const TONGUES = 'anh trung nhat han viet phap duc nga thai hoa tay_ban_nha'.split(' ').map((l) => 'tieng ' + l.replace(/_/g, ' '));
const TONGUE = new RegExp('^(sang )?(' + TONGUES.join('|') + '|english|chinese|japanese|korean|vietnamese)$');
const study = (verbs) => verbs.flatMap((v) => TONGUES.map((l) => v + ' ' + l)).join('|');

// What people type -> words skills use. A key written with accents only matches those accents: "ảnh" is a photo, "anh" may be English.
// "study_plan" is two words that must stand together. "=" means only skills named that way count, not every text that mentions it.
const CONCEPTS = Object.entries({
  // data and office
  'sql|truy van|co so du lieu|database|query': 'sql query queries postgres bigquery database',
  'bieu do|do thi|truc quan|chart|charts': 'chart charts viz visualization dataviz plot infographic', 'bieu do gantt|gantt': 'gantt',
  'dashboard|bang dieu khien': 'dashboard dashboards', 'bao cao|report': 'report reporting reports', 'bao cao tuan|weekly report': 'weekly digest report',
  'slide|slides|thuyet trinh|presentation|deck|powerpoint|power point|pptx|trinh chieu': 'slide slides deck pptx powerpoint presentation ppt',
  'tai lieu|van ban|document': 'doc docs document documents docx documentation', 'word|docx|file word': 'docx word',
  'excel|bang tinh|spreadsheet|xlsx|file excel': 'xlsx spreadsheet excel sheets xls csv', 'pdf|file pdf': 'pdf',
  'phan tich du lieu|data analysis': 'analyze analysis analytics data explore', 'phan tich|analyze': 'analyze analysis analytics', 'du lieu|data': 'data dataset',
  'don du lieu|lam sach du lieu|clean data': 'clean cleaning data quality', 'kpi|chi so|metric|metrics': 'kpi kpis metrics metric',
  'thong ke|statistics': 'statistical statistics', 'du bao|forecast': 'forecast forecasting',
  'khao sat': 'survey surveys', 'bieu mau|form': 'form forms', 'tom tat|summary|summarize': 'summary summarize summarizes brief digest tldr',
  'google drive|gdrive': 'gws drive', 'google sheets|google sheet': 'gws sheets', 'google docs|google doc': 'gws docs', 'google calendar': 'gws calendar',
  // everyday office work
  'email|mail|gmail|thu dien tu': 'email gmail newsletter inbox', 'hop thu|don hop thu|inbox': 'inbox gmail email', 'newsletter|ban tin': 'newsletter digest',
  'dat lich hop|xep lich hop|book meeting|book a meeting': 'schedule_meeting calendar schedule scheduling', 'lich hen|lich hop|dat lich|calendar|xep lich': 'calendar schedule scheduling', 'cuoc hop|ghi chu hop|meeting|họp': 'meeting meetings meet minutes', 'bien ban|bien ban hop|minutes': 'minutes meeting meetings',
  'viec can lam|todo|nhac viec|quan ly viec': 'task tasks todo', 'ghi chu|note|notes': 'notes note keep notion obsidian', 'chia se|gui file': 'share sharing',
  'ke hoach|len ke hoach|plan': 'plan plans planning roadmap', 'lo trinh|roadmap': 'roadmap', 'nghi phep|leave': 'leave vacation',
  // business analysis and product
  'dac ta|yeu cau|prd|spec|tai lieu yeu cau': 'prd spec specs srs brd requirements requirement', 'user story|user stories': 'story stories user',
  'wireframe|mockup|ban mau|prototype|phac thao': 'wireframe wireframes mockup prototype ideate stitch', 'nguoi dung': 'user users ux', 'phong van nguoi dung|nghien cuu nguoi dung|user research': 'user research interview mom',
  'so do|luu do|diagram|flowchart': 'diagram diagrams flowchart mermaid bpmn uml', 'so do quy trinh|quy trinh nghiep vu': 'bpmn diagram flowchart diagrams process workflow mermaid', 'quy trinh|workflow': 'process workflow bpmn sop', 'quy trinh chuan|sop': 'sop process runbook',
  'y tuong|len y tuong|brainstorm|dong nao': 'brainstorm brainstorming ideation ideas idea ideate', 'quan ly du an|du an|project management': 'project kanban jira linear trello sprint pm', 'sprint|agile|scrum': 'sprint scrum agile',
  'cac ben lien quan|stakeholder': 'stakeholder stakeholders', 'uu tien|xep uu tien': 'prioritization priority triage', 'rui ro|risk': 'risk risks', 'swot': 'swot',
  'doi thu|canh tranh': 'competitor competitors competitive', 'nghien cuu thi truong|thi truong|market research': 'market research sizing sector', 'nghien cuu|research': 'research researcher', 'ra mat|launch': 'launch',
  'gop y|phan hoi|feedback': 'feedback critique review comments', 'danh gia khach hang|review khach': 'review reputation feedback',
  // sales, marketing, support
  'ban hang|sales': 'sales sale crm', 'khach hang|customer': 'customer customers client', 'khach tiem nang|tim khach|tim khach hang|lead|leads': 'lead leads prospecting outreach', 'chot don|chot deal|thuong vu|deal': 'deal close pipeline',
  'cham soc khach hang|ho tro khach hang|ho tro khach|cskh|customer support|khieu nai': 'support ticket customer escalation', 'chao hang|tiep can khach|cold email': 'outreach email prospecting',
  'dich vu|service': 'service services support', 'giao dich|transaction': 'transaction transactions trading payment', 'bao gia|quotation': 'quote proposal rfq', 'de xuat|proposal': 'proposal', 'marketing|tiep thi': 'marketing campaign', 'chien dich|campaign': 'campaign', 'chay quang cao|quang cao facebook|quang cao google|chay ads|facebook ads': '=paid_ads google_ads ad_creative ads ad', 'quang cao|ads': 'ads ad advertising', 'thuong hieu|brand': 'brand branding',
  'mang xa hoi|bai dang|dang bai|social': 'social post posts caption instagram linkedin', 'tiktok|video ngan|reels|shorts': 'tiktok shorts short reels reel', 'youtube': 'youtube', 'seo|len top google': 'seo',
  'blog|bai blog|viet bai|bai viet': 'blog article content writing copywriting', 'noi dung|content': 'content', 'landing page|trang dich': 'landing', 'website ban hang|web ban hang|trang ban hang|ban hang online|shop online|ecommerce|thuong mai dien tu': '=shopify ecommerce woocommerce storefront landing frontend',
  // money and law
  'ke toan|accounting': 'accounting journal ledger reconciliation books statements gl', 'tai chinh|finance': 'finance financial', 'thanh toan|cong thanh toan|payment|payments': 'stripe payment payments checkout billing plaid', 'doanh thu|revenue': 'revenue sales kpi', 'dong tien|cash flow': 'cash flow', 'ngan sach|budget': 'budget variance expense', 'chi tieu|quan ly chi tieu|chi tieu ca nhan|tiet kiem tien': '=expense budget', 'chi phi': 'expense budget cost',
  'hoa don|invoice|bill': 'invoice invoices bills bill receipt ap', 'doi no|nhac no|cong no|thu no|no qua han': 'invoice chase demand overdue', 'thue|khai thue|tax': 'tax', 'bang luong|tra luong|payroll': 'payroll', 'luong|salary': 'salary payroll comp', 'khoa so|cuoi thang': 'close month reconciliation',
  'dinh gia|valuation': 'valuation dcf comps', 'co phieu|chung khoan|dau tu|stock|stocks': 'equity stock earnings investing investment thesis',
  'hop dong|contract': 'contract contracts agreement', 'phap ly|luat|luật|legal': 'legal law contract compliance', 'kien tung|kien|kiện': 'litigation lawsuit matter demand', 'nda|bao mat thong tin': 'nda', 'ban quyen|nhan hieu|sang che|so huu tri tue': 'ip trademark patent copyright clearance takedown infringement',
  'rieng tu|quyen rieng tu|du lieu ca nhan|gdpr|privacy': 'privacy gdpr dpa dsar pia', 'tuan thu|compliance': 'compliance policy',
  // people and study
  'viet cv|cv|ho so xin viec|xin viec|resume|so yeu ly lich': 'cv resume cover job career ats', 'tim viec|tim viec lam|kiem viec|ung tuyen|job search': 'job_application job_search resume cover career jobs job', 'thu xin viec|cover letter': 'cover letter', 'phong van|interview': 'interview interviews', 'thuc tap|xin thuc tap|internship|intern': 'cover resume interview cv job career', 'tuyen dung|tuyen nguoi|nhan su|hiring': 'recruiting recruiter hiring hr job offer', 'nhan vien moi|onboarding': 'onboarding', 'danh gia nhan vien': 'performance review',
  [TONGUES.concat(TONGUES.map((l) => 'sang ' + l), 'english', 'chinese', 'japanese', 'korean', 'vietnamese').join('|')]: '=translate i18n auto_dubbing',
  [study(['hoc', 'luyen', 'luyen noi', 'day', 'on', 'tu hoc']) + '|hoc ngoai ngu|ngoai ngu|learn english|learn chinese|learn a language|language learning|ielts|toeic|hsk|toefl|luyen thi ielts|luyen thi toeic|luyen thi hsk|tieng anh giao tiep|giao tiep tieng anh']: '=ielts toeic hsk english chinese teach flashcard flashcards tutor translate',
  ['tu vung|hoc tu vung|vocabulary|the ghi nho|flashcard|flashcards|' + study(['tu vung', 'hoc tu vung'])]: '=flashcard flashcards vocabulary teach',
  'ngu phap|sua ngu phap|chinh ta|sua chinh ta|loi chinh ta|grammar|proofread': '=copy_editing proofread grammar_check writing_clearly humanizer deslop',
  'on thi|hoc tap|study|hoc bai|luyen thi|de thi|exam': '=exam study_plan flashcard flashcards quiz tutor teach book_to_skill', 'bai tap nhom|lam viec nhom|group project|group work': '=doc_coauthoring summarize_meeting feedback_mastery', 'bai tap|lam bai tap|bai tap ve nha|homework': '=homework teach classroom math study_plan tutor',
  'trac nghiem|cau hoi trac nghiem|quiz': '=quiz flashcard flashcards exam teach', 'giao an|bai giang|day hoc|giao vien|giang day|lesson plan': '=teach classroom outline_builder flashcards study_plan',
  'toan hoc|hoc toan|giai toan|lam toan|bai toan|math': '=math sympy manim', 'hoc lap trinh|hoc code|tu hoc code|learn to code|learn coding': '=teach office_hours ship_learn_next javascript_mastery python_patterns',
  'doc sach|tom tat sach|quyen sach|cuon sach|sách|ebook|book': '=book_to_skill notebooklm book',
  // everyday life
  'du lich|di du lich|dat ve|ve may bay|dat ve may bay|may bay|dat phong|khach san|chuyen di|book a flight|book flight|book a hotel|book hotel|travel|trip|flight|flights|hotel|hotels': '=travel govisit trip itinerary flight flights hotel hotels', 'mua sam|mua hang|mua do|san sale|do cu|shopping': '=recommerce doordash',
  'đặt đồ ăn|giao đồ ăn|mon an|food delivery': '=doordash', 'quan ly thoi gian|sap xep thoi gian|thoi gian bieu|time management': '=gws_calendar schedule_meeting task tasks',
  'luan van|do an tot nghiep|đồ án|khoa luan|bai luan|viet luan|essay|tieu luan': 'scientific_writing paper academic essay citation content_research_writer openalex_database claim_source_checker', 'trich dan|citation': 'citation citations zotero', 'bai bao|paper|papers': 'paper papers literature arxiv pubmed',
  // writing and language
  'giong van|van phong|viet lai|sua van': 'writing voice tone style rewrite humanizer', 'giong nguoi|bot giong ai|bo giong ai|humanize': 'humanizer unslop deslop', 'dich|dich thuat|translate|phien dich': 'translate translation localization i18n', 'viet truyen|truyen|ke chuyen|storytelling': 'story storytelling novel', 'kich ban|script': 'script storyboard scripter screenplay',
  // pictures, video, sound
  'ảnh|tao anh|hinh anh|tam hinh|image|buc anh': 'image images photo picture imagegen', 'chinh anh|sua anh|edit anh|photoshop': 'image photo edit editing', 'xoa nen|tach nen|xoa phong|remove background': 'background image edit', 'bieu tuong|icon': 'icon icons logo logos', 'logo': 'logo logos',
  'video|lam phim|dung phim|quay phim|edit video|dung video|lam video': 'video videos editing', 'phu de|subtitle|subtitles|captions': 'captions caption subtitle subtitles', 'long tieng|dubbing': 'dubbing dub voiceover speech', 'giong noi|audio|voice': 'audio voice voiceover speech tts', 'nhac|nhạc|am thanh|music': 'music audio sound', 'ghi am|go bang|bang ghi|transcribe|chuyen giong noi thanh chu': 'transcribe transcription speech',
  'hoat hinh|chuyen dong|animation|motion|hieu ung': 'animation motion animations gsap remotion', '3d|mo hinh 3d': '3d three threejs', 'poster|to roi|banner': 'poster banner canvas', 'mau sac|bang mau|color': 'color colors palette theme', 'phong chu|font': 'font fonts typography',
  'giao dien|frontend|ui': 'ui frontend interface', 'thiet ke|design': 'design designer ui ux', 'he thong thiet ke|design system': 'design system', 'trang web|website|web|lam web': 'web website landing frontend',
  // code and systems
  'lap trinh|code|coding': 'code coding', 'review code|duyet code|soat code|code review': 'review reviewer code', 'kiem thu|test|testing': 'test tests testing tdd qa', 'sua loi|go loi|bug|debug|fix bug|sua loi code|loi code|code loi': 'debug debugging debugger bug bugs diagnosing', 'don code|refactor|lam gon code|clean code': 'refactor refactoring simplify clean',
  'bao mat|security|an ninh|an toàn': 'security secure vulnerability threat', 'lo hong|vulnerability|hack': 'vulnerability security attack pentest', 'dang nhap|login|auth|xac thuc': 'auth login oauth authentication', 'trien khai|deploy|dua len mang|xuat ban web': 'deploy deployment hosting', 'toi uu|tang toc|hieu nang|performance|cham|chậm': 'performance optimize optimization optimizer speed',
  'ung dung|app|lam app': 'app apps mobile ios android', 'app dien thoai|ung dung di dong|mobile': 'mobile ios android swiftui', 'may ao|docker|container': 'docker container', 'dam may|cloud|may chu|server': 'cloud server gke aws', 'git|commit|github': 'git github commit gh', 'cao du lieu|lay du lieu web|scrape|crawl|crawler': 'scrape scraping crawl scraper firecrawl', 'trinh duyet|browser': 'browser browsers playwright chrome',
  'tu dong hoa|automation|tu dong': 'automation automate automations n8n zapier', 'tro ly ao|agent|agents|tac nhan': 'agent agents', 'tao skill|viet skill|lam skill': 'creator writing skill', 'tiet kiem token|giam token|it token|token': 'token tokens caveman compact cost', 'bo nho|ghi nho|memory': 'memory', 'widget': 'widget widgets artifact artifacts', 'tro choi|game|lam game': 'game games phaser unity', 'ban do|map|maps': 'map maps geospatial',
  // science and health
  'y te|benh|bệnh|kham benh|suc khoe|bac si|health': 'clinical health medical fhir icd10 trial', 'thuoc|thuốc|duoc pham|drug': 'drug drugs chembl pharmgkb clinical', 'gene|gen|adn|dna|di truyen': 'gene genes genomics variant ngs dna', 'protein': 'protein alphafold uniprot pdb', 'khoa học|science': 'scientific science',
  // whole tasks people type
  'don xin nghi viec|xin nghi viec|don xin nghi phep|email xin nghi phep|viet don': '=email_composer professional_communication docx', 'sap xep file|sap xep tep|don file': '=file_organizer',
  'mo ta cong viec|tin tuyen dung|dang tin tuyen dung|job description': '=job_post recruiting', 'tuyen nhan vien': '=recruiting hiring job_post', 'noi quy|quy dinh cong ty': '=policy handbook',
  'dinh gia san pham|gia ban|pricing': '=pricing_strategy pricing', 'caption': '=social_content captions caption draft_content', 'tra loi danh gia': '=review_reputation draft_response', 'phoi mau': '=theme_factory brand_style ui_ux palette color',
  'thuong hieu ca nhan|personal brand': '=linkedin_profile interactive_portfolio typefully personal', 'dat ten thuong hieu|ten mien|domain name': '=domain_name clearance', 'chuyen giong noi thanh van ban|chep loi': '=speech_to_text transcribe whisper',
  'lam phim hoat hinh|phim hoat hinh': '=cartoon svg_character manim cinematic', 'tai lieu nghien cuu|tim bai bao|literature review': '=literature_review research_lookup openalex citation perplexity', 'dao van|plagiarism': '=citation humanizer',
  'ke hoach kinh doanh|business plan': '=market_sizing market_research pricing_strategy product_strategist micro_saas business_pulse', 'phan tich du lieu ban hang|du lieu ban hang': '=excel_analysis business_pulse growth_pulse analyze',
  'ra quyet dinh|decision': '=trade_study tradeoff thinking_method think_tank', 'lam app dien thoai|app dien thoai': '=mobile_design mobile_apps react_native flutter swiftui app_builder', 'dua web len mang|dua web len': '=vercel_deploy netlify_deploy deploy',
  'day code len github|day code|push code': '=git_pushing commit_work yeet create_pr', 'hay quen|quen het': '=memory remember', 'o cung|don may|don mac': '=storage_cleaner', 'mua dien thoai cu|do cu gia re': '=recommerce',
  'cham cong|attendance': '=attendance payroll', 'anh san pham|chup anh san pham|product photo': '=product_photography', 'unit test': '=testing_patterns test_driven tdd', 'save tokens|save token': '=caveman token tokens', 'to do list|quan ly cong viec|sap xep cong viec': '=task_management gws_tasks task_list planning',
  'mind map|so do tu duy|miro': '=mermaid excalidraw canvas diagram', 'fb|facebook': '=social_content paid_ads ad_creative facebook', 'ig': '=social_content reels instagram', 'threads': '=typefully social_content threads',
  'power bi|powerbi|tableau|looker': '=build_dashboard dashboard kpi', 'stata|spss': '=statistical statsmodels', 'pm': '=product_manager project_manager create_prd sprint_planning', 'file doc': '=docx doc', 'khoa hoc online|khóa học|khoá học|hoc online': '=teach academy',
  'sinh vien': '=study_plan teach flashcards homework', 'lazada|shopee': '=ecommerce shopify product_photography', 'thiep|thiệp|thiep cuoi': '=canvas_design canva poster', 'quan ly kho': '=inventory restock', 'viet lai cau': '=humanizer avoid_ai copy_editing writing_clearly', 'so sanh 2 file excel|so sanh file excel': '=compare_sheet xlsx excel_analysis',
  // factories and shops
  'san xuat|nha may|xuong': 'production plant manufacturing breakdown', 'ton kho|nhap hang|kho hang|kho|inventory': 'inventory restock stock', 'nha cung cap|supplier|vendor': 'vendor supplier', 'quan ca phe|tiem nho|cua hang|kinh doanh nho|small business': 'smb business shop'
}).flatMap(([keys, to]) => keys.split('|').map((k) => ({ key: fold(k).split(' '), exact: fold(k) === k ? null : k.normalize('NFC').split(' '), strict: to[0] === '=', to: to.replace('=', '').split(' ').map((w) => w.replace(/_/g, ' ')) }))).sort((a, b) => b.key.length - a.key.length || b.key.join('').length - a.key.join('').length);

// Verbs say little alone: they only lift skills whose name carries the same action.
const ACTIONS = { __proto__: null, viet: 'write writer writing draft composer', soan: 'write draft composer writing', write: 'write writer writing draft', tao: 'create creator generate generator builder build', lam: 'create creator builder build', dung: 'build builder', ve: 'draw diagram design', create: 'create creator generate builder', build: 'build builder', soi: 'review check audit', kiem: 'check review audit validate', ra: 'review audit', xem: 'view read', doc: 'read reader extract', sua: 'edit fix editing', chinh: 'edit editing', chuyen: 'convert to' };
const SKIP = new Set(('on ban cho voi cua cac mot nhung nay kia day duoc khong hay hoac nhu tu den trong ngoai tren duoi sau truoc chao xin cam minh giup tai the and for with from that this are was you your how can help me please thanks want need use make file files skill skills plugin plugins sep boss tra loi gi nao de la co a an to of in my i is it do gui dung tim can muon chay cach sao nhanh dep tot nhat mien phi free best nhe nha oi hi hello a toi em anh chi ho them ve bang trong khi neu thi cung rat qua bi cai con chiec bo ra vao len xuong theo mau tu').split(' '));
const SKIP_EXACT = new Set('cho với của các một những này được không hay hoặc như từ đến trong ngoài trên dưới sau trước xin mình giúp tại để là có gửi dùng tìm cần muốn chạy cách sao nhanh đẹp tốt nhất phí nhé ơi tôi em anh chị hộ thêm về bằng khi nếu thì cũng rất quá bị ra vào lên xuống theo mẫu sếp gì nào cái làm thế ai mà và'.split(' '));

// Companies: "openai bảo mật" means security skills made by OpenAI.
const MAKERS = { __proto__: null, anthropic: /^anthropics$/, openai: /^openai$/, google: /^google|^googlechrome$|^googleworkspace$|^firebase$/, microsoft: /^(microsoft|azure)$/, vercel: /^vercel/, cloudflare: /^cloudflare$/, huggingface: /^huggingface$/, stripe: /^stripe$/, elevenlabs: /^elevenlabs$/, minimax: /^minimax/, amplitude: /^amplitude$/, heygen: /^heygen/ };

const SYLLABLE = /^(ngh|ng|nh|th|tr|ch|ph|kh|gh|gi|qu|[bcdghklmnpqrstvx])?[aeiouy]{1,3}(ng|nh|ch|[cmnpt])?$/;
const distance = (a, b, max) => { // edits between two words; two swapped letters count as one
  if (Math.abs(a.length - b.length) > max) return 9;
  let before = [], row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    before = row; row = next;
  }
  return row[b.length];
};

// One entry per skill, made once and again when its Vietnamese text arrives.
const cards = new WeakMap(), makerOf = (s) => String(s.repo || s.author || '').split('/')[0].toLowerCase();
const card = (s) => {
  let x = cards.get(s);
  if (!x || x.vi !== s.whatVi) {
    const about = [s.what, s.whatVi, s.description].join(' '), name = plain(s.name);
    x = { vi: s.whatVi, name, short: name.trim(), glued: name.replaceAll(' ', ''), size: name.trim().split(' ').length, title: plain(s.name + ' ' + (s.tags || '')), maker: makerOf(s), pack: plain([s.plugin, s.repo, s.author].join(' ')),
      body: plain([about, s.useVi, s.when, ...(s.keywords || [])].join(' ')), raw: pad(accented(about + ' ' + (s.useVi || ''))),
      fame: Math.log10(Math.max(1, s.stars || 1)) * .28 + Math.log10(Math.max(1, s.installs || 1)) * .1 + (s.pick ? .5 : 0) + (s.official ? .3 : 0) + (s.uses ? Math.min(2, Math.log10(1 + s.uses) * 1.5) : 0) };
    cards.set(s, x);
  }
  return x;
};
// Words a typo can be corrected to: those in the table above and in skill names.
const base = new Map();
for (const c of CONCEPTS) for (const w of [...c.key, ...c.to]) if (/^[a-z]{4,}$/.test(w) && !(c.key.includes(w) && SYLLABLE.test(w))) base.set(w, 40);
const words = new WeakMap();
let biggest = null; // typos are read against the longest list, so every box on the page corrects the same way
const vocabulary = (list) => {
  let v = words.get(list);
  if (!v || v.size !== list.length || v.vi !== list.at(-1)?.whatVi) {
    const names = new Map(), known = new Set(base.keys());
    for (const s of list) { const c = card(s); for (const w of c.title.trim().split(' ')) names.set(w, (names.get(w) || 0) + 1); for (const w of (c.body + c.pack).split(' ')) known.add(w); }
    for (const w of names.keys()) known.add(w);
    v = { names, known, glued: new Set(list.map((x) => card(x).glued)), size: list.length, vi: list.at(-1)?.whatVi, targets: [...new Map([...[...names].filter(([w]) => /^[a-z]{4,}$/.test(w)), ...base])] };
    words.set(list, v);
  }
  return v;
};
const correct = (w, v) => {
  if (!/^[a-z]{4,}$/.test(w) || SYLLABLE.test(w) || base.has(w) || v.names.has(w) || MAKERS[w]) return '';
  const starts = v.targets.some(([t]) => t.startsWith(w) && t.length > w.length), max = w.length < 6 || starts || v.known.has(w) ? 1 : 2;
  let best = '', score = 0;
  for (const [t, n] of v.targets) {
    if (t.startsWith(w) && t.length - w.length > 1) continue; // still being typed
    if (v.known.has(w) && !base.has(t)) continue; // a real word somewhere: only bend it to a common one
    const d = distance(w, t, max);
    if (d > max || (t[0] !== w[0] && t[1] !== w[0])) continue;
    const p = 10 / d + Math.min(4, Math.log2(1 + n)) - Math.abs(t.length - w.length) * .3;
    if (p > score) { best = t; score = p; }
  }
  return v.known.has(w) && starts && best !== w.slice(0, -1) ? '' : best;
};

const literal = new Set(); // queries the reader asked to search as typed
const parse = (query, list) => {
  if (!biggest || list.length > biggest.length) biggest = list;
  const v = vocabulary(biggest), raw = accented(query).split(' ').filter(Boolean), marked = raw.some((w) => fold(w) !== w), fixed = [], ideas = [], extra = [];
  // "shad cn" is shadcn, a name we have, and not a typo.
  const named = v.glued.has(plain(query).replaceAll(' ', ''));
  let maker = null;
  const typed = raw.map((w) => { const f = fold(w); if (f !== w || named || literal.has(query)) return w; const to = correct(f, v); if (to) fixed.push([w, to]); return to || w; });
  const flat = typed.map(fold), used = flat.map(() => false), open = typed.length > 1 ? flat.at(-1) : '';
  for (const c of CONCEPTS) for (let i = 0; i + c.key.length <= flat.length; i++) {
    if (c.key.some((w, k) => used[i + k] || flat[i + k] !== w)) continue;
    const here = typed.slice(i, i + c.key.length);
    // With accents typed, "thuế" must not count as "thuê"; without accents, a short ambiguous key is left out.
    if (c.exact ? (marked ? here.join(' ') !== c.exact.join(' ') : c.key.join('').length < 4) : 0) continue;
    if (!c.exact && c.key.length === 1 && marked && here[0] !== c.key[0] && !ACCENTED_OK.has(here[0])) continue;
    c.key.forEach((_, k) => { used[i + k] = true; });
    ideas.push({ kind: 'concept', word: c.key.join(' '), said: here.join(' '), marked: here.join(' ') !== c.key.join(' '), to: c.to, strict: c.strict, at: i });
  }
  const run = []; // Vietnamese syllables that belong together
  const flush = () => { if (run.length) { const at = run[0], said = run.map((i) => typed[i]); ideas.push({ kind: 'phrase', said: said.join(' '), pairs: said.length > 2 ? said.slice(1).map((w, i) => said[i] + ' ' + w) : [], marked: said.some((w) => fold(w) !== w), at }); run.length = 0; } };
  flat.forEach((w, i) => {
    if (used[i]) return flush();
    if (MAKERS[w]) { flush(); maker = w; return; }
    if (!i && /^(hoc|learn)$/.test(w) && flat[1] && (used[1] || !SYLLABLE.test(flat[1]))) return; // "học Excel": the topic is Excel
    const said = typed[i];
    if (ACTIONS[w] && (said !== w || !marked)) { extra.push(...ACTIONS[w].split(' ')); if (flat.length > 1) return flush(); }
    if (said !== w ? SKIP_EXACT.has(said) : SKIP.has(w)) return flush();
    if (said === w && (v.names.has(w) || !SYLLABLE.test(w) || !v.known.has(w))) { flush(); if (w.length > 1 || flat.length === 1) ideas.push({ kind: 'word', word: w, said, last: i === flat.length - 1, at: i }); return; }
    run.push(i);
  });
  flush();
  // A language next to anything else is a detail: it lifts skills that mention it and hides nothing.
  const tongue = ideas.length > 1 ? ideas.findIndex((i) => TONGUE.test(i.word)) : -1, soft = tongue < 0 ? null : ideas.splice(tongue, 1)[0];
  if (!ideas.length && !maker) flat.forEach((w, i) => ideas.push({ kind: 'word', word: w, said: typed[i], last: i === flat.length - 1, at: i }));
  return { q: flat.join(' '), ideas: ideas.sort((a, b) => a.at - b.at), extra, soft, maker, fixed, text: typed.join(' '), open };
};
const ACCENTED_OK = new Set('lương thuế đơn kho hợp họp dịch nhạc ảnh'.split(' '));

const has = (text, w) => text.includes(' ' + w + ' ');
const points = (x, idea) => {
  const name = x.title;
  if (idea.kind === 'phrase') {
    const text = idea.marked ? x.raw : x.body, one = !idea.said.includes(' ');
    if (has(idea.marked ? pad(accented(x.short)) : name, idea.said)) return 9;
    if (has(text, idea.said)) return one ? 2.5 : 6;
    return idea.pairs.some((p) => has(text, p)) ? 3 : 0;
  }
  if (!idea.strict && has(name, idea.word)) return 10 + (has(x.name, idea.word) ? 3 / x.size : 0); // tags count a little less than the name
  if (idea.kind === 'word') return name.includes(' ' + idea.word) && (idea.last || idea.word.length > 3) ? 8 + 2 / x.size : has(x.body, idea.word) ? 4 : idea.last && idea.word.length > 2 && x.body.includes(' ' + idea.word) ? 2.5 : has(x.pack, idea.word) ? 3 : 0;
  const named = idea.to.findIndex((w) => has(name, w)), count = idea.to.filter((w) => has(name, w)).length;
  // "dịch" is translating, not "dịch vụ", "giao dịch", "chiến dịch" or "biên dịch" (compile)
  const told = (idea.word === 'dich' ? /(?<! giao| chiến| biên| dung| hút) dịch (?!vụ|chuyển|bệnh|lỏng|tự động)/.test(x.raw) : has(idea.marked ? x.raw : x.body, idea.said)) ? 4.5 : 0; // the reader's own words in the description
  if (named >= 0) return 9 - Math.min(3.5, named * .6) + Math.min(2, count - 1) * 1.2 + 1.5 / x.size + told * .35;
  if (idea.strict) return told ? 3 : 0;
  return told || (idea.to.slice(0, 4).some((w) => has(x.body, w)) ? 2.2 : 0);
};

const memo = new WeakMap();
const hits = (list, query, lift = null) => {
  const old = memo.get(list), stamp = list.length + '|' + (list.at(-1)?.whatVi || '') + '|' + literal.size;
  if (old && old.query === query && old.stamp === stamp) return old.hits;
  const p = parse(query, list), makerRe = MAKERS[p.maker], n = list.length, rows = [], seen = p.ideas.map(() => 0), glued = p.q.replaceAll(' ', '');
  for (const s of list) {
    const x = card(s), own = makerRe && (makerRe.test(x.maker) || has(x.name, p.maker));
    if (makerRe && !own) continue;
    const got = p.ideas.map((idea, i) => { const v = points(x, idea); if (v) seen[i]++; return v; });
    // "t3 code" is t3code: the same name, however it is spaced.
    const same = glued.length > 2 && x.glued === glued;
    if (same || got.some(Boolean) || (own && !p.ideas.length)) rows.push({ s, x, got, same });
  }
  // A word few skills use says more than one that half of them use.
  const weight = seen.map((c) => c ? Math.min(1.35, Math.max(.55, Math.log(1 + n / c) / Math.log(1 + n / 60))) : 1), top = rows.length && Math.max(0, ...rows.map((r) => r.got.filter(Boolean).length));
  const full = rows.filter((r) => r.got.every(Boolean)).length, need = full >= 6 ? (p.ideas.length > 3 ? p.ideas.length - 1 : p.ideas.length) : Math.max(1, Math.min(top, Math.ceil(p.ideas.length / 2), p.ideas.length > 3 ? 1 : 2));
  const cut = p.ideas.length > 1 && full < 6 ? .3 : .42;
  let kept = [], best = 0;
  for (const r of rows) {
    const found = r.got.filter(Boolean).length;
    if (p.ideas.length && found < need && !r.same) continue;
    let v = r.got.reduce((a, b, i) => a + b * weight[i], 0) * (p.ideas.length ? .6 + .4 * found / p.ideas.length : 1);
    const act = p.extra.filter((w) => has(r.x.title, w)).length;
    v += v ? Math.min(2, act) * 1.6 : act * 3;
    if (p.soft && v && has(r.x.raw, p.soft.said.replace(/^sang /, ''))) v += 2;
    if (!p.ideas.length) v += 5;
    best = Math.max(best, v);
    kept.push([r.s, v, r.x, r.same]);
  }
  const strong = kept.filter((r) => r[1] >= best * cut), floor = strong.length >= 12 || p.ideas.length > 1 ? best * cut : Math.min(best * cut, Math.max(2.4, best * .25));
  kept = kept.filter((r) => r[1] >= floor || r[3]).map(([s, v, x, same]) => {
    if (same || x.short === p.q) v += 20; else if (p.q.includes(' ') && has(x.name, p.q)) v += 6;
    return [s, v * (lift?.has(s.id) ? 1.6 : 1) + x.fame];
  });
  const out = new Map(kept.sort((a, b) => b[1] - a[1]));
  out.info = p;
  memo.set(list, { query, stamp, hits: out });
  return out;
};
// How well one name and description fit, for things that are not in a list (plugins).
const score = (item, info) => { const x = card(item), got = info.ideas.map((i) => points(x, i)), act = info.maker && has(x.pack + x.name, info.maker) ? 8 : 0; return got.length && !got.every(Boolean) ? 0 : got.reduce((a, b) => a + b, act) + (x.short === info.q ? 20 : 0); };

// The parts of a text that made it match, wrapped in <mark>. Returns safe HTML.
const safe = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mark = (text, info) => {
  text = String(text ?? '').normalize('NFC');
  if (!info) return safe(text);
  const low = [...text.toLowerCase()], bare = low.map((c) => fold(c) || c), on = low.map(() => false), letter = (c) => c !== undefined && /[\p{L}\p{N}]/u.test(c);
  if (low.length !== text.length || bare.some((c) => c.length !== 1)) return safe(text);
  const paint = (hay, w, open) => { for (let i = hay.indexOf(w); w && i >= 0; i = hay.indexOf(w, i + 1)) if (!letter(low[i - 1]) && (open || !letter(low[i + w.length]))) on.fill(true, i, i + w.length); };
  const a = low.join(''), b = bare.join('');
  for (const i of info.ideas) { if (i.marked) paint(a, i.said); else paint(b, i.word || i.said, i.last && i.word?.length > 1); for (const w of i.pairs || []) paint(i.marked ? a : b, w); for (const w of i.to || []) if (w.length > 2) paint(b, w); }
  if (info.maker) paint(b, info.maker, true);
  let out = '', open = false;
  [...text].forEach((c, i) => { if (on[i] !== open) { out += on[i] ? '<mark>' : '</mark>'; open = on[i]; } out += safe(c); });
  return out + (open ? '</mark>' : '');
};
const api = { hits, score, mark, fold, literal, says: (query, w) => (plain(query) + pad(accented(query))).includes(' ' + w + ' ') };
if (typeof window !== 'undefined') window.stackSearch = api; else globalThis.stackSearch = api;
})();
