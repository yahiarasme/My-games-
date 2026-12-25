-- Public unique-answer pool. Preserve existing editorial changes on replay.
do $seed$
declare
  item jsonb;
  checked jsonb;
  qid uuid;
begin
  perform pg_advisory_xact_lock(hashtext('unique-dec25-16'));
  for item in select value from jsonb_array_elements($questions$
[
  {
    "prompt": "حاجة بتلاقيها في درج أي بيت مصري",
    "game_type": "unique_answer",
    "difficulty": "easy",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "قلم",
        "aliases": [
          "أقلام"
        ]
      },
      {
        "answer": "مفتاح",
        "aliases": [
          "مفاتيح"
        ]
      },
      {
        "answer": "فلوس",
        "aliases": [
          "نقود"
        ]
      },
      {
        "answer": "شاحن",
        "aliases": []
      },
      {
        "answer": "بطارية",
        "aliases": [
          "بطاريات",
          "حجارة"
        ]
      },
      {
        "answer": "زرار",
        "aliases": [
          "زراير"
        ]
      },
      {
        "answer": "إبرة",
        "aliases": [
          "إبر"
        ]
      },
      {
        "answer": "خيط",
        "aliases": []
      },
      {
        "answer": "مقص",
        "aliases": []
      },
      {
        "answer": "أستك",
        "aliases": []
      },
      {
        "answer": "مسمار",
        "aliases": [
          "مسامير"
        ]
      },
      {
        "answer": "ريموت",
        "aliases": []
      },
      {
        "answer": "ورق",
        "aliases": []
      },
      {
        "answer": "إيصالات",
        "aliases": [
          "إيصال"
        ]
      },
      {
        "answer": "كابل",
        "aliases": [
          "كابلات",
          "وصلة"
        ]
      },
      {
        "answer": "صور",
        "aliases": [
          "صورة"
        ]
      },
      {
        "answer": "ولاعة",
        "aliases": []
      },
      {
        "answer": "بكرة لزق",
        "aliases": [
          "سلوتيب"
        ]
      },
      {
        "answer": "دبوس",
        "aliases": [
          "دبابيس"
        ]
      },
      {
        "answer": "ضمان",
        "aliases": [
          "ضمانات"
        ]
      },
      {
        "answer": "سماعات",
        "aliases": []
      },
      {
        "answer": "مفك",
        "aliases": []
      },
      {
        "answer": "مشط",
        "aliases": []
      },
      {
        "answer": "مناديل",
        "aliases": []
      },
      {
        "answer": "أدوية",
        "aliases": [
          "دواء"
        ]
      },
      {
        "answer": "عملة",
        "aliases": [
          "عملات"
        ]
      },
      {
        "answer": "نضارة",
        "aliases": []
      },
      {
        "answer": "ساعة",
        "aliases": []
      },
      {
        "answer": "فلاشة",
        "aliases": []
      }
    ]
  },
  {
    "prompt": "حاجة بتتباع عند بتاع الفول والطعمية",
    "game_type": "unique_answer",
    "difficulty": "easy",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "فول",
        "aliases": []
      },
      {
        "answer": "طعمية",
        "aliases": [
          "فلافل"
        ]
      },
      {
        "answer": "بطاطس",
        "aliases": [
          "بطاطس محمرة"
        ]
      },
      {
        "answer": "باذنجان",
        "aliases": [
          "بتنجان"
        ]
      },
      {
        "answer": "بيض",
        "aliases": []
      },
      {
        "answer": "مسقعة",
        "aliases": []
      },
      {
        "answer": "جبنة",
        "aliases": []
      },
      {
        "answer": "شكشوكة",
        "aliases": []
      },
      {
        "answer": "مخلل",
        "aliases": [
          "طرشي"
        ]
      },
      {
        "answer": "سلطة",
        "aliases": []
      },
      {
        "answer": "بابا غنوج",
        "aliases": []
      },
      {
        "answer": "عيش",
        "aliases": [
          "خبز"
        ]
      },
      {
        "answer": "طحينة",
        "aliases": []
      },
      {
        "answer": "بسطرمة",
        "aliases": []
      },
      {
        "answer": "شيبسي",
        "aliases": []
      },
      {
        "answer": "عجة",
        "aliases": []
      },
      {
        "answer": "شاي",
        "aliases": []
      },
      {
        "answer": "مياه",
        "aliases": [
          "مية"
        ]
      },
      {
        "answer": "سقعة",
        "aliases": [
          "بيبسي"
        ]
      },
      {
        "answer": "فتة فول",
        "aliases": []
      },
      {
        "answer": "جبنة مقلية",
        "aliases": []
      }
    ]
  },
  {
    "prompt": "حاجة ممكن تلاقيها في علبة بسكويت",
    "game_type": "unique_answer",
    "difficulty": "easy",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "بسكويت",
        "aliases": [
          "بسكوت"
        ]
      },
      {
        "answer": "إبرة",
        "aliases": [
          "إبر",
          "إبر خياطة"
        ]
      },
      {
        "answer": "خيط",
        "aliases": [
          "خيوط"
        ]
      },
      {
        "answer": "عدة خياطة",
        "aliases": [
          "أدوات خياطة"
        ]
      },
      {
        "answer": "زرار",
        "aliases": [
          "زراير"
        ]
      },
      {
        "answer": "فلوس",
        "aliases": [
          "نقود"
        ]
      },
      {
        "answer": "أدوية",
        "aliases": [
          "دواء"
        ]
      },
      {
        "answer": "مسامير",
        "aliases": [
          "مسمار"
        ]
      },
      {
        "answer": "صور",
        "aliases": [
          "صورة"
        ]
      },
      {
        "answer": "إيصالات",
        "aliases": []
      },
      {
        "answer": "دبابيس",
        "aliases": [
          "دبوس"
        ]
      },
      {
        "answer": "دهب",
        "aliases": [
          "ذهب"
        ]
      },
      {
        "answer": "مقص",
        "aliases": []
      },
      {
        "answer": "مفاتيح",
        "aliases": []
      },
      {
        "answer": "متر خياطة",
        "aliases": []
      },
      {
        "answer": "سوستة",
        "aliases": [
          "سوست"
        ]
      },
      {
        "answer": "كحك",
        "aliases": []
      },
      {
        "answer": "بيتي فور",
        "aliases": []
      },
      {
        "answer": "غريبة",
        "aliases": []
      },
      {
        "answer": "شوكولاتة",
        "aliases": []
      },
      {
        "answer": "بواقي بسكويت",
        "aliases": [
          "فتافيت"
        ]
      },
      {
        "answer": "عملات",
        "aliases": []
      }
    ]
  },
  {
    "prompt": "حاجة بيعدّي بيها بياع في الشارع وبينادي عليها",
    "game_type": "unique_answer",
    "difficulty": "easy",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "أنابيب",
        "aliases": [
          "أنبوبة",
          "أنبوبة بوتاجاز"
        ]
      },
      {
        "answer": "بطاطا",
        "aliases": []
      },
      {
        "answer": "عرقسوس",
        "aliases": []
      },
      {
        "answer": "فول",
        "aliases": []
      },
      {
        "answer": "خضار",
        "aliases": []
      },
      {
        "answer": "فاكهة",
        "aliases": []
      },
      {
        "answer": "عيش",
        "aliases": [
          "خبز"
        ]
      },
      {
        "answer": "غزل البنات",
        "aliases": []
      },
      {
        "answer": "ترمس",
        "aliases": []
      },
      {
        "answer": "ذرة",
        "aliases": [
          "درة"
        ]
      },
      {
        "answer": "بطيخ",
        "aliases": []
      },
      {
        "answer": "طماطم",
        "aliases": []
      },
      {
        "answer": "بطاطس",
        "aliases": []
      },
      {
        "answer": "بصل",
        "aliases": []
      },
      {
        "answer": "ثوم",
        "aliases": [
          "توم"
        ]
      },
      {
        "answer": "سمك",
        "aliases": []
      },
      {
        "answer": "لبن",
        "aliases": []
      },
      {
        "answer": "تين شوكي",
        "aliases": []
      },
      {
        "answer": "روبابيكيا",
        "aliases": [
          "بيكيا"
        ]
      },
      {
        "answer": "عسل",
        "aliases": []
      },
      {
        "answer": "برتقال",
        "aliases": []
      },
      {
        "answer": "ليمون",
        "aliases": []
      },
      {
        "answer": "مانجا",
        "aliases": []
      },
      {
        "answer": "فراولة",
        "aliases": []
      },
      {
        "answer": "جرجير",
        "aliases": []
      },
      {
        "answer": "خيار",
        "aliases": []
      },
      {
        "answer": "بلح",
        "aliases": []
      },
      {
        "answer": "منظفات",
        "aliases": []
      },
      {
        "answer": "مقشات",
        "aliases": []
      },
      {
        "answer": "سميط",
        "aliases": []
      },
      {
        "answer": "آيس كريم",
        "aliases": [
          "جيلاتي"
        ]
      }
    ]
  },
  {
    "prompt": "حاجة ممكن تستلفها من جارك",
    "game_type": "unique_answer",
    "difficulty": "easy",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "سكر",
        "aliases": []
      },
      {
        "answer": "ملح",
        "aliases": []
      },
      {
        "answer": "زيت",
        "aliases": []
      },
      {
        "answer": "شاي",
        "aliases": []
      },
      {
        "answer": "سلم",
        "aliases": []
      },
      {
        "answer": "شنيور",
        "aliases": []
      },
      {
        "answer": "مفك",
        "aliases": []
      },
      {
        "answer": "كرسي",
        "aliases": [
          "كراسي"
        ]
      },
      {
        "answer": "شاحن",
        "aliases": []
      },
      {
        "answer": "كبريت",
        "aliases": []
      },
      {
        "answer": "حلة",
        "aliases": []
      },
      {
        "answer": "فلوس",
        "aliases": []
      },
      {
        "answer": "دقيق",
        "aliases": []
      },
      {
        "answer": "بيض",
        "aliases": []
      },
      {
        "answer": "لبن",
        "aliases": []
      },
      {
        "answer": "عيش",
        "aliases": []
      },
      {
        "answer": "مياه",
        "aliases": [
          "مية"
        ]
      },
      {
        "answer": "زرادية",
        "aliases": []
      },
      {
        "answer": "بنسة",
        "aliases": []
      },
      {
        "answer": "شاكوش",
        "aliases": []
      },
      {
        "answer": "وصلة كهربا",
        "aliases": [
          "مشترك"
        ]
      },
      {
        "answer": "مكنسة",
        "aliases": []
      },
      {
        "answer": "مكواة",
        "aliases": [
          "مكوة"
        ]
      },
      {
        "answer": "ترابيزة",
        "aliases": []
      },
      {
        "answer": "طبق",
        "aliases": []
      },
      {
        "answer": "كوباية",
        "aliases": []
      },
      {
        "answer": "مقص",
        "aliases": []
      },
      {
        "answer": "سكينة",
        "aliases": []
      },
      {
        "answer": "فتاحة",
        "aliases": []
      },
      {
        "answer": "صينية",
        "aliases": []
      },
      {
        "answer": "مفتاح إنجليزي",
        "aliases": []
      },
      {
        "answer": "طلمبة",
        "aliases": []
      },
      {
        "answer": "كابل",
        "aliases": []
      },
      {
        "answer": "إبرة",
        "aliases": []
      },
      {
        "answer": "خيط",
        "aliases": []
      },
      {
        "answer": "قهوة",
        "aliases": []
      },
      {
        "answer": "لمبة",
        "aliases": []
      }
    ]
  },
  {
    "prompt": "اسم ولد من غير حرف الألف ولا الميم",
    "game_type": "unique_answer",
    "difficulty": "easy",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "يوسف",
        "aliases": []
      },
      {
        "answer": "يحيى",
        "aliases": []
      },
      {
        "answer": "حسن",
        "aliases": []
      },
      {
        "answer": "حسين",
        "aliases": []
      },
      {
        "answer": "شريف",
        "aliases": []
      },
      {
        "answer": "وليد",
        "aliases": []
      },
      {
        "answer": "سعيد",
        "aliases": []
      },
      {
        "answer": "زيد",
        "aliases": []
      },
      {
        "answer": "بدر",
        "aliases": []
      },
      {
        "answer": "سيف",
        "aliases": []
      },
      {
        "answer": "بكر",
        "aliases": []
      },
      {
        "answer": "طه",
        "aliases": []
      },
      {
        "answer": "نوح",
        "aliases": []
      },
      {
        "answer": "علي",
        "aliases": []
      },
      {
        "answer": "عزيز",
        "aliases": []
      },
      {
        "answer": "خليل",
        "aliases": []
      },
      {
        "answer": "نبيل",
        "aliases": []
      },
      {
        "answer": "فريد",
        "aliases": []
      },
      {
        "answer": "فهد",
        "aliases": []
      },
      {
        "answer": "سعد",
        "aliases": []
      },
      {
        "answer": "حبيب",
        "aliases": []
      },
      {
        "answer": "جبر",
        "aliases": []
      },
      {
        "answer": "فتحي",
        "aliases": []
      },
      {
        "answer": "صبحي",
        "aliases": []
      },
      {
        "answer": "رشدي",
        "aliases": []
      },
      {
        "answer": "يسري",
        "aliases": []
      },
      {
        "answer": "لطفي",
        "aliases": []
      },
      {
        "answer": "شكري",
        "aliases": []
      },
      {
        "answer": "صبري",
        "aliases": []
      },
      {
        "answer": "سيد",
        "aliases": []
      },
      {
        "answer": "عدي",
        "aliases": []
      },
      {
        "answer": "رفعت",
        "aliases": []
      },
      {
        "answer": "عزت",
        "aliases": []
      },
      {
        "answer": "توفيق",
        "aliases": []
      },
      {
        "answer": "شعيب",
        "aliases": []
      },
      {
        "answer": "يونس",
        "aliases": []
      },
      {
        "answer": "ربيع",
        "aliases": []
      },
      {
        "answer": "جورج",
        "aliases": []
      },
      {
        "answer": "لؤي",
        "aliases": []
      },
      {
        "answer": "قصي",
        "aliases": []
      },
      {
        "answer": "شوقي",
        "aliases": []
      },
      {
        "answer": "بشير",
        "aliases": []
      },
      {
        "answer": "نجيب",
        "aliases": []
      },
      {
        "answer": "سهيب",
        "aliases": []
      },
      {
        "answer": "حذيفة",
        "aliases": []
      },
      {
        "answer": "خضر",
        "aliases": []
      },
      {
        "answer": "صفوت",
        "aliases": []
      },
      {
        "answer": "صهيب",
        "aliases": []
      }
    ]
  },
  {
    "prompt": "كلمة عربية كل حروفها عليها نقط",
    "game_type": "unique_answer",
    "difficulty": "easy",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "بيت",
        "aliases": []
      },
      {
        "answer": "بنت",
        "aliases": []
      },
      {
        "answer": "تين",
        "aliases": []
      },
      {
        "answer": "نبت",
        "aliases": []
      },
      {
        "answer": "ثبت",
        "aliases": []
      },
      {
        "answer": "نبي",
        "aliases": []
      },
      {
        "answer": "بث",
        "aliases": []
      },
      {
        "answer": "بين",
        "aliases": []
      },
      {
        "answer": "جفن",
        "aliases": []
      },
      {
        "answer": "خشن",
        "aliases": []
      },
      {
        "answer": "نجيب",
        "aliases": []
      },
      {
        "answer": "في",
        "aliases": []
      },
      {
        "answer": "بن",
        "aliases": []
      },
      {
        "answer": "فن",
        "aliases": []
      },
      {
        "answer": "جنب",
        "aliases": []
      },
      {
        "answer": "جبن",
        "aliases": []
      },
      {
        "answer": "جين",
        "aliases": []
      },
      {
        "answer": "جني",
        "aliases": []
      },
      {
        "answer": "جيب",
        "aliases": []
      },
      {
        "answer": "خبز",
        "aliases": []
      },
      {
        "answer": "خفت",
        "aliases": []
      },
      {
        "answer": "خنق",
        "aliases": []
      },
      {
        "answer": "زيت",
        "aliases": []
      },
      {
        "answer": "زين",
        "aliases": []
      },
      {
        "answer": "زفت",
        "aliases": []
      },
      {
        "answer": "شيخ",
        "aliases": []
      },
      {
        "answer": "شيب",
        "aliases": []
      },
      {
        "answer": "شين",
        "aliases": []
      },
      {
        "answer": "غيب",
        "aliases": []
      },
      {
        "answer": "غيبة",
        "aliases": []
      },
      {
        "answer": "قن",
        "aliases": []
      },
      {
        "answer": "نقش",
        "aliases": []
      },
      {
        "answer": "نفي",
        "aliases": []
      },
      {
        "answer": "نفخ",
        "aliases": []
      },
      {
        "answer": "ثقب",
        "aliases": []
      },
      {
        "answer": "ثني",
        "aliases": []
      },
      {
        "answer": "بني",
        "aliases": []
      },
      {
        "answer": "بخت",
        "aliases": []
      },
      {
        "answer": "جثث",
        "aliases": []
      },
      {
        "answer": "يثبت",
        "aliases": []
      },
      {
        "answer": "يجيب",
        "aliases": []
      },
      {
        "answer": "ينبت",
        "aliases": []
      },
      {
        "answer": "ينفي",
        "aliases": []
      },
      {
        "answer": "يخفي",
        "aliases": []
      },
      {
        "answer": "يغيب",
        "aliases": []
      },
      {
        "answer": "يخيب",
        "aliases": []
      },
      {
        "answer": "يقف",
        "aliases": []
      }
    ]
  },
  {
    "prompt": "كلمة من ٣ حروف لو حطيت ألف أو همزة على ألف في أولها تبقى كلمة تانية",
    "game_type": "unique_answer",
    "difficulty": "easy",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "حمد",
        "aliases": []
      },
      {
        "answer": "كرم",
        "aliases": []
      },
      {
        "answer": "حسن",
        "aliases": []
      },
      {
        "answer": "مين",
        "aliases": []
      },
      {
        "answer": "مير",
        "aliases": []
      },
      {
        "answer": "سلم",
        "aliases": []
      },
      {
        "answer": "علم",
        "aliases": []
      },
      {
        "answer": "كبر",
        "aliases": []
      },
      {
        "answer": "صغر",
        "aliases": []
      },
      {
        "answer": "بيض",
        "aliases": []
      },
      {
        "answer": "حمر",
        "aliases": []
      },
      {
        "answer": "خضر",
        "aliases": []
      },
      {
        "answer": "صفر",
        "aliases": []
      },
      {
        "answer": "سود",
        "aliases": []
      },
      {
        "answer": "زرق",
        "aliases": []
      },
      {
        "answer": "جمل",
        "aliases": []
      },
      {
        "answer": "فضل",
        "aliases": []
      },
      {
        "answer": "قرب",
        "aliases": []
      },
      {
        "answer": "بعد",
        "aliases": []
      },
      {
        "answer": "قوى",
        "aliases": []
      },
      {
        "answer": "خرج",
        "aliases": []
      },
      {
        "answer": "دخل",
        "aliases": []
      },
      {
        "answer": "رسل",
        "aliases": []
      },
      {
        "answer": "كتب",
        "aliases": []
      },
      {
        "answer": "عين",
        "aliases": []
      },
      {
        "answer": "طيب",
        "aliases": []
      },
      {
        "answer": "سرع",
        "aliases": []
      },
      {
        "answer": "سعد",
        "aliases": []
      },
      {
        "answer": "كمل",
        "aliases": []
      },
      {
        "answer": "جبر",
        "aliases": []
      },
      {
        "answer": "قدم",
        "aliases": []
      },
      {
        "answer": "فقر",
        "aliases": []
      },
      {
        "answer": "على",
        "aliases": []
      },
      {
        "answer": "حلى",
        "aliases": []
      },
      {
        "answer": "برد",
        "aliases": []
      },
      {
        "answer": "عرض",
        "aliases": []
      },
      {
        "answer": "شرف",
        "aliases": []
      }
    ]
  },
  {
    "prompt": "سورة من القرآن اسمها اسم حيوان أو حشرة",
    "game_type": "unique_answer",
    "difficulty": "hard",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "البقرة",
        "aliases": []
      },
      {
        "answer": "النحل",
        "aliases": []
      },
      {
        "answer": "النمل",
        "aliases": []
      },
      {
        "answer": "العنكبوت",
        "aliases": []
      },
      {
        "answer": "الفيل",
        "aliases": []
      }
    ]
  },
  {
    "prompt": "حاجة ربنا خلقها وذُكر عددها صراحةً في القرآن",
    "game_type": "unique_answer",
    "difficulty": "medium",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "السماوات",
        "aliases": [
          "سماوات",
          "السموات"
        ]
      },
      {
        "answer": "الشهور",
        "aliases": [
          "الأشهر",
          "شهور السنة"
        ]
      },
      {
        "answer": "أبواب جهنم",
        "aliases": [
          "أبواب النار"
        ]
      },
      {
        "answer": "خزنة النار",
        "aliases": [
          "خزنة جهنم"
        ]
      },
      {
        "answer": "عيون الماء",
        "aliases": [
          "عيون موسى",
          "العيون"
        ]
      },
      {
        "answer": "حملة العرش يوم القيامة",
        "aliases": [
          "حملة العرش"
        ]
      },
      {
        "answer": "الأشهر الحرم",
        "aliases": []
      },
      {
        "answer": "الكواكب في رؤيا يوسف",
        "aliases": [
          "الكواكب"
        ]
      },
      {
        "answer": "نقباء بني إسرائيل",
        "aliases": [
          "النقباء"
        ]
      },
      {
        "answer": "الأسباط",
        "aliases": [
          "أسباط بني إسرائيل"
        ]
      },
      {
        "answer": "سنابل",
        "aliases": [
          "السنابل"
        ]
      },
      {
        "answer": "البقرات",
        "aliases": [
          "بقرات"
        ]
      },
      {
        "answer": "النعاج",
        "aliases": [
          "نعاج"
        ]
      }
    ]
  },
  {
    "prompt": "سورة اسمها مرتبط بوقت من اليوم",
    "game_type": "unique_answer",
    "difficulty": "hard",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "الفجر",
        "aliases": []
      },
      {
        "answer": "الضحى",
        "aliases": []
      },
      {
        "answer": "العصر",
        "aliases": []
      },
      {
        "answer": "الليل",
        "aliases": []
      },
      {
        "answer": "الفلق",
        "aliases": []
      }
    ]
  },
  {
    "prompt": "نبي وردت قصته مع حيوان",
    "game_type": "unique_answer",
    "difficulty": "medium",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "سليمان",
        "aliases": []
      },
      {
        "answer": "يونس",
        "aliases": []
      },
      {
        "answer": "صالح",
        "aliases": []
      },
      {
        "answer": "نوح",
        "aliases": []
      },
      {
        "answer": "موسى",
        "aliases": []
      },
      {
        "answer": "يوسف",
        "aliases": []
      },
      {
        "answer": "إبراهيم",
        "aliases": []
      },
      {
        "answer": "إسماعيل",
        "aliases": []
      },
      {
        "answer": "محمد",
        "aliases": [
          "النبي محمد",
          "رسول الله"
        ]
      },
      {
        "answer": "داود",
        "aliases": []
      },
      {
        "answer": "آدم",
        "aliases": []
      },
      {
        "answer": "يعقوب",
        "aliases": []
      },
      {
        "answer": "عيسى",
        "aliases": []
      },
      {
        "answer": "أيوب",
        "aliases": []
      }
    ]
  },
  {
    "prompt": "دولة عربية ليها حدود برية مع ٤ دول أو أكتر، مع احتساب فلسطين والصحراء الغربية",
    "game_type": "unique_answer",
    "difficulty": "hard",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "مصر",
        "aliases": []
      },
      {
        "answer": "السعودية",
        "aliases": [
          "المملكة العربية السعودية"
        ]
      },
      {
        "answer": "العراق",
        "aliases": []
      },
      {
        "answer": "سوريا",
        "aliases": [
          "سورية"
        ]
      },
      {
        "answer": "الأردن",
        "aliases": []
      },
      {
        "answer": "السودان",
        "aliases": []
      },
      {
        "answer": "الجزائر",
        "aliases": []
      },
      {
        "answer": "ليبيا",
        "aliases": []
      },
      {
        "answer": "موريتانيا",
        "aliases": []
      }
    ]
  },
  {
    "prompt": "دولة عاصمتها مش أكبر مدينة فيها من حيث السكان",
    "game_type": "unique_answer",
    "difficulty": "easy",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "أمريكا",
        "aliases": [
          "الولايات المتحدة",
          "الولايات المتحدة الأمريكية"
        ]
      },
      {
        "answer": "كندا",
        "aliases": []
      },
      {
        "answer": "أستراليا",
        "aliases": []
      },
      {
        "answer": "تركيا",
        "aliases": []
      },
      {
        "answer": "البرازيل",
        "aliases": []
      },
      {
        "answer": "المغرب",
        "aliases": []
      },
      {
        "answer": "باكستان",
        "aliases": []
      },
      {
        "answer": "نيوزيلندا",
        "aliases": []
      },
      {
        "answer": "نيجيريا",
        "aliases": []
      },
      {
        "answer": "الإمارات",
        "aliases": [
          "الإمارات العربية المتحدة"
        ]
      },
      {
        "answer": "الصين",
        "aliases": []
      },
      {
        "answer": "فيتنام",
        "aliases": []
      },
      {
        "answer": "سويسرا",
        "aliases": []
      },
      {
        "answer": "كازاخستان",
        "aliases": []
      },
      {
        "answer": "تنزانيا",
        "aliases": []
      },
      {
        "answer": "ميانمار",
        "aliases": []
      },
      {
        "answer": "ساحل العاج",
        "aliases": [
          "كوت ديفوار"
        ]
      },
      {
        "answer": "الإكوادور",
        "aliases": []
      },
      {
        "answer": "جنوب أفريقيا",
        "aliases": []
      },
      {
        "answer": "بليز",
        "aliases": []
      },
      {
        "answer": "بوليفيا",
        "aliases": []
      },
      {
        "answer": "بوروندي",
        "aliases": []
      },
      {
        "answer": "بنين",
        "aliases": []
      },
      {
        "answer": "ليختنشتاين",
        "aliases": []
      },
      {
        "answer": "مالطا",
        "aliases": []
      },
      {
        "answer": "سان مارينو",
        "aliases": []
      }
    ]
  },
  {
    "prompt": "فيلم مصري اسمه فيه رقم أو عدد",
    "game_type": "unique_answer",
    "difficulty": "easy",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "واحد من الناس",
        "aliases": []
      },
      {
        "answer": "واحد صحيح",
        "aliases": []
      },
      {
        "answer": "365 يوم سعادة",
        "aliases": [
          "٣٦٥ يوم سعادة"
        ]
      },
      {
        "answer": "1000 مبروك",
        "aliases": [
          "١٠٠٠ مبروك",
          "ألف مبروك"
        ]
      },
      {
        "answer": "55 إسعاف",
        "aliases": [
          "٥٥ إسعاف"
        ]
      },
      {
        "answer": "اللمبي 8 جيجا",
        "aliases": [
          "اللمبي ٨ جيجا",
          "٨ جيجا",
          "8 جيجا"
        ]
      },
      {
        "answer": "30 يوم في العز",
        "aliases": [
          "٣٠ يوم في العز"
        ]
      },
      {
        "answer": "عمر وسلمى 2",
        "aliases": [
          "عمر وسلمى ٢",
          "عمر وسلمى الجزء الثاني"
        ]
      },
      {
        "answer": "عمر وسلمى 3",
        "aliases": [
          "عمر وسلمى ٣"
        ]
      },
      {
        "answer": "الفيل الأزرق 2",
        "aliases": [
          "الفيل الأزرق ٢"
        ]
      },
      {
        "answer": "ولاد رزق 2",
        "aliases": [
          "ولاد رزق ٢"
        ]
      },
      {
        "answer": "ولاد رزق 3",
        "aliases": [
          "ولاد رزق ٣"
        ]
      },
      {
        "answer": "الجزيرة 2",
        "aliases": [
          "الجزيرة ٢"
        ]
      },
      {
        "answer": "واحد تاني",
        "aliases": []
      },
      {
        "answer": "واحد صفر",
        "aliases": []
      },
      {
        "answer": "واحد صعيدي",
        "aliases": []
      },
      {
        "answer": "خمسة باب",
        "aliases": []
      },
      {
        "answer": "أربعة في مهمة رسمية",
        "aliases": []
      },
      {
        "answer": "البعض يذهب للمأذون مرتين",
        "aliases": []
      },
      {
        "answer": "الزوجة الثانية",
        "aliases": []
      },
      {
        "answer": "الحرب العالمية الثالثة",
        "aliases": []
      },
      {
        "answer": "ألف ليلة وليلة",
        "aliases": []
      },
      {
        "answer": "يوم 13",
        "aliases": [
          "يوم ١٣"
        ]
      },
      {
        "answer": "122",
        "aliases": [
          "١٢٢"
        ]
      },
      {
        "answer": "678",
        "aliases": [
          "٦٧٨"
        ]
      },
      {
        "answer": "الثلاثة يشتغلونها",
        "aliases": [
          "التلاتة يشتغلونها"
        ]
      }
    ]
  },
  {
    "prompt": "نادي لعب فيه محمد صلاح",
    "game_type": "unique_answer",
    "difficulty": "hard",
    "status": "published",
    "accepted_answers": [
      {
        "answer": "المقاولون العرب",
        "aliases": [
          "المقاولون"
        ]
      },
      {
        "answer": "بازل",
        "aliases": [
          "بازل السويسري"
        ]
      },
      {
        "answer": "تشيلسي",
        "aliases": [
          "تشلسي"
        ]
      },
      {
        "answer": "فيورنتينا",
        "aliases": [
          "فيورنتينا الإيطالي"
        ]
      },
      {
        "answer": "روما",
        "aliases": [
          "إيه إس روما"
        ]
      },
      {
        "answer": "ليفربول",
        "aliases": [
          "ليفر بول"
        ]
      },
      {
        "answer": "طرابزون سبور",
        "aliases": [
          "طرابزون",
          "ترابزون سبور",
          "ترابزون"
        ]
      }
    ]
  }
]
$questions$::jsonb) loop
    if app_private.is_duplicate_question('unique_answer',item->>'prompt',null) then
      continue;
    end if;
    checked := app_private.validate_question(item);
    if checked->'errors' is distinct from '[]'::jsonb then
      raise exception 'Invalid question %', item->>'prompt';
    end if;
    qid := app_private.save_question(checked->'q',null);
    if not exists (
      select from public.questions q join public.private_answer_keys k on k.question_id=q.id
      where q.id=qid and q.status='published' and q.pack_id is null
        and q.game_type='unique_answer' and q.prompt=item->>'prompt'
        and jsonb_array_length(k.accepted_answers)=jsonb_array_length(item->'accepted_answers')
    ) then raise exception 'Question verification failed %', item->>'prompt'; end if;
  end loop;
end;
$seed$;