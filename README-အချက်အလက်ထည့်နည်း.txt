Abhidhamma Web App ဖိုင်ခွဲထားပုံ

index.html — App စတင်ဖွင့်သည့်ဖိုင်
css/style.css — ဒီဇိုင်းနှင့် အရောင်များ
js/app.js — အဓိက App လုပ်ဆောင်ချက်များနှင့် အသံ/ဗီဒီယို လင့်များ
js/ui-extra.js — ထပ်ဆောင်း UI နှင့် helper functions
js/progress.js — မေးခွန်းဟောင်း လေ့လာမှုမှတ်တမ်းနှင့် ဆက်စပ်လုပ်ဆောင်ချက်များ
data/questions.js — လေ့ကျင့်ခန်းမေးခွန်းနှင့် မေးခွန်းဟောင်းများ
data/media.js — အသံ/ဗီဒီယို လင့်များ
data/pdfs.js — PDF စာအုပ်နှင့် ဖိုင်လင့်များ

မေးခွန်းအသစ်ထည့်ရန် data/questions.js ထဲရှိ EXAM_BANK သို့မဟုတ် PAST_EXAMS စာရင်းတွင် object အသစ်တစ်ခု ထည့်ပါ။ မေးခွန်းဟောင်း၏ field အမည်များ (level, levelName, sec, secName, year, q, a) ကို မူလပုံစံအတိုင်း ထားပါ။ မူရင်းစာအုပ်တွင် အဖြေမပါသည့် မေးခွန်းများကို အဖြေရှိသကဲ့သို့ မဖြည့်ပါနှင့်။

အသံ/ဗီဒီယိုအသစ်ထည့်ရန် data/media.js ထဲရှိ MEDIA_LIST စာရင်းတွင် object အသစ်ထည့်ပါ။ PDF အသစ်ထည့်ရန် data/pdfs.js ထဲရှိ PDF_LIST တွင် object အသစ်ထည့်ပါ။

TikTok public video လင့်များကို embed လုပ်ကြည့်နိုင်ရန် ထည့်ထားသည်။ Telegram/Viber လင့်များသည် အက်ပ် သို့မဟုတ် Browser တွင် ပြင်ပလင့်အဖြစ် ဖွင့်ပေးမည်။ Private သို့မဟုတ် embed ခွင့်မပြုသော content များကို တိုက်ရိုက်ပြသနိုင်မည်မဟုတ်ပါ။
