/* Every word the app shows, in English. tl.ts must have every key here.
   {name} marks a value filled in by t(). */
export const en = {
  'common.close': 'Close',
  'common.tryAgain': 'Try again',

  'nav.main': 'Main',
  'nav.brandHome': 'SmartMock home',
  'nav.home': 'Home',
  'nav.banks': 'Banks',
  'nav.results': 'Results',
  'nav.account': 'Account',

  'account.menu': 'Account menu',
  'account.age': 'Age {n}',
  'account.logOut': 'Log out',

  'auth.logIn': 'Log in',
  'auth.signUp': 'Sign up',
  'auth.logInOrSignUp': 'Log in or sign up',
  'auth.welcomeBack': 'Welcome back',
  'auth.makeAccount': 'Make your account',
  'auth.name': 'Name',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.passwordHint': 'At least 8 characters.',
  'auth.birthdate': 'Birthdate',
  'auth.birthdateHint': 'You must be {minAge} or older. Students under 18 are welcome.',
  'auth.keepLoggedIn': 'Keep me logged in',
  'auth.createAccount': 'Create account',

  'hero.title': 'Turn your notes into a {mark}.',
  'hero.mark': 'mock exam',
  'hero.lede':
    'Write questions or let SmartMock draft them from your notes, a web page or a file. Then test yourself by typing or by voice, and see exactly what to review.',

  // The sample cards on the log in page.
  'demo.biology': 'Biology',
  'demo.databases': 'Databases',
  'demo.history': 'Philippine History',
  'demo.question': 'Who became the first President of the Philippines in 1899?',
  'demo.cheer': 'Tama! +1',

  'home.title': 'Home',
  'home.placeholder': 'Your streak, your last test and your banks will show up here.',
  'banks.title': 'Question banks',
  'banks.placeholder': 'Your question banks will show up here.',
  'results.title': 'Results',
  'results.empty': 'No tests taken yet. Your results will show up here.',

  'preferences.title': 'Preferences',
  'preferences.sub': 'Settings that follow your account on every device.',
  'preferences.language': 'Language',
  'preferences.languageHint': 'Language of buttons, menus and messages. Your questions stay in the language you wrote them in.',
  'preferences.saved': 'Saved. The app is now in English.',

  // How each language introduces itself.
  'language.name': 'English',
  'language.description': 'Buttons, menus and messages in English',
  'language.switch': 'App language',

  'notFound.goHome': 'Go to Home',
  'notFound.goStart': 'Go to the start page',

  // The API's error codes (docs/06 section 8). Add each one with the screen that first shows it.
  'errors.not_found': 'We couldn’t find that page.',
  'errors.antiforgery_failed': 'Your session expired. Refresh the page and try again.',
  'errors.rate_limited': 'Too many tries. Wait a minute and try again.',
  'errors.server_error': 'Something went wrong. Try again.',
  'errors.email_invalid': 'Enter a valid email address.',
  'errors.email_taken': 'An account with this email already exists. Log in instead.',
  'errors.password_too_short': 'Use a password with at least 8 characters.',
  'errors.name_required': 'Enter your name.',
  'errors.name_too_long': 'Use a name under 60 characters.',
  'errors.birthdate_required': 'Enter your birthdate.',
  'errors.birthdate_invalid': 'Enter a real birthdate.',
  'errors.too_young': 'You need to be at least {minAge} years old to use SmartMock.',
  'errors.login_failed': 'That email and password don’t match.',
  'errors.locked_out': 'Too many tries. Wait 5 minutes and try again.',
  'errors.language_invalid': 'Pick English or Tagalog.',
}
