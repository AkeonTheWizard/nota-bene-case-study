// Synthetic parent chats with hand-written gold cards. No real chat, name or
// phone number is used. Every gold quote is a verbatim part of the message it
// cites; evals/test/dataset.test.mjs proves that for each one.

const card = (category, title, date, time, ...refs) => ({
  category, title, date, time, refs: refs.map(([message, quote]) => ({ message, quote })),
});

export const CHATS = [
  {
    id: 'ru-trip', lang: 'ru',
    chat: `[16/11/2026, 07:42] Ольга Сергеевна: Доброе утро! В четверг 19 ноября едем в музей науки. Выезд от школы в 8:30.
[16/11/2026, 07:43] Ольга Сергеевна: С собой: удобная обувь, вода и 30 шекелей на билет.
[16/11/2026, 07:50] Мама Миши: Спасибо большое!
[16/11/2026, 08:05] Папа Ани: А обед брать?
[16/11/2026, 08:11] Ольга Сергеевна: Да, обед с собой, столовой там нет.`,
    gold: [
      card('EVENT', 'Поездка в музей науки', '2026-11-19', '08:30',
        ['m1', 'В четверг 19 ноября едем в музей науки. Выезд от школы в 8:30.']),
      card('BRING', 'Взять обувь, воду, 30 шекелей и обед', '2026-11-19', null,
        ['m2', 'удобная обувь, вода и 30 шекелей на билет'], ['m5', 'обед с собой']),
    ],
  },
  {
    id: 'ru-homework', lang: 'ru',
    chat: `[17/11/2026, 14:10] Ирина Павловна: Домашнее задание по математике: страница 52, номера 4, 5 и 7. Сдать до среды.
[17/11/2026, 14:12] Ирина Павловна: По чтению выучить стихотворение на странице 31.
[17/11/2026, 15:30] Мама Давида: У кого-нибудь есть фото страницы 52? Мы забыли учебник.
[17/11/2026, 15:34] Папа Лии: Сейчас пришлю.`,
    gold: [
      card('HOMEWORK', 'Математика: стр. 52, № 4, 5, 7', '2026-11-18', null,
        ['m1', 'страница 52, номера 4, 5 и 7. Сдать до среды']),
      card('HOMEWORK', 'Чтение: выучить стихотворение, стр. 31', null, null,
        ['m2', 'выучить стихотворение на странице 31']),
    ],
  },
  {
    id: 'ru-payment', lang: 'ru',
    chat: `[18/11/2026, 20:01] Родительский комитет: Собираем 120 шекелей на подарок учителю ко дню рождения. Перевод на Bit до 25 ноября.
[18/11/2026, 20:03] Мама Ноа: Перевела.
[18/11/2026, 20:15] Папа Ильи: А можно наличными?
[18/11/2026, 20:20] Родительский комитет: Можно, передайте через ребёнка в конверте с фамилией.`,
    gold: [
      card('MONEY', '120 шекелей на подарок учителю', '2026-11-25', null,
        ['m1', 'Собираем 120 шекелей на подарок учителю'], ['m1', 'Перевод на Bit до 25 ноября'],
        ['m4', 'передайте через ребёнка в конверте с фамилией']),
    ],
  },
  {
    id: 'ru-schedule', lang: 'ru',
    chat: `[19/11/2026, 18:40] Ольга Сергеевна: Завтра, в пятницу, уроки заканчиваются в 11:45 вместо 12:30.
[19/11/2026, 18:41] Ольга Сергеевна: Кружок шахмат в воскресенье отменяется, тренер болеет.
[19/11/2026, 18:55] Мама Миши: Продлёнка завтра работает?
[19/11/2026, 19:02] Ольга Сергеевна: Продлёнка работает как обычно, до 16:00.`,
    gold: [
      card('SCHEDULE', 'В пятницу уроки до 11:45', '2026-11-20', '11:45',
        ['m1', 'уроки заканчиваются в 11:45 вместо 12:30']),
      card('SCHEDULE', 'Шахматы в воскресенье отменены', '2026-11-22', null,
        ['m2', 'Кружок шахмат в воскресенье отменяется']),
      card('SCHEDULE', 'Продлёнка в пятницу до 16:00', '2026-11-20', null,
        ['m4', 'Продлёнка работает как обычно, до 16:00']),
    ],
  },
  {
    id: 'he-trip', lang: 'he',
    chat: `[22/11/2026, 07:30] המורה רונית: בוקר טוב! ביום שלישי 24.11 יוצאים לטיול בפארק הירקון. יציאה בשעה 8:00.
[22/11/2026, 07:31] המורה רונית: להביא כובע, בקבוק מים ואישור הורים חתום.
[22/11/2026, 07:45] אמא של יואב: תודה רבה!`,
    gold: [
      card('EVENT', 'טיול בפארק הירקון', '2026-11-24', '08:00',
        ['m1', 'ביום שלישי 24.11 יוצאים לטיול בפארק הירקון. יציאה בשעה 8:00']),
      card('BRING', 'כובע, מים ואישור הורים חתום', '2026-11-24', null,
        ['m2', 'להביא כובע, בקבוק מים ואישור הורים חתום']),
    ],
  },
  {
    id: 'he-payment', lang: 'he',
    chat: `[23/11/2026, 19:10] ועד הורים: אוספים 50 שקלים למסיבת חנוכה. נא להעביר בביט עד יום חמישי.
[23/11/2026, 19:12] אבא של נועה: העברתי.
[23/11/2026, 19:20] ועד הורים: המסיבה תתקיים ביום ראשון 6.12 בשעה 17:00 באולם בית הספר.`,
    gold: [
      card('MONEY', '50 שקלים למסיבת חנוכה', '2026-11-26', null,
        ['m1', 'אוספים 50 שקלים למסיבת חנוכה'], ['m1', 'נא להעביר בביט עד יום חמישי']),
      card('EVENT', 'מסיבת חנוכה באולם בית הספר', '2026-12-06', '17:00',
        ['m3', 'המסיבה תתקיים ביום ראשון 6.12 בשעה 17:00 באולם בית הספר']),
    ],
  },
  {
    id: 'he-homework', lang: 'he',
    chat: `[24/11/2026, 13:50] המורה רונית: שיעורי בית בחשבון: עמוד 37, תרגילים 1 עד 6.
[24/11/2026, 13:52] המורה רונית: מחר יש בוחן באנגלית על אוצר מילים של יחידה 3.
[24/11/2026, 14:20] אמא של תמר: יש למישהו את דף העבודה?`,
    gold: [
      card('HOMEWORK', 'חשבון: עמוד 37, תרגילים 1–6', null, null,
        ['m1', 'עמוד 37, תרגילים 1 עד 6']),
      card('EVENT', 'בוחן באנגלית', '2026-11-25', null,
        ['m2', 'מחר יש בוחן באנגלית על אוצר מילים של יחידה 3']),
    ],
  },
  {
    id: 'en-form', lang: 'en',
    chat: `[25/11/2026, 09:05] Ms. Carter: Reminder: the medical form must be signed and returned by Friday, 27 November.
[25/11/2026, 09:06] Ms. Carter: Children without the form cannot join the swimming lessons.
[25/11/2026, 09:30] Tom's dad: Where can we get a new copy?
[25/11/2026, 09:41] Ms. Carter: Extra copies are at the school office, open until 14:00.`,
    gold: [
      card('PARENT_ACTION', 'Sign and return the medical form', '2026-11-27', null,
        ['m1', 'the medical form must be signed and returned by Friday, 27 November'],
        ['m2', 'Children without the form cannot join the swimming lessons']),
      card('OTHER', 'Extra form copies at the school office until 14:00', null, null,
        ['m4', 'Extra copies are at the school office, open until 14:00']),
    ],
  },
  {
    id: 'en-noise', lang: 'en',
    chat: `[26/11/2026, 21:10] Emma's mum: Lovely concert today, the kids were great!
[26/11/2026, 21:12] Tom's dad: Agreed, thanks to everyone who helped.
[26/11/2026, 21:15] Ms. Carter: Thank you all, see you tomorrow.`,
    gold: [],
  },
  {
    id: 'en-meeting', lang: 'en',
    chat: `[27/11/2026, 16:20] Ms. Carter: Parent-teacher meetings are on Wednesday, 2 December, from 16:00 to 19:00. Please book a slot in the shared sheet.
[27/11/2026, 16:22] Ms. Carter: Each slot is 10 minutes. Bring your child's reading diary.
[27/11/2026, 17:01] Emma's mum: Booked, thank you.`,
    gold: [
      card('EVENT', 'Parent-teacher meetings', '2026-12-02', '16:00',
        ['m1', 'Parent-teacher meetings are on Wednesday, 2 December, from 16:00 to 19:00']),
      card('PARENT_ACTION', 'Book a meeting slot in the shared sheet', null, null,
        ['m1', 'Please book a slot in the shared sheet']),
      card('BRING', "Bring the child's reading diary", '2026-12-02', null,
        ['m2', "Bring your child's reading diary"]),
    ],
  },
];
