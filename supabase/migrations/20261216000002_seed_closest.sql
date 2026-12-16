-- Starter question pack for الأقرب صح (closest number wins).
-- Stable, well-documented facts only; "تقريبًا" marks rounded targets.
-- Review before a public launch; the admin dashboard will replace hand-written seeds.

with seed (prompt, category, difficulty, unit, target, source) as (
  values
    ('كم عدد سور القرآن الكريم؟', 'ثقافة عامة', 'easy', 'سورة', 114, 'المصحف الشريف'),
    ('كم يبلغ ارتفاع برج خليفة؟', 'جغرافيا', 'medium', 'متر', 828, 'Burj Khalifa official'),
    ('في أي سنة افتُتحت قناة السويس للملاحة؟', 'تاريخ', 'medium', 'سنة', 1869, 'Suez Canal Authority'),
    ('كم عدد الدول الأعضاء في جامعة الدول العربية؟', 'جغرافيا', 'easy', 'دولة', 22, 'Arab League'),
    ('كم يبلغ طول نهر النيل تقريبًا؟', 'جغرافيا', 'hard', 'كيلومتر', 6650, 'Encyclopaedia Britannica'),
    ('كم عدد عظام جسم الإنسان البالغ؟', 'علوم', 'medium', 'عظمة', 206, 'Encyclopaedia Britannica'),
    ('في أي سنة أُقيمت أول بطولة لكأس العالم لكرة القدم؟', 'رياضة', 'medium', 'سنة', 1930, 'FIFA'),
    ('كم كان ارتفاع الهرم الأكبر بالجيزة عند بنائه تقريبًا؟', 'تاريخ', 'hard', 'متر', 146, 'Encyclopaedia Britannica'),
    ('كم عدد مفاتيح البيانو القياسي؟', 'ثقافة عامة', 'medium', 'مفتاح', 88, 'Steinway & Sons'),
    ('في أي سنة هبط الإنسان على سطح القمر لأول مرة؟', 'علوم', 'easy', 'سنة', 1969, 'NASA'),
    ('كم دقيقة في اليوم الواحد؟', 'ثقافة عامة', 'easy', 'دقيقة', 1440, 'حساب'),
    ('كم يبلغ ارتفاع قمة إيفرست تقريبًا؟', 'جغرافيا', 'hard', 'متر', 8849, 'Nepal/China survey 2020'),
    ('في أي سنة أُعلن توحيد المملكة العربية السعودية باسمها الحالي؟', 'تاريخ', 'medium', 'سنة', 1932, 'Saudi National Day'),
    ('كم عدد كواكب المجموعة الشمسية؟', 'علوم', 'easy', 'كوكب', 8, 'IAU 2006'),
    ('كم درجة غليان الماء عند مستوى سطح البحر بالفهرنهايت؟', 'علوم', 'medium', 'درجة فهرنهايت', 212, 'Physical constant'),
    ('كم عدد حروف الأبجدية العربية؟', 'ثقافة عامة', 'easy', 'حرف', 28, 'Arabic alphabet'),
    ('كم تبلغ سرعة الضوء في الفراغ تقريبًا؟', 'علوم', 'hard', 'كيلومتر في الثانية', 299792, 'SI definition'),
    ('في أي سنة افتُتح برج إيفل؟', 'تاريخ', 'medium', 'سنة', 1889, 'Tour Eiffel official'),
    ('كم عدد أسنان الإنسان البالغ الدائمة؟', 'علوم', 'easy', 'سن', 32, 'Encyclopaedia Britannica'),
    ('كم منتخبًا يشارك في نهائيات كأس العالم 2026؟', 'رياضة', 'medium', 'منتخب', 48, 'FIFA'),
    ('في أي سنة بدأ البث التلفزيوني في مصر؟', 'تاريخ', 'hard', 'سنة', 1960, 'Egyptian Radio and Television Union'),
    ('كم ثانية في الساعة الواحدة؟', 'ثقافة عامة', 'easy', 'ثانية', 3600, 'حساب'),
    ('كم عدد لاعبي فريقي كرة القدم معًا داخل الملعب عند بداية المباراة؟', 'رياضة', 'easy', 'لاعب', 22, 'IFAB Laws of the Game'),
    ('كم يبلغ عدد قلوب الأخطبوط؟', 'علوم', 'medium', 'قلب', 3, 'Encyclopaedia Britannica')
), inserted as (
  insert into public.questions (game_type, prompt, category, difficulty, numeric_unit, source, status)
  select 'closest', prompt, category, difficulty, unit, source, 'published' from seed
  returning id, prompt
)
insert into public.private_answer_keys (question_id, numeric_target)
select i.id, s.target from inserted i join seed s using (prompt);
