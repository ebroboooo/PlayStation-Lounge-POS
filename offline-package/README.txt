==================== العربية ====================
نظام كاشير صالة البلايستيشن - يشتغل بدون إنترنت

التشغيل:
1) افتح الفولدر ده واضغط دبل كليك على START-POS.bat
2) هيفتح المتصفح على العنوان http://localhost:8089/ (سيب الشاشة السوداء مفتوحة طول ما بتشتغل. لو قفلتها السيستم يقف).
3) أول مرة: اضغط "مدير النظام" وهيطلب منك تختار كلمة مرور خاصة بيك. مفيش كلمة مرور جاهزة.
   تغيير كلمة المرور بعد كده: من الإعدادات > تغيير كلمة مرور المدير.

فين البيانات؟
البيانات بتتحفظ جوه المتصفح على نفس الجهاز (IndexedDB) للعنوان localhost:8089. استخدم نفس المتصفح ونفس العنوان دايما.
لو مسحت بيانات المتصفح أو فورمات للجهاز البيانات هتروح.

النسخ الاحتياطي (مهم - يوميا):
الإعدادات > "تصدير نسخة احتياطية (ملف JSON)" وخزن الملف على فلاشة أو درايف.
للاسترجاع: الإعدادات > استيراد، واختار الملف.
(ملحوظة: كلمة المرور ما بتتخزنش في الملف ولا بتتغير بالاسترجاع.)

==================== English ====================
PlayStation Lounge POS - works offline

Start:
1) Open this folder and double-click START-POS.bat
2) Your browser opens http://localhost:8089/ . Keep the black window open while you work; closing it stops the system.
3) First time: click "Admin" and choose your own password. There is no default password.
   Change it later in Settings > Change Admin Password.

Where is the data?
Data is stored inside the browser on this PC (IndexedDB) for the address localhost:8089. Always use the same browser and the same address.
Clearing browser data or reformatting the PC erases it.

Backup (do it daily):
Settings > "Export backup file (JSON)", save the file to a USB stick or drive.
Restore: Settings > Import, pick the file.
(The admin password is not stored in the backup file and is not changed by a restore.)

Requirements: Windows 10/11 (uses built-in PowerShell). No Node.js or internet needed.
