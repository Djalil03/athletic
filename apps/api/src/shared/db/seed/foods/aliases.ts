/**
 * What people call our foods (task 058): the words a phrase says, so the basic reading of «Словами»
 * (055) and the search find the food. The seed only adds the missing ones; Kazakh ones are drafts
 * for the read-through (029).
 */
export interface SeedAliases {
  slug: string;
  ru: string[];
  kk: string[];
}

export const SEED_ALIASES: SeedAliases[] = [
  {
    slug: 'potato-boiled',
    ru: ['картошка', 'картошка варёная', 'варёная картошка'],
    kk: ['картоп', 'пісірілген картоп'],
  },
  {
    slug: 'potato-fried',
    ru: ['картошка жареная', 'жареная картошка', 'жарёха'],
    kk: ['қуырылған картоп'],
  },
  { slug: 'potato-mashed', ru: ['пюре', 'картофельное пюре'], kk: ['пюре'] },
  {
    slug: 'chicken-breast-cooked',
    ru: ['курица', 'курочка', 'курица варёная', 'грудка'],
    kk: ['тауық', 'тауық еті'],
  },
  {
    slug: 'chicken-thigh-cooked',
    ru: ['курица жареная', 'окорочок', 'бедро'],
    kk: ['қуырылған тауық'],
  },
  { slug: 'buckwheat-cooked', ru: ['гречка', 'гречка варёная'], kk: ['қарақұмық'] },
  { slug: 'rice-cooked', ru: ['рис', 'рис варёный'], kk: ['күріш'] },
  { slug: 'pasta-cooked', ru: ['макароны', 'паста', 'рожки'], kk: ['макарон'] },
  { slug: 'egg', ru: ['яйцо', 'яйца', 'яичко'], kk: ['жұмыртқа'] },
  { slug: 'fried-eggs', ru: ['яичница', 'глазунья'], kk: ['қуырылған жұмыртқа'] },
  { slug: 'bread-white', ru: ['хлеб', 'хлебушек', 'хлеб пшеничный'], kk: ['нан'] },
  { slug: 'lepyoshka', ru: ['лепёшка', 'нан'], kk: ['нан', 'таба нан'] },
  { slug: 'cottage-cheese-5', ru: ['творог', 'творожок'], kk: ['сүзбе'] },
  { slug: 'kefir-2-5', ru: ['кефир', 'кефирчик'], kk: ['кефир'] },
  { slug: 'milk-2-5', ru: ['молоко'], kk: ['сүт'] },
  { slug: 'beef-cooked', ru: ['говядина', 'мясо'], kk: ['сиыр еті', 'ет'] },
  { slug: 'lamb-cooked', ru: ['баранина'], kk: ['қой еті'] },
  { slug: 'kazy', ru: ['казы', 'конина'], kk: ['жылқы еті', 'қазы'] },
  { slug: 'pelmeni', ru: ['пельмени', 'пельмешки'], kk: ['тұшпара'] },
  { slug: 'manty', ru: ['манты'], kk: ['манты'] },
  { slug: 'plov', ru: ['плов'], kk: ['палау'] },
  { slug: 'lagman', ru: ['лагман'], kk: ['лағман'] },
  { slug: 'beshbarmak', ru: ['бешбармак'], kk: ['бесбармақ'] },
  { slug: 'samsa', ru: ['самса'], kk: ['самса'] },
  { slug: 'shawarma', ru: ['шаурма'], kk: ['шаурма'] },
  { slug: 'baursak', ru: ['баурсаки', 'баурсак'], kk: ['бауырсақ'] },
  { slug: 'chicken-noodle-soup', ru: ['суп', 'супчик', 'суп куриный'], kk: ['сорпа'] },
  { slug: 'borsch', ru: ['борщ'], kk: ['борщ'] },
  { slug: 'oatmeal-water', ru: ['овсянка', 'каша овсяная', 'овсяная каша'], kk: ['сұлы ботқасы'] },
  { slug: 'sour-cream-15', ru: ['сметана', 'сметанка'], kk: ['қаймақ'] },
  { slug: 'cheese-hard', ru: ['сыр'], kk: ['ірімшік'] },
  { slug: 'sausage-boiled', ru: ['колбаса', 'колбаска'], kk: ['шұжық'] },
  { slug: 'frankfurters', ru: ['сосиски', 'сосиска'], kk: ['сосиска'] },
  { slug: 'apple', ru: ['яблоко', 'яблочко'], kk: ['алма'] },
  { slug: 'banana', ru: ['банан'], kk: ['банан'] },
  { slug: 'whey-protein', ru: ['протеин', 'протеиновый коктейль'], kk: ['протеин'] },
];
