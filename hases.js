/* ============================================================
   «حاسس بإيه؟» — المرحلة الأولى (محلي، بلا سيرفر)
   يساعد في اختيار التخصص فقط: لا تشخيص، لا علاج، لا أدوية.
   علامات الخطر حتمية ومستقلة. لا تخزين للمحادثة؛ الاسم والجلسة
   في الذاكرة فقط ويتمسحان بإغلاق الصفحة. الاستثناء الوحيد:
   معرف جهاز محلي لحظر الهزار الصريح المتكرر عن هذا القسم فقط.
   ============================================================ */
(function(){
'use strict';
var CONFIG = {
  serverUrl: null,          /* لاحقًا: عنوان سيرفر النموذج؛ الآن محاكاة محلية */
  maxConcurrent: 5,         /* حد الجلسات المتزامنة (محاكاة طابور) */
  queueSimulate: true
};

/* ---------- قاموس أسماء مصرية شائعة لاستنتاج الجنس ---------- */
var MALE = 'محمد أحمد محمود مصطفى إبراهيم علي حسن حسين خالد عمرو عمر يوسف كريم طارق سامح وليد أشرف أيمن هاني شريف ماجد عادل سعيد رمضان جمال صلاح ناصر فادي رامي باسم تامر حسام علاء بهاء وائل إسلام عبد الرحمن عبد الله السيد فتحي رضوان شعبان جمعة خميس سيد زكريا يحيى إسماعيل موسى عيسى حمزة زياد آدم ياسين سيف مالك بلال أنس معاذ عثمان بلال'.split(' ');
var FEMALE = 'فاطمة مريم عائشة خديجة زينب هبة منى سارة نورهان دينا رنا هالة إيمان أسماء دعاء شيماء آية ندى ياسمين مروة سمر رشا غادة لمى فرح ملك حبيبة جنة رقية سلمى هدى أمل وفاء صفاء هناء سناء علاء الدين'.split(' ');
var AMBIG = ['نور','إيمان','رضا','عصام','أمل','صباح','إسلام','جهاد','وسام','رشاد'];
function inferGender(name){
  if(!name) return null;
  var first = String(name).trim().split(/\s+/)[0].replace(/[ً-ٟ]/g,'');
  if(AMBIG.indexOf(first) >= 0) return null;
  if(MALE.indexOf(first) >= 0) return 'm';
  if(FEMALE.indexOf(first) >= 0) return 'f';
  if(/ة$/.test(first)) return 'f';
  return null;
}

/* ---------- مفردات عامية -> فرع شكوى ---------- */
var KEYWORDS = [
  ['urinary', ['صنانة','محصور','مية','بول','تبول','حرقان','مثانة','بروستاتا','بنقط','زنقة']],
  ['chest',   ['صدري','صدر','طابق','كتمة صدر']],
  ['breath',  ['نفسي','ضيق نفس','نهجان','مش قادر اخد نفسي','كحة','كحه']],
  ['headache',['صداع','مصدع','دماغي','راسي','قورة','زغللة','دوخة']],
  ['abdomen', ['بطني','مغص','إسهال','اسهال','قيء','ترجيع','حموضة']],
  ['fever',   ['سخونية','حمى','رعشة','بيتنفض','متلج','قورتي سخنة','حرارة']],
  ['back',    ['ضهري','ظهر','وسطي','عرق النسا']],
  ['eye',     ['عيني','عينيا','نظر','زغللة']],
  ['skin',    ['جلد','طفح','هرش','حساسية','حبوب']],
  ['psych',   ['مكتئب','قلقان','نفسيتي','مش عارف انام','توتر','خايف']],
  ['weak',    ['تنميل','ضعف','مش قادر احرك','تقل في دراعي','تقل في رجلي']],
  ['bleed',   ['نزيف','دم']],
  ['general', ['تعبان','همدان','جسمي كله']]
];
function branchFromText(t){
  t = ' ' + String(t||'').toLowerCase() + ' ';
  for(var i=0;i<KEYWORDS.length;i++)
    for(var j=0;j<KEYWORDS[i][1].length;j++)
      if(t.indexOf(KEYWORDS[i][1][j]) >= 0) return KEYWORDS[i][0];
  return null;
}

/* ---------- فرز الهزار: صريح ومتكرر فقط ---------- */
var JOKE = ['هههه','هزار','بهزر','بجرب','تجربة بس','اضحك','نكتة','لعب','تسالي','فاضي','زهقان','طيزي','كس ام','يلعن','ابن وسخة','يا عم انت'];
function jokeScore(t){
  t = String(t||'').trim().toLowerCase();
  var s = 0;
  JOKE.forEach(function(w){ if(t.indexOf(w) >= 0) s++; });
  if(/^(.)\1{5,}$/.test(t.replace(/\s/g,''))) s++;            /* حرف مكرر عبثي */
  if(/^[asdfghjklqwertyuiopzxcvbnm]{8,}$/.test(t.replace(/\s/g,''))) s++; /* خبط كيبورد */
  return s;
}

/* ---------- شجرة الأسئلة ----------
   كل خيار: t نص، red علامة خطر فورية، spec تخصص مرشح، w وزن، urg درجة استعجال
   الاستعجال: 3 فورًا، 2 النهاردة، 1 أقرب وقت */
function Q(q, opts){ return {q:q, opts:opts}; }
function O(t, x){ x = x||{}; x.t = t; return x; }
var TREES = {
headache:{label:'صداع', spec:'مخ وأعصاب', qs:[
  Q('الصداع جه فجأة زي ضربة، وأقوى صداع في حياتك؟',[O('أيوه فجأة وقوي جدًا',{red:'صداع مفاجئ شديد جدًا'}),O('لا، جه بالتدريج')]),
  Q('مع الصداع فيه ضعف أو تنميل في دراع أو رجل، أو كلامك متلخبط، أو نظرك اتغير فجأة؟',[O('أيوه',{red:'ضعف أو اضطراب كلام أو نظر مفاجئ'}),O('لا')]),
  Q('قورتك سخنة وفيه تيبس في رقبتك أو طفح جلدي؟',[O('أيوه',{spec:'باطنة',w:3,urg:3}),O('لا')]),
  Q('الصداع معاه زغللة أو وجع في عينك؟',[O('أيوه',{spec:'عيون',w:3,urg:2}),O('لا')]),
  Q('مناخيرك مسدودة ووشك تقيل، زي الجيوب الأنفية؟',[O('أيوه',{spec:'أنف وأذن وحنجرة',w:3,urg:1}),O('لا')]),
  Q('الصداع بيزيد مع المجهود أو بيصحيك من النوم؟',[O('أيوه',{spec:'مخ وأعصاب',w:3,urg:2}),O('لا')])
]},
chest:{label:'ألم صدر', spec:'قلب', qs:[
  Q('وجع الصدر ضاغط أو طابق عليك، زي تقل أو حجر؟',[O('أيوه ضاغط',{red:'ألم صدر ضاغط'}),O('لا، وجع خفيف أو نغزة')]),
  Q('معاه عرق بارد أو وجع رايح لدراعك أو فكك أو ضهرك؟',[O('أيوه',{red:'ألم صدر مع عرق أو انتشار للذراع/الفك'}),O('لا')]),
  Q('نفسك ضيق مع وجع الصدر؟',[O('أيوه وضيق شديد',{red:'ألم صدر مع ضيق نفس شديد'}),O('ضيق خفيف',{spec:'قلب',w:3,urg:3}),O('لا')]),
  Q('الوجع بيزيد لما تاخد نفس عميق أو تكح؟',[O('أيوه',{spec:'صدر',w:3,urg:2}),O('لا')]),
  Q('معاه حموضة أو حرقان بعد الأكل؟',[O('أيوه',{spec:'باطنة',w:3,urg:1}),O('لا')]),
  Q('الوجع بييجي مع المجهود وبيروح مع الراحة؟',[O('أيوه',{spec:'قلب',w:4,urg:3}),O('لا')])
]},
breath:{label:'ضيق نفس', spec:'صدر', qs:[
  Q('ضيق النفس شديد لدرجة مش قادر تكمل جملة؟',[O('أيوه شديد',{red:'ضيق نفس شديد'}),O('لا، بقدر أتكلم')]),
  Q('شفايفك أو وشك ورم فجأة، أو فيه صفير وحساسية؟',[O('أيوه',{red:'تورم مفاجئ مع ضيق نفس'}),O('لا')]),
  Q('فيه صفير في صدرك أو ربو معروف عندك؟',[O('أيوه',{spec:'صدر',w:4,urg:2}),O('لا')]),
  Q('معاه سخونية وكحة وبلغم؟',[O('أيوه',{spec:'صدر',w:3,urg:2}),O('لا')]),
  Q('رجليك ورمت، أو بتتعب من أقل مجهود، أو بتنام على مخدات كتير؟',[O('أيوه',{spec:'قلب',w:4,urg:2}),O('لا')]),
  Q('مناخيرك مسدودة على طول وبتتنفس من بُقك؟',[O('أيوه',{spec:'أنف وأذن وحنجرة',w:3,urg:1}),O('لا')])
]},
abdomen:{label:'ألم بطن', spec:'باطنة', qs:[
  Q('وجع البطن شديد جدًا وبطنك ناشفة زي الخشب، أو مش قادر تتحرك؟',[O('أيوه',{red:'ألم بطن شديد مع تيبس'}),O('لا')]),
  Q('رجعت دم، أو البراز أسود أو فيه دم كتير؟',[O('أيوه',{red:'قيء أو براز دموي'}),O('لا')]),
  Q('الوجع فين أكتر؟',[O('يمين تحت',{spec:'جراحة عامة',w:4,urg:3}),O('يمين فوق',{spec:'باطنة',w:3,urg:2}),O('في النص أو حوالين السرة',{spec:'باطنة',w:3,urg:1}),O('تحت على الشمال',{spec:'باطنة',w:2,urg:1})]),
  Q('معاه إسهال أو ترجيع وسخونية؟',[O('أيوه',{spec:'باطنة',w:3,urg:2}),O('لا')]),
  Q('معاه حرقان وانت بتفك مية؟',[O('أيوه',{spec:'مسالك بولية',w:4,urg:2}),O('لا')]),
  Q('الوجع بييجي بعد الأكل وبيخف بمضاد حموضة؟',[O('أيوه',{spec:'باطنة',w:3,urg:1}),O('لا')])
]},
fever:{label:'سخونية ورعشة', spec:'باطنة', qs:[
  Q('فيه تيبس في الرقبة أو طفح جلدي أو لخبطة في الوعي؟',[O('أيوه',{red:'سخونية مع تيبس رقبة أو اضطراب وعي'}),O('لا')]),
  Q('جسمك بيتنفض وانت متلج، ومعاه حرقان أو زنقة وانت بتفك مية؟',[O('أيوه',{spec:'مسالك بولية',w:5,urg:2}),O('لا')]),
  Q('معاها كحة وضيق نفس أو وجع صدر؟',[O('أيوه',{spec:'صدر',w:4,urg:2}),O('لا')]),
  Q('معاها وجع بطن أو إسهال أو ترجيع؟',[O('أيوه',{spec:'باطنة',w:3,urg:2}),O('لا')]),
  Q('السخونية بقالها أكتر من 3 أيام أو بترجع؟',[O('أيوه',{spec:'باطنة',w:3,urg:2}),O('لا، من النهاردة',{spec:'باطنة',w:2,urg:1})])
]},
weak:{label:'ضعف أو تنميل', spec:'مخ وأعصاب', qs:[
  Q('الضعف أو التنميل جه فجأة في ناحية واحدة من جسمك؟',[O('أيوه فجأة',{red:'ضعف مفاجئ في جانب واحد'}),O('لا، بالتدريج')]),
  Q('وشك مال على ناحية، أو كلامك اتلخبط فجأة؟',[O('أيوه',{red:'ميل وجه أو اضطراب كلام مفاجئ'}),O('لا')]),
  Q('التنميل في إيديك ورجليك زي الشراب والجوانتي، وعندك سكر؟',[O('أيوه',{spec:'باطنة',w:3,urg:1}),O('لا')]),
  Q('معاه وجع ضهر نازل على رجل واحدة؟',[O('أيوه',{spec:'عظام',w:3,urg:1}),O('لا')]),
  Q('الضعف بيزيد مع الوقت ومأثر على مشيك أو مسكة إيدك؟',[O('أيوه',{spec:'مخ وأعصاب',w:4,urg:2}),O('لا')])
]},
bleed:{label:'نزيف', spec:'باطنة', qs:[
  Q('النزيف شديد ومش بيقف، أو حاسس بدوخة وهبوط؟',[O('أيوه',{red:'نزيف شديد لا يتوقف'}),O('لا، خفيف وبيقف')]),
  Q('الدم منين؟',[O('من مناخيري',{spec:'أنف وأذن وحنجرة',w:4,urg:1}),O('مع المية',{spec:'مسالك بولية',w:4,urg:2}),O('مع البراز',{spec:'باطنة',w:4,urg:2}),O('مع الكحة',{spec:'صدر',w:4,urg:3}),O('من اللثة أو جرح',{spec:'أسنان',w:3,urg:1})]),
  Q('بتاخد أدوية سيولة أو عندك مشاكل كبد؟',[O('أيوه',{spec:'باطنة',w:3,urg:2}),O('لا')])
]},
back:{label:'ألم ظهر', spec:'عظام', qs:[
  Q('مع وجع الضهر فيه فقدان تحكم في المية أو البراز، أو تنميل حوالين منطقة الحفاض؟',[O('أيوه',{red:'ألم ظهر مع فقدان تحكم أو تنميل سرجي'}),O('لا')]),
  Q('الوجع بعد خبطة أو وقعة قوية؟',[O('أيوه',{spec:'عظام',w:4,urg:3}),O('لا')]),
  Q('معاه سخونية أو حرقان وانت بتفك مية؟',[O('أيوه',{spec:'مسالك بولية',w:4,urg:2}),O('لا')]),
  Q('الوجع نازل على رجل واحدة مع تنميل أو ضعف؟',[O('أيوه',{spec:'عظام',w:3,urg:2}),O('لا')]),
  Q('الوجع بيزيد بالليل ومش بيخف بالراحة، أو خسيت من غير سبب؟',[O('أيوه',{spec:'عظام',w:3,urg:2}),O('لا',{spec:'عظام',w:2,urg:1})])
]},
urinary:{label:'مسالك بولية', spec:'مسالك بولية', qs:[
  Q('محصور على الآخر ومش قادر تفك مية خالص؟',[O('أيوه مش قادر خالص',{red:'احتباس بولي كامل'}),O('لا، بنزل بشويش')]),
  Q('الصنانة بتنزل بشويش وضعيفة، وبتاخد وقت على ما تبدأ؟',[O('أيوه ضعيفة وبشويش',{spec:'مسالك بولية',w:4,urg:1}),O('لا، قوية عادي')]),
  Q('بتقوم بالليل كتير تفك مية، وبتحس إنك ما فضيتش على الآخر؟',[O('أيوه كتير',{spec:'مسالك بولية',w:3,urg:1}),O('لا')]),
  Q('فيه حرقان وانت بتفك مية، أو المية لونها معكر أو فيها دم؟',[O('أيوه وفيه دم',{spec:'مسالك بولية',w:4,urg:2}),O('حرقان بس',{spec:'مسالك بولية',w:3,urg:2}),O('لا')]),
  Q('معاها سخونية ورعشة وجسمك بيتنفض؟',[O('أيوه',{spec:'مسالك بولية',w:5,urg:2}),O('لا')]),
  Q('فيه وجع في جنبك أو ضهرك من ناحية الكلى؟',[O('أيوه وجع شديد بييجي ويروح',{spec:'مسالك بولية',w:4,urg:2}),O('وجع خفيف',{spec:'مسالك بولية',w:2,urg:1}),O('لا')])
]},
eye:{label:'عين', spec:'عيون', qs:[
  Q('نظر عين راح فجأة أو قل جدًا في دقايق؟',[O('أيوه فجأة',{red:'فقدان نظر مفاجئ'}),O('لا، بالتدريج')]),
  Q('عينك حمرا ووجعاها جامد، ومعاها زغللة أو غثيان؟',[O('أيوه',{spec:'عيون',w:5,urg:3}),O('لا')]),
  Q('فيه إفرازات ولزق في عينك الصبح؟',[O('أيوه',{spec:'عيون',w:3,urg:1}),O('لا')]),
  Q('النظر بيضعف بالتدريج أو بتشوف هالات حوالين النور؟',[O('أيوه',{spec:'عيون',w:3,urg:1}),O('لا')])
]},
skin:{label:'جلد', spec:'جلدية', qs:[
  Q('وشك أو شفايفك ورمت فجأة، أو نفسك ضاق مع الطفح؟',[O('أيوه',{red:'تورم مفاجئ أو ضيق نفس مع طفح'}),O('لا')]),
  Q('الاحمرار بينتشر بسرعة ومعاه سخونية ووجع؟',[O('أيوه',{spec:'جلدية',w:4,urg:2}),O('لا')]),
  Q('فيه هرش وطفح بييجي ويروح، أو حبوب؟',[O('أيوه',{spec:'جلدية',w:3,urg:1}),O('لا')]),
  Q('فيه جرح مش بيلم أو خراج؟',[O('أيوه',{spec:'جراحة عامة',w:3,urg:2}),O('لا')])
]},
psych:{label:'نفسية', spec:'نفسية', qs:[
  /* PHQ-2 / GAD-2 كوحدة قصيرة: آخر أسبوعين */
  Q('في آخر أسبوعين، حسيت إنك مكتئب أو يائس؟',[O('أبدًا',{w:0}),O('أيام قليلة',{w:1}),O('أكتر من نص الأيام',{w:2}),O('تقريبًا كل يوم',{w:3})]),
  Q('في آخر أسبوعين، فقدت الاهتمام أو المتعة بالحاجات اللي كنت بتحبها؟',[O('أبدًا',{w:0}),O('أيام قليلة',{w:1}),O('أكتر من نص الأيام',{w:2}),O('تقريبًا كل يوم',{w:3})]),
  Q('في آخر أسبوعين، حسيت بقلق وتوتر ومش قادر تهدى؟',[O('أبدًا',{w:0}),O('أيام قليلة',{w:1}),O('أكتر من نص الأيام',{w:2}),O('تقريبًا كل يوم',{w:3})]),
  Q('في آخر أسبوعين، القلق منعك من النوم أو التركيز؟',[O('أبدًا',{w:0}),O('أيام قليلة',{w:1}),O('أكتر من نص الأيام',{w:2}),O('تقريبًا كل يوم',{w:3})]),
  Q('جات لك أفكار تأذي نفسك؟',[O('أيوه',{red:'أفكار إيذاء النفس'}),O('لا')])
]},
women:{label:'نساء', spec:'نساء وتوليد', qs:[
  Q('فيه نزيف شديد أو وجع بطن شديد جدًا؟',[O('أيوه',{red:'نزيف أو ألم شديد عند سيدة'}),O('لا')]),
  Q('حامل؟',[O('أيوه حامل',{spec:'نساء وتوليد',w:4,urg:1}),O('لا'),O('مش متأكدة',{spec:'نساء وتوليد',w:3,urg:1})]),
  Q('فيه إفرازات غير طبيعية أو حكة أو وجع تحت؟',[O('أيوه',{spec:'نساء وتوليد',w:3,urg:1}),O('لا')]),
  Q('الدورة ملخبطة أو وجعها شديد وموقف حياتك؟',[O('أيوه',{spec:'نساء وتوليد',w:3,urg:1}),O('لا')]),
  Q('حسيتي بكتلة في صدرك أو تغير في شكله؟',[O('أيوه',{spec:'جراحة عامة',w:4,urg:2}),O('لا')])
]},
child:{label:'طفل', spec:'أطفال', qs:[
  Q('الطفل خامل ومش بيصحى كويس، أو مش بيرضع/ياكل؟',[O('أيوه',{red:'طفل خامل أو لا يرضع'}),O('لا، صاحي وبياكل')]),
  Q('نفسه سريع أو بيشد في صدره وهو بيتنفس، أو شفايفه زرقا؟',[O('أيوه',{red:'ضيق نفس عند طفل'}),O('لا')]),
  Q('عمره أقل من 3 شهور وعنده سخونية؟',[O('أيوه',{spec:'أطفال',w:5,urg:3}),O('لا')]),
  Q('فيه إسهال وترجيع، وبقه ناشف أو مش بيعمل مية؟',[O('أيوه',{spec:'أطفال',w:5,urg:3}),O('إسهال خفيف',{spec:'أطفال',w:3,urg:2}),O('لا')]),
  Q('مع السخونية طفح جلدي أو تشنجات؟',[O('أيوه',{red:'سخونية مع طفح أو تشنجات عند طفل'}),O('لا')]),
  Q('بيكح وبيعطس ومناخيره سايلة؟',[O('أيوه',{spec:'أطفال',w:3,urg:1}),O('لا')])
]},
general:{label:'تعب عام', spec:'باطنة', qs:[
  Q('خسيت من غير ما تقصد، أو السخونية بترجع؟',[O('أيوه',{spec:'باطنة',w:4,urg:2}),O('لا')]),
  Q('بتعطش كتير وبتفك مية كتير وبتقوم بالليل؟',[O('أيوه',{spec:'باطنة',w:3,urg:1}),O('لا')]),
  Q('التعب معاه نهجان أو خفقان؟',[O('أيوه',{spec:'قلب',w:3,urg:2}),O('لا')]),
  Q('نومك ومزاجك ملخبطين بقالهم فترة؟',[O('أيوه',{spec:'نفسية',w:2,urg:1}),O('لا',{spec:'باطنة',w:2,urg:1})])
]}
};
var COMPLAINTS = [
  ['headache','راسي / صداع'],['chest','صدري'],['breath','نفسي / كحة'],['abdomen','بطني'],
  ['fever','سخونية ورعشة'],['weak','ضعف أو تنميل'],['bleed','نزيف'],['back','ضهري'],
  ['urinary','المية / مسالك'],['eye','عينيا'],['skin','جلدي'],['psych','نفسيتي'],
  ['women','نساء'],['general','جسمي كله تعبان']
];

/* حسم النتيجة من إجابات فرع: تخصص + استعجال */
function decide(branch, answers){
  var tree = TREES[branch]; if(!tree) return null;
  var scores = {}, urg = 1, psychScore = 0;
  answers.forEach(function(a){
    if(a.red) return;
    if(branch === 'psych' && typeof a.w === 'number') psychScore += a.w;
    if(a.spec){ scores[a.spec] = (scores[a.spec]||0) + (a.w||1); }
    if(a.urg && a.urg > urg) urg = a.urg;
  });
  var spec = tree.spec, best = -1;
  Object.keys(scores).forEach(function(k){ if(scores[k] > best){ best = scores[k]; spec = k; } });
  if(branch === 'psych'){ spec = 'نفسية'; urg = psychScore >= 6 ? 2 : 1; }
  return {spec: spec, urg: urg, psychScore: psychScore};
}
var URG_TXT = {3:'فورًا', 2:'النهاردة', 1:'في أقرب وقت'};

/* تصدير للاختبار في Node */
if(typeof module !== 'undefined' && module.exports){
  module.exports = {inferGender:inferGender, branchFromText:branchFromText, jokeScore:jokeScore, decide:decide, TREES:TREES};
  return;
}

/* ---------- الواجهة ---------- */
var root = document.getElementById('hases');
if(!root) return;
var body = root.querySelector('.hases-body');
var S = null; /* حالة الجلسة: ذاكرة فقط */
var deferredInstall = null;

function deviceId(){
  var id = localStorage.getItem('doctooor_device');
  if(!id){ id = 'd' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('doctooor_device', id); }
  return id;
}
function banned(){ return localStorage.getItem('hases_banned_' + deviceId()) === '1'; }
function ban(){ localStorage.setItem('hases_banned_' + deviceId(), '1'); }

function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function speak(txt){
  if(!S || !S.voiceOut || !('speechSynthesis' in window)) return;
  try{
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(txt);
    u.lang = 'ar-EG';
    var vs = speechSynthesis.getVoices().filter(function(v){ return /^ar/i.test(v.lang); });
    if(vs.length) u.voice = vs[0];
    speechSynthesis.speak(u);
  }catch(e){}
}
function render(html){ body.innerHTML = html; }
function optsHtml(opts, extra){
  var h = '<div class="opts">';
  opts.forEach(function(o,i){ h += '<button type="button" class="opt" data-i="'+i+'">'+esc(o.t)+'</button>'; });
  h += '<button type="button" class="opt" data-i="-1">مش عارف</button></div>';
  if(extra) h += extra;
  return h;
}
function inputRow(placeholder){
  return '<div class="row"><button type="button" class="mic" id="hMic">🎙 اتكلم</button>' +
    '<input type="text" id="hText" placeholder="'+esc(placeholder||'أو اكتب هنا…')+'" autocomplete="off">' +
    '<button type="button" class="ghost" id="hSend">ابعت</button></div>' +
    '<div class="row"><button type="button" class="ghost" id="hBack">رجوع</button>' +
    '<button type="button" class="ghost" id="hVoiceToggle">'+(S&&S.voiceOut?'🔊 الصوت شغال':'🔇 الصوت مقفول')+'</button></div>';
}
function wireInput(onText){
  var mic = document.getElementById('hMic'), send = document.getElementById('hSend'),
      txt = document.getElementById('hText'), back = document.getElementById('hBack'),
      vt = document.getElementById('hVoiceToggle');
  if(vt) vt.onclick = function(){ S.voiceOut = !S.voiceOut; if(!S.voiceOut && 'speechSynthesis' in window) speechSynthesis.cancel(); vt.textContent = S.voiceOut?'🔊 الصوت شغال':'🔇 الصوت مقفول'; };
  if(back) back.onclick = goBack;
  function submit(){ var v = txt.value.trim(); if(v) handleText(v, onText); }
  if(send) send.onclick = submit;
  if(txt) txt.onkeydown = function(e){ if(e.key === 'Enter') submit(); };
  if(mic) mic.onclick = function(){ listen(mic, function(v){ txt.value = v; handleText(v, onText); }); };
}
function listen(btn, cb){
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ btn.textContent = 'الميكروفون مش متاح هنا — اكتب أو دوس'; return; }
  var r = new SR(); r.lang = 'ar-EG'; r.interimResults = false;
  btn.classList.add('listening'); btn.textContent = '🎙 بسمعك… اتكلم';
  r.onresult = function(e){ cb(e.results[0][0].transcript); };
  r.onerror = function(){ btn.classList.remove('listening'); btn.textContent = '🎙 اتكلم'; };
  r.onend = function(){ btn.classList.remove('listening'); btn.textContent = '🎙 اتكلم'; };
  try{ r.start(); }catch(e){ btn.textContent = '🎙 اتكلم'; }
}
/* نص حر: فرز هزار أولًا، ثم تمرير */
function handleText(v, onText){
  if(jokeScore(v) > 0){
    S.jokes++;
    if(S.jokes >= 2){ ban(); return showBanned(); }
    render('<div class="q">أنا هنا أساعد اللي تعبان فعلًا. لو حاسس بحاجة، قولي هي إيه وأنا أوجهك للتخصص المناسب.</div>' + inputRow('حاسس بإيه؟'));
    wireInput(onText); speak('أنا هنا أساعد اللي تعبان فعلًا. قولي حاسس بإيه؟');
    return;
  }
  onText(v);
}
function snapshot(){ S.stack.push(JSON.stringify({step:S.step, name:S.name, gender:S.gender, who:S.who, age:S.age, pregnant:S.pregnant, history:S.history, branch:S.branch, qi:S.qi, answers:S.answers, log:S.log})); }
function goBack(){
  if(!S || !S.stack.length) return showStart();
  var prev = JSON.parse(S.stack.pop());
  Object.keys(prev).forEach(function(k){ S[k] = prev[k]; });
  route();
}
function log(q, a){ S.log.push(q + ' ← ' + a); }

/* ---------- الخطوات ---------- */
function showStart(){
  if(banned()) return showBanned();
  render(
    '<div class="legal"><b>تنبيه مهم قبل ما نبدأ:</b> «حاسس بإيه؟» يساعدك تختار التخصص المناسب فقط. ' +
    'هو <b>لا يشخّص</b> أي مرض و<b>لا يوصف علاجًا أو أدوية</b>، وليس بديلًا عن الطبيب. ' +
    'لو الحالة خطيرة أو بتسوء بسرعة، اتصل بالإسعاف <b>123</b> فورًا ومتكملش هنا. ' +
    'كلامك وصوتك بيتمعالجوا لحظيًا ومش بيتخزن منهم أي حاجة؛ كل حاجة بتتمسح بمجرد ما تقفل الصفحة.</div>' +
    '<div class="row"><label><input type="checkbox" id="hConsent"> فهمت وموافق أكمل</label></div>' +
    '<div class="row"><button type="button" class="primary" id="hStart" disabled>ابدأ</button>' +
    '<span class="note">الصوت اختياري، وهنطلب إذن الميكروفون صراحة قبل استخدامه.</span></div>');
  var c = document.getElementById('hConsent'), b = document.getElementById('hStart');
  c.onchange = function(){ b.disabled = !c.checked; };
  b.onclick = function(){
    S = {step:'queue', name:'', gender:null, who:'self', age:null, pregnant:null, history:[], branch:null, qi:0, answers:[], log:[], stack:[], jokes:0, voiceOut:true};
    showQueue();
  };
}
function showQueue(){
  /* محاكاة محلية للطابور؛ عند ربط السيرفر تُستبدل بطلب حقيقي */
  var waiting = CONFIG.queueSimulate && /[?&]queue=1/.test(location.search);
  if(!waiting) return stepName();
  var secs = 8;
  render('<div class="q queue">فيه ناس قبلك بيستخدموا الخدمة. دورك بعد <span id="hQ">'+secs+'</span> ثانية…</div>' +
    '<p class="note">في الانتظار، تقدر تستخدم الدليل والخريطة عادي. ولو الحالة خطيرة اتصل بالإسعاف 123 فورًا.</p>');
  speak('فيه ناس قبلك. دورك بعد ثواني.');
  var iv = setInterval(function(){
    secs--; var el = document.getElementById('hQ');
    if(!el){ clearInterval(iv); return; }
    el.textContent = secs;
    if(secs <= 0){ clearInterval(iv); stepName(); }
  }, 1000);
}
function stepName(){
  S.step = 'name';
  render('<div class="q">ألف سلامة.. نتعرف الأول، اسمك إيه؟ <span class="note">(اختياري)</span></div>' + inputRow('اسمك الأول بس…') +
    '<div class="row"><button type="button" class="ghost" id="hSkip">من غير اسم</button></div>');
  speak('ألف سلامة. نتعرف الأول، اسمك إيه؟');
  wireInput(function(v){ S.name = v.trim().split(/\s+/)[0]; afterName(); });
  document.getElementById('hSkip').onclick = function(){ S.name = ''; afterName(); };
}
function afterName(){
  snapshot();
  S.gender = inferGender(S.name);
  if(S.name && S.gender){
    S.step = 'genderConfirm';
    var title = S.gender === 'm' ? 'أستاذ' : 'مدام';
    render('<div class="q">ألف سلامة يا ' + title + ' ' + esc(S.name) + '.</div>' +
      '<div class="opts"><button type="button" class="opt" id="hOk">صح كده</button>' +
      '<button type="button" class="opt" id="hFix">لا، صحح لي</button></div>');
    speak('ألف سلامة يا ' + title + ' ' + S.name);
    document.getElementById('hOk').onclick = stepWho;
    document.getElementById('hFix').onclick = function(){ S.gender = S.gender === 'm' ? 'f' : 'm'; stepWho(); };
  } else if(S.name){
    stepGender();
  } else {
    stepGender();
  }
}
function stepGender(){
  S.step = 'gender';
  render('<div class="q">عشان الأسئلة تبقى على قدك: راجل ولا ست؟</div>' +
    '<div class="opts"><button type="button" class="opt" data-g="m">راجل</button><button type="button" class="opt" data-g="f">ست</button></div>' + inputRow());
  speak('راجل ولا ست؟');
  body.querySelectorAll('[data-g]').forEach(function(b){ b.onclick = function(){ S.gender = b.getAttribute('data-g'); stepWho(); }; });
  wireInput(function(v){ S.gender = /ست|انثى|أنثى|بنت|مدام/.test(v) ? 'f' : 'm'; stepWho(); });
}
function stepWho(){
  snapshot(); S.step = 'who';
  render('<div class="q">الكلام ده ليك انت ولا لحد تاني؟</div>' +
    optsHtml([{t:'ليا أنا'},{t:'لطفل'},{t:'لحد كبير في السن'},{t:'لحد تاني'}]) + inputRow());
  speak('الكلام ده ليك انت ولا لحد تاني؟');
  wireOpts([{t:'ليا أنا'},{t:'لطفل'},{t:'لحد كبير في السن'},{t:'لحد تاني'}], function(o){
    S.who = o.t; log('الكلام لمين', o.t);
    if(o.t === 'لطفل'){ S.age = 'child'; return stepHistory(); }
    stepAge();
  });
  wireInput(function(v){ S.who = v; log('الكلام لمين', v); stepAge(); });
}
function stepAge(){
  snapshot(); S.step = 'age';
  var opts = [{t:'أقل من 12 سنة'},{t:'12 – 18'},{t:'19 – 40'},{t:'41 – 60'},{t:'أكتر من 60'}];
  render('<div class="q">العمر تقريبًا؟</div>' + optsHtml(opts) + inputRow());
  speak('العمر تقريبًا؟');
  wireOpts(opts, function(o){
    S.age = o.t; log('العمر', o.t);
    if(o.t === 'أقل من 12 سنة'){ S.age = 'child'; return stepHistory(); }
    stepPregnant();
  });
  wireInput(function(v){ S.age = v; log('العمر', v); stepPregnant(); });
}
function stepPregnant(){
  if(S.gender !== 'f' || S.age === 'child') return stepHistory();
  snapshot(); S.step = 'pregnant';
  var opts = [{t:'أيوه حامل'},{t:'لا'}];
  render('<div class="q">حامل؟</div>' + optsHtml(opts) + inputRow());
  speak('حامل؟');
  wireOpts(opts, function(o){ S.pregnant = o.t === 'أيوه حامل'; log('حمل', o.t); stepHistory(); });
  wireInput(function(v){ S.pregnant = /ايوه|أيوه|حامل/.test(v) && !/مش|لا/.test(v); log('حمل', v); stepHistory(); });
}
function stepHistory(){
  snapshot(); S.step = 'history';
  var items = ['ضغط','سكر','قلب','ربو / صدر','كلى','مفيش','مش عارف'];
  var sel = {};
  render('<div class="q">عندك أي أمراض مزمنة؟ اختار كل اللي ينطبق، وبعدين دوس كمّل.</div>' +
    '<div class="opts">' + items.map(function(t,i){ return '<button type="button" class="opt" data-h="'+i+'" aria-pressed="false">'+t+'</button>'; }).join('') + '</div>' +
    '<div class="row"><button type="button" class="primary" id="hHistGo">كمّل</button></div>' + inputRow('أو قولها بصوتك…'));
  speak('عندك أي أمراض مزمنة زي ضغط أو سكر أو قلب؟');
  body.querySelectorAll('[data-h]').forEach(function(b){
    b.onclick = function(){
      var t = items[+b.getAttribute('data-h')];
      if(t === 'مفيش' || t === 'مش عارف'){ sel = {}; sel[t] = true; }
      else { delete sel['مفيش']; delete sel['مش عارف']; sel[t] = !sel[t]; if(!sel[t]) delete sel[t]; }
      body.querySelectorAll('[data-h]').forEach(function(x){ x.setAttribute('aria-pressed', sel[items[+x.getAttribute('data-h')]] ? 'true' : 'false'); });
    };
  });
  document.getElementById('hHistGo').onclick = function(){
    S.history = Object.keys(sel); log('أمراض مزمنة', S.history.join('، ') || 'مش محدد'); stepComplaint();
  };
  wireInput(function(v){
    S.history = items.filter(function(t){ return v.indexOf(t.split(' ')[0]) >= 0; });
    log('أمراض مزمنة', v); stepComplaint();
  });
}
function stepComplaint(){
  snapshot(); S.step = 'complaint';
  if(S.age === 'child'){ S.branch = 'child'; S.qi = 0; S.answers = []; return stepQuestion(); }
  var list = COMPLAINTS.filter(function(c){
    if(c[0] === 'women' && S.gender === 'm') return false;
    return true;
  });
  var opts = list.map(function(c){ return {t:c[1], branch:c[0]}; });
  render('<div class="q">' + (S.name ? 'حاسس بإيه يا ' + esc(S.name) + '؟' : 'حاسس بإيه؟') + ' اختار أقرب حاجة، أو احكي بصوتك.</div>' +
    optsHtml(opts) + inputRow('احكي براحتك… زي: عينيا مزغللة ودماغي مصدعة'));
  speak('حاسس بإيه؟ اختار أقرب حاجة أو احكي بصوتك.');
  wireOpts(opts, function(o){ startBranch(o.branch, o.t); });
  wireInput(function(v){
    log('الشكوى بكلامه', v);
    var b = branchFromText(v);
    if(b && !(b === 'women' && S.gender === 'm')) return startBranch(b, v);
    render('<div class="q">سمعتك. عشان أوجهك صح، اختار أقرب مكان بيوجعك من دول:</div>' + optsHtml(opts) + inputRow());
    wireOpts(opts, function(o){ startBranch(o.branch, o.t); });
    wireInput(function(v2){ var b2 = branchFromText(v2); if(b2) startBranch(b2, v2); });
  });
}
function startBranch(branch, said){
  if(S.pregnant && (branch === 'abdomen' || branch === 'bleed')) branch = 'women';
  S.branch = branch; S.qi = 0; S.answers = [];
  log('الشكوى', TREES[branch].label + (said ? ' (' + said + ')' : ''));
  stepQuestion();
}
function stepQuestion(){
  var tree = TREES[S.branch];
  if(S.qi >= tree.qs.length) return showResult();
  S.step = 'question';
  var item = tree.qs[S.qi];
  render('<div class="q">' + esc(item.q) + '</div>' + optsHtml(item.opts) + inputRow());
  speak(item.q);
  wireOpts(item.opts, function(o){ answer(item, o); });
  wireInput(function(v){
    /* مطابقة نص حر بأقرب اختيار */
    var low = v.toLowerCase();
    var hit = null;
    item.opts.forEach(function(o){
      o.t.split(/\s+/).forEach(function(w){ if(w.length > 2 && low.indexOf(w.toLowerCase()) >= 0) hit = o; });
    });
    if(/مش عارف|معرفش/.test(low)) hit = {t:'مش عارف'};
    else if(!hit && /^(ايوه|أيوه|اه|نعم)/.test(low.trim())) hit = item.opts[0];
    else if(!hit && /^(لا|لأ)/.test(low.trim())) hit = item.opts[item.opts.length-1];
    if(hit) answer(item, hit);
    else { log(item.q, v); S.answers.push({t:v}); S.qi++; stepQuestion(); }
  });
}
function answer(item, o){
  snapshot();
  log(item.q, o.t);
  S.answers.push(o);
  if(o.red) return showRed(o.red);
  S.qi++; stepQuestion();
}
function wireOpts(opts, cb){
  body.querySelectorAll('.opt[data-i]').forEach(function(b){
    b.onclick = function(){
      var i = +b.getAttribute('data-i');
      cb(i < 0 ? {t:'مش عارف'} : opts[i]);
    };
  });
}
function route(){
  ({name:stepName, gender:stepGender, who:stepWho, age:stepAge, pregnant:stepPregnant,
    history:stepHistory, complaint:stepComplaint, question:stepQuestion}[S.step] || showStart)();
}
function showRed(reason){
  render('<div class="alert">⚠ ألف سلامة' + (S.name ? ' يا ' + esc(S.name) : '') + '. اللي قلته ده (' + esc(reason) + ') محتاج تقييم طارئ دلوقتي، مش انتظار.<br>' +
    'اتصل بالإسعاف <a href="tel:123">123</a> فورًا أو روح أقرب طوارئ، ومتسوقش بنفسك ومتاخدش أدوية من نفسك.</div>' +
    summaryHtml() + '<div class="row"><button type="button" class="ghost" id="hAgain">ابدأ من الأول</button></div>');
  speak('اللي قلته محتاج تقييم طارئ دلوقتي. اتصل بالإسعاف مية تلاتة وعشرين فورًا أو روح أقرب طوارئ.');
  wireSummary();
  document.getElementById('hAgain').onclick = showStart;
}
function showResult(){
  var d = decide(S.branch, S.answers);
  var who = S.name ? ' يا ' + esc(S.name) : '';
  var extra = '';
  if(d.spec === 'نفسية') extra = '<p class="note">تخصص النفسية في الدليل محدود حاليًا؛ لو ما لقيتش مناسب، طبيب باطنة يقدر يبدأ معاك ويحولك.</p>';
  if(S.branch === 'psych' && d.psychScore <= 2) extra += '<p class="note">خد وقتك في الراحة والنوم، ولو الإحساس زاد أو طول، راجع طبيب. ولو جات لك أفكار تأذي نفسك في أي وقت، اتصل بالإسعاف 123 فورًا.</p>';
  render('<div class="result">ألف سلامة' + who + '.. انت محتاج طبيب ' + esc(d.spec) + ' ' + URG_TXT[d.urg] + '.</div>' + extra +
    '<div class="row"><button type="button" class="primary" id="hShow">شوف أطباء ' + esc(d.spec) + ' على الخريطة</button>' +
    '<button type="button" class="ghost" id="hAgain">ابدأ من الأول</button></div>' + summaryHtml());
  speak('ألف سلامة' + (S.name ? ' يا ' + S.name : '') + '. انت محتاج طبيب ' + d.spec + ' ' + URG_TXT[d.urg]);
  wireSummary();
  document.getElementById('hAgain').onclick = showStart;
  document.getElementById('hShow').onclick = function(){ showSpecialty(d.spec); };
}
function summaryText(){
  var lines = ['ملخص «حاسس بإيه؟» — دكتووور'];
  if(S.name) lines.push('الاسم: ' + S.name);
  S.log.forEach(function(l){ lines.push('• ' + l); });
  lines.push('تنبيه: ده ملخص إجابات لتوجيه التخصص فقط، مش تشخيص ولا علاج.');
  return lines.join('\n');
}
function summaryHtml(){
  return '<div class="summary" id="hSummary">' + esc(summaryText()) + '</div>' +
    '<div class="row"><button type="button" class="ghost" id="hCopy">انسخ الملخص</button>' +
    '<button type="button" class="ghost" id="hShare">شاركه</button>' +
    '<span class="note">الملخص مش بيتخزن عندنا؛ انسخه لو عايز توريه للطبيب.</span></div>';
}
function wireSummary(){
  var c = document.getElementById('hCopy'), sh = document.getElementById('hShare');
  if(c) c.onclick = function(){
    var t = summaryText();
    if(navigator.clipboard) navigator.clipboard.writeText(t).then(function(){ c.textContent = 'اتنسخ ✓'; });
  };
  if(sh) sh.onclick = function(){
    var t = summaryText();
    if(navigator.share) navigator.share({text:t}).catch(function(){});
    else if(navigator.clipboard) navigator.clipboard.writeText(t).then(function(){ sh.textContent = 'اتنسخ ✓'; });
  };
}
function showSpecialty(spec){
  var sel = document.getElementById('catSel');
  if(sel){
    var found = false;
    for(var i=0;i<sel.options.length;i++) if(sel.options[i].value === spec) found = true;
    sel.value = found ? spec : 'باطنة';
    sel.dispatchEvent(new Event('change', {bubbles:true}));
    var map = document.getElementById('mapbox');
    if(map) map.scrollIntoView({block:'start'});
  }
}
function showBanned(){
  render('<div class="alert">أنا آسف.. فيه ناس غيرك محتاجين الخدمة دي.</div>' +
    '<p class="note">قسم «حاسس بإيه؟» متوقف على الجهاز ده. الدليل والخريطة شغالين عادي، ولو الحالة خطيرة اتصل بالإسعاف 123.</p>');
}

/* ---------- PWA: تثبيت اختياري + service worker ---------- */
window.addEventListener('beforeinstallprompt', function(e){
  e.preventDefault(); deferredInstall = e;
  var bar = document.getElementById('installBar');
  if(bar) bar.classList.add('show');
});
var installBtn = document.getElementById('installBtn');
if(installBtn) installBtn.onclick = function(){
  if(!deferredInstall) return;
  deferredInstall.prompt();
  deferredInstall.userChoice.then(function(){ deferredInstall = null; document.getElementById('installBar').classList.remove('show'); });
};
var installHide = document.getElementById('installHide');
if(installHide) installHide.onclick = function(){ document.getElementById('installBar').classList.remove('show'); };
if('serviceWorker' in navigator && /^https?:$/.test(location.protocol)){
  window.addEventListener('load', function(){ navigator.serviceWorker.register('./sw.js').catch(function(){}); });
}

showStart();
})();
