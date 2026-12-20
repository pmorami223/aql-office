# عقل | AQL — مقر Rami Media

شركة يديرها فريق من موظفين افتراضيين بالذكاء الاصطناعي (19 وكيلًا)، مع مقر ثلاثي الأبعاد تفاعلي ولوحة قيادة.

## المحتوى

| المسار | الوصف |
|---|---|
| `office/index.html` | المقر ثلاثي الأبعاد ولوحة القيادة (Three.js مجمّع في الملف) |
| `office/enhance.js` | الطبقة الواقعية: أثاث وخامات وإطلالة الدوحة ولوحة شعار «عقل» وإضاءة |
| `office/people.js` | الموظفون الواقعيون المتحركون (جلوس، مشي، وقوف) |
| `office/assets/` | الخامات والنماذج ثلاثية الأبعاد (مولّدة في Higgsfield) |
| `CLAUDE.md` | سياق الشركة وقواعد الحوكمة |
| `docs/` | الهوية، وإدارة المهام، وإنتاج المحتوى، والأدوات، والأعمال المعلّقة |

## التشغيل

الصفحة تحمّل ملفاتها بـ `fetch`، فلا تعمل بفتحها مباشرة من القرص (`file://`). شغّل خادمًا محليًا:

```bash
cd office
python -m http.server 8000
```

ثم افتح `http://localhost:8000/#office` في Chrome أو Edge.

- المحادثة مع الموظفين والاجتماعات وحفظ البيانات تعمل فقط داخل نسخة المقر على Claude، لأنها تعتمد على خدمات Claude.
- زر «جودة عالية / عادية» في الشريط العلوي يبدّل بين العرض الواقعي والعرض الخفيف.

## الحوكمة

لا يُنشر ولا يُرسل ولا يُصرف أي شيء دون موافقة صريحة من المالك. التفاصيل في `CLAUDE.md`.

---

**AQL (عقل) — Rami Media HQ.** An AI-run company of 19 virtual agents, with an interactive Three.js 3D office and dashboard. Serve `office/` with any static server and open `/#office`. Chat, meetings and saved data work only inside the Claude-hosted version.
