import type {Question} from './rules';
export const games=[{id:'unique',name:'المتكرر غلط',description:'فكر بعيد عن إجابات أصحابك',emoji:'🧠',color:'#e7ddfa'},{id:'closest',name:'الأقرب صح',description:'خمن الرقم الأقرب للحقيقة',emoji:'🎯',color:'#d5edf9'},{id:'majority',name:'الأغلبية تكسب',description:'فكر زي أغلب الشلة',emoji:'🤝',color:'#fbe3ca'}] as const;
export const questions:Question[]=[
{kind:'unique',text:'اذكر دولة عربية في إفريقيا',accepted:{مصر:'مصر',السودان:'السودان',ليبيا:'ليبيا',تونس:'تونس',الجزائر:'الجزائر',المغرب:'المغرب',موريتانيا:'موريتانيا',الصومال:'الصومال',جيبوتي:'جيبوتي','جزر القمر':'جزر القمر'}},
{kind:'unique',text:'اذكر لونًا من ألوان قوس قزح',accepted:{أحمر:'أحمر',الأحمر:'أحمر',برتقالي:'برتقالي',أصفر:'أصفر',أخضر:'أخضر',أزرق:'أزرق',نيلي:'نيلي',بنفسجي:'بنفسجي'}},
{kind:'unique',text:'اذكر يومًا من أيام الأسبوع',accepted:Object.fromEntries(['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'].map(x=>[x,x]))},
{kind:'closest',text:'كم دقيقة في اليوم الواحد؟',target:1440,unit:'دقيقة'},
{kind:'closest',text:'كم مترًا في الكيلومتر؟',target:1000,unit:'متر'},
{kind:'closest',text:'كم ثانية في الساعة؟',target:3600,unit:'ثانية'},
{kind:'majority',text:'لو عندك قوة خارقة، تختار إيه؟',options:['الطيران','الاختفاء','قراءة الأفكار','إيقاف الزمن']},
{kind:'majority',text:'تفضل تقضي الإجازة فين؟',options:['البحر','الجبل','الريف','المدينة']},
{kind:'majority',text:'لو هتاكل أكلة واحدة طول الأسبوع؟',options:['بيتزا','كشري','شاورما','مكرونة']}
];