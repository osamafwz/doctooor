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
/* تعدد الشكاوى في جملة واحدة: «عندي صداع وتنميل ووجع في صدري» */
function branchesFromText(t){
  var txt = ' ' + String(t||'').toLowerCase() + ' ';
  var hits = [];
  KEYWORDS.forEach(function(pair){
    pair[1].forEach(function(kw){
      var idx = txt.indexOf(kw);
      while(idx >= 0){
        /* كلمات قصيرة خطرة كأجزاء كلمات: «دم» داخل «دماغي» ليست نزيفًا */
        var ok = true;
        if(kw.length <= 3){
          var before = txt.charAt(idx-1), after = txt.charAt(idx+kw.length);
          ok = /[\s،.؟!]/.test(before) && /[\s،.؟!]/.test(after);
        }
        if(ok) hits.push({branch:pair[0], start:idx, end:idx+kw.length});
        idx = txt.indexOf(kw, idx+1);
      }
    });
  });
  /* مطابقة داخل مطابقة أطول لفرع آخر تُحذف: «نفسي» داخل «نفسيتي» ليست ضيق نفس */
  hits = hits.filter(function(h){
    return !hits.some(function(o){
      return o !== h && o.branch !== h.branch && o.start <= h.start && o.end >= h.end && (o.end-o.start) > (h.end-h.start);
    });
  });
  hits.sort(function(a,b){ return a.start - b.start; });
  var out = [];
  hits.forEach(function(h){ if(out.indexOf(h.branch) < 0) out.push(h.branch); });
  /* «تعبان» وصف عام يرافق أي شكوى؛ لا يصبح فرعًا مستقلًا إلا وحده */
  if(out.length > 1) out = out.filter(function(b){ return b !== 'general'; });
  return out;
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
  Q('قورتك سخنة وفيه تيبّس في رقبتك أو طفح جلدي؟',[O('أيوه',{spec:'باطنة',w:3,urg:3}),O('لا')]),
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
  Q('مناخيرك مسدودة على طول وبتتنفس من بقّك؟',[O('أيوه',{spec:'أنف وأذن وحنجرة',w:3,urg:1}),O('لا')])
]},
abdomen:{label:'ألم بطن', spec:'باطنة', qs:[
  Q('وجع البطن شديد جدًا وبطنك ناشفة زي الخشب، أو مش قادر تتحرك؟',[O('أيوه',{red:'ألم بطن شديد مع تيبس'}),O('لا')]),
  Q('رجّعت دم، أو البراز أسود أو فيه دم كتير؟',[O('أيوه',{red:'قيء أو براز دموي'}),O('لا')]),
  Q('الوجع فين أكتر؟',[O('يمين تحت',{spec:'جراحة عامة',w:4,urg:3}),O('يمين فوق',{spec:'باطنة',w:3,urg:2}),O('في النص أو حوالين السُرّة',{spec:'باطنة',w:3,urg:1}),O('تحت على الشمال',{spec:'باطنة',w:2,urg:1})]),
  Q('معاه إسهال أو ترجيع وسخونية؟',[O('أيوه',{spec:'باطنة',w:3,urg:2}),O('لا')]),
  Q('معاه حرقان وانت بتفك مية؟',[O('أيوه',{spec:'مسالك بولية',w:4,urg:2}),O('لا')]),
  Q('الوجع بييجي بعد الأكل وبيخف بمضاد حموضة؟',[O('أيوه',{spec:'باطنة',w:3,urg:1}),O('لا')])
]},
fever:{label:'سخونية ورعشة', spec:'باطنة', qs:[
  Q('فيه تيبّس في الرقبة أو طفح جلدي أو لخبطة في الوعي؟',[O('أيوه',{red:'سخونية مع تيبس رقبة أو اضطراب وعي'}),O('لا')]),
  Q('جسمك بيتنفض وانت متلّج، ومعاه حرقان أو زنقة وانت بتفك مية؟',[O('أيوه',{spec:'مسالك بولية',w:5,urg:2}),O('لا')]),
  Q('معاها كحة وضيق نفس أو وجع صدر؟',[O('أيوه',{spec:'صدر',w:4,urg:2}),O('لا')]),
  Q('معاها وجع بطن أو إسهال أو ترجيع؟',[O('أيوه',{spec:'باطنة',w:3,urg:2}),O('لا')]),
  Q('السخونية بقالها أكتر من 3 أيام أو بترجع؟',[O('أيوه',{spec:'باطنة',w:3,urg:2}),O('لا، من النهاردة',{spec:'باطنة',w:2,urg:1})])
]},
weak:{label:'ضعف أو تنميل', spec:'مخ وأعصاب', qs:[
  Q('الضعف أو التنميل جه فجأة في ناحية واحدة من جسمك؟',[O('أيوه فجأة',{red:'ضعف مفاجئ في جانب واحد'}),O('لا، بالتدريج')]),
  Q('وشك مال على ناحية، أو كلامك اتلخبط فجأة؟',[O('أيوه',{red:'ميل وجه أو اضطراب كلام مفاجئ'}),O('لا')]),
  Q('التنميل في إيديك ورجليك زي الشراب والجوانتي، وعندك سكر؟',[O('أيوه',{spec:'باطنة',w:3,urg:1}),O('لا')]),
  Q('معاه وجع ضهر نازل على رجل واحدة؟',[O('أيوه',{spec:'عظام',w:3,urg:1}),O('لا')]),
  Q('الضعف بيزيد مع الوقت ومأثّر على مشيك أو مسكة إيدك؟',[O('أيوه',{spec:'مخ وأعصاب',w:4,urg:2}),O('لا')])
]},
bleed:{label:'نزيف', spec:'باطنة', qs:[
  Q('النزيف شديد ومش بيقف، أو حاسس بدوخة وهبوط؟',[O('أيوه',{red:'نزيف شديد لا يتوقف'}),O('لا، خفيف وبيقف')]),
  Q('الدم منين؟',[O('من مناخيري',{spec:'أنف وأذن وحنجرة',w:4,urg:1}),O('مع المية',{spec:'مسالك بولية',w:4,urg:2}),O('مع البراز',{spec:'باطنة',w:4,urg:2}),O('مع الكحة',{spec:'صدر',w:4,urg:3}),O('من اللثة أو جرح',{spec:'أسنان',w:3,urg:1})]),
  Q('بتاخد أدوية سيولة أو عندك مشاكل كبد؟',[O('أيوه',{spec:'باطنة',w:3,urg:2}),O('لا')])
]},
back:{label:'ألم ظهر', spec:'عظام', qs:[
  Q('مع وجع الضهر فيه فقدان تحكم في المية أو البراز، أو تنميل حوالين منطقة الحفاضة؟',[O('أيوه',{red:'ألم ظهر مع فقدان تحكم أو تنميل سرجي'}),O('لا')]),
  Q('الوجع بعد خبطة أو وقعة قوية؟',[O('أيوه',{spec:'عظام',w:4,urg:3}),O('لا')]),
  Q('معاه سخونية أو حرقان وانت بتفك مية؟',[O('أيوه',{spec:'مسالك بولية',w:4,urg:2}),O('لا')]),
  Q('الوجع نازل على رجل واحدة مع تنميل أو ضعف؟',[O('أيوه',{spec:'عظام',w:3,urg:2}),O('لا')]),
  Q('الوجع بيزيد بالليل ومش بيخف بالراحة، أو خسيت من غير سبب؟',[O('أيوه',{spec:'عظام',w:3,urg:2}),O('لا')])
]},
urinary:{label:'مسالك بولية', spec:'مسالك بولية', qs:[
  Q('محصور على الآخر ومش قادر تفك مية خالص؟',[O('أيوه مش قادر خالص',{red:'احتباس بولي كامل'}),O('لا، بينزل بشويش')]),
  Q('المية بتنزل بصعوبة وببطء، وبتاخد وقت على ما تبدأ؟',[O('أيوه ضعيفة وبشويش',{spec:'مسالك بولية',w:4,urg:1}),O('لا، قوية عادي')]),
  Q('بتقوم بالليل كتير تفك مية، وبتحس إنك ما فضّيتش على الآخر؟',[O('أيوه كتير',{spec:'مسالك بولية',w:3,urg:1}),O('لا')]),
  Q('فيه حرقان وانت بتفك مية، أو المية لونها معكّر أو فيها دم؟',[O('أيوه وفيه دم',{spec:'مسالك بولية',w:4,urg:2}),O('حرقان بس',{spec:'مسالك بولية',w:3,urg:2}),O('لا')]),
  Q('معاها سخونية ورعشة وجسمك بيتنفض؟',[O('أيوه',{spec:'مسالك بولية',w:5,urg:2}),O('لا')]),
  Q('فيه وجع في جنبك أو ضهرك من ناحية الكلى؟',[O('أيوه وجع شديد بييجي ويروح',{spec:'مسالك بولية',w:4,urg:2}),O('وجع خفيف',{spec:'مسالك بولية',w:2,urg:1}),O('لا')])
]},
eye:{label:'عين', spec:'عيون', qs:[
  Q('نظر عين راح فجأة أو قل جدًا في دقايق؟',[O('أيوه فجأة',{red:'فقدان نظر مفاجئ'}),O('لا، بالتدريج')]),
  Q('عينك حمرا وبتوجعك جامد، ومعاها زغللة أو غثيان؟',[O('أيوه',{spec:'عيون',w:5,urg:3}),O('لا')]),
  Q('فيه إفرازات ولزق في عينك الصبح؟',[O('أيوه',{spec:'عيون',w:3,urg:1}),O('لا')]),
  Q('النظر بيضعف بالتدريج أو بتشوف هالات حوالين النور؟',[O('أيوه',{spec:'عيون',w:3,urg:1}),O('لا')])
]},
skin:{label:'جلد', spec:'جلدية', qs:[
  Q('وشك أو شفايفك ورمت فجأة، أو نفسك ضاق مع الطفح؟',[O('أيوه',{red:'تورم مفاجئ أو ضيق نفس مع طفح'}),O('لا')]),
  Q('الاحمرار بينتشر بسرعة ومعاه سخونية ووجع؟',[O('أيوه',{spec:'جلدية',w:4,urg:2}),O('لا')]),
  Q('فيه هرش وطفح بييجي ويروح، أو حبوب؟',[O('أيوه',{spec:'جلدية',w:3,urg:1}),O('لا')]),
  Q('فيه جرح مش بيلم أو خُراج؟',[O('أيوه',{spec:'جراحة عامة',w:3,urg:2}),O('لا')])
]},
psych:{label:'نفسية', spec:'نفسية', qs:[
  /* PHQ-2 / GAD-2 كوحدة قصيرة: آخر أسبوعين */
  Q('في آخر أسبوعين، حسّيت إنك مكتئب أو يائس؟',[O('أبدًا',{w:0}),O('أيام قليلة',{w:1}),O('أكتر من نص الأيام',{w:2}),O('تقريبًا كل يوم',{w:3})]),
  Q('في آخر أسبوعين، فقدت الاهتمام أو المتعة بالحاجات اللي كنت بتحبها؟',[O('أبدًا',{w:0}),O('أيام قليلة',{w:1}),O('أكتر من نص الأيام',{w:2}),O('تقريبًا كل يوم',{w:3})]),
  Q('في آخر أسبوعين، حسّيت بقلق وتوتر ومش قادر تهدى؟',[O('أبدًا',{w:0}),O('أيام قليلة',{w:1}),O('أكتر من نص الأيام',{w:2}),O('تقريبًا كل يوم',{w:3})]),
  Q('في آخر أسبوعين، القلق منعك من النوم أو التركيز؟',[O('أبدًا',{w:0}),O('أيام قليلة',{w:1}),O('أكتر من نص الأيام',{w:2}),O('تقريبًا كل يوم',{w:3})]),
  Q('جت لك أفكار تؤذي نفسك؟',[O('أيوه',{red:'أفكار إيذاء النفس'}),O('لا')])
]},
women:{label:'نساء', spec:'نساء وتوليد', qs:[
  Q('فيه نزيف شديد أو وجع بطن شديد جدًا؟',[O('أيوه',{red:'نزيف أو ألم شديد عند سيدة'}),O('لا')]),
  Q('حامل؟',[O('أيوه حامل',{spec:'نساء وتوليد',w:4,urg:1}),O('لا'),O('مش متأكدة',{spec:'نساء وتوليد',w:3,urg:1})]),
  Q('فيه إفرازات غير طبيعية أو حكّة أو وجع تحت؟',[O('أيوه',{spec:'نساء وتوليد',w:3,urg:1}),O('لا')]),
  Q('الدورة ملخبطة أو وجعها شديد وموقف حياتك؟',[O('أيوه',{spec:'نساء وتوليد',w:3,urg:1}),O('لا')]),
  Q('حسّيتي بكتلة في صدرك أو تغيّر في شكله؟',[O('أيوه',{spec:'جراحة عامة',w:4,urg:2}),O('لا')])
]},
child:{label:'طفل', spec:'أطفال', qs:[
  Q('الطفل خامل ومش بيصحى كويس، أو مش بيرضع أو بياكل؟',[O('أيوه',{red:'طفل خامل أو لا يرضع'}),O('لا، صاحي وبياكل')]),
  Q('نفسه سريع أو بيشد في صدره وهو بيتنفس، أو شفايفه زرقا؟',[O('أيوه',{red:'ضيق نفس عند طفل'}),O('لا')]),
  Q('عمره أقل من 3 شهور وعنده سخونية؟',[O('أيوه',{spec:'أطفال',w:5,urg:3}),O('لا')]),
  Q('فيه إسهال وترجيع، وبُقّه ناشف أو مش بيعمل مية؟',[O('أيوه',{spec:'أطفال',w:5,urg:3}),O('إسهال خفيف',{spec:'أطفال',w:3,urg:2}),O('لا')]),
  Q('مع السخونية طفح جلدي أو تشنجات؟',[O('أيوه',{red:'سخونية مع طفح أو تشنجات عند طفل'}),O('لا')]),
  Q('بيكح وبيعطس ومناخيره سايلة؟',[O('أيوه',{spec:'أطفال',w:3,urg:1}),O('لا')])
]},
general:{label:'تعب عام', spec:'باطنة', qs:[
  Q('خسيت من غير ما تقصد، أو السخونية بترجع؟',[O('أيوه',{spec:'باطنة',w:4,urg:2}),O('لا')]),
  Q('بتعطش كتير وبتفك مية كتير وبتقوم بالليل؟',[O('أيوه',{spec:'باطنة',w:3,urg:1}),O('لا')]),
  Q('التعب معاه نهجان أو خفقان؟',[O('أيوه',{spec:'قلب',w:3,urg:2}),O('لا')]),
  Q('نومك ومزاجك ملخبطين بقالهم فترة؟',[O('أيوه',{spec:'نفسية',w:2,urg:1}),O('لا')])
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
  var spec = null, best = 0;
  Object.keys(scores).forEach(function(k){ if(scores[k] > best){ best = scores[k]; spec = k; } });
  if(branch === 'psych'){ urg = psychScore >= 6 ? 2 : 1; spec = psychScore >= 3 ? 'نفسية' : null; }
  /* كل الإجابات نفي/بلا وزن: لا تخصص افتراضي، النتيجة تطمين */
  return {spec: spec, urg: spec ? urg : 0, psychScore: psychScore, none: !spec};
}
var URG_TXT = {3:'فورًا', 2:'النهاردة', 1:'في أقرب وقت'};

/* ---------- تعدد الشكاوى: أولوية حتمية ----------
   1) أسئلة الخطر لكل فرع مختار أولًا، بترتيب خطورة الفرع.
   2) تفاصيل الفرع الرئيسي (الأعلى خطورة) كاملة.
   3) باقي الفروع باختصار: سؤالان مؤثران كحد أقصى لكل فرع
      (النفسية كاملة لأن درجتها تحتاج بنودها). */
var PRIORITY = ['chest','breath','weak','bleed','headache','women','child','abdomen','fever','urinary','eye','back','psych','skin','general'];
function sortBranches(branches){
  return (branches||[]).slice().sort(function(a,b){
    return PRIORITY.indexOf(a) - PRIORITY.indexOf(b);
  });
}
function isRedQ(item){ return item.opts.some(function(o){ return o.red; }); }
function buildQueue(branches){
  var sorted = sortBranches(branches).filter(function(b){ return TREES[b]; });
  var queue = [];
  sorted.forEach(function(b){
    TREES[b].qs.forEach(function(item, qi){
      if(isRedQ(item)) queue.push({branch:b, qi:qi, phase:'red'});
    });
  });
  if(!sorted.length) return queue;
  var main = sorted[0];
  TREES[main].qs.forEach(function(item, qi){
    if(!isRedQ(item)) queue.push({branch:main, qi:qi, phase:'main'});
  });
  sorted.slice(1).forEach(function(b){
    var rest = [];
    TREES[b].qs.forEach(function(item, qi){ if(!isRedQ(item)) rest.push(qi); });
    var picked;
    if(b === 'psych') picked = rest;
    else {
      picked = rest.filter(function(qi){
        return TREES[b].qs[qi].opts.some(function(o){ return o.urg >= 2; });
      }).sort(function(x,y){
        /* أسئلة تخصص الفرع نفسه قبل أسئلة التحويل لتخصص آخر */
        var mx = TREES[b].qs[x].opts.some(function(o){ return o.spec === TREES[b].spec; }) ? 0 : 1;
        var my = TREES[b].qs[y].opts.some(function(o){ return o.spec === TREES[b].spec; }) ? 0 : 1;
        return mx - my || x - y;
      }).slice(0,2).sort(function(x,y){ return x - y; });
      if(!picked.length && rest.length) picked = [rest[0]];
    }
    picked.forEach(function(qi){ queue.push({branch:b, qi:qi, phase:'brief'}); });
  });
  return queue;
}
/* حسم متعدد: تخصص أولي + لاحقة مرتبة بالاستعجال ثم خطورة الفرع.
   تركيبة صدر + (تنميل/صداع/ضيق نفس) ترفع الاستعجال إلى فورًا
   حتى لو لم تكن إجابة مفردة علامة خطر صريحة. */
function decideAll(branches, answersByBranch){
  var sorted = sortBranches(branches);
  var results = sorted.map(function(b){
    var d = decide(b, (answersByBranch||{})[b] || []);
    return {branch:b, label:TREES[b].label, spec:d.spec, urg:d.urg, psychScore:d.psychScore};
  });
  var combo = sorted.indexOf('chest') >= 0 &&
    (sorted.indexOf('weak') >= 0 || sorted.indexOf('headache') >= 0 || sorted.indexOf('breath') >= 0);
  if(combo) results.forEach(function(r){ if(r.branch === 'chest'){ r.urg = 3; if(!r.spec) r.spec = 'قلب'; } });
  results = results.filter(function(r){ return r.spec; });
  results.sort(function(a,b){
    if(b.urg !== a.urg) return b.urg - a.urg;
    return PRIORITY.indexOf(a.branch) - PRIORITY.indexOf(b.branch);
  });
  /* دمج نفس التخصص: الأعلى استعجالًا يبقى، وتُذكر شكاواه معًا */
  var merged = [], seen = {};
  results.forEach(function(r){
    if(seen[r.spec]){ seen[r.spec].labels.push(r.label); return; }
    var m = {branch:r.branch, labels:[r.label], spec:r.spec, urg:r.urg, psychScore:r.psychScore};
    seen[r.spec] = m; merged.push(m);
  });
  return {primary: merged[0] || null, later: merged.slice(1), all: merged, combo: combo};
}


/* ---------- اختيار متعدد: جميع / لا شيء ---------- */
var MULTI_ALL = 'جميع ما سبق';
var MULTI_NONE = 'لا شيء مما سبق';
var MULTI_UNKNOWN = 'مش عارف';
/* sel: كائن {عنصر:true}. يعيد كائنًا جديدًا بعد ضغطة t.
   جميع: يحدد كل العناصر. لا شيء: يلغي الكل وينفي. أي عنصر بعد لا شيء يلغي لا شيء.
   مش عارف: ينفي الكل وحده. ضغط جميع وهو كامل يلغي الكل. */
function toggleMulti(sel, t, items){
  sel = sel || {}; items = items || [];
  var out = {};
  if(t === MULTI_ALL){
    var allOn = items.length && items.every(function(x){ return sel[x]; });
    if(!allOn) items.forEach(function(x){ out[x] = true; });
    return out;
  }
  if(t === MULTI_NONE){ out[MULTI_NONE] = true; return out; }
  if(t === MULTI_UNKNOWN){ out[MULTI_UNKNOWN] = true; return out; }
  items.forEach(function(x){ if(sel[x]) out[x] = true; });
  if(out[t]) delete out[t]; else out[t] = true;
  return out;
}
function multiState(sel, items){
  sel = sel || {}; items = items || [];
  return {
    all: items.length > 0 && items.every(function(x){ return !!sel[x]; }),
    none: !!sel[MULTI_NONE],
    unknown: !!sel[MULTI_UNKNOWN],
    selected: items.filter(function(x){ return !!sel[x]; })
  };
}
/* فهم صوتي/نصي للاختيار المتعدد: «كلهم» «ولا حاجة» إلخ */
function parseMultiText(v, items){
  var t = ' ' + String(v||'').trim().toLowerCase() + ' ';
  items = items || [];
  if(/كلهم|الجميع|جميع ما سبق|كل اللي فوق|كل دول|كله\b/.test(t)){
    var all = {}; items.forEach(function(x){ all[x] = true; }); return all;
  }
  if(/ولا حاجة|ولا حاجه|لا شيء|لا شئ|مفيش حاجة|مفيش|ولا واحد|معنديش/.test(t)){
    var none = {}; none[MULTI_NONE] = true; return none;
  }
  if(/مش عارف|معرفش|مش متأكد/.test(t)){
    var unk = {}; unk[MULTI_UNKNOWN] = true; return unk;
  }
  var out = {};
  items.forEach(function(x){
    var key = x.split(/[\s\/]+/)[0];
    if(key && t.indexOf(key) >= 0) out[x] = true;
  });
  return out;
}

/* خطة زر «اسمع السؤال»: آخر صوت، أو رسالة التعارف إن لم يوجد */
function replayPlan(lastKeys){
  return (lastKeys && lastKeys.length) ? lastKeys.slice() : ['name'];
}

/* ---------- اختيار صوت النطق ----------
   أندرويد/كروم: getVoices() فارغة أول مرة حتى voiceschanged،
   وlang=ar-EG بلا صوت عربي مطابق قد يصمت تمامًا.
   الترتيب: ar-EG، أي عربي، صوت اسمه عربي، الافتراضي، أول صوت. */
function pickVoice(voices){
  voices = voices || [];
  if(!voices.length) return null;
  var byLang = function(re){ return voices.filter(function(v){ return re.test(String(v.lang||'').replace('_','-')); })[0]; };
  return byLang(/^ar-EG$/i)
      || byLang(/^ar[-_]/i)
      || byLang(/^ar$/i)
      || voices.filter(function(v){ return /arab|عرب/i.test(String(v.name||'')); })[0]
      || voices.filter(function(v){ return v.default; })[0]
      || voices[0];
}

/* خريطة مقاطع audio-sprite.mp3: ملف واحد مجمّع من 130 ملفًا أصليًا
   بفواصل صمت 0.35 ثانية بين المقاطع. start/duration بالثواني. */
var AUDIO_SPRITE_DURATION = 579.076;
var AUDIO_MAP = {
'age':{start:0.3,duration:2.504},
'alf':{start:3.154,duration:1.224},
'banned':{start:4.728,duration:4.344},
'complaint':{start:9.422,duration:6.824},
'complaint_f':{start:16.596,duration:6.904},
'gender':{start:23.85,duration:2.784},
'heard':{start:26.984,duration:7.024},
'history':{start:34.358,duration:8.224},
'history_f':{start:42.932,duration:8.384},
'joke':{start:51.666,duration:4.424},
'later':{start:56.44,duration:1.664},
'name':{start:58.454,duration:3.544},
'need':{start:62.348,duration:1.784},
'need_f':{start:64.482,duration:2.504},
'prefix_abdomen':{start:67.336,duration:2.064},
'prefix_back':{start:69.75,duration:2.184},
'prefix_bleed':{start:72.283,duration:1.624},
'prefix_breath':{start:74.257,duration:1.824},
'prefix_chest':{start:76.431,duration:1.864},
'prefix_child':{start:78.645,duration:1.544},
'prefix_eye':{start:80.539,duration:1.424},
'prefix_fever':{start:82.313,duration:2.944},
'prefix_general':{start:85.607,duration:1.864},
'prefix_headache':{start:87.821,duration:1.344},
'prefix_psych':{start:89.515,duration:1.584},
'prefix_skin':{start:91.449,duration:1.584},
'prefix_urinary':{start:93.383,duration:2.504},
'prefix_weak':{start:96.237,duration:2.904},
'prefix_women':{start:99.491,duration:1.504},
'pregnant':{start:101.345,duration:0.744},
'q_abdomen_0':{start:102.439,duration:6.944},
'q_abdomen_1':{start:109.733,duration:4.304},
'q_abdomen_2':{start:114.387,duration:2.544},
'q_abdomen_3':{start:117.281,duration:3.424},
'q_abdomen_4':{start:121.055,duration:2.864},
'q_abdomen_5':{start:124.269,duration:4.664},
'q_back_0':{start:129.283,duration:8.304},
'q_back_1':{start:137.937,duration:4.104},
'q_back_2':{start:142.391,duration:3.984},
'q_back_3':{start:146.725,duration:5.224},
'q_back_4':{start:152.299,duration:5.384},
'q_bleed_0':{start:158.033,duration:5.224},
'q_bleed_1':{start:163.607,duration:1.504},
'q_bleed_2':{start:165.461,duration:4.024},
'q_breath_0':{start:169.835,duration:4.344},
'q_breath_1':{start:174.529,duration:5.944},
'q_breath_2':{start:180.823,duration:4.344},
'q_breath_3':{start:185.517,duration:3.184},
'q_breath_4':{start:189.05,duration:6.824},
'q_breath_5':{start:196.224,duration:4.384},
'q_chest_0':{start:200.958,duration:5.944},
'q_chest_1':{start:207.252,duration:5.704},
'q_chest_2':{start:213.306,duration:2.864},
'q_chest_3':{start:216.52,duration:4.504},
'q_chest_4':{start:221.374,duration:3.584},
'q_chest_5':{start:225.308,duration:4.344},
'q_child_0':{start:230.002,duration:6.024},
'q_child_1':{start:236.376,duration:5.904},
'q_child_2':{start:242.63,duration:4.584},
'q_child_3':{start:247.564,duration:5.304},
'q_child_4':{start:253.218,duration:4.184},
'q_child_5':{start:257.752,duration:3.184},
'q_eye_0':{start:261.286,duration:4.304},
'q_eye_1':{start:265.94,duration:5.184},
'q_eye_2':{start:271.474,duration:3.784},
'q_eye_3':{start:275.608,duration:5.264},
'q_fever_0':{start:281.222,duration:5.544},
'q_fever_1':{start:287.116,duration:6.624},
'q_fever_2':{start:294.09,duration:4.024},
'q_fever_3':{start:298.464,duration:4.344},
'q_fever_4':{start:303.158,duration:4.544},
'q_general_0':{start:308.052,duration:4.464},
'q_general_1':{start:312.866,duration:4.944},
'q_general_2':{start:318.16,duration:3.424},
'q_general_3':{start:321.934,duration:3.944},
'q_headache_0':{start:326.228,duration:5.584},
'q_headache_1':{start:332.162,duration:8.224},
'q_headache_2':{start:340.736,duration:4.904},
'q_headache_3':{start:345.99,duration:3.544},
'q_headache_4':{start:349.883,duration:5.064},
'q_headache_5':{start:355.297,duration:4.224},
'q_psych_0':{start:359.871,duration:5.544},
'q_psych_1':{start:365.765,duration:6.184},
'q_psych_2':{start:372.299,duration:5.864},
'q_psych_3':{start:378.513,duration:5.744},
'q_psych_4':{start:384.607,duration:3.144},
'q_skin_0':{start:388.101,duration:5.664},
'q_skin_1':{start:394.115,duration:4.584},
'q_skin_2':{start:399.049,duration:4.504},
'q_skin_3':{start:403.903,duration:3.224},
'q_urinary_0':{start:407.477,duration:4.344},
'q_urinary_1':{start:412.171,duration:5.624},
'q_urinary_2':{start:418.145,duration:5.584},
'q_urinary_3':{start:424.079,duration:5.904},
'q_urinary_4':{start:430.333,duration:4.264},
'q_urinary_5':{start:434.947,duration:4.064},
'q_weak_0':{start:439.361,duration:4.784},
'q_weak_1':{start:444.495,duration:4.504},
'q_weak_2':{start:449.349,duration:5.824},
'q_weak_3':{start:455.523,duration:3.544},
'q_weak_4':{start:459.417,duration:5.544},
'q_women_0':{start:465.311,duration:4.784},
'q_women_1':{start:470.445,duration:0.784},
'q_women_2':{start:471.579,duration:4.784},
'q_women_3':{start:476.713,duration:5.184},
'q_women_4':{start:482.247,duration:4.264},
'queue':{start:486.861,duration:3.264},
'reassure':{start:490.475,duration:13.184},
'reassure_f':{start:504.009,duration:13.344},
'red':{start:517.703,duration:8.664},
'red_f':{start:526.717,duration:8.824},
'spec_0':{start:535.89,duration:2.304},
'spec_1':{start:538.544,duration:1.704},
'spec_10':{start:540.598,duration:1.624},
'spec_11':{start:542.572,duration:1.624},
'spec_12':{start:544.546,duration:2.584},
'spec_13':{start:547.48,duration:1.504},
'spec_2':{start:549.334,duration:1.464},
'spec_3':{start:551.148,duration:3.464},
'spec_4':{start:554.962,duration:1.344},
'spec_5':{start:556.656,duration:1.384},
'spec_6':{start:558.39,duration:2.264},
'spec_7':{start:561.004,duration:2.144},
'spec_8':{start:563.498,duration:1.144},
'spec_9':{start:564.992,duration:1.464},
'urg1':{start:566.806,duration:2.144},
'urg2':{start:569.3,duration:1.024},
'urg3':{start:570.674,duration:0.784},
'who':{start:571.808,duration:3.304},
'who_f':{start:575.462,duration:3.264}
};

/* تصدير للاختبار في Node */
if(typeof module !== 'undefined' && module.exports){
  module.exports = {inferGender:inferGender, branchFromText:branchFromText, branchesFromText:branchesFromText, jokeScore:jokeScore, decide:decide, decideAll:decideAll, buildQueue:buildQueue, sortBranches:sortBranches, PRIORITY:PRIORITY, COMPLAINTS:COMPLAINTS, TREES:TREES, toggleMulti:toggleMulti, multiState:multiState, parseMultiText:parseMultiText, pickVoice:pickVoice, replayPlan:replayPlan, AUDIO_MAP:AUDIO_MAP, AUDIO_SPRITE_DURATION:AUDIO_SPRITE_DURATION, MULTI_ALL:MULTI_ALL, MULTI_NONE:MULTI_NONE, MULTI_UNKNOWN:MULTI_UNKNOWN};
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

function fem(){ return S && S.gender === 'f'; }
function g(m,f){ return fem() ? f : m; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
/* ---------- النطق الصوتي ----------
   تشخيص صمت أندرويد/كروم: (1) الأصوات تُحمَّل لاحقًا وgetVoices()
   فارغة أول مرة؛ (2) cancel() قبل كل speak مباشرة يقتل النطق؛
   (3) lang ar-EG بلا صوت مطابق يصمت؛ (4) utterance بلا مرجع
   قد يجمعه GC فيصمت؛ (5) المحرك يعلق paused أحيانًا. */
var voicesCache = [], voicesReady = false, currentUtter = null,
    lastSpoken = '', speakTimer = null, resumeTimer = null;
function loadVoices(){
  if(!('speechSynthesis' in window)) return;
  try{
    var vs = speechSynthesis.getVoices();
    if(vs && vs.length){ voicesCache = vs; voicesReady = true; }
  }catch(e){}
}
if('speechSynthesis' in window){
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;
  if(speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', loadVoices);
  /* بعض أندرويد لا يطلق الحدث إلا بعد أول طلب */
  setTimeout(loadVoices, 300); setTimeout(loadVoices, 1200);
}
function voiceStatus(txt){
  var el = document.getElementById('hVoiceStatus');
  if(el) el.textContent = txt;
}
function speakText(txt, force){
  lastSpoken = txt;
  if(!S || !S.voiceOut){ voiceStatus('🔇 الصوت مقفول'); return; }
  if(!('speechSynthesis' in window)){ voiceStatus('🔇 النطق مش متاح في المتصفح ده'); return; }
  loadVoices();
  if(!voicesReady && !force){
    /* انتظر تحميل الأصوات مرة واحدة ثم انطق، بدل الصمت */
    voiceStatus('🔊 بيجهز الصوت…');
    var tries = 0;
    var wait = setInterval(function(){
      loadVoices(); tries++;
      if(voicesReady || tries >= 8){ clearInterval(wait); speakText(txt, true); }
    }, 250);
    return;
  }
  try{
    var wasSpeaking = speechSynthesis.speaking || speechSynthesis.pending;
    if(wasSpeaking) speechSynthesis.cancel(); /* لا cancel إلا عند الحاجة فعلًا */
    var doSpeak = function(){
      var u = new SpeechSynthesisUtterance(txt);
      var v = pickVoice(voicesCache.length ? voicesCache : speechSynthesis.getVoices());
      if(v){ u.voice = v; u.lang = v.lang || 'ar-EG'; }
      else u.lang = 'ar-EG';
      u.rate = 0.95; u.pitch = 1; u.volume = 1;
      currentUtter = u; /* مرجع حي ضد GC */
      u.onstart = function(){ voiceStatus('🔊 بيتكلم…'); };
      u.onend = function(){ voiceStatus('🔊 الصوت شغال'); currentUtter = null; };
      u.onerror = function(e){
        if(e && (e.error === 'canceled' || e.error === 'interrupted')) return;
        voiceStatus('🔇 الصوت ما اشتغلش — دوس «اسمع السؤال»');
        currentUtter = null;
      };
      if(speechSynthesis.paused) speechSynthesis.resume();
      speechSynthesis.speak(u);
      /* فك تعليق paused الذي يصيب كروم أندرويد */
      clearInterval(resumeTimer);
      resumeTimer = setInterval(function(){
        if(!speechSynthesis.speaking){ clearInterval(resumeTimer); return; }
        if(speechSynthesis.paused) speechSynthesis.resume();
      }, 1000);
    };
    /* بعد cancel انتظر لحظة؛ النطق الفوري بعده يُبتلع في أندرويد */
    clearTimeout(speakTimer);
    if(wasSpeaking) speakTimer = setTimeout(doSpeak, 150);
    else doSpeak();
  }catch(e){ voiceStatus('🔇 الصوت ما اشتغلش — دوس «اسمع السؤال»'); }
}

/* ---------- صوتيات جاهزة: لا اعتماد على نطق المتصفح ----------
   كل الأسئلة والرسائل الثابتة مقاطع داخل ملف واحد audio-sprite.mp3
   (مجمّع من 130 ملفًا أصليًا) وخريطتها AUDIO_MAP: {key:{start,duration}}.
   التشغيل: عنصر Audio واحد، قفز بـcurrentTime لبداية المقطع وإيقاف
   عند نهايته، والتسلسل يقفز للمقطع التالي دون إيقاف بينهما.
   speechSynthesis احتياطي للنصوص الديناميكية فقط (الاسم). */
var SPEC_AUDIO = {'مخ وأعصاب':'spec_0','باطنة':'spec_1','عيون':'spec_2','أنف وأذن وحنجرة':'spec_3','قلب':'spec_4','صدر':'spec_5','جراحة عامة':'spec_6','مسالك بولية':'spec_7','عظام':'spec_8','أسنان':'spec_9','جلدية':'spec_10','نفسية':'spec_11','نساء وتوليد':'spec_12','أطفال':'spec_13'};
var spriteAudio = null, lastAudioKeys = null, playToken = 0, segTimer = null;
function ensureSprite(){
  if(!spriteAudio){
    spriteAudio = new Audio('audio-sprite.mp3');
    spriteAudio.preload = 'auto';
  }
  return spriteAudio;
}
function stopAudio(){
  playToken++;
  if(segTimer){ clearTimeout(segTimer); segTimer = null; }
  if(spriteAudio){ try{ spriteAudio.pause(); }catch(e){} spriteAudio.ontimeupdate = null; }
  if('speechSynthesis' in window){ try{ speechSynthesis.cancel(); }catch(e){} }
}
function playKeys(keys, fallbackTxt){
  lastAudioKeys = keys; lastSpoken = fallbackTxt || '';
  if(!S || !S.voiceOut){ voiceStatus('🔇 الصوت مقفول'); return; }
  stopAudio();
  var token = playToken;
  var a = ensureSprite();
  var i = 0;
  function fail(msg){
    if(token !== playToken) return;
    voiceStatus(msg);
    if(fallbackTxt) speakText(fallbackTxt, true);
  }
  function next(){
    if(token !== playToken) return;
    if(i >= keys.length){
      try{ a.pause(); }catch(e){}
      a.ontimeupdate = null;
      voiceStatus('🔊 الصوت شغال');
      return;
    }
    var seg = AUDIO_MAP[keys[i]];
    if(!seg){ fail('🔇 ملف الصوت ما اشتغلش — دوس «اسمع السؤال»'); return; }
    var end = seg.start + seg.duration;
    var advanced = false;
    function advance(){
      if(advanced || token !== playToken) return;
      advanced = true;
      if(segTimer){ clearTimeout(segTimer); segTimer = null; }
      a.ontimeupdate = null;
      i++; next();
    }
    function startSeg(){
      if(token !== playToken) return;
      try{ a.currentTime = seg.start; }catch(e){}
      a.onplaying = function(){ if(token === playToken) voiceStatus('🔊 بيتكلم…'); };
      a.ontimeupdate = function(){ if(a.currentTime >= end) advance(); };
      /* مؤقّت احتياطي إن تأخر timeupdate: مدة المقطع + هامش صغير
         داخل فاصل الصمت التالي حتى لا يُقطع آخر الكلام */
      segTimer = setTimeout(advance, seg.duration * 1000 + 120);
      var p = a.play();
      if(p && p.catch) p.catch(function(){
        if(token !== playToken) return;
        if(segTimer){ clearTimeout(segTimer); segTimer = null; }
        voiceStatus('🔇 الصوت محتاج ضغطة — دوس «اسمع السؤال»');
      });
    }
    if(a.readyState >= 1){ startSeg(); }
    else {
      a.onloadedmetadata = function(){ a.onloadedmetadata = null; startSeg(); };
      a.onerror = function(){ fail('🔇 ملف الصوت ما اشتغلش — دوس «اسمع السؤال»'); };
      try{ a.load(); }catch(e){}
    }
  }
  next();
}
function speakKey(key, txt){ playKeys([key], txt); }
function speakSeq(keys, txt){ playKeys(keys, txt); }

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
    '<button type="button" class="ghost" id="hReplay">🔊 اسمع السؤال</button>' +
    '<button type="button" class="ghost" id="hVoiceToggle" aria-label="كتم الصوت أو تشغيله">'+(S&&S.voiceOut?'🔊 اكتم':'🔇 شغّل الصوت')+'</button>' +
    '<span class="note" id="hVoiceStatus" role="status">'+(S&&S.voiceOut?'🔊 الصوت شغال':'🔇 الصوت مقفول')+'</span></div>';
}
function replayRow(){
  return '<div class="row"><button type="button" class="ghost" id="hReplay">🔊 اسمع السؤال</button>' +
    '<span class="note" id="hVoiceStatus" role="status">'+(S&&S.voiceOut?'🔊 الصوت شغال':'🔇 الصوت مقفول')+'</span></div>';
}
function wireReplay(){
  var replay = document.getElementById('hReplay');
  if(!replay) return;
  replay.disabled = false;
  replay.onclick = function(){
    if(S) S.voiceOut = true;
    playKeys(replayPlan(lastAudioKeys), lastSpoken || 'ألف سلامة.. ممكن نتعرف الأول؟');
  };
}
function wireInput(onText){
  var mic = document.getElementById('hMic'), send = document.getElementById('hSend'),
      txt = document.getElementById('hText'), back = document.getElementById('hBack'),
      vt = document.getElementById('hVoiceToggle');
  var replay = document.getElementById('hReplay');
  if(replay){ replay.disabled = false; replay.onclick = function(){ if(S) S.voiceOut = true; if(vt) vt.textContent = '🔊 اكتم'; playKeys(replayPlan(lastAudioKeys), lastSpoken || 'ألف سلامة.. ممكن نتعرف الأول؟'); }; }
  if(vt) vt.onclick = function(){ S.voiceOut = !S.voiceOut; if(!S.voiceOut) stopAudio(); vt.textContent = S.voiceOut?'🔊 اكتم':'🔇 شغّل الصوت'; voiceStatus(S.voiceOut?'🔊 الصوت شغال':'🔇 الصوت مقفول'); if(S.voiceOut){ playKeys(replayPlan(lastAudioKeys), lastSpoken || 'ألف سلامة.. ممكن نتعرف الأول؟'); } };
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
    wireInput(onText); speakKey('joke','أنا هنا أساعد اللي تعبان فعلًا. قولي حاسس بإيه؟');
    return;
  }
  onText(v);
}
function snapshot(){ S.stack.push(JSON.stringify({step:S.step, name:S.name, gender:S.gender, who:S.who, age:S.age, pregnant:S.pregnant, history:S.history, branch:S.branch, branches:S.branches, queue:S.queue, qpos:S.qpos, qi:S.qi, answers:S.answers, answersByBranch:S.answersByBranch, log:S.log})); }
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
    '<div class="legal"><b>تنبيه مهم قبل ما نبدأ:</b> «حاسس بإيه؟» بيساعد في اختيار التخصص المناسب فقط. ' +
    'هو <b>لا يشخّص</b> أي مرض و<b>لا يوصف علاجًا أو أدوية</b>، وليس بديلًا عن الطبيب. ' +
    'لو الحالة خطيرة أو بتسوء بسرعة، الاتصال بالإسعاف <b>123</b> فورًا هو التصرف الصح، من غير إكمال هنا. ' +
    'كلامك وصوتك بيتعالجوا لحظيًا ومش بيتخزن منهم أي حاجة؛ كل حاجة بتتمسح بمجرد ما تقفل الصفحة.</div>' +
    '<div class="row"><label><input type="checkbox" id="hConsent"> فهمت وموافق أكمل</label></div>' +
    '<div class="row"><button type="button" class="primary" id="hStart" disabled>ابدأ</button>' +
    '<span class="note">الصوت اختياري، وإذن الميكروفون هيتطلب صراحة قبل استخدامه.</span></div>');
  var c = document.getElementById('hConsent'), b = document.getElementById('hStart');
  c.onchange = function(){ b.disabled = !c.checked; };
  b.onclick = function(){
    loadVoices();
    S = {step:'queue', name:'', gender:null, who:'self', age:null, pregnant:null, history:[], branch:null, branches:[], queue:[], qpos:0, qi:0, answers:[], answersByBranch:{}, log:[], stack:[], jokes:0, voiceOut:true};
    showQueue();
  };
}
function showQueue(){
  /* محاكاة محلية للطابور؛ عند ربط السيرفر تُستبدل بطلب حقيقي */
  var waiting = CONFIG.queueSimulate && /[?&]queue=1/.test(location.search);
  if(!waiting) return stepName();
  var secs = 8;
  render('<div class="q queue">فيه ناس قبلك بيستخدموا الخدمة. دورك بعد <span id="hQ">'+secs+'</span> ثانية…</div>' +
    '<p class="note">في الانتظار، تقدر تستخدم الدليل والخريطة عادي. ولو الحالة خطيرة اتصل بالإسعاف 123 فورًا.</p>' + replayRow());
  speakKey('queue','فيه ناس قبلك. دورك بعد ثواني.'); wireReplay();
  var iv = setInterval(function(){
    secs--; var el = document.getElementById('hQ');
    if(!el){ clearInterval(iv); return; }
    el.textContent = secs;
    if(secs <= 0){ clearInterval(iv); stepName(); }
  }, 1000);
}
function stepName(){
  S.step = 'name';
  render('<div class="q">ألف سلامة.. ممكن نتعرف الأول؟ <span class="note">(اختياري)</span></div>' + inputRow('الاسم الأول بس…') +
    '<div class="row"><button type="button" class="ghost" id="hSkip">من غير اسم</button></div>');
  speakKey('name','ألف سلامة.. ممكن نتعرف الأول؟');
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
       '<button type="button" class="opt" id="hFix">لا، صحّح لي</button></div>' + replayRow());
    speakSeq(['alf'], 'ألف سلامة يا ' + title + ' ' + S.name); wireReplay();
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
  speakKey('gender','راجل ولا ست؟');
  body.querySelectorAll('[data-g]').forEach(function(b){ b.onclick = function(){ S.gender = b.getAttribute('data-g'); stepWho(); }; });
  wireInput(function(v){ S.gender = /ست|انثى|أنثى|بنت|مدام/.test(v) ? 'f' : 'm'; stepWho(); });
}
function stepWho(){
  snapshot(); S.step = 'who';
  render('<div class="q">' + g('الكلام ده ليك انت ولا لحد تاني؟','الكلام ده ليكي انتي ولا لحد تاني؟') + '</div>' +
    optsHtml([{t:'ليّا أنا'},{t:'لطفل'},{t:'لحد كبير في السن'},{t:'لحد تاني'}]) + inputRow());
  speakKey(fem()?'who_f':'who', g('الكلام ده ليك انت ولا لحد تاني؟','الكلام ده ليكي انتي ولا لحد تاني؟'));
  wireOpts([{t:'ليّا أنا'},{t:'لطفل'},{t:'لحد كبير في السن'},{t:'لحد تاني'}], function(o){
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
  speakKey('age','العمر تقريبًا؟');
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
  speakKey('pregnant','حامل؟');
  wireOpts(opts, function(o){ S.pregnant = o.t === 'أيوه حامل'; log('حمل', o.t); stepHistory(); });
  wireInput(function(v){ S.pregnant = /ايوه|أيوه|حامل/.test(v) && !/مش|لا/.test(v); log('حمل', v); stepHistory(); });
}
function stepHistory(){
  snapshot(); S.step = 'history';
  var items = ['ضغط','سكر','قلب','ربو / صدر','كلى'];
  var buttons = items.concat([MULTI_ALL, MULTI_NONE, MULTI_UNKNOWN]);
  var sel = {};
  render('<div class="q">عندك أي أمراض مزمنة؟ ' + g('اختار','اختاري') + ' كل اللي ينطبق، أو «جميع ما سبق» أو «لا شيء مما سبق»، وبعدين ' + g('دوس','دوسي') + ' كمّل.</div>' +
    '<div class="opts">' + buttons.map(function(t,i){ return '<button type="button" class="opt" data-h="'+i+'" aria-pressed="false">'+t+'</button>'; }).join('') + '</div>' +
    '<div class="row"><button type="button" class="primary" id="hHistGo">كمّل</button></div>' + inputRow('أو قولها بصوتك… زي: كلهم، أو ولا حاجة'));
  speakKey(fem()?'history_f':'history', g('عندك أي أمراض مزمنة؟ اختار كل اللي ينطبق، أو جميع ما سبق، أو لا شيء مما سبق.','عندك أي أمراض مزمنة؟ اختاري كل اللي ينطبق، أو جميع ما سبق، أو لا شيء مما سبق.'));
  function paint(){
    var st = multiState(sel, items);
    body.querySelectorAll('[data-h]').forEach(function(b){
      var t = buttons[+b.getAttribute('data-h')];
      var on = t === MULTI_ALL ? st.all : t === MULTI_NONE ? st.none : t === MULTI_UNKNOWN ? st.unknown : !!sel[t];
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  body.querySelectorAll('[data-h]').forEach(function(b){
    b.onclick = function(){ sel = toggleMulti(sel, buttons[+b.getAttribute('data-h')], items); paint(); };
  });
  document.getElementById('hHistGo').onclick = function(){
    var st = multiState(sel, items);
    S.history = st.selected.length ? st.selected : st.none ? [MULTI_NONE] : st.unknown ? [MULTI_UNKNOWN] : [];
    log('أمراض مزمنة', S.history.join('، ') || 'مش محدد'); stepComplaint();
  };
  wireInput(function(v){
    sel = parseMultiText(v, items); paint();
    var st = multiState(sel, items);
    S.history = st.selected.length ? st.selected : st.none ? [MULTI_NONE] : st.unknown ? [MULTI_UNKNOWN] : [];
    log('أمراض مزمنة', S.history.join('، ') || v); stepComplaint();
  });
}
function stepComplaint(){
  snapshot(); S.step = 'complaint';
  if(S.age === 'child') return startBranches(['child'], '');
  var list = COMPLAINTS.filter(function(c){
    if(c[0] === 'women' && S.gender === 'm') return false;
    return true;
  });
  var labels = list.map(function(c){ return c[1]; });
  var buttons = labels.concat([MULTI_ALL, MULTI_NONE, MULTI_UNKNOWN]);
  var sel = {};
  render('<div class="q">' + (S.name ? g('حاسس','حاسة') + ' بإيه يا ' + esc(S.name) + '؟' : g('حاسس بإيه؟','حاسة بإيه؟')) +
     g(' اختار كل اللي حاسس بيه — ممكن أكتر من حاجة، زي صداع وتنميل ووجع صدر مع بعض — أو احكي بصوتك، وبعدين دوس كمّل.',' اختاري كل اللي حاسة بيه — ممكن أكتر من حاجة، زي صداع وتنميل ووجع صدر مع بعض — أو احكي بصوتك، وبعدين دوسي كمّل.') + '</div>' +
    '<div class="opts">' + buttons.map(function(t,i){ return '<button type="button" class="opt" data-c="'+i+'" aria-pressed="false">'+esc(t)+'</button>'; }).join('') + '</div>' +
    '<div class="row"><button type="button" class="primary" id="hCompGo">كمّل</button></div>' +
    inputRow('احكي براحتك… زي: عندي صداع وتنميل ووجع في صدري'));
  speakKey(fem()?'complaint_f':'complaint', g('حاسس بإيه؟ اختار كل اللي حاسس بيه، ممكن أكتر من حاجة، أو احكي بصوتك.','حاسة بإيه؟ اختاري كل اللي حاسة بيه، ممكن أكتر من حاجة، أو احكي بصوتك.'));
  function paint(){
    var st = multiState(sel, labels);
    body.querySelectorAll('[data-c]').forEach(function(b){
      var t = buttons[+b.getAttribute('data-c')];
      var on = t === MULTI_ALL ? st.all : t === MULTI_NONE ? st.none : t === MULTI_UNKNOWN ? st.unknown : !!sel[t];
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  body.querySelectorAll('[data-c]').forEach(function(b){
    b.onclick = function(){ sel = toggleMulti(sel, buttons[+b.getAttribute('data-c')], labels); paint(); };
  });
  document.getElementById('hCompGo').onclick = function(){
    var st = multiState(sel, labels);
    if(st.none || st.unknown || !st.selected.length) return startBranches(['general'], st.none ? MULTI_NONE : MULTI_UNKNOWN);
    var branches = list.filter(function(c){ return sel[c[1]]; }).map(function(c){ return c[0]; });
    startBranches(branches, st.selected.join('، '));
  };
  wireInput(function(v){
    log('الشكوى بكلامه', v);
    var branches = branchesFromText(v).filter(function(b){ return !(b === 'women' && S.gender === 'm'); });
    if(branches.length) return startBranches(branches, v);
    var st = multiState(parseMultiText(v, labels), labels);
    if(st.all) return startBranches(list.map(function(c){ return c[0]; }), v);
    if(st.none || st.unknown) return startBranches(['general'], v);
    if(st.selected.length) return startBranches(list.filter(function(c){ return st.selected.indexOf(c[1]) >= 0; }).map(function(c){ return c[0]; }), v);
    render('<div class="q">سمعتك. عشان أوجهك صح، اختار كل اللي حاسس بيه من دول وبعدين دوس كمّل:</div>' +
      '<div class="opts">' + buttons.map(function(t,i){ return '<button type="button" class="opt" data-c="'+i+'" aria-pressed="false">'+esc(t)+'</button>'; }).join('') + '</div>' +
      '<div class="row"><button type="button" class="primary" id="hCompGo">كمّل</button></div>' + inputRow());
    body.querySelectorAll('[data-c]').forEach(function(b){
      b.onclick = function(){ sel = toggleMulti(sel, buttons[+b.getAttribute('data-c')], labels); paint(); };
    });
    document.getElementById('hCompGo').onclick = function(){
      var st2 = multiState(sel, labels);
      if(!st2.selected.length) return startBranches(['general'], '');
      startBranches(list.filter(function(c){ return sel[c[1]]; }).map(function(c){ return c[0]; }), st2.selected.join('، '));
    };
    wireInput(function(v2){
      var b2 = branchesFromText(v2);
      if(b2.length) startBranches(b2, v2);
    });
  });
}
function startBranches(branches, said){
  branches = branches.slice();
  if(S.pregnant && (branches.indexOf('abdomen') >= 0 || branches.indexOf('bleed') >= 0) && branches.indexOf('women') < 0)
    branches.push('women');
  S.branches = sortBranches(branches);
  S.queue = buildQueue(S.branches);
  S.qpos = 0;
  S.answersByBranch = {};
  S.branches.forEach(function(b){ S.answersByBranch[b] = []; });
  S.branch = S.branches[0]; S.answers = S.answersByBranch[S.branch] || [];
  log('الشكاوى', S.branches.map(function(b){ return TREES[b].label; }).join(' + ') + (said ? ' (' + said + ')' : ''));
  stepQuestion();
}
function startBranch(branch, said){ startBranches([branch], said); }
function stepQuestion(){
  if(S.qpos >= S.queue.length) return showResult();
  S.step = 'question';
  var cur = S.queue[S.qpos];
  S.branch = cur.branch; S.qi = cur.qi;
  S.answers = S.answersByBranch[cur.branch];
  var item = TREES[cur.branch].qs[cur.qi];
  var prefix = S.branches.length > 1 ? 'عن ' + TREES[cur.branch].label + ': ' : '';
  render('<div class="q">' + esc(prefix + item.q) + '</div>' + optsHtml(item.opts) + inputRow());
  speakSeq((S.branches.length > 1 ? ['prefix_' + cur.branch] : []).concat(['q_' + cur.branch + '_' + cur.qi]), prefix + item.q);
  wireOpts(item.opts, function(o){ answer(item, o); });
  wireInput(function(v){
    var low = v.toLowerCase();
    var hit = null;
    item.opts.forEach(function(o){
      o.t.split(/\s+/).forEach(function(w){ if(w.length > 2 && low.indexOf(w.toLowerCase()) >= 0) hit = o; });
    });
    if(/مش عارف|معرفش/.test(low)) hit = {t:'مش عارف'};
    else if(!hit && /^(ايوه|أيوه|اه|نعم)/.test(low.trim())) hit = item.opts[0];
    else if(!hit && /^(لا|لأ)/.test(low.trim())) hit = item.opts[item.opts.length-1];
    if(hit) answer(item, hit);
    else { log(prefix + item.q, v); S.answersByBranch[cur.branch].push({t:v}); S.qpos++; stepQuestion(); }
  });
}
function answer(item, o){
  snapshot();
  var cur = S.queue[S.qpos];
  log((S.branches.length > 1 ? 'عن ' + TREES[cur.branch].label + ': ' : '') + item.q, o.t);
  S.answersByBranch[cur.branch].push(o);
  if(o.red) return showRed(o.red); /* خطر فوري: لا نكمل باقي الشكاوى */
  S.qpos++; stepQuestion();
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
    'اتصل بالإسعاف <a href="tel:123">123</a> فورًا أو روح أقرب طوارئ، وما تسوقش بنفسك وما تاخدش أدوية من نفسك.</div>' +
    summaryHtml() + '<div class="row"><button type="button" class="ghost" id="hAgain">ابدأ من الأول</button></div>' + replayRow());
  wireReplay(); speakKey(fem()?'red_f':'red','اللي قلته محتاج تقييم طارئ دلوقتي. اتصل بالإسعاف مية تلاتة وعشرين فورًا أو روح أقرب طوارئ.');
  wireSummary();
  document.getElementById('hAgain').onclick = showStart;
}
function showResult(){
  var r = decideAll(S.branches, S.answersByBranch);
  var d = r.primary;
  if(!d){
    render('<div class="result">ألف سلامة' + (S.name ? ' يا ' + esc(S.name) : '') + '.. من إجاباتك مفيش علامة تستدعي تخصص معين دلوقتي.</div>' +
      '<p class="note">خد راحتك واشرب مية وراقب نفسك. ولو ظهر وجع صدر ضاغط، أو ضيق نفس شديد، أو ضعف أو تنميل مفاجئ، أو نزيف مش بيقف، أو سخونية عالية مش بتنزل، راجع طوارئ أو اتصل بالإسعاف 123 فورًا. ولو الأعراض استمرت أو زادت، راجع طبيب.</p>' +
       '<div class="row"><button type="button" class="ghost" id="hAgain">ابدأ من الأول</button></div>' + replayRow() + summaryHtml());
    wireReplay(); speakKey(fem()?'reassure_f':'reassure', 'من إجاباتك مفيش علامة تستدعي تخصص معين دلوقتي. خد راحتك وراقب نفسك، ولو ظهرت أعراض شديدة اتصل بالإسعاف مية تلاتة وعشرين فورًا.');
    wireSummary();
    document.getElementById('hAgain').onclick = showStart;
    return;
  }
  var who = S.name ? ' يا ' + esc(S.name) : '';
  var extra = '';
  if(d.spec === 'نفسية') extra = '<p class="note">تخصص النفسية في الدليل محدود حاليًا؛ لو ما لقيتش مناسب، طبيب باطنة يقدر يبدأ معاك ويحولك.</p>';
  if(S.branches.indexOf('psych') >= 0){
    var ps = decide('psych', S.answersByBranch.psych || []).psychScore;
    if(ps <= 2) extra += '<p class="note">خد وقتك في الراحة والنوم، ولو الإحساس زاد أو طول، راجع طبيب. ولو جت لك أفكار تؤذي نفسك في أي وقت، اتصل بالإسعاف 123 فورًا.</p>';
  }
  if(r.combo) extra += '<p class="note">اجتماع وجع الصدر مع تنميل أو صداع أو ضيق نفس محتاج تقييم فوري، ولو زاد أو ظهر عرق بارد أو ضيق نفس، اتصل بالإسعاف 123 فورًا.</p>';
  var laterHtml = '';
  if(r.later.length){
    laterHtml = '<div class="q">وبعد كده، بالترتيب:</div><div class="opts">' + r.later.map(function(x,i){
      return '<button type="button" class="opt" data-later="'+i+'">طبيب ' + esc(x.spec) + ' ' + URG_TXT[x.urg] + ' (' + esc(x.labels.join('، ')) + ')</button>';
    }).join('') + '</div>';
  }
  render('<div class="result">ألف سلامة' + who + '.. ' + g('انت محتاج','انتي محتاجة') + ' طبيب ' + esc(d.spec) + ' ' + URG_TXT[d.urg] + '.</div>' + extra + laterHtml +
    '<div class="row"><button type="button" class="primary" id="hShow">شوف أطباء ' + esc(d.spec) + ' على الخريطة</button>' +
     '<button type="button" class="ghost" id="hAgain">ابدأ من الأول</button></div>' + replayRow() + summaryHtml());
  var keys = ['alf', fem()?'need_f':'need', SPEC_AUDIO[d.spec], 'urg' + d.urg];
  r.later.forEach(function(x){ keys.push('later', SPEC_AUDIO[x.spec], 'urg' + x.urg); });
  wireReplay(); speakSeq(keys, 'ألف سلامة' + (S.name ? ' يا ' + S.name : '') + '. ' + g('انت محتاج','انتي محتاجة') + ' طبيب ' + d.spec + ' ' + URG_TXT[d.urg]);
  wireSummary();
  document.getElementById('hAgain').onclick = showStart;
  document.getElementById('hShow').onclick = function(){ showSpecialty(d.spec); };
  body.querySelectorAll('[data-later]').forEach(function(b){
    b.onclick = function(){ showSpecialty(r.later[+b.getAttribute('data-later')].spec); };
  });
}
function cleanDisplay(t){ return String(t).replace(/الصنانة|صنانة/g,'المية'); }
function summaryText(){
  var lines = ['ملخص «حاسس بإيه؟» — دكتووور'];
  if(S.name) lines.push('الاسم: ' + S.name);
  S.log.forEach(function(l){ lines.push('• ' + cleanDisplay(l)); });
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
  if(S) speakKey('banned','أنا آسف. فيه ناس غيرك محتاجين الخدمة دي.');
  render('<div class="alert">أنا آسف.. فيه ناس غيرك محتاجين الخدمة دي.</div>' +
    '<p class="note">قسم «حاسس بإيه؟» متوقف على الجهاز ده. الدليل والخريطة شغالين عادي، ولو الحالة خطيرة اتصل بالإسعاف 123.</p>' + replayRow());
  wireReplay();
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
