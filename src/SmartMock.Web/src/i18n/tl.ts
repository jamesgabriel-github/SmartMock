/* Tagalog. A draft: it starts from the prototype's TL table, and Gab reviews all of it before launch.
   The type makes a missing or extra key a build error. */
import type { en } from './en'

export const tl: Record<keyof typeof en, string> = {
  'common.close': 'Isara',
  'common.tryAgain': 'Subukan ulit',

  'nav.main': 'Pangunahing menu',
  'nav.brandHome': 'Simula ng SmartMock',
  'nav.home': 'Simula',
  'nav.banks': 'Mga Bangko',
  'nav.results': 'Mga Resulta',
  'nav.account': 'Account',

  'account.menu': 'Menu ng account',
  'account.age': 'Edad {n}',
  'account.logOut': 'Mag-log out',

  'auth.logIn': 'Mag-log in',
  'auth.signUp': 'Mag-sign up',
  'auth.logInOrSignUp': 'Mag-log in o mag-sign up',
  'auth.welcomeBack': 'Maligayang pagbabalik',
  'auth.makeAccount': 'Gawin ang account mo',
  'auth.name': 'Pangalan',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.passwordHint': 'Hindi bababa sa 8 karakter.',
  'auth.birthdate': 'Petsa ng kapanganakan',
  'auth.birthdateHint': 'Dapat {minAge} taong gulang ka pataas. Puwede ang mga estudyanteng wala pang 18.',
  'auth.keepLoggedIn': 'Panatilihin akong naka-log in',
  'auth.createAccount': 'Gumawa ng account',

  'hero.title': 'Gawing {mark} ang notes mo.',
  'hero.mark': 'mock exam',
  'hero.lede':
    'Sumulat ng mga tanong o ipagawa ang burador sa SmartMock mula sa notes mo, web page o file. Saka subukin ang sarili sa pag-type o boses, at alamin kung ano ang dapat i-review.',

  'demo.biology': 'Biyolohiya',
  'demo.databases': 'Databases',
  'demo.history': 'Kasaysayan ng Pilipinas',
  'demo.question': 'Sino ang naging unang Pangulo ng Pilipinas noong 1899?',
  'demo.cheer': 'Tama! +1',

  'home.title': 'Simula',
  'home.placeholder': 'Lalabas dito ang sunod-sunod mong araw, ang huli mong pagsusulit at ang mga bangko mo.',
  'banks.title': 'Mga bangko ng tanong',
  'banks.placeholder': 'Lalabas dito ang mga bangko ng tanong mo.',
  'results.title': 'Mga Resulta',
  'results.empty': 'Wala ka pang nakuhang pagsusulit. Lalabas dito ang mga resulta mo.',

  'preferences.title': 'Mga Kagustuhan',
  'preferences.sub': 'Mga setting na sumusunod sa account mo sa bawat device.',
  'preferences.language': 'Wika',
  'preferences.languageHint': 'Wika ng mga button, menu at mensahe. Mananatili ang mga tanong mo sa wikang ginamit mo sa pagsulat ng mga ito.',
  'preferences.saved': 'Na-save. Tagalog na ang wika ng app.',

  'language.name': 'Tagalog',
  'language.description': 'Mga button, menu at mensahe sa Tagalog',
  'language.switch': 'Wika ng app',

  'notFound.goHome': 'Pumunta sa Simula',
  'notFound.goStart': 'Pumunta sa panimulang pahina',

  'errors.not_found': 'Hindi namin mahanap ang pahinang iyon.',
  'errors.antiforgery_failed': 'Nag-expire ang session mo. I-refresh ang pahina at subukan ulit.',
  'errors.rate_limited': 'Masyadong maraming subok. Maghintay ng isang minuto at subukan ulit.',
  'errors.server_error': 'May nangyaring mali. Subukan ulit.',
  'errors.email_invalid': 'Maglagay ng wastong email address.',
  'errors.email_taken': 'May account na sa email na ito. Mag-log in na lang.',
  'errors.password_too_short': 'Gumamit ng password na hindi bababa sa 8 karakter.',
  'errors.name_required': 'Ilagay ang pangalan mo.',
  'errors.name_too_long': 'Gumamit ng pangalang wala pang 60 karakter.',
  'errors.birthdate_required': 'Ilagay ang petsa ng kapanganakan mo.',
  'errors.birthdate_invalid': 'Maglagay ng totoong petsa ng kapanganakan.',
  'errors.too_young': 'Dapat {minAge} taong gulang ka pataas para magamit ang SmartMock.',
  'errors.login_failed': 'Hindi magkatugma ang email at password.',
  'errors.locked_out': 'Masyadong maraming subok. Maghintay ng 5 minuto at subukan ulit.',
  'errors.language_invalid': 'Pumili ng English o Tagalog.',
}
