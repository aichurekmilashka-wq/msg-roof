/* Universal Russian company requisites parser (DOCX tables, PDF, OCR scans, invoices, plain text). */
const numberLengths = { inn: [10, 12], kpp: [9], ogrn: [13, 15], account: [20], corr: [20], bik: [9] }

function validInn(v) {
 if (!/^(?:\d{10}|\d{12})$/.test(v) || /^0+$/.test(v) || v.startsWith('00')) return false
 const check = w => w.reduce((s, n, i) => s + n * Number(v[i]), 0) % 11 % 10 === Number(v[w.length])
 return v.length === 10
  ? check([2, 4, 10, 3, 5, 9, 4, 6, 8])
  : check([7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) && check([3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8])
}

function validOgrn(v) {
 if (!/^(?:\d{13}|\d{15})$/.test(v) || /^0+$/.test(v)) return false
 const mod = v.length === 13 ? 11n : 13n
 return (BigInt(v.slice(0, -1)) % mod % 10n) === BigInt(v.slice(-1))
}

function validBik(v) {
 return /^04\d{7}$/.test(v)
}

function cbrControlKey(str) {
 const weights = [7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1]
 let sum = 0
 for (let i = 0; i < 23; i++) sum += ((Number(str[i]) * weights[i]) % 10)
 return sum % 10 === 0
}

function validAccountWithBik(account, bik) {
 if (!/^\d{20}$/.test(account) || !validBik(bik)) return false
 return cbrControlKey(bik.slice(6, 9) + account)
}

function validCorrWithBik(corr, bik) {
 if (!/^301\d{17}$/.test(corr) || !validBik(bik)) return false
 return cbrControlKey('0' + bik.slice(4, 6) + corr)
}

function valid(k, v) {
 if (!v) return true
 if (k === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
 if (k === 'phone') {
  const digits = v.replace(/\D/g, '')
  return digits.length >= 10 && digits.length <= 15
 }
 if (!numberLengths[k]) return true
 if (!/^\d+$/.test(v) || !numberLengths[k].includes(v.length) || /^0+$/.test(v)) return false
 if (k === 'inn') return validInn(v)
 if (k === 'ogrn') return validOgrn(v)
 if (k === 'bik') return validBik(v)
 return true
}

const labelDefs = {
 skip: [
  'инн\\s*(?:и|[/,\\\\-])\\s*кпп\\s+банка',
  '(?:инн|кпп|огрн|адрес|место\\s+нахождения|корр\\.?\\s*адрес|почтовый\\s+адрес|телефон|тел\\.?)\\s+банка',
  'окпо|октмо|оквэд|окато|окопф|окфс|окогу|окдп|рег\\.?\\s*номер\\s*(?:пфр|фсс)',
  '(?:фактический|почтовый|реальный|физический)\\s+адрес(?:\\s+(?:компании|организации|предприятия|для\\s+корреспонденции))?',
  'адрес\\s+(?:для\\s+корреспонденции|доставки|отправки|склада|офиса|фактический|почтовый|грузополучателя)',
  'факс|веб-?сайт|сайт|web-?site|url|www|интернет-?сайт',
  'главный\\s+бухгалтер|гл\\.?\\s*бухгалтер|бухгалтер|контактное\\s+лицо|контактный\\s+менеджер|менеджер|ответственное\\s+лицо',
  'дата\\s+(?:регистрации|постановки|выдачи)|свидетельство|основание(?:\\s+действия|деят\\.?|полномочий)?|действует\\s+на\\s+основании',
  'должность(?:\\s+руководителя)?|подпись|м\\.?\\s*п\\.?',
  'банковские\\s+реквизиты|реквизиты\\s+(?:банка|организации|компании|предприятия|плательщика|поставщика|исполнителя|подрядчика)',
  'система\\s+налогообложения|налогообложение|ндс|статус\\s+ндс|применяемая\\s+система',
  'грузополучатель|грузоотправитель|плательщик|покупатель|заказчик|комментарий|примечание'
 ].join('|'),
 bank: [
  '(?:полное\\s+|сокращ[её]нное\\s+|краткое\\s+)?(?:наименование|название)\\s+банка(?:\\s+(?:получателя|организации|плательщика|поставщика))?',
  'банк\\s+(?:получателя|организации|плательщика|поставщика|исполнителя|клиента|контрагента)',
  'обслуживающий\\s+банк|отделение\\s+банка|филиал\\s+банка|в\\s+банке|банк'
 ].join('|'),
 name: [
  '(?:полное|краткое|сокращ[её]нное|фирменное|официальное)?\\s*(?:наименование|название)(?:\\s+(?:предприятия|организации|компании|юридического\\s+лица|контрагента|фирмы|поставщика|исполнителя|получателя|клиента|ип))?',
  'организация|компания|предприятие|контрагент|поставщик|исполнитель|получатель'
 ].join('|'),
 inn: 'инн(?:\\s*(?:и|[/,\\\\-])\\s*кпп)?',
 kpp: 'кпп',
 ogrn: 'огрн(?:\\s*[/,\\\\(]?\\s*огрнип\\)?)?|огрнип',
 address: [
  'юридический\\s*(?:и|[/,])\\s*(?:фактический|почтовый)\\s*адрес',
  'юридический\\s*(?:\\((?:почтовый|фактический)\\)\\s*)?адрес',
  'юр\\.?\\s*(?:и\\s*факт\\.?\\s*|[/,]\\s*факт\\.?\\s*|[/,]\\s*почт\\.?\\s*)?адрес',
  'адрес\\s*(?:юридический|\\(юридический\\)|места\\s+нахождения|регистрации|организации|компании|предприятия)',
  'место\\s+нахождения(?:\\s*\\(юридический\\s+адрес\\))?',
  'адрес'
 ].join('|'),
 director: [
  '(?:генеральный|исполнительный|управляющий|коммерческий|технический|финансовый|ген\\.?)\\s*директор',
  'директор|руководитель(?:\\s+(?:организации|компании|предприятия))?|ф\\.?\\s*и\\.?\\s*о\\.?\\s*руководителя',
  'единоличный\\s+исполнительный\\s+орган|президент|председатель(?:\\s+правления)?|управляющий|ректор|главный\\s+врач|начальник|заведующий',
  'индивидуальный\\s+предприниматель'
 ].join('|'),
 bik: 'бик(?:\\s+банка)?',
 corr: [
  'корреспондентский\\s+сч[её]т(?:\\s+банка)?',
  'корр?\\.?\\s*(?:сч[её]т|сч\\.?|[/\\\\.]\\s*с(?:ч(?:[её]т)?\\.?)?)',
  'к\\s*[/\\\\.]\\s*с(?:ч(?:[её]т)?\\.?)?|кс(?:\\s*№)?'
 ].join('|'),
 account: [
  'расч[её]тный\\s+сч[её]т',
  'расч\\.?\\s*(?:сч[её]т|сч\\.?)',
  'р\\s*[/\\\\.]\\s*с(?:ч(?:[её]т)?\\.?)?|рс(?:\\s*№)?',
  'номер\\s+(?:расч[её]тного\\s+)?сч[её]та|сч[её]т\\s+(?:получателя|организации|поставщика)|сч\\.?\\s*№|сч[её]т\\s*№'
 ].join('|'),
 phone: [
  '(?:контактный|мобильный|рабочий|офисный|городской)?\\s*телефон(?:\\s*\\(?(?:ы|факс)\\)?|\\s*[/,]\\s*факс)?',
  'конт\\.?\\s*тел\\.?|моб\\.?\\s*тел\\.?|тел\\.?\\s*[/,]\\s*факс|тел\\.?|моб\\.?'
 ].join('|'),
 email: [
  'e-?\\s*mail|email|электронная\\s+почта|электронный\\s+адрес|эл\\.?\\s*почта|почта|e-?mail\\s+адрес'
 ].join('|')
}

const orderedKeys = ['skip', 'bank', 'name', 'inn', 'kpp', 'ogrn', 'address', 'director', 'bik', 'corr', 'account', 'phone', 'email']
const exactLabelRules = orderedKeys.map(k => [k, new RegExp('^(?:' + labelDefs[k] + ')$', 'iu')])
const allLabelsPattern = orderedKeys.map(k => labelDefs[k]).join('|')
const labelTokenRegex = new RegExp(
 '(?:^|[\\s,;|\\t])(' + allLabelsPattern + ')(?:\\s*\\([^)\\n]{1,30}\\))?(?=\\s|[:|№=;—–\\-\\t]|$)',
 'giu'
)

const ambiguousStandaloneLabels = /^(?:банк|компания|организация|предприятие|контрагент|поставщик|исполнитель|получатель|директор|адрес|генеральный директор|руководитель|почта|индивидуальный предприниматель|управляющий|президент|председатель|начальник)$/iu

const placeholderRe = /^(?:[-—–_.,;/\\*]+|нет|отсутствует|не\s+присвоен[ао]?|не\s+требуется|не\s+имеется|б\/н|н\/д|n\/a|none|совпадает(?:\s+с\s+юридическим)?|тот\s+же|та\s+же|см\.?\s+выше)$/iu

const legalFormStartRe = /^(?:(?:ООО|АО|ОАО|ЗАО|ПАО|ИП|АНО|НКО|ГУП|МУП|ФГБУ|ГБУ|МБУ|ФГУП|КФХ|СПК|ТСЖ|СНТ|ГСК|ПК|НП|ЧОУ|АНОО|МБОУ|ГБОУ|ФГАОУ|ФГБОУ)\s+|(?:Общество\s+с\s+ограниченной\s+ответственностью|Акционерное\s+общество|Публичное\s+акционерное\s+общество|Закрытое\s+акционерное\s+общество|Открытое\s+акционерное\s+общество|Индивидуальный\s+предприниматель|Автономная\s+некоммерческая\s+организация|Государственное\s+унитарное\s+предприятие|Муниципальное\s+унитарное\s+предприятие)\s+)/iu

const bareLegalFormRe = /^(?:Общество\s+с\s+ограниченной\s+ответственностью|Акционерное\s+общество|Публичное\s+акционерное\s+общество|Закрытое\s+акционерное\s+общество|Открытое\s+акционерное\s+общество|Индивидуальный\s+предприниматель|ООО|АО|ОАО|ЗАО|ПАО|ИП)$/iu

const bankHintRe = /(?:сбербанк|втб|альфа-?банк|тинькофф|т-?банк|тбанк|райффайзен|газпромбанк|совкомбанк|промсвязьбанк|россельхозбанк|модульбанк|точка|уралсиб|росбанк|мтс\s*банк|озон\s*банк|ак\s*барс|открытие|почта\s*банк|юникредит|ситибанк|банк\s+россии|ркц|гркц|отделение\s+нб|филиал\s+.*банк|доп\.?\s*офис|банк(?:а|е|ом)?(?=$|[\s.,;:()«»"'\-–—]))/iu

function cleanOcrNumericToken(raw) {
 const stripped = raw.replace(/[\s\-–—.]/g, '')
 if (!stripped) return ''
 const digitCount = (stripped.match(/\d/g) || []).length
 if (digitCount < 4 || digitCount / stripped.length < 0.72) return ''
 const fixed = stripped
  .replace(/[ОоOo]/g, '0')
  .replace(/[Il|!]/g, '1')
  .replace(/[Зз]/g, '3')
  .replace(/[Бб]/g, '6')
  .replace(/[ВB]/g, '8')
  .replace(/[S]/g, '5')
 return /^\d+$/.test(fixed) ? fixed : ''
}

function extractDigitSequences(text) {
 const out = []
 // Match sequences of digits possibly separated by horizontal spaces/dashes/dots (never crossing newlines) or occasional OCR lookalikes
 const re = /(?<![A-Za-zА-Яа-яЁё\d])[\dОоOoЗзIl|БбВB](?:[ \t\-–—.]?[\dОоOoЗзIl|БбВB]){7,}(?![A-Za-zА-Яа-яЁё\d])/g
 for (const m of text.matchAll(re)) {
  const n = cleanOcrNumericToken(m[0])
  if (n.length >= 8) out.push({ raw: m[0], digits: n, index: m.index })
 }
 return out
}

function normalizeSource(source) {
 return String(source || '')
  .normalize('NFC')
  .replace(/\r\n?/g, '\n')
  .replace(/[\u00a0\u202f\u2009\u2007\ufeff]/g, ' ')
  .replace(/[\u200b-\u200d\u00ad]/g, '')
  .replace(/(\d)(?=(?:ИНН|КПП|ОГРН|ОГРНИП|БИК|ОКПО|ОКТМО|ОКВЭД|ОКАТО|Р\s*[/\\.]\s*С|К\s*[/\\.]\s*С|Расч|Корр?|Адрес|Юр\.?|Факт\.?|Почт\.?|Банк|Тел|E-?mail))/giu, '$1 ')
  .replace(/([»)\]])(?=[А-ЯЁ])/gu, '$1 ')
  .replace(/([\p{L}\d]["'])(?=[А-ЯЁ])/gu, '$1 ')
  .replace(/(?:^|\n)[ \t]*индивидуальный предприниматель[ \t]+(?=[А-ЯЁ])/gi, '\nИП ')
  .replace(/[ ]{2,}/g, ' ')
  .replace(/[ ]*\t[ ]*/g, '\t')
  .replace(/[ ]*\n[ ]*/g, '\n')
  .replace(/\bE-?\s*mail\b/gi, 'email')
  .trim()
}

function cleanValue(v) {
 if (!v) return ''
 return v
  .replace(/^[\s:|=№—–\-•·]+/, '')
  .replace(/[\s;|,]+$/, '')
  .replace(/[ \t]+/g, ' ')
  .trim()
}

function matchLabelKey(rawLabel) {
 const trimmed = rawLabel
  .replace(/\([^)]*\)/g, ' ')
  .replace(/^[\s•·\-–—*]+|[\s:|=—–\-]+$/g, '')
  .replace(/[ \t]+/g, ' ')
  .trim()
 if (!trimmed) return null
 for (const [k, r] of exactLabelRules) {
  if (r.test(trimmed)) return k
 }
 const withoutNo = trimmed.replace(/[\s№]+$/g, '').trim()
 if (withoutNo && withoutNo !== trimmed) {
  for (const [k, r] of exactLabelRules) {
   if (r.test(withoutNo)) return k
  }
 }
 return null
}

function cleanDirectorValue(raw) {
 let v = cleanValue(raw)
 if (!v) return ''
 // Strip parenthetical notes first (before cutting off trailing boilerplate)
 v = v.replace(/\([^)]*(?:подпись|устав|основан|приказ|доверен|ф\.?\s*и\.?\s*о\.?)[^)]*\)/giu, '')
 // Cut off legal boilerplate
 v = v.replace(/[,(\s]*(?:действующ(?:ий|ая|его|ей)|на\s+основании|по\s+доверенности|приказ\s*№|устав[ае]?|свидетельств[оа]|тел\.|телефон|e-?mail|инн(?=$|[\s:]))(?=$|[\s.,;:()]).*$/iu, '')
 // Remove leading job titles and prefixes
 v = v.replace(/^(?:(?:генеральный|исполнительный|управляющий|коммерческий|ген\.?)\s*директор|директор|руководитель|ф\.?\s*и\.?\s*о\.?|ип|индивидуальный\s+предприниматель|президент|председатель(?:\s+правления)?|управляющий)(?=$|[\s:.,\-–—])[\s:.,\-–—]*/iu, '')
 // Remove signature lines / slashes / dangling parens
 v = v.replace(/_{2,}/g, ' ').replace(/^[\s/\\()]+|[\s/\\(]+$/g, '').replace(/[ \t]+/g, ' ').trim()
 v = cleanValue(v)
 if (!v || placeholderRe.test(v)) return ''
 if (/\d{4,}/.test(v)) return ''
 // Must contain at least one Cyrillic/Latin word of 2+ letters
 if (!/[А-ЯЁA-Z][а-яёa-z]{1,}/u.test(v)) return ''
 // Reject bare titles or legal words
 if (/^(?:устав|приказ|доверенность|директор|генеральный директор|руководитель|подпись|м\.?\s*п\.?)$/iu.test(v)) return ''
 return v.slice(0, 120)
}

function cleanCompanyName(raw) {
 let v = cleanValue(raw)
 if (!v) return ''
 // Cut off trailing requisites if glued on same line
 v = v.replace(/[,;\s]+(?:инн|кпп|огрн|огрнип|юр\.?\s*адрес|юридический\s+адрес|адрес|тел\.?|телефон|e-?mail|р\/с|р\.с\.|бик)(?=$|[\s:.,;/№\-–—]).*$/iu, '')
 v = cleanValue(v)
 if (!v || placeholderRe.test(v)) return ''
 if (/^(?:предприятия|организации|компании|юридического\s+лица|контрагента|фирмы|полное|сокращ[её]нное|краткое)$/iu.test(v)) return ''
 if (/^\d+$/.test(v)) return ''
 return v.slice(0, 260)
}

function cleanBankName(raw) {
 let v = cleanValue(raw)
 if (!v) return ''
 // Strip accidental leading account/requisite fragments (e.g. "р/счет 40702810... ПАО Сбербанк")
 v = v.replace(/^(?:(?:р|к)\s*[/\\.]\s*с(?:ч(?:[её]т)?\.?)?|расч[её]тный\s+сч[её]т|корр?\.?\s*сч[её]т)[\s№:]*[\d\s.\-]{10,28}/iu, '').trim()
 v = v.replace(/^в\s+(?=(?:ПАО|АО|ОАО|ЗАО|ООО|КБ|АКБ|Филиал|Доп\.?|Отделение|Сбербанк|ВТБ|Альфа|Тинькофф|ТБанк|Т-Банк|Точка|Модульбанк|Райффайзен|Газпромбанк|Совкомбанк|Промсвязьбанк|Россельхозбанк|Уралсиб|Росбанк|МТС|Озон|Ак\s+Барс|[«"']))/iu, '')
 v = v.replace(/[,;\s]+(?:бик|к\/с|к\.с\.|корр?\.?\s*сч|р\/с|р\.с\.|расч\.?\s*сч|инн|кпп|сч\.?\s*№)(?=$|[\s:.,;/№\-–—]).*$/iu, '')
 v = cleanValue(v)
 if (!v || placeholderRe.test(v)) return ''
 if (/^\d+$/.test(v) || v.length < 3) return ''
 if (/(?:положением\s+банка\s+россии|предусмотрен[аоы]|составляет\s+\d|без\s+уч[её]та\s+ндс)/iu.test(v)) return ''
 return v.slice(0, 260)
}

function cleanAddress(raw) {
 let v = cleanValue(raw)
 if (!v) return ''
 v = v.replace(/[,;\s]+(?:фактический\s+адрес|почтовый\s+адрес|инн|кпп|огрн|тел\.?|телефон|e-?mail|сайт|директор|руководитель|р\/с|р\.с\.|бик)(?=$|[\s:.,;/№\-–—]).*$/iu, '')
 v = cleanValue(v)
 if (!v || placeholderRe.test(v)) return ''
 if (v.length < 6 || /^\d+$/.test(v)) return ''
 return v.slice(0, 450)
}

function extractEmail(raw) {
 if (!raw) return ''
 const cleaned = raw
  .replace(/mailto:/gi, '')
  .replace(/\s*@\s*/g, '@')
  .replace(/@([^\s@]+)\s*\.\s*([a-zрф]{2,12})\b/gi, '@$1.$2')
 const m = cleaned.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,12}/i)
 if (!m) return ''
 return m[0].replace(/[.,;:)>\]]+$/, '')
}

function extractPhone(raw) {
 if (!raw) return ''
 // Prefer formatted Russian phones (+7 / 8 / regional (code) with 3-5 digit area codes and 5-7 digit local numbers)
 const patterns = [
  /(?<!\d)(?:\+7|8)[\s\-–—−]?\(\d{3,5}\)[\s\-–—−]?\d(?:[\s\-–—−.]?\d){4,7}(?!\d)/,
  /(?<!\d)(?:\+7|8)[\s\-–—−]\d{3,5}[\s\-–—−]\d(?:[\s\-–—−.]?\d){4,7}(?!\d)/,
  /(?<!\d)(?:\+7|8)\d{10}(?!\d)/,
  /(?<!\d)\(\d{3,5}\)[\s\-–—−]?\d(?:[\s\-–—−.]?\d){4,7}(?!\d)/,
  /(?<!\d)(?:\+?7|8)?[\s(.\-–—−]*\d{3,5}[\s).\-\s–—−]*\d{2,3}[\s.\-–—−]*\d{2,3}(?:[\s.\-–—−]*\d{2})?(?!\d)/
 ]
 for (const p of patterns) {
  const m = raw.match(p)
  if (m) {
   let candidate = m[0].trim().replace(/[–—−]/g, '-').replace(/[.,;:\-]+$/, '')
   const digits = candidate.replace(/\D/g, '')
   // Reject raw 10-digit numbers without phone formatting (they look like INN/KPP)
   if (digits.length === 10 && /^\d{10}$/.test(candidate)) continue
   if (digits.length === 10 && candidate.startsWith('(')) {
    candidate = '+7 ' + candidate
   }
   if (digits.length >= 10 && digits.length <= 11) return candidate
  }
 }
 return ''
}

function scoreNumeric(key, digits, baseScore, ctx) {
 let s = baseScore
 if (!numberLengths[key] || !numberLengths[key].includes(digits.length) || /^0+$/.test(digits)) return -100
 if (key === 'inn') {
  if (validInn(digits)) s += 45
  else s -= 10
  if (ctx?.bankContext) s -= 60
 } else if (key === 'kpp') {
  if (!digits.startsWith('00')) s += 10
  if (/^\d{4}(?:01|43|45|32|50|02|31)\d{3}$/.test(digits)) s += 12
  if (ctx?.bankContext) s -= 60
 } else if (key === 'ogrn') {
  if (validOgrn(digits)) s += 45
  else s -= 10
  if ((digits.length === 13 && /^[1256]/.test(digits)) || (digits.length === 15 && /^[34]/.test(digits))) s += 10
  if (ctx?.bankContext) s -= 60
 } else if (key === 'bik') {
  if (validBik(digits)) s += 40
  else s -= 25
 } else if (key === 'corr') {
  if (digits.startsWith('30101')) s += 45
  else if (digits.startsWith('301')) s += 25
  else if (/^40[1-8]/.test(digits)) s -= 40
 } else if (key === 'account') {
  if (/^(?:40702|40802|40703|40701|40502|40602|40501|40601|40704)/.test(digits)) s += 40
  else if (/^40[1-8]/.test(digits)) s += 25
  else if (digits.startsWith('30101')) s -= 45
 }
 return s
}

function parseCard(source) {
 const text = normalizeSource(source)
 const pool = {}
 const explicitLabeled = {}
 const addCandidate = (key, value, score, meta = {}) => {
  if (!value || key === 'skip') return
  const val = typeof value === 'string' ? cleanValue(value) : ''
  if (!val || placeholderRe.test(val)) return
  if (!pool[key]) pool[key] = []
  const existing = pool[key].find(c => c.value === val)
  if (existing) {
   if (score > existing.score) {
    existing.score = score
    existing.priority = Math.max(existing.priority || 0, meta.priority || 0)
   }
   if (meta.explicit) existing.explicit = true
  } else {
   pool[key].push({ value: val, score, explicit: !!meta.explicit, priority: meta.priority || 0, order: pool[key].length })
  }
  if (meta.explicit && numberLengths[key]) {
   if (!explicitLabeled[key]) explicitLabeled[key] = new Set()
   explicitLabeled[key].add(val)
  }
 }

 const captureField = (key, rawVal, label, baseScore, meta = {}) => {
  if (!key || key === 'skip') return
  const v = (rawVal || '').replace(/^[\s:|=№—–\-]+/, '').trim()
  if (!v) return
  const bankContext = !!meta.bankContext

  if (numberLengths[key]) {
   const seqs = extractDigitSequences(v)
   if (key === 'inn' && /кпп/i.test(label || '')) {
    const pair = v.match(/^([\dОоOoЗзIl|БбВB\s\-]{10,16})[\s/;,|\\\-]+([\dОоOoЗзIl|БбВB\s\-]{9,13})(?!\d)/)
    if (pair) {
     const n1 = cleanOcrNumericToken(pair[1])
     const n2 = cleanOcrNumericToken(pair[2])
     if (n1 && numberLengths.inn.includes(n1.length)) {
      addCandidate('inn', n1, scoreNumeric('inn', n1, baseScore + 10, { bankContext }), { explicit: !bankContext })
     }
     if (n2 && n2.length === 9) {
      addCandidate('kpp', n2, scoreNumeric('kpp', n2, baseScore + 10, { bankContext }), { explicit: !bankContext })
     }
     if (n1 || n2) return
    }
    const innCand = seqs.find(s => numberLengths.inn.includes(s.digits.length))
    const kppCand = seqs.find(s => s !== innCand && s.digits.length === 9)
    if (innCand) addCandidate('inn', innCand.digits, scoreNumeric('inn', innCand.digits, baseScore + 5, { bankContext }), { explicit: !bankContext })
    if (kppCand) addCandidate('kpp', kppCand.digits, scoreNumeric('kpp', kppCand.digits, baseScore + 5, { bankContext }), { explicit: !bankContext })
    return
   }

   // Handle generic "Сч. №" (1C invoices use it for both corr and account)
   if (key === 'account' && /^сч\.?\s*№|^сч[её]т\s*№/iu.test((label || '').trim())) {
    const acc = seqs.find(s => s.digits.length === 20)
    if (acc) {
     const targetKey = acc.digits.startsWith('30101') ? 'corr' : 'account'
     addCandidate(targetKey, acc.digits, scoreNumeric(targetKey, acc.digits, baseScore + 10, {}), { explicit: true })
    }
    return
   }

   // Find best matching sequence of valid length first, otherwise fallback to first sequence
   const matching = seqs.filter(s => numberLengths[key].includes(s.digits.length))
   if (matching.length) {
    const best = matching.sort((a, b) => scoreNumeric(key, b.digits, baseScore, { bankContext }) - scoreNumeric(key, a.digits, baseScore, { bankContext }))[0]
    // Auto-route swapped 20-digit accounts when clearly mislabeled
    let targetKey = key
    if (key === 'account' && best.digits.startsWith('30101') && !/расч/i.test(label || '')) targetKey = 'corr'
    if (key === 'corr' && /^40[1-8]/.test(best.digits)) targetKey = 'account'
    addCandidate(targetKey, best.digits, scoreNumeric(targetKey, best.digits, baseScore, { bankContext }), { explicit: !bankContext && targetKey === key })

    // Inline bank after account: "р/с 40702810... в ПАО Сбербанк" or "р/счет 40702810... ПАО Сбербанк г. Москва"
    if (targetKey === 'account') {
     const after = v.slice(best.index + best.raw.length).split('\n')[0]
     const bankAfter = after.match(/^\s*,?\s*в\s+([^\n,;]{3,160})/iu)
     if (bankAfter) {
      const bn = cleanBankName(bankAfter[1])
      if (bn) addCandidate('bank', bn, baseScore + 5, {})
     } else {
      const directAfter = after.match(/^\s*,?\s*([^\n,;]{3,160})/u)
      if (directAfter && bankHintRe.test(directAfter[1])) {
       const bn = cleanBankName(directAfter[1])
       if (bn && bankHintRe.test(bn)) addCandidate('bank', bn, baseScore + 5, {})
      }
     }
    }
   } else if (seqs[0]) {
    // Keep invalid-length explicitly labeled numeric value at low score so UI can flag it if nothing better exists
    if (!bankContext) addCandidate(key, seqs[0].digits, 5, { explicit: true })
   }
   return
  }

  if (key === 'email') {
   const em = extractEmail(v)
   if (em) addCandidate('email', em, baseScore + 20, { explicit: true })
   return
  }

  if (key === 'phone') {
   const ph = extractPhone(v.split('\n')[0]) || extractPhone(v)
   if (ph) addCandidate('phone', ph, baseScore + 15, { explicit: true })
   return
  }

  const lines = v.split('\n').map(l => l.trim()).filter(Boolean)
  if (!lines.length) return

  if (key === 'address') {
   if (bankContext) return
   let addr = lines[0]
   for (const line of lines.slice(1, 4)) {
    if (matchLabelKey(line.split(/[:\t]/)[0])) break
    if (
     /[,–\-]$/.test(addr) ||
     /^(?:\d{6}\b|ул\.|улица|г\.|город|д\.|дом|оф\.|офис|корп\.|корпус|стр\.|строение|пом\.|помещ|кв\.|ком\.|эт\.|этаж|лит\.|обл\.|область|край|респ\.|р-н|район|пос\.|п\.|с\.|дер\.|мкр\.|пер\.|пр-т|просп|ш\.|шоссе|б-р|наб\.|пл\.)/iu.test(line)
    ) {
     addr += (addr.endsWith(',') ? ' ' : ', ') + line
    } else {
     break
    }
   }
   addr = cleanAddress(addr)
   if (addr) {
    const prio = /юр/i.test(label || '') ? 3 : /нахожден|регистрац/i.test(label || '') ? 2 : 1
    addCandidate('address', addr, baseScore + prio * 10, { explicit: true, priority: prio })
   }
   return
  }

  if (key === 'name') {
   let nm = lines[0]
   if (bareLegalFormRe.test(nm) && lines[1] && !matchLabelKey(lines[1].split(/[:\t]/)[0])) {
    nm = nm + ' ' + lines[1]
   }
   nm = cleanCompanyName(nm)
   if (nm) {
    // Prefer full/short explicit name over generic "организация"
    const prio = /полное|сокращ|краткое|наименование|название/i.test(label || '') ? 3 : 1
    const bonus = legalFormStartRe.test(nm) ? 12 : 0
    // Slight preference for concise form if both exist? Keep first explicit labeled higher via order tie-breaker
    addCandidate('name', nm, baseScore + prio * 6 + bonus, { explicit: true, priority: prio })
   }
   return
  }

  if (key === 'bank') {
   let bn = lines[0]
   if (lines[1] && /^(?:г\.|город|филиал|отделение|доп\.?\s*офис|банк|пао|ао|ооо)/iu.test(lines[1]) && !matchLabelKey(lines[1].split(/[:\t]/)[0])) {
    bn += ' ' + lines[1]
   }
   bn = cleanBankName(bn)
   if (bn) {
    const bonus = bankHintRe.test(bn) ? 15 : 0
    addCandidate('bank', bn, baseScore + 10 + bonus, { explicit: true })
   }
   return
  }

  if (key === 'director') {
   let dir = cleanDirectorValue(lines[0])
   if (!dir && lines[1]) dir = cleanDirectorValue(lines[1])
   if (dir) {
    const fioBonus = /^[А-ЯЁ][а-яё\-]+\s+[А-ЯЁ][а-яё]+\s+[А-ЯЁ][а-яё]+$/u.test(dir) ? 18 : /^[А-ЯЁ][а-яё\-]+\s+[А-ЯЁ]\.\s*[А-ЯЁ]\.?$/u.test(dir) ? 10 : 0
    addCandidate('director', dir, baseScore + fioBonus, { explicit: true })
   }
  }
 }

 // --- STRATEGY A: Structured Rows (DOCX/PDF tables with \t or |, plus 1C Invoice reversed labels) ---
 const lines = text.split('\n')
 let tableInBankSection = false
 for (let i = 0; i < lines.length; i++) {
  const line = lines[i].trim()
  if (!line) continue
  if (/^(?:банковские\s+реквизиты|реквизиты\s+банка)/iu.test(line)) tableInBankSection = true

  // 1C Invoice reversed labels: "Банк получателя" below bank name, "Получатель" below company name
  if (/^банк\s+получателя(?=$|[\s\t:|])/iu.test(line) && i > 0) {
   const prevLine = lines[i - 1].trim()
   const prevLeft = prevLine.split('\t')[0].trim()
   if (prevLeft && !matchLabelKey(prevLeft) && bankHintRe.test(prevLeft)) {
    const bn = cleanBankName(prevLeft)
    if (bn) addCandidate('bank', bn, 108, { explicit: true })
   }
  }
  if (/^получатель$/iu.test(line) && i > 0) {
   const prevLine = lines[i - 1].trim()
   const prevLeft = prevLine.split('\t')[0].trim()
   if (prevLeft && !matchLabelKey(prevLeft) && !/^\d+$/.test(prevLeft)) {
    const nm = cleanCompanyName(prevLeft)
    if (nm) addCandidate('name', nm, 88, { explicit: true })
   }
  }

  // Split tabular row by \t or |
  let cells = null
  if (line.includes('\t')) {
   cells = line.split('\t').map(c => c.trim()).filter(Boolean)
  } else if (/^\|.+\|$/.test(line) || (line.split('|').length >= 3)) {
   cells = line.split('|').map(c => c.trim()).filter(Boolean)
  }

  if (cells && cells.length >= 2) {
   // Check columnar header row: e.g. [ИНН, КПП, ОГРН] followed by values on next line
   const headerKeys = cells.map(c => matchLabelKey(c))
   if (headerKeys.every(Boolean) && lines[i + 1]) {
    const nextRaw = lines[i + 1].trim()
    const nextCells = nextRaw.includes('\t')
     ? nextRaw.split('\t').map(c => c.trim()).filter(Boolean)
     : nextRaw.split('|').map(c => c.trim()).filter(Boolean)
    if (nextCells.length === cells.length) {
     for (let c = 0; c < cells.length; c++) {
      captureField(headerKeys[c], nextCells[c], cells[c], 95)
     }
     continue
    }
   }

   // Pairwise cells: [Label, Value] or [Label1, Value1, Label2, Value2]
   for (let c = 0; c < cells.length; c++) {
    const k = matchLabelKey(cells[c])
    if (k === 'bank') tableInBankSection = true
    if (k && c + 1 < cells.length && !matchLabelKey(cells[c + 1])) {
     // Collect continuation lines for multi-line values in 2-column tables
     let val = cells[c + 1]
     if (cells.length === 2 && (k === 'address' || k === 'name' || k === 'bank')) {
      for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
       const nxt = lines[j].trim()
       if (!nxt || nxt.includes('\t') || nxt.includes('|')) break
       if (matchLabelKey(nxt.split(/[:]/)[0])) break
       val += '\n' + nxt
      }
     }
     const hasCompanyInn = !!(pool.inn && pool.inn.some(x => x.explicit))
     const hasCompanyAddr = !!(pool.address && pool.address.some(x => x.explicit))
     const bankCtx =
      ((k === 'inn' || k === 'kpp' || k === 'ogrn') && tableInBankSection && hasCompanyInn) ||
      (k === 'address' && tableInBankSection && hasCompanyAddr && !/юр/i.test(cells[c]))
     captureField(k, val, cells[c], 100, { bankContext: bankCtx })
     c++
    }
   }
  }
 }

 // --- STRATEGY B: Token Stream Parser (inline, colon-separated, multi-line Label\nValue) ---
 const flatText = text.replace(/\t+/g, ' ')
 const tokens = [...flatText.matchAll(labelTokenRegex)].filter(m => {
  const lbl = m[1].trim()
  if (!ambiguousStandaloneLabels.test(lbl)) return true
  const beforeOnLine = flatText.slice(0, m.index + 1).split('\n').pop().trim()
  const after = flatText.slice(m.index + m[0].length)
  // Allow if at start of line, preceded by delimiter, or followed by colon/dash/newline
  if (m.index === 0 || !beforeOnLine || /^[ \t]*[:№—–\-]/.test(after) || /^[ \t]*\n/.test(after)) return true
  // Also allow "директор Иванов" / "генеральный директор Иванов" inline
  if (/^(?:генеральный\s+)?директор|руководитель$/iu.test(lbl) && /^[ \t]+[А-ЯЁ][а-яё]+/u.test(after)) return true
  return false
 })

 let inBankSection = false
 let inBankLineIndex = -1
 for (let i = 0; i < tokens.length; i++) {
  const m = tokens[i]
  const lbl = m[1].trim()
  const key = matchLabelKey(lbl)
  if (!key) continue

  const lineIdx = flatText.slice(0, m.index).split('\n').length - 1
  if (key === 'bank' || /^банковские\s+реквизиты|^реквизиты\s+банка/iu.test(lbl)) {
   inBankSection = true
   inBankLineIndex = lineIdx
  } else if (lineIdx > inBankLineIndex) {
   inBankLineIndex = -1
  }

  // Check if INN/KPP/OGRN/Address belongs to the bank (same line as bank, OR inside bank section after company INN was already captured)
  const hasCompanyInn = !!(pool.inn && pool.inn.some(c => c.explicit))
  const hasCompanyAddr = !!(pool.address && pool.address.some(c => c.explicit))
  const bankContext =
   ((key === 'inn' || key === 'kpp' || key === 'ogrn') && (inBankLineIndex === lineIdx || (inBankSection && hasCompanyInn))) ||
   (key === 'address' && inBankSection && hasCompanyAddr && !/юр/i.test(lbl))

  let endIdx = tokens[i + 1]?.index ?? flatText.length
  let val = flatText.slice(m.index + m[0].length, endIdx)

  // Handle "ИНН / КПП 1234567890 / 123456789" when tokenized as separate "ИНН" and "КПП"
  if (key === 'inn' && tokens[i + 1] && /^кпп$/iu.test(tokens[i + 1][1].trim()) && /^[\s/,|\\\-]*$/.test(val)) {
   const nextEnd = tokens[i + 2]?.index ?? flatText.length
   const pairVal = flatText.slice(tokens[i + 1].index + tokens[i + 1][0].length, nextEnd)
   captureField('inn', pairVal, 'инн/кпп', 90, { bankContext })
   i++
   continue
  }

  captureField(key, val, lbl, 85, { bankContext })
 }

 // --- STRATEGY C: Unlabeled Pattern & Mathematical Fallbacks ("Magic") ---
 const allSeqs = extractDigitSequences(flatText)

 // 1. Unlabeled 20-digit accounts (corr starts with 30101, account starts with 40[1-8])
 for (const seq of allSeqs) {
  if (seq.digits.length === 20) {
   if (seq.digits.startsWith('30101')) {
    addCandidate('corr', seq.digits, 75, {})
   } else if (/^40[1-8]/.test(seq.digits)) {
    addCandidate('account', seq.digits, 72, {})
    // Check for "в <Bank>" or "<Bank>" right after account
    const after = flatText.slice(seq.index + seq.raw.length).split('\n')[0]
    const bm = after.match(/^\s*,?\s*в\s+([^\n,;]{3,160})/iu)
    if (bm) {
     const bn = cleanBankName(bm[1])
     if (bn) addCandidate('bank', bn, 68, {})
    } else {
     const dm = after.match(/^\s*,?\s*([^\n,;]{3,160})/u)
     if (dm && bankHintRe.test(dm[1])) {
      const bn = cleanBankName(dm[1])
      if (bn && bankHintRe.test(bn)) addCandidate('bank', bn, 68, {})
     }
    }
   }
  } else if (seq.digits.length === 9 && validBik(seq.digits)) {
   addCandidate('bik', seq.digits, 60, {})
  } else if ((seq.digits.length === 13 && /^[1256]/.test(seq.digits)) || (seq.digits.length === 15 && /^[34]/.test(seq.digits))) {
   if (validOgrn(seq.digits)) addCandidate('ogrn', seq.digits, 72, {})
  } else if (seq.digits.length === 10 || seq.digits.length === 12) {
   // Make sure it's not a phone number like +7 916 123 45 67 or 8 916 123 45 67
   const prefix = flatText.slice(Math.max(0, seq.index - 3), seq.index)
   if (!/\+7\s*$|8\s*$/.test(prefix) && validInn(seq.digits)) {
    addCandidate('inn', seq.digits, 58, {})
   }
  }
 }

 // 2. Unlabeled company name (legal form at start of line, excluding banks)
 for (const line of lines) {
  const trimmed = line.trim()
  if (legalFormStartRe.test(trimmed)) {
   let candidate = trimmed
   if (bareLegalFormRe.test(candidate)) {
    const idx = lines.indexOf(line)
    if (lines[idx + 1]) candidate += ' ' + lines[idx + 1].trim()
   }
   candidate = cleanCompanyName(candidate)
   if (candidate && !bankHintRe.test(candidate)) {
    addCandidate('name', candidate, 62, {})
   }
  }
 }

 // 3. Unlabeled bank name
 for (const line of lines) {
  const trimmed = line.trim()
  if (trimmed.length >= 5 && trimmed.length <= 140 && bankHintRe.test(trimmed)) {
   if (!matchLabelKey(trimmed) && !/^(?:банковские\s+реквизиты|реквизиты\s+банка|инн|кпп|огрн|р\s*[/\\.]\s*с)/iu.test(trimmed)) {
    const bn = cleanBankName(trimmed)
    if (bn && bankHintRe.test(bn) && !/^\d/.test(bn)) {
     addCandidate('bank', bn, 52, {})
    }
   }
  }
 }

 // 4. Unlabeled director: "в лице Генерального директора Иванова Ивана Ивановича"
 const vLitse = flatText.match(/в\s+лице\s+(?:генерального\s+директора|директора|управляющего|президента|председателя|индивидуального\s+предпринимателя)\s+([А-ЯЁ][а-яё\-]+\s+[А-ЯЁ][а-яё]+(?:\s+[А-ЯЁ][а-яё]+)?)/iu)
 if (vLitse) {
  const dir = cleanDirectorValue(vLitse[1])
  if (dir) addCandidate('director', dir, 55, {})
 }

 // 5. Unlabeled address: Russian 6-digit postal code + address markers
 const addrMatch = flatText.match(/(?<!\d)([1-6]\d{5}\s*,\s*[^\n]{10,220})/u)
 if (addrMatch && /(?:г\.|город|обл\.|область|край|респ\.|ул\.|улица|пр-т|проспект|д\.|дом|оф\.|стр\.|корп\.|москва|санкт-петербург)/iu.test(addrMatch[1])) {
  const addr = cleanAddress(addrMatch[1])
  if (addr) addCandidate('address', addr, 55, { priority: 0 })
 }

 // 6. Unlabeled email & phone
 const fallbackEmail = extractEmail(flatText)
 if (fallbackEmail) addCandidate('email', fallbackEmail, 55, {})

 const fallbackPhone = extractPhone(flatText)
 if (fallbackPhone) addCandidate('phone', fallbackPhone, 50, {})

 // --- STAGE 3: Cross-Field Mathematical Verification & Conflict Resolution ---
 // Cross-verify BIK <-> Account <-> Corr using CBR control key!
 const bikCands = pool.bik || []
 const accCands = pool.account || []
 const corrCands = pool.corr || []
 for (const b of bikCands) {
  for (const a of accCands) {
   if (validAccountWithBik(a.value, b.value)) {
    b.score += 55
    a.score += 55
   }
  }
  for (const c of corrCands) {
   if (validCorrWithBik(c.value, b.value)) {
    b.score += 55
    c.score += 55
   }
   if (c.value.slice(-3) === b.value.slice(-3)) {
    b.score += 15
    c.score += 15
   }
  }
 }

 // Pick best INN first so we can cross-check KPP & IP status
 const pickBest = key => {
  const list = pool[key]
  if (!list || !list.length) return undefined
  list.sort((a, b) => (b.score - a.score) || (b.priority - a.priority) || (a.order - b.order))
  return list[0].value
 }

 const bestInn = pickBest('inn')

 // Cross-verify KPP against 10-digit INN (region/IFNS match) and suppress unlabeled KPP for 12-digit IP
 if (bestInn && bestInn.length === 10) {
  if (pool.kpp) {
   for (const k of pool.kpp) {
    if (k.value.slice(0, 4) === bestInn.slice(0, 4)) k.score += 35
    else if (k.value.slice(0, 2) === bestInn.slice(0, 2)) k.score += 18
   }
  }
  // Unlabeled KPP fallback: 9-digit number matching INN's first 4 digits (or same region + 01001)
  if (!pool.kpp || !pool.kpp.some(k => k.explicit)) {
   for (const seq of allSeqs) {
    if (seq.digits.length === 9 && !validBik(seq.digits)) {
     if (seq.digits.slice(0, 4) === bestInn.slice(0, 4)) {
      addCandidate('kpp', seq.digits, 75, {})
     } else if (seq.digits.slice(0, 2) === bestInn.slice(0, 2) && /^\d{4}(?:01|43|45|32|50)\d{3}$/.test(seq.digits)) {
      addCandidate('kpp', seq.digits, 65, {})
     }
    }
   }
  }
 } else if (bestInn && bestInn.length === 12 && pool.kpp) {
  // IP does not have a KPP — drop non-explicit KPP candidates
  pool.kpp = pool.kpp.filter(k => k.explicit)
 }

 // Assemble final data
 const data = {}
 const conflicts = new Set()
 const allFields = ['name', 'inn', 'kpp', 'ogrn', 'address', 'director', 'phone', 'email', 'bank', 'bik', 'account', 'corr']
 for (const k of allFields) {
  const best = pickBest(k)
  if (best) data[k] = best
  if (explicitLabeled[k] && explicitLabeled[k].size > 1) {
   conflicts.add(k)
  }
 }

 // If IP and director not found, derive director from company name ("ИП Иванов Иван Иванович")
 if (!data.director && data.name && /^(?:ИП|Индивидуальный\s+предприниматель)\s+/iu.test(data.name)) {
  const derived = cleanDirectorValue(data.name)
  if (derived) data.director = derived
 }

 // Prevent phone from accidentally matching INN/OGRN/account digits
 if (data.phone) {
  const phDigits = data.phone.replace(/\D/g, '')
  if (phDigits === data.inn || phDigits === data.ogrn || phDigits === data.kpp) {
   delete data.phone
  }
 }

 return { data, conflicts }
}

if (typeof module !== 'undefined') module.exports = { parseCard, valid }
