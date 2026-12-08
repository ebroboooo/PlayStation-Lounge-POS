==================== العربية ====================
نظام كاشير صالة البلايستيشن - يشتغل بدون إنترنت

التشغيل:
1) افتح الفولدر ده واضغط دبل كليك على START-POS.bat
2) هيفتح المتصفح على العنوان http://localhost:8089/ (سيب الشاشة السوداء مفتوحة طول ما بتشتغل. لو قفلتها السيستم يقف).
3) أول مرة هتفتح شاشة "أول تشغيل": اكتب كلمة مرور المدير وكلمة مرور الكاشير (6 حروف على الأقل، ومختلفين)،
   واضغط "حفظ وبدء التشغيل". الكلمتين بيتحفظوا على الجهاز ده بس (مشفّرين) — مش في البرنامج ولا على أي سيرفر.
   بعد كده ادخل بالكلمة اللي كتبتها. تغيير كلمة مرور المدير: الإعدادات > تغيير كلمة مرور المدير.
   تغيير كلمة مرور الكاشير: الإعدادات > كلمة مرور الكاشير.
   مفيش استرجاع لكلمة المرور: اكتبها في مكان آمن.
   الكاشير مش بيشوف الأرباح ولا لوحة التحكم ولا سجل العمليات، ومش بيمسح أصناف ولا عملاء ولا فواتير، ومش بيقفل المناوبة، والخصم بتاعه متحدد بـ 10% من الفاتورة.

قفل أجهزة اللعب (اختياري وتجريبي):
فولدر device-lock فيه برنامج صغير بيتحط على كل جهاز لعب: الشاشة بتتقفل لو مفيش جلسة شغالة،
وبتفتح أول ما الكاشير يبدأ الجلسة، وبتتقفل تاني أول ما الوقت يخلص أو الجلسة تتوقف.
محتاج Node.js على جهاز الكاشير وعلى كل جهاز لعب (تنزيل مرة واحدة من nodejs.org).
النسخة دي تجريبية: اتجربت على جهاز تطوير بس، وما اتجربتش لسه على Windows حقيقي. جربها على جهاز واحد الأول.
الشرح كامل بالعربي في device-lock/README-AR.md

ملحوظة أماننية (اقراها):
الأدوار (مدير / كاشير) متطبقة جوه واجهة البرنامج بس. أي حد فاتح المتصفح وعارف أدوات المطور (F12) يقدر يغيّر الدور لمدير.
ده مناسب لصالة الفريق فيها ثقة، ومش حماية ضد حد بيعرف يستخدم أدوات المطور. الحماية الحقيقية بتيجي في نسخة السيرفر (تسجيل دخول على السيرفر وصلاحيات على قاعدة البيانات).
عشان كده: كلمة مرور المدير متتشاركش، والجهاز يفضل في مكان مضمون، وخد نسخة احتياطية يومية.

فين البيانات؟
البيانات بتتحفظ جوه المتصفح على نفس الجهاز (IndexedDB) للعنوان localhost:8089. استخدم نفس المتصفح ونفس العنوان دايما.
لو مسحت بيانات المتصفح أو فورمات للجهاز البيانات هتروح.

النسخ الاحتياطي (مهم - يوميا):
الإعدادات > "تصدير نسخة احتياطية (ملف JSON)" وخزن الملف على فلاشة أو درايف.
للاسترجاع: الإعدادات > استيراد، واختار الملف.
(ملحوظة: كلمة المرور ما بتتخزنش في الملف ولا بتتغير بالاسترجاع.)
الاسترجاع بيسألك تحذير الأول ويقولك الملف فيه إيه، لأن الاسترجاع بيمسح بيانات الجهاز ويستبدلها.
لما تعدي ٧ أيام من غير نسخة، لوحة التحكم بتفكرك بزرار واحد ينزّل النسخة.

شاشات جديدة:
- "حساب آجل": حساب لكل عميل، اللي عليه كام، وكل حركة، وتسديد.
- عند الدفع فيه اختيار "آجل" عشان تحط الفاتورة على حساب العميل بدل الدرج.
- "تقرير نهاية اليوم (Z)" من لوحة التحكم: مبيعات اليوم، كاش/بطاقة/محفظة/آجل، عدد الجلسات، الساعات، أكثر الأصناف، والفرق في النقدية. يتطبع ويتنسخ.

لو حصلت أي مشكلة في البرنامج، هتظهر شاشة فيها زرار "انسخ رسالة الخطأ" بينسخ تفاصيل المشكلة تبعتها للمطوّر على واتساب.

==================== English ====================
PlayStation Lounge POS - works offline

Start:
1) Open this folder and double-click START-POS.bat
2) Your browser opens http://localhost:8089/ . Keep the black window open while you work; closing it stops the system.
3) The first run shows a setup screen: choose a manager password and a cashier password (6+ characters, different from each other)
   and press "Save and start". Both are hashed and stored on this PC only - never in the program, never on a server.
   After that, sign in with the password you chose. Change the manager password in Settings > Change Admin Password;
   change the cashier password in Settings > Cashier Password. There is no password recovery, so write them down.
   The cashier cannot see revenue, the dashboard or the audit log, cannot delete items, customers or receipts, cannot close the shift, and their discount is capped at 10% of the bill.

Security note (please read):
The manager/cashier roles are enforced inside the app's interface only. Anyone who opens the browser and knows the developer tools (F12) can switch the role to manager.
That is fine for a lounge with a trusted team, but it is not protection against someone who knows their way around devtools. Real enforcement comes with a server version (server-side login and database permissions).
So: do not share the manager password, keep the PC in a safe place, and take the daily backup.

Where is the data?
Data is stored inside the browser on this PC (IndexedDB) for the address localhost:8089. Always use the same browser and the same address.
Clearing browser data or reformatting the PC erases it.

Backup (do it daily):
Settings > "Export backup file (JSON)", save the file to a USB stick or drive.
Restore: Settings > Import, pick the file.
(The admin password is not stored in the backup file and is not changed by a restore.)
A restore shows a warning first with what the file contains, because it replaces everything on this PC.
If 7 days pass with no backup, the dashboard reminds you with a one-click button.

New screens:
- "Customer tabs": a running account per customer, who owes what, every entry, and settling.
- At checkout, a fourth payment option puts the bill on the customer's account instead of the drawer.
- "End of day (Z)" from the dashboard: today's sales, cash/card/wallet/tab, sessions, hours, top items and the cash difference. Printable and copyable.

If the app ever hits an error, a screen appears with "Copy error message", which copies the details so the owner can send them to the developer on WhatsApp.

This offline copy has no time limit (only the online demo is 10 minutes).

The zip contains 11 files (the app/ folder with 8 files, plus START-POS.bat, serve.ps1 and this README.txt).

Requirements: Windows 10/11 (uses built-in PowerShell). No Node.js or internet needed.
